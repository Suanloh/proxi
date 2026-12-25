[CmdletBinding()]
param(
    [ValidateRange(1024, 65535)][int]$DashboardPort = 3100,
    [ValidateRange(1024, 65535)][int]$ApiPort = 8100,
    [ValidateRange(1024, 65535)][int]$DatabasePort = 55442,
    [switch]$Check
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$backend = Join-Path $root 'backend'
$frontend = Join-Path $root 'frontend'
$python = Join-Path $root '.venv\Scripts\python.exe'
$next = Join-Path $frontend 'node_modules\next\dist\bin\next'
$container = 'proxi-flight-' + [guid]::NewGuid().ToString('N').Substring(0, 12)
$api = "http://127.0.0.1:$ApiPort"
$dashboard = "http://127.0.0.1:$DashboardPort"

function New-LocalSecret {
    $bytes = New-Object byte[] 32
    $generator = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $generator.GetBytes($bytes) } finally { $generator.Dispose() }
    [BitConverter]::ToString($bytes).Replace('-', '').ToLowerInvariant()
}

function Start-DemoProcess($executable, $arguments, $directory, $settings) {
    $info = New-Object Diagnostics.ProcessStartInfo
    $info.FileName = $executable
    $info.Arguments = $arguments
    $info.WorkingDirectory = $directory
    $info.UseShellExecute = $false
    foreach ($name in @($info.EnvironmentVariables.Keys)) {
        if ($name -like 'PROXI_*') { $info.EnvironmentVariables.Remove($name) }
    }
    foreach ($name in $settings.Keys) { $info.EnvironmentVariables[$name] = $settings[$name] }
    [Diagnostics.Process]::Start($info)
}

function Wait-DemoHttp($process, $url) {
    $deadline = [DateTime]::UtcNow.AddSeconds(45)
    do {
        if ($process.WaitForExit(300)) { throw "Server exited before $url became ready." }
        try { return Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 2 } catch { }
    } while ([DateTime]::UtcNow -lt $deadline)
    throw "Timed out waiting for $url."
}

if (!(Test-Path $python) -or !(Test-Path $next) -or !(Test-Path (Join-Path $frontend '.next\BUILD_ID'))) {
    throw 'Install the dependencies and build the frontend first (see docs/DEVELOPMENT.md#flight-chat-demo).'
}
$node = (Get-Command node.exe -ErrorAction Stop).Source
$ports = @($DashboardPort, $ApiPort, $DatabasePort)
if (@($ports | Select-Object -Unique).Count -ne 3) { throw 'Choose three different ports.' }
foreach ($port in $ports) {
    $listener = New-Object Net.Sockets.TcpListener ([Net.IPAddress]::Loopback), $port
    try { $listener.Start() } catch { throw "Port $port is busy. Choose another launcher port." } finally { $listener.Stop() }
}

