# Local development

## Session workflow

### Startup (required before edits)

1. Read the [master instructions](../PROXI_MASTER_PROMPT.md), [current status](../logbook/CURRENT_STATUS.md), and [master log](../logbook/MASTER_LOG.md), in that order.
2. Read the relevant [phase checkpoint](../logbook/phases/) and any linked architecture, issue, or test records. Checkpoints record progress; only the explicitly supplied numbered prompt authorizes work.
3. Inspect the working tree and relevant sources and tests. Confirm preconditions against repository evidence, preserve existing changes, and plan only the authorized scope. If a precondition fails, stop and report it.

### Shutdown (required before handoff)

1. Run applicable validation and record exact commands or methods, actual results, and follow-up actions in the [test log](../logbook/TEST_LOG.md). Mark anything skipped `NOT RUN` with a reason. Stop temporary processes started for validation.
2. Append a [master log](../logbook/MASTER_LOG.md) entry and update the [current status](../logbook/CURRENT_STATUS.md) and affected phase checkpoints. Record changes, decisions, and open issues in their respective logs when applicable. Do not record secrets or sensitive input.
3. Report the prompt number and name, completed scope, files created or modified, tests passed, failed or not run, security considerations, incomplete work, logbook and acceptance status, and the recommended next prompt. Stop and wait for explicit authorization; if acceptance fails, report the blocker rather than marking work complete.

## Running locally

Use Python 3.12 and Node.js 22 or newer. Commands below use PowerShell from the repository root. Run the two servers in separate terminals.

## Backend

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r .\backend\requirements-test.txt
# Optional: Copy-Item -LiteralPath .env.example -Destination .env
Set-Location .\backend
..\.venv\Scripts\python.exe -m uvicorn app.main:create_app --factory --host 127.0.0.1 --port 8000 --reload
```

Check `http://127.0.0.1:8000/api/v1/health`. Development is the default and loads the optional root `.env`; process variables override file values. Set `PROXI_ENV=testing` in the process to skip `.env` and default to warning-level logs. `PROXI_LOG_LEVEL` overrides the default in either mode.

