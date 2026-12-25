# Test log

Append one row per check. Use `PASS` only when execution confirms the expected result, `FAIL` when it does not, and `NOT RUN` when no result was obtained. Prompts 01 and 01.5 below preserve previously recorded executions; Prompt 02 did not rerun them. Exact historical commands are not reconstructed where the original record did not capture them.

## Flight chat verification

- Disposable loopback PostgreSQL 16: 12 focused MCP and authorization tests passed; full backend suite: 95 passed, no skips. Alembic upgrade and schema check passed.
- Frontend production build passed; two tests passed (bounded parser and Chromium fixture smoke).
- Live Chromium smoke against the production Next build and real FastAPI/PostgreSQL: provisioning returned a pending policy; owner sign-in and policy activation persisted; an action held without output, owner approval alone did not execute, and resume returned the fixed simulation. Backend tests also covered rejection, revocation and repeat submission after consumption. No hosted service was used.
- Commands: [Flight chat runnable verification](../docs/DEVELOPMENT.md#runnable-verification). This does not verify the separate DeepSeek acceptance gate.
- Launcher follow-up: `npm.cmd --prefix frontend run build` passed. `./scripts/flight-demo.ps1 -Check` passed one live Chromium test against a new PostgreSQL 16 instance with separate policy and action approvals, no output before resume, and the MCP result after resume. No demo container remained. `npm.cmd --prefix frontend test` passed the fixture smoke (hover, keyboard focus, light theme, mobile layout, and flight retry) and parser; the live test is skipped in this command and was run separately. Full backend suite and live DeepSeek were not rerun for this launcher/UI follow-up.

## Prompt 00

| Test ID | Description | Expected result | Actual result | Status | Implementation / execution method | Follow-up action |
| --- | --- | --- | --- | --- | --- | --- |
| P00-01 | Application suites | Not applicable to saving instructions | No application test execution recorded | NOT RUN | Documentation-only scope | None |

## Prompt 01

| Test ID | Description | Expected result | Actual result | Status | Implementation / execution method | Follow-up action |
| --- | --- | --- | --- | --- | --- | --- |
| P01-01 | Backend tests | Versioning, safe errors and environment settings checks succeed | 5 passed; covered validation and unexpected errors, profile isolation/precedence and invalid profile rejection | PASS | Pytest on Python 3.12.10 | None |
| P01-02 | Backend import boundaries | Modules import without cycles or forbidden core imports | 34 modules imported; no local cycles or forbidden core imports | PASS | Backend import/boundary check | None |
| P01-03 | Live liveness | HTTP 200, expected JSON and structured startup event | HTTP 200, `{"status":"ok"}` and startup event observed | PASS | Live Uvicorn smoke test | None |
| P01-04 | Frontend build | Production compilation, Tailwind and TypeScript succeed | All three succeeded | PASS | Next.js build on Node.js 24.11.1 | None |
| P01-05 | Production frontend and backend URL override | Placeholder renders; server-only client reaches backend with override | HTTP 200, placeholder rendered and backend call succeeded with override | PASS | Live Next.js and FastAPI smoke test | None |
| P01-06 | UI tool configuration | CLI detects framework, CSS and aliases | Detected App Router, React Server Components, Tailwind v4 and aliases | PASS | shadcn/ui CLI | None |
| P01-07 | Production dependency advisories | No production advisories reported | None reported for production; four moderate development advisories reported | PASS | npm audit; status applies only to production advisory check | Track [KI-001](KNOWN_ISSUES.md#ki-001--shadcn-development-dependency-advisories) |
| P01-08 | Development-mode frontend smoke | Placeholder responds in dev mode | Not separately smoke-tested | NOT RUN | Next.js development server | Run when validating a development startup change |
| P01-09 | Browser automation and domain features | With implementations present, exercise controlled actions end to end | Implementations not present; no such tests executed | NOT RUN | No harness used | Add tests in the applicable feature prompts |

## Prompt 01.5

| Test ID | Description | Expected result | Actual result | Status | Implementation / execution method | Follow-up action |
| --- | --- | --- | --- | --- | --- | --- |
| P015-01 | Production build | Compilation, Tailwind, TypeScript and static prerender succeed | All succeeded | PASS | Next.js production build on Node.js 24.11.1 | None |
| P015-02 | Production loopback smoke | `/` returns HTTP 200 with placeholder and shell assets | HTTP 200; placeholder, skip link target, theme media query and decision tokens observed | PASS | Production loopback smoke test | None |
| P015-03 | Browser spot check | OS themes work, layout fits 320px, programmatic skip link focuses `main` | Both themes applied; no horizontal overflow at 320px; programmatic focus succeeded | PASS | Integrated browser | Native keyboard coverage tracked separately |
| P015-04 | Palette contrast | Sample text pairs in both themes and report minimums | Lowest sampled ratios: 7.12:1 in light and 8.32:1 in dark, including decision pairs | PASS | Palette contrast check | Recheck if tokens change |
| P015-05 | Change scope | No backend, dependency or tooling configuration changes | No such changes recorded | PASS | Change scope inspection | None |
| P015-06 | Native keyboard and accessibility audit | Tab reaches skip link, Enter moves focus to `main`; audit remaining shell behavior | Native Tab/Enter behavior was not verified; full audit not run | NOT RUN | Programmatic activation in P015-03 is not native keyboard coverage | Track [KI-002](KNOWN_ISSUES.md#ki-002--native-keyboard-verification-pending) |

## Prompt 02

| Test ID | Description | Expected result | Actual result | Status | Implementation / execution method | Follow-up action |
| --- | --- | --- | --- | --- | --- | --- |
| P02-01 | Logbook acceptance and scope | 15 required records exist, entries have required fields, local links resolve, and changes are documentation-only | Verified 15 required records, 4 prompt entries, 18 test records and 89 local links/anchors; Markdown-only diff and whitespace check passed | PASS | PowerShell file, section, table, link and heading checks; `git diff --name-only HEAD`, `git ls-files --others --exclude-standard` and `git diff --check HEAD` | None |
| P02-02 | Application regression suites | Not applicable to this documentation-only change | No application suites executed | NOT RUN | No runtime code changed | Run applicable suites when runtime changes resume |

## Prompt 03

| Test ID | Description | Expected result | Actual result | Status | Implementation / execution method | Follow-up action |
| --- | --- | --- | --- | --- | --- | --- |
| P03-01 | Existing backend startup and regression tests | App starts in test lifespan; existing tests pass | 5 passed | PASS | From `backend`: `..\.venv\Scripts\python.exe -m pytest app\tests\test_app.py` | None |
| P03-02 | Initial database configuration preflight | Usable database configuration already available | No backend database setting, local `.env`, or database environment override found | FAIL (resolved) | Inspected settings, environment example, root files and environment variable names | User approved adding PostgreSQL configuration |
| P03-03 | Backend regression, configured startup, migration round-trip, persistence, integrity and isolation | Backend acceptance checks pass without touching hosted or development data | 11 passed on disposable PostgreSQL 18.4 | PASS | From `backend`: `..\.venv\Scripts\python.exe -m pytest app\tests --tb=short` with loopback test DSN | None |
| P03-04 | Migration and schema drift | Upgrade succeeds and ORM metadata agrees with migrated schema | Revision `0001` applied; no new upgrade operations detected | PASS | From `backend`: `..\.venv\Scripts\python.exe -m alembic upgrade head` and `..\.venv\Scripts\python.exe -m alembic check` on disposable local PostgreSQL | None |
| P03-05 | Hosted Supabase connection and migration | Hosted schema accessible with configured permissions | Hosted database not accessed | NOT RUN | No hosted credentials supplied | Verify separately during hosted rollout |

## Prompt 04

| Test ID | Description | Expected result | Actual result | Status | Implementation / execution method | Follow-up action |
| --- | --- | --- | --- | --- | --- | --- |
| P04-01 | Backend regression, identity API and service, legacy migration round-trip | Scoped CRUD and revocation work; duplicates, invalid requests, and non-active identities are rejected; legacy IDs survive | 15 passed on disposable PostgreSQL 18.4 | PASS | From `backend`: `..\.venv\Scripts\python.exe -m pytest app\tests --tb=short` with `PROXI_ENV=testing` and a loopback test DSN | None |
| P04-02 | Alembic upgrade and drift | Upgrade succeeds and ORM metadata matches the result | Head applied; no new upgrade operations detected | PASS | From `backend`: `..\.venv\Scripts\python.exe -m alembic upgrade head` and `..\.venv\Scripts\python.exe -m alembic check` on the same scratch cluster | None |
| P04-03 | Hosted Supabase rollout | Hosted permissions, migration, and startup verified | No hosted database accessed | NOT RUN | Local acceptance uses a disposable cluster, not hosted data | Verify during an authorized rollout |

## Prompt 05

| Test ID | Description | Expected result | Actual result | Status | Implementation / execution method | Follow-up action |
| --- | --- | --- | --- | --- | --- | --- |
| P05-01 | Backend regression and access lifecycle | Valid access passes; missing, expired, revoked, invalidly signed, or misbound access fails | 18 passed on disposable PostgreSQL 18.4 | PASS | From `backend`: `..\.venv\Scripts\python.exe -m pytest app\tests --tb=short` with `PROXI_ENV=testing` and a loopback test DSN | None |
| P05-02 | Alembic upgrade and drift | Revision `0003` applies and ORM metadata matches the schema | Upgrade passed; no new upgrade operations detected | PASS | From `backend`: `..\.venv\Scripts\python.exe -m alembic upgrade head` and `..\.venv\Scripts\python.exe -m alembic check` | None |
| P05-03 | Hosted Supabase rollout | Hosted migration and startup verified | No hosted database accessed | NOT RUN | Verification used disposable PostgreSQL | Verify during an authorized rollout |

## Prompt 06

| Test ID | Description | Expected result | Actual result | Status | Implementation / execution method | Follow-up action |
| --- | --- | --- | --- | --- | --- | --- |
| P06-01 | Backend regression and intent proposal boundary | Consent and ownership are checked; valid output is persisted, invalid output is rejected, and neither proposals nor failures change authority | 33 passed, including malformed JSON, missing fields, provider error, timeout, prompt injection, owner scoping, and persistence | PASS | From `backend`: `..\.venv\Scripts\python.exe -m pytest app\tests --tb=short` with mocked DeepSeek and disposable PostgreSQL 18.4 | None |
| P06-02 | Schema migration and drift | Revision `0004` round-trips and metadata matches the database | Round-trip passed in the test suite; Alembic detected no new upgrade operations | PASS | From `backend`: `..\.venv\Scripts\python.exe -m alembic upgrade head` and `..\.venv\Scripts\python.exe -m alembic check` on disposable PostgreSQL | None |
| P06-03 | Live DeepSeek and hosted PostgreSQL | Verify external deployments separately | Neither service was contacted | NOT RUN | Local verification only | Verify during an authorized rollout |

## Prompt 07

| Test ID | Description | Expected result | Actual result | Status | Implementation / execution method | Follow-up action |
| --- | --- | --- | --- | --- | --- | --- |
| P07-01 | Policy lifecycle, versioning and backend regression | Create deterministic drafts; reject unauthorized operations and invalid transitions; preserve historical snapshots | 36 passed, including canonical conversion, explicit approval, replacement, revocation, expiry and owner isolation | PASS | From `backend`: `..\.venv\Scripts\python.exe -m pytest -q app\tests` with `PROXI_ENV=testing` and disposable loopback PostgreSQL 18.7 | None |
| P07-02 | Migration round-trip and schema drift | Revision `0005` applies and mappings match the schema | Round-trip passed in the suite; Alembic detected no new upgrade operations | PASS | From `backend`: `..\.venv\Scripts\python.exe -m alembic upgrade head` and `..\.venv\Scripts\python.exe -m alembic check` | None |
| P07-03 | Hosted rollout | Verify hosted migrations and endpoints | No hosted database accessed | NOT RUN | Local PostgreSQL only | Verify during an authorized rollout |

## Prompt 08

- **Backend regression:** `pytest -q` — 53 passed on disposable PostgreSQL 18.7. Includes policy conflicts, identity and access prerequisites, scope, approval holds, recorder failure, and session/policy revocation between authorization checks.
- **Schema:** Migration round-trip passed in the backend suite. `alembic upgrade head` and `alembic check` succeeded; no schema drift detected.
- **Scope:** Dispatch was tested with synchronous test adapters. No browser, MCP, hosted database, or production decision sink was exercised.

## Prompt 09

- **Backend regression:** 61 passed on disposable PostgreSQL 18.7 (from `backend`: `..\.venv\Scripts\python.exe -m pytest -q app\tests --tb=short`). Covers no dispatch before review, exact retry, concurrent claims and replay, rejection, cancellation, expiry, hard denial, removed policy gate, and revocation before and after a claim.
- **Schema:** Migration round-trip passed in the suite. `alembic upgrade head` and `alembic check` succeeded with revision `0006`; no new upgrade operations detected.
- **Scope:** Tests used synchronous test adapters and the local owner bearer. No hosted database or production executor was tested.

## Prompt 10

- **Backend regression:** `pytest -xq` — 73 passed on disposable PostgreSQL 18.7. Coverage includes repeat escalation, evidence linkage, score limits and band boundaries, intent and sequence checks, approval retry deduplication, hard-deny precedence, restricted dispatch, and recovery.
- **Schema:** Migration round-trip passed in the suite. `alembic upgrade head` and `alembic check` succeeded with revision `0007`; no schema drift detected.
- **Scope:** Tests used synchronous test adapters and the local owner bearer. No hosted database or production executor was tested.

## Prompt 11

- **Backend regression:** From the repository root, `.\.venv\Scripts\python.exe -m pytest -xq --tb=short` — 75 passed on disposable PostgreSQL 18.7. Covers audit persistence and rollback, classification, owner isolation, filters, request correlation, credential redaction, and application-level append-only history. Earlier runs exposed invalid fixture references and a missing expected trust update; both test issues were corrected.
- **Schema:** Revision `0008` round-tripped in the suite. From `backend`, `..\.venv\Scripts\python.exe -m alembic upgrade head` and `..\.venv\Scripts\python.exe -m alembic check` passed with no new upgrade operations detected. Both runs used `PROXI_ENV=testing` and a disposable loopback DSN.
- **Not run:** Hosted rollout and production execution adapter tests; validation used local PostgreSQL and test adapters. SQLite is not a supported backend; its integrity limits are documented.

## Prompt 12

- **Focused browser tests:** From `backend`, `..\.venv\Scripts\python.exe -m pytest app\tests\test_database.py -k browser -q` — 2 passed, 51 deselected in 7.88 s. Covers navigation, approvals and single-use retry, prohibited purchase and disclosure, denylist precedence, missing capability, cross-agent binding, session revocation, sanitized execution failure, and correlated audit events. The loopback fixture confirms no redirect or subresource requests.
- **Backend regression:** From `backend`, `..\.venv\Scripts\python.exe -m pytest -q app\tests --tb=short` — 77 passed in 44.26 s using Chromium and disposable PostgreSQL 17.9. The run used `PROXI_ENV=testing`, a loopback `PROXI_TEST_DATABASE_URL`, and the workspace `PLAYWRIGHT_BROWSERS_PATH`. PostgreSQL was stopped and its temporary directory removed.
- **Editor diagnostics:** No errors reported for the eight changed Python files.
- **Not run:** Live travel sites, hosted rollout, and browser UI. No migrations or Chrome extension were introduced.

## Prompt 13

- **Focused integration tests:** From `backend`, `..\.venv\Scripts\python.exe -m pytest app\tests\test_database.py -k controlled_tool_gateway -q` — 8 passed, 53 deselected in 11.58 s using MCP SDK 1.30.0 and disposable loopback PostgreSQL. Covers authorized MCP and local lookups, explicit denial, scope enforcement, missing capability, expired and revoked sessions, wrong bearer binding, enable/disable, exact single-use approval, audit correlation, and a sanitized MCP failure.
- **Backend regression:** From `backend`, `..\.venv\Scripts\python.exe -m pytest app\tests -q --tb=short` — 85 passed in 50.06 s with `PROXI_ENV=testing`, disposable loopback PostgreSQL 19 beta 20, and a temporary Playwright Chromium cache. The first run without Chromium passed 83 tests and failed the two browser tests; both passed after installing Chromium. The disposable cluster was stopped and its files and Chromium cache removed.
- **Editor diagnostics and dependencies:** No errors reported for the eight changed Python files; `pip check` passed.
- **Not run:** Hosted rollout or third-party MCP servers; both are outside this prompt's scope.

## Prompt 14

- **Frontend PASS:** From `frontend`, `npm.cmd run build`, then `$env:PROXI_TEST_BROWSER_CHANNEL='msedge'; npm.cmd test`. Build and TypeScript passed. The smoke test uses a built Next server and dedicated loopback API fixture. It covers all main screens, guest access, invalid sign-in, HttpOnly cookie issuance, audit query forwarding, fresh overview reads, confirmation cancellation, backend rejection errors, successful approval and refreshed state, and no dispatch request.
- **Native approval form:** A synthetic multipart POST reached the fixture but timed out reading the response. Operations that require confirmation now intentionally require hydrated JavaScript; the real browser path passed, including cancellation. Native sign-in still passed.
- **Focused backend:** From `backend`, `..\.venv\Scripts\python.exe -m pytest -q app\tests -k 'dashboard or approval'` with `PROXI_ENV=testing` and other inherited `PROXI_*` variables cleared: 2 passed, 13 skipped, 72 deselected.
- **Earlier backend regression:** `..\.venv\Scripts\python.exe -m pytest -q app\tests` in isolated testing mode before adding persisted dashboard coverage: 34 passed, 51 skipped, 1 failed (`test_browser_renderer_is_offline_and_does_not_follow_redirects`, `BrowserExecutionError`). Cause not established during this prompt.
- **Focused PostgreSQL rerun PASS:** From `backend`, `..\.venv\Scripts\python.exe -m pytest -q --tb=short app\tests -k 'dashboard or approval or browser_renderer_is_offline'` — 16 passed, 71 deselected in 13.84 s against disposable loopback PostgreSQL 17. Includes dashboard session revocation, browser flight demo approval, and offline browser renderer coverage. No project `.env`, shared database, or hosted service was used.
- **Live-stack manual PASS (2026-11-25, user-confirmed):** The Next.js dashboard showed an active session after creation and reload. A revoked session still showed **Revoked** after reload. A backend-seeded pending approval moved to **History** as **Approved** after review and reload, with a review timestamp and no consumed timestamp. These checks used local FastAPI and disposable PostgreSQL; they were not an exhaustive live-stack retest of every screen.

## Prompt 15

- **Targeted backend run:** From `backend`, `..\.venv\Scripts\python.exe -m pytest -q app\tests\test_browser_experience.py app\tests\test_database.py app\tests\test_app.py` with `PROXI_ENV=testing` and no test DSN: **21 passed, 52 skipped**.
- **Console PASS:** Bundled Chromium opened the offline console against a fixture backend, submitted bound action payloads, displayed a hold and pending approval, retried the exact request, rendered allowed content as untrusted text, and displayed blocks, revocation, expiry, and disconnect. The Stop button closed the page and the launcher cleaned up the context.
- **Companion PASS:** Bundled Chromium loaded the unpacked MV3 extension in a temporary profile. The actual popup and worker reached a loopback FastAPI fixture using a minted token. Wrong origin, malformed body, owner-token reuse, pairing rotation, and backend disconnect were checked. The fixture stubbed persisted event reads; branded Chrome manual installation was not run.
- **Manual Google Chrome PASS (2026-11-25, user-confirmed):** The unpacked PROXI Companion popup opened, paired with the local backend, and displayed the supported operations. This confirms installation and pairing, not dispatch or event delivery.
- **PostgreSQL NOT RUN:** No disposable test DSN. The existing flight demo now checks bound workspace status and projected pending approvals and events, but those database-backed assertions were not executed in this run.

## Prompt 16

- **Backend PASS (partial):** From `backend`, `..\.venv\Scripts\python.exe -m pytest -q -rs --durations=8 app\tests` with inherited `PROXI_*` cleared and `PROXI_ENV=testing`: 37 passed, 52 skipped, 0 failed in 30.72 s. Chromium console, unpacked companion, and offline renderer passed; so did JWT expiry/signature and malformed provider output checks.
- **PostgreSQL NOT RUN:** No disposable test DSN; the Docker engine was unreachable. Migration, persisted browser workspace, identity/authorization, approval concurrency, trust, audit, and MCP tests skipped. No hosted database or project credentials were used.
- **Frontend PASS:** In `frontend`, `npm.cmd run build` and `npm.cmd test` with Node 24.11.1. Production build and TypeScript passed; one built Next server browser scenario passed against a loopback fixture API (2.82 s test, 3.25 s runner).
- **Liveness PASS (3/3):** Timed from Uvicorn process launch (factory mode, unique loopback port, testing mode without DSN) to first successful `GET /api/v1/health`, polling at 25 ms intervals between failed attempts: 2,366 ms, 2,030 ms, 2,030 ms. These are not database-readiness checks.
- **Not measured:** Per-operation latency, approval duration, revocation propagation, runtime error rate, and instrumented code coverage. No live DeepSeek call or integrated operator walkthrough. See the [acceptance matrix](../docs/INTEGRATION_VALIDATION.md#functional-acceptance-matrix).

## Experience follow-up — ordinary Chrome tabs

- `node --test chrome-extension\monitoring.test.mjs`: 2 passed using mocked Chrome APIs. Covers opt-in, tab isolation, origin-only records, exit, stop, and tab closure.
- Existing browser experience tests: 1 passed, 1 skipped because loopback port 8000 was occupied. Real Chrome toolbar opt-in was not exercised; follow the [manual steps](../docs/DEVELOPMENT.md#proxi-browser-and-chrome-companion).

## Entry template

| Test ID | Description | Expected result | Actual result | Status | Implementation / execution method | Follow-up action |
| --- | --- | --- | --- | --- | --- | --- |
| PNN-XX | Check and scope | Observable criterion | Observed output or reason not run | PASS / FAIL / NOT RUN | Command or manual method and environment | Next action or none |