$databasePassword = New-LocalSecret
$ownerToken = New-LocalSecret
$signInCode = New-LocalSecret
$databaseSettings = @{
    PROXI_ENV = 'development'
    PROXI_DATABASE_URL = "postgresql+psycopg://postgres:${databasePassword}@127.0.0.1:$DatabasePort/postgres"
    PROXI_DEV_IDENTITY_TOKEN = $ownerToken
    PROXI_CREDENTIAL_SIGNING_KEY = New-LocalSecret
    PROXI_MCP_FLIGHT_DEMO_ENABLED = 'true'
    PROXI_MCP_CATALOG_ENABLED = 'false'
    PROXI_LOCAL_CATALOG_ENABLED = 'false'
}
$backendProcess = $frontendProcess = $null
$databaseStarted = $false
try {
    $oldPassword = $env:POSTGRES_PASSWORD
    try {
        $env:POSTGRES_PASSWORD = $databasePassword
        & docker run -d --rm --name $container -p "127.0.0.1:${DatabasePort}:5432" -e POSTGRES_PASSWORD postgres:16 | Out-Null
        if ($LASTEXITCODE -ne 0) { throw 'Could not start PostgreSQL. Ensure Docker Desktop is running.' }
        $databaseStarted = $true
    } finally { $env:POSTGRES_PASSWORD = $oldPassword }

    $deadline = [DateTime]::UtcNow.AddSeconds(45)
    do {
        & docker exec $container pg_isready -h 127.0.0.1 -U postgres -q
        if ($LASTEXITCODE -eq 0) { break }
        if ([DateTime]::UtcNow -ge $deadline) { throw 'PostgreSQL did not become ready.' }
    } while ($true)

    $migration = Start-DemoProcess $python '-m alembic upgrade head' $backend $databaseSettings
    $migration.WaitForExit()
    if ($migration.ExitCode -ne 0) { throw 'Database migration failed.' }
    $ownerId = & docker exec $container psql -U postgres -Atq -c "INSERT INTO proxi.users (id, email) VALUES (gen_random_uuid(), 'flight-demo@example.test') RETURNING id;"
    if ($LASTEXITCODE -ne 0 -or $ownerId -notmatch '^[0-9a-f-]{36}$') { throw 'Could not create the demo owner.' }
    $databaseSettings.PROXI_DEV_IDENTITY_OWNER_ID = $ownerId
    $previous = @{}
    try {
        foreach ($name in $databaseSettings.Keys) {
            $previous[$name] = [Environment]::GetEnvironmentVariable($name)
            [Environment]::SetEnvironmentVariable($name, $databaseSettings[$name])
        }
        Push-Location $backend
        try {
            $provision = & $python -m app.flight_demo
            if ($LASTEXITCODE -ne 0) { throw 'Flight provisioning failed.' }
        } finally { Pop-Location }
    } finally {
        foreach ($name in $previous.Keys) { [Environment]::SetEnvironmentVariable($name, $previous[$name]) }
    }
    if (($provision -join "`n") -notmatch '(?m)^PROXI_FLIGHT_DEMO_BINDING=([0-9a-f-]{36}(?:,[0-9a-f-]{36}){3})$') { throw 'Provisioning did not return a flight binding.' }
    $binding = $Matches[1]
    if (($provision -join "`n") -notmatch '/policies/[0-9a-f-]{36}') { throw 'Provisioning did not return a policy path.' }
    $policyPath = $Matches[0]

    $backendProcess = Start-DemoProcess $python "-m uvicorn app.main:create_app --factory --host 127.0.0.1 --port $ApiPort" $backend $databaseSettings
    $null = Wait-DemoHttp $backendProcess "$api/api/v1/health"
    $frontendSettings = @{
        PROXI_API_BASE_URL = "$api/api/v1"
        PROXI_DEV_IDENTITY_TOKEN = $ownerToken
        PROXI_LOCAL_SIGN_IN_CODE = $signInCode
        PROXI_FLIGHT_DEMO_BINDING = $binding
    }
    $frontendProcess = Start-DemoProcess $node "`"$next`" start --hostname 127.0.0.1 --port $DashboardPort" $frontend $frontendSettings
    $page = Wait-DemoHttp $frontendProcess $dashboard
    if ($page.Content -notmatch 'Sign in locally') { throw 'Dashboard did not render the local sign-in form.' }
    if ($Check) {
        $checkSettings = @{
            PROXI_TEST_FLIGHT_URL = $dashboard
            PROXI_TEST_FLIGHT_POLICY = $policyPath
            PROXI_LOCAL_SIGN_IN_CODE = $signInCode
        }
        if ($env:PROXI_TEST_BROWSER_CHANNEL) { $checkSettings.PROXI_TEST_BROWSER_CHANNEL = $env:PROXI_TEST_BROWSER_CHANNEL }
        $checkProcess = Start-DemoProcess $node '--test --test-name-pattern="live flight launcher" tests/dashboard.test.mjs' $frontend $checkSettings
        $checkProcess.WaitForExit()
        if ($checkProcess.ExitCode -ne 0) { throw 'Live browser flight verification failed.' }
    } else {
        Write-Host "Dashboard: $dashboard"
        Write-Host "Local sign-in code: $signInCode"
        Write-Host "Pending policy: $dashboard$policyPath"
        Write-Host 'Keep this terminal open. Ctrl+C stops both servers and removes the demo database.'
        while (!$frontendProcess.WaitForExit(500) -and !$backendProcess.HasExited) { }
        throw 'A demo server stopped unexpectedly.'
    }
} finally {
    foreach ($process in @($frontendProcess, $backendProcess)) {
        if ($process) {
            if (!$process.HasExited) { $process.Kill(); $process.WaitForExit() }
            $process.Dispose()
        }
    }
    if ($databaseStarted) { & docker stop $container | Out-Null }
}