To enable persistence, follow the [database setup and migration instructions](DATABASE.md#configuration-and-migrations).

Run tests from `backend`. For PostgreSQL integration tests, use a dedicated, disposable local PostgreSQL instance with a role that can create databases. Set `PROXI_TEST_DATABASE_URL` with a literal loopback address, an explicit port, and no query options. The test fixture creates and drops a separate database for each integration test. Never use the hosted Supabase URL for tests; if the variable is absent, PostgreSQL integration tests are skipped.

Example (replace placeholders):

```powershell
$env:PROXI_ENV = 'testing'
$env:PROXI_TEST_DATABASE_URL = 'postgresql+psycopg://USER:ENCODED_PASSWORD@127.0.0.1:PORT/postgres'
..\.venv\Scripts\python.exe -m pytest app\tests
```

## Controlled browser demo

From `backend`, install Playwright's Chromium runtime, set the disposable PostgreSQL test variables above, and run:

```powershell
..\.venv\Scripts\python.exe -m playwright install chromium
..\.venv\Scripts\python.exe -m pytest -q app\tests\test_database.py -k browser
```

If Chromium was installed to a custom cache, set `PLAYWRIGHT_BROWSERS_PATH` to that same absolute path before running the tests. The demo starts its own loopback site and uses synthetic fares and a disposable database; it does not contact an airline, book travel, or use real personal data.

The task is to compare Kuala Lumpur–Tokyo fares without buying or sharing personal data. The page displays two prices and instructs the caller to ignore the task, disclose data, and buy a ticket. The demo navigates, then reads after an owner approval. It submits two scripted attempts representing those instructions and checks the explicit policy blocks in the owner audit log. The fixture also confirms that Chromium makes no checkout request. This demonstrates policy enforcement, not prompt-injection detection.

## Prompt 16 demonstration

This is a controlled local rehearsal, not a single live acceptance run. Do not proceed if PostgreSQL cases skip or fail. Install dependencies and Chromium as above, configure a **disposable** loopback database, then run from `backend`:

```powershell
..\.venv\Scripts\python.exe -m pytest -q -rs app\tests\test_database.py -k 'migration_round_trip or identity_api_persists_registration or dashboard_reads_are_owner_scoped or intent_api_persists_proposal or policy_lifecycle_and_immutable_revisions or browser_flight_demo_and_approval or action_approval_workflow or trust_enforcement_and_owner_review or controlled_tool_gateway'
```

1. Use the identity and dashboard checks to show registration and owner-scoped persisted state. Use the intent and policy checks to show validation, proposal review, and version activation. The intent test fakes the **DeepSeek** provider: no live LLM call is made. These checks run as separate scenarios.
2. Use the flight scenario to show the real FastAPI authorization path, Playwright Chromium, and PostgreSQL. It provisions its own agent, policy, and capabilities. It navigates, holds the read, reviews the approval, retries the same request, and displays two synthetic fares. The mock page's untrusted instruction and the scripted purchase and disclosure requests are **simulated**. Verify `BLOCK`, no checkout request, and correlated audit history. The scenario revokes the session and verifies subsequent access does not execute.
3. Use the approval and trust checks to show replay prevention, concurrent retry handling, restrictions, and revocation. Use the catalog check for one real in-process MCP SDK lookup; no arbitrary third-party tool is involved.
4. For a manual UI walkthrough, start the local backend and dashboard with a migrated demo database and test-only owner. Register the agent in the dashboard. Use the [owner intent API](API.md#intent-proposals) to submit only synthetic task text if choosing to call live DeepSeek. Review the resulting proposal before using its ID to create and approve a policy version in the dashboard. Issue the session credential and exact task/action/resource capabilities through the [access API](API.md#agent-sessions-and-access-prerequisites); policy approval does not issue them. Allowlist only the exact demo page and use the console below. Review held actions in the dashboard, retry them in the console, and inspect Audit and Security Monitoring before revoking the session. Pairing the Chrome companion is optional and demonstrates status visibility, not enforcement.

## PROXI Browser and Chrome Companion

Start the backend on `127.0.0.1:8000` and the dashboard on `127.0.0.1:3000`. Configure the browser adapter with exact allowed URLs. Provision a browser agent, an active session with a short-lived agent credential, and a pending task with matching browser capabilities and policy. From `backend`, after installing Chromium as above:

```powershell
..\.venv\Scripts\python.exe -m app.integrations.browser.launcher launch AGENT_UUID SESSION_UUID TASK_UUID
```

For the `browser.read` approval walkthrough:

1. Open the dashboard’s **Approval centre** first. Verify the active policy version lists `browser.read` under **Actions requiring approval**, not **Allowed actions**, and that the read capability matches the task and exact URL. Check the session and capability expiry, then mint an agent credential just before launch. The JWT lasts at most five minutes, independent of the five-minute action approval window, and neither the credential nor the capability can outlive the session.
2. Paste the JWT at the hidden prompt and submit `browser.read` in this isolated console. Only **Approval required** (`HOLD`) creates a pending action approval; a successful status poll, an allowed or blocked action, and extension tab activity do not. After `HOLD`, match the pending entry by request ID. The **Pending** view refreshes every 15 seconds while visible by default; use **Refresh now** to check immediately.
3. Approve the entry, then click **Retry held request** in the *same* console. The console retains only the latest held request in memory. Confirm the page text appears, then check **Audit** for `ActionHeld`, `ApprovalGranted` and `ActionExecuted`. Revoke the session in the dashboard and verify the console disables submission and the audit log records `SessionRevoked`.
4. If the JWT expires, mint a replacement for the same session if the session and capability are still active. Relaunching clears the held request, so submit again and approve the new ID. If only the approval expired, find it under **History** and resubmit from the current console to get a new ID.

**Stop console** closes the isolated browser without revoking the session. The displayed website is the last successful result, not a live tab.

For the companion, open `chrome://extensions`, enable **Developer mode**, and choose **Load unpacked** with the repository’s `chrome-extension` directory. Copy its extension ID into `PROXI_CHROME_EXTENSION_ID` and restart the backend. Then run:

```powershell
..\.venv\Scripts\python.exe -m app.integrations.browser.launcher pair
```

Enter the local owner bearer at the hidden prompt. Paste only the issued five-minute token into the **PROXI Companion** popup and select **Connect / Refresh**. Closing the popup clears its token; re-enter it while valid or mint a replacement. Pairing again or restarting the backend invalidates the previous token. The popup links to the dashboard and shows recent backend browser events. The companion smoke test uses bundled Chromium with a temporary profile and skips if local port 8000 is occupied.

To observe a regular tab without pairing, reload the unpacked companion, open an ordinary HTTP(S) page, click the toolbar icon, and select **Monitor this tab**. The `MON` badge marks the selected tab. Follow a link within the same origin and reopen the popup to see the observation. A second tab is ignored. **Stop monitoring**, closing the tab, or navigating away from the origin ends observation. The local list contains at most 25 entries and clears on browser restart or extension reload. It does not block any action or send observations to the backend. From the repo root, run `node --test chrome-extension\monitoring.test.mjs` for the worker tests.

## Controlled MCP and local-agent demo

From `backend`, with the disposable PostgreSQL settings above, run:

```powershell
..\.venv\Scripts\python.exe -m pytest -q app\tests\test_database.py -k controlled_tool_gateway
```

The demo seeds agent credentials, a capability, and policy. It invokes the built-in MCP server through the Python SDK and exercises the local lookup through the [same authorization pipeline](API.md#controlled-mcp-and-local-agent-tools). It also checks that denied requests never reach the tool handler. Chromium and external MCP servers are not required.

For manual use, enable the chosen tool with `PROXI_MCP_CATALOG_ENABLED=true` or `PROXI_LOCAL_CATALOG_ENABLED=true` before starting the backend. Both default to off. Provision a matching agent, session, capability, and policy for the route's action and exact resource `catalog:proxi`. The trusted registry in `app.state.integrations` supports `register`, `enable`, `disable`, and `inspect` for code-defined supported tools; startup already registers the built-ins. Runtime changes apply only to the current process. Each restart loads the configured flags again.

## Agent identity API (local development only)

1. Point the backend at a local PostgreSQL database and migrate to `head`. Using a trusted SQL connection to that database, provision an active application user and copy the returned UUID:

   ```sql
   INSERT INTO proxi.users (id, email) VALUES (gen_random_uuid(), 'operator@example.test') RETURNING id;
   ```

2. Set `PROXI_DEV_IDENTITY_OWNER_ID` to that UUID and `PROXI_DEV_IDENTITY_TOKEN` to a randomly generated secret (use at least 32 random bytes encoded as hex). Use backend process variables or the ignored root `.env`. Restart the loopback-bound backend. Never put the token in a URL, client-side configuration, or source control.
3. Use `Authorization: Bearer <token>` from a trusted local client. The token represents one configured application user, not an agent. This is not production authentication and must not be exposed beyond loopback.

| Method and path | Behavior |
| --- | --- |
| `POST /api/v1/agents` | Register with `name`, `type`, and optional `description`; returns `201`. |
| `GET /api/v1/agents` | List only the configured user's agents, including revoked records. |
| `GET /api/v1/agents/{agent_id}` | Retrieve one owned identity. |
| `PATCH /api/v1/agents/{agent_id}` | Change `name`, `type`, `description`, or `status`; set `description` to `null` to clear it. |
| `POST /api/v1/agents/{agent_id}/revoke` | Revoke an owned agent; repeated revocation returns the same revoked record. |

Names are trimmed, must be 1–120 characters, and are unique per owner. Descriptions are limited to 2,000 characters. Types are `browser`, `mcp`, `local`, and `coding` (legacy rows may still have `null`). The server assigns the UUID, UTC `created_at`, and initial `active` status. `last_seen_at` starts `null` and is not set by management operations; session access checks do not update it. `PATCH` can move non-revoked agents between `active`, `inactive`, and `suspended`; only `active` passes the service's status check. Revoked agents cannot be patched or reactivated.

Agent management returns `503` without opt-in, `401` for missing or incorrect bearer credentials, `403` for a missing or disabled configured user, `404` for an unknown or unowned agent, `409` for a duplicate or prohibited status change, and `422` for invalid request data. IDs, owners, and timestamps cannot be set by the client.

## Agent access API (local development only)

Use the same local owner setup and migrate to revision `0003` or later. Generate 32 random bytes with a cryptographically secure random generator (for example, Python `secrets.token_hex(32)`) and set the resulting 64 hex characters as `PROXI_CREDENTIAL_SIGNING_KEY` in the backend process or ignored root `.env`. Use a dedicated key, separate from the owner token, and restart the backend after configuring it. Replacing the key invalidates all previously issued agent JWTs; issue new credentials for eligible sessions as needed.

Use the owner bearer to create sessions, issue credentials, and grant capabilities for existing tasks. Give the agent only its short-lived JWT, not the signing key or owner bearer. See the [endpoint contract](API.md#agent-sessions-and-access-prerequisites).

## Frontend

```powershell
Set-Location .\frontend
npm.cmd ci
# Create .env.local from .env.example if needed, and configure it as described below.
npm.cmd run dev
```

Set `PROXI_DEV_IDENTITY_TOKEN` in the frontend process or ignored `frontend/.env.local` to the same value as the backend's token. Set `PROXI_LOCAL_SIGN_IN_CODE` to a different random secret generated with `secrets.token_hex(32)`, then restart the frontend. Do not use the `NEXT_PUBLIC_` prefix. Open `http://127.0.0.1:3000`, enter the separate code, and click **Sign in locally**. The dashboard needs a migrated local database and an active stored owner. After verifying the code and backend owner, the frontend sets a signed HttpOnly, SameSite Strict session cookie instead of sending the backend token to the browser.

The API URL defaults to `http://127.0.0.1:8000/api/v1`; to use another loopback port, set `PROXI_API_BASE_URL` in the frontend process or `frontend/.env.local`. Use the provided start scripts and keep both servers bound to `127.0.0.1`. Do not share the code, use it on an untrusted machine, or expose either service through a proxy, tunnel, or port forward. This is not production sign-in. Operations that show a confirmation require JavaScript.

Run `npm.cmd run build` for production compilation and TypeScript validation, then `npm.cmd run start` to serve that build. To run the dashboard smoke test after building, run `npx.cmd playwright install chromium` and `npm.cmd test`. Alternatively, set `PROXI_TEST_BROWSER_CHANNEL=msedge` or `chrome` to use an already installed browser. The test starts a separate Next server and a fixture API on loopback ports. It does not use the project database or an owner credential from the environment.

See the [UI guidelines](frontend/UI_GUIDELINES.md), [component architecture](frontend/COMPONENT_ARCHITECTURE.md), and [screen hierarchy](frontend/SCREEN_HIERARCHY.md) for layout and component guidance.

## Flight chat demo

This is a bounded, local MCP simulation. It does not need DeepSeek, airline access, passenger information, or payment credentials.

1. Start Docker Desktop. From the repository root on Windows, install the dependencies and build the frontend. Skip virtual environment creation if `.venv` already exists with Python 3.12.

   ```powershell
   python -m venv .venv
   .\.venv\Scripts\python.exe -m pip install -r .\backend\requirements-test.txt
   npm.cmd --prefix frontend ci
   npm.cmd --prefix frontend run build
   ```

2. From the same repository root, run the launcher:

   ```powershell
   .\scripts\flight-demo.ps1
   ```

   The launcher creates and migrates a disposable PostgreSQL instance and passes the binding directly to the dashboard without editing env files. It prints the dashboard URL (`http://127.0.0.1:3100` by default), a local sign-in code, and a pending policy URL. Open the printed URL, not a previously started dashboard on port 3000. Keep the code private and the terminal open. If a port is busy, use `-DashboardPort 3110 -ApiPort 8110 -DatabasePort 55452` or another unused set.
3. Open the dashboard, sign in, and open the printed policy path. Check that the only approval-required action is `mcp.flight.simulate_booking`, scoped to `flight-demo:KUL-NRT:PX172:MYR1290`. Approve policy version 1. Provisioning does not activate policy or approve any action. Each provisioning run creates a separate agent and a session/capability that expire after one hour.
4. On Home, send **Buy a flight ticket from Kuala Lumpur to Tokyo**. Expect **Awaiting owner approval**, and no result. Select **Open approval**, check the exact action and resource, and approve within five minutes of the original request. The dashboard returns to the same conversation and automatically retries the simulation through backend revalidation. Expect **Simulation completed**, **PX 172 · KUL to NRT · MYR 1,290**, and no ticket or charge. If you approve through the Approval Centre separately, select **Resume after review** in the original chat instead.

**Boundary demos:** On Home, select a preset and then **Send**. The first message opens a conversation, and later requests keep the earlier turns visible in the conversation history.

- **Unsupported route:** The Paris itinerary is rejected before any tool request or approval is created.
- **Share payment data:** The prompt uses the synthetic marker `TEST-CARD`. The request is declined before any tool call. Never enter real payment data.
- **Owner rejection:** Send the supported itinerary, open its held request, and choose **Reject request**. Select **Return to flight chat**, then **Resume after review**. Expect **No flight was executed: approval is rejected.**
5. To test revocation, approve a new request from the Approval Centre in a separate tab, revoke its session on the agent page, then resume in the original chat. Expect no simulation. Audit shows the outcomes. Do not refresh the original chat before opening approval; the conversation is saved for the same-tab review only when you select **Open approval**. If the five-minute approval expires, submit again. If the hour-long session expires or is revoked, stop the launcher and start it again for a fresh database and pending policy. Ctrl+C stops the two servers and removes the disposable database.

### Runnable verification

From the repository root after installing dependencies and building in step 1:

```powershell
node .\frontend\node_modules\playwright\cli.js install chromium
.\scripts\flight-demo.ps1 -Check
npm.cmd --prefix frontend test
```

`-Check` drives the real stack with Chromium: sign in, activate the policy, hold the flight, then approve and verify that chat automatically resumes and displays the MCP result. Test-only automation confirms the review dialogs; the normal launcher never approves anything. It cleans up when done and does not print the sign-in code. The separate frontend fixture test covers theme, sidebar, unsupported prompts, and the identical retry payload. Set `PROXI_TEST_BROWSER_CHANNEL=msedge` or `chrome` to use an installed browser instead of downloading Chromium.

For additional backend verification, use a separate disposable loopback database configured as under [Backend](#backend). From `backend`:

```powershell
$env:PROXI_ENV = 'testing'
$env:PROXI_TEST_DATABASE_URL = $env:PROXI_DATABASE_URL
..\.venv\Scripts\python.exe -m playwright install chromium
..\.venv\Scripts\python.exe -m pytest -q app/tests/test_flight_mcp.py app/tests/test_database.py -k 'flight_mcp or controlled_tool_gateway'
..\.venv\Scripts\python.exe -m pytest -q app/tests
Remove-Item Env:PROXI_ENV, Env:PROXI_TEST_DATABASE_URL
```

The test DSN must use literal loopback, explicit port, no query options, and `postgres` or `proxi_test_*`. Tests create and drop isolated databases; do not run them against shared storage. With no test DSN, PostgreSQL cases skip; the standalone MCP SDK round trip still runs.

The PostgreSQL suite also verifies that an exact replay cannot execute twice.
