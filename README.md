<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="PROXI_logo_final/svg/proxi-logo-with-words-white-transparent.svg">
  <source media="(prefers-color-scheme: light)" srcset="PROXI_logo_final/svg/proxi-logo-with-words-black-transparent.svg">
  <img alt="PROXI" src="PROXI_logo_final/svg/proxi-logo-with-words-black-transparent.svg" width="220">
</picture>

### Personal AI Security & Authority Infrastructure

Decide what your AI agents may do, review what they ask for, and keep an audit trail of what happened.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Status](https://img.shields.io/badge/status-MVP%20%7C%20local%20only-orange.svg)](docs/INTEGRATION_VALIDATION.md)
[![Python](https://img.shields.io/badge/python-3.12-3776AB?logo=python&logoColor=white)](backend/requirements.txt)
[![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Node.js](https://img.shields.io/badge/node-%E2%89%A5%2022-339933?logo=nodedotjs&logoColor=white)](frontend/package.json)
[![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)](docs/DATABASE.md)
[![Playwright](https://img.shields.io/badge/Playwright-2EAD33?logo=playwright&logoColor=white)](https://playwright.dev/)
[![MCP](https://img.shields.io/badge/MCP-enabled-black.svg)](https://modelcontextprotocol.io/)
[![Security](https://img.shields.io/badge/security-fail--closed-critical.svg)](docs/SECURITY.md)

[Quick start](#quick-start) ·
[How it works](#how-it-works) ·
[Architecture](#architecture) ·
[Documentation](#documentation) ·
[Security](#security-and-limitations)

</div>

---

## Overview

AI agents can browse, call tools, and act on your behalf, but they should not hold unlimited authority. **PROXI** is a local enforcement service and owner dashboard that sits between an agent and the actions it wants to take.

Every request passes through the same pipeline. PROXI verifies the agent's identity and session, checks the exact action and resource against the owner's policy, and returns one of three decisions:

| Decision | Meaning |
| --- | --- |
| **ALLOW** | The request is within scope and may be executed. |
| **HOLD** | Nothing has executed. The owner must review and approve the request. |
| **BLOCK** | The request is denied. Trust scores and approvals cannot override a hard deny. |

> [!IMPORTANT]
> PROXI only governs actions routed through it. It does not constrain agents or tools that bypass the gateway. It is not a production security certification. See [Security and limitations](#security-and-limitations).

## Features

- **Agent identity and sessions**: register agents, issue short-lived signed credentials (JWT), and revoke access at any time.
- **Deterministic policy engine**: versioned, immutable policy revisions evaluated per action and resource.
- **Human-in-the-loop approvals**: held actions are reviewed in the dashboard and re-evaluated before dispatch.
- **Advisory intent proposals**: DeepSeek turns a plain-language task into a structured proposal that a human reviews. The model never grants authority.
- **Dynamic trust and behaviour analysis**: advisory signals and configurable restrictions; trust is never a substitute for permission.
- **Controlled integrations**: a Playwright browser, a read-only MCP catalog tool, and a local-agent adapter share one enforcement path.
- **Audit and security monitoring**: correlated, append-only decision and execution records, scoped to the owner.
- **Owner dashboard**: a terminal-style Next.js console for agents, policies, approvals, monitoring, trust, audit, and integrations.
- **Chrome companion**: an optional, read-only extension that shows tab status. It displays state and does not enforce.

## How it works

```mermaid
flowchart LR
    Agent[AI agent] --> Adapters[Browser / MCP / local adapters]
    Adapters --> Pipeline

    subgraph Pipeline[PROXI enforcement pipeline]
        direction TB
        Identity[Identity, session, and scope] --> Policy[Deterministic policy]
        Policy --> Decision{Decision}
        Decision -->|ALLOW| Revalidate[Revalidate, then execute]
        Decision -->|HOLD| Approval[Owner approval]
        Decision -->|BLOCK| Denied[Denied]
        Approval -->|Retry request| Revalidate
    end

    Revalidate --> Audit[(Audit log)]
    Approval --> Audit
    Denied --> Audit
    Owner[Owner dashboard] --> Approval
    Owner --> Audit
```

1. An agent request enters through a browser, MCP, or local-agent adapter.
2. PROXI validates identity, session, credentials, and capability scope. Web content and agent instructions are treated as untrusted.
3. The policy engine returns `ALLOW`, `HOLD`, or `BLOCK`.
4. Held actions wait for the owner. Approval changes stored state only; a later agent request is re-evaluated before it can run.
5. PROXI records decisions and outcomes without storing credentials or sensitive input.

### Demo scenario: flight booking

The controlled demo lets an agent navigate to a sample flight page. The read is held for approval, the owner approves it, the agent retries, and two synthetic fares are displayed. A scripted purchase attempt is blocked, and revoking the session stops further access. The mock page's instructions and the purchase request are simulated. See the [demonstration runbook](docs/DEVELOPMENT.md#prompt-16-demonstration).

## Architecture

| Layer | Responsibility | Location |
| --- | --- | --- |
| Experience | Owner dashboard, browser console, Chrome companion | [`frontend/`](frontend), [`chrome-extension/`](chrome-extension) |
| Integration | Translate browser, MCP, and local requests | [`backend/app/integrations/`](backend/app/integrations) |
| Identity & Authorization | Identity, sessions, credentials, capabilities | `backend/app/core/` |
| Intelligence & Trust | Intent interpretation, behaviour, trust (advisory) | `backend/app/core/` |
| Policy & Enforcement | Policy, authorization, approvals, enforcement | `backend/app/core/`, `backend/app/svcs/` |
| Data & Audit | Persistence, events, credentials, LLM adapter | [`backend/app/infra/`](backend/app/infra) |

The backend is a single FastAPI deployment with hexagonal boundaries: inbound adapters call services, services orchestrate the core domain, and infrastructure implements outbound ports. See [ARCHITECTURE.md](docs/ARCHITECTURE.md).

### Tech stack

| Area | Technology |
| --- | --- |
| Backend | Python 3.12, FastAPI, Pydantic, SQLAlchemy 2, Alembic, PyJWT, Uvicorn |
| Database | PostgreSQL (hosted on Supabase, private `proxi` schema) |
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, shadcn/ui |
| Integrations | Playwright, Model Context Protocol SDK, Chrome extension |
| Intent provider | DeepSeek (optional, advisory only) |

## Quick start

**Prerequisites:** Python 3.12, Node.js 22+, and a PostgreSQL database. Run each server in its own PowerShell terminal from the repository root.

### 1. Configure

```powershell
Copy-Item -LiteralPath .env.example -Destination .env
```

Set `PROXI_DATABASE_URL` and the other required values in `.env`. Never commit credentials. See [DATABASE.md](docs/DATABASE.md#configuration-and-migrations) for setup and migrations.

### 2. Backend

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r .\backend\requirements-test.txt
Set-Location .\backend
..\.venv\Scripts\python.exe -m uvicorn app.main:create_app --factory --host 127.0.0.1 --port 8000 --reload
```

Verify it is running at `http://127.0.0.1:8000/api/v1/health`.

### 3. Dashboard

```powershell
Set-Location .\frontend
npm.cmd ci
npm.cmd run dev
```

Open `http://127.0.0.1:3000` and sign in with the local development owner token.

### Tests

```powershell
Set-Location .\backend
$env:PROXI_ENV = 'testing'
$env:PROXI_TEST_DATABASE_URL = 'postgresql+psycopg://USER:ENCODED_PASSWORD@127.0.0.1:PORT/postgres'
..\.venv\Scripts\python.exe -m pytest app\tests
```

Integration tests need a disposable local PostgreSQL instance. Without `PROXI_TEST_DATABASE_URL`, they are skipped. Do not point tests at a hosted database. For the frontend, run `npm.cmd run typecheck` and `npm.cmd test` from `frontend/`.

## Repository layout

```text
proxi/
├── backend/            FastAPI service, domain core, migrations, tests
├── frontend/           Next.js owner dashboard
├── chrome-extension/   Read-only Chrome companion
├── docs/               Architecture, API, database, security, UI guides
├── logbook/            Session handoff notes and test logs
└── PROXI_logo_final/   Brand assets
```

## Documentation

| Topic | Link |
| --- | --- |
| Local development and demos | [DEVELOPMENT.md](docs/DEVELOPMENT.md) |
| Architecture | [ARCHITECTURE.md](docs/ARCHITECTURE.md) |
| HTTP API | [API.md](docs/API.md) |
| Database and migrations | [DATABASE.md](docs/DATABASE.md) |
| Security boundaries | [SECURITY.md](docs/SECURITY.md) |
| Integration validation report | [INTEGRATION_VALIDATION.md](docs/INTEGRATION_VALIDATION.md) |
| UI guidelines | [UI_GUIDELINES.md](docs/frontend/UI_GUIDELINES.md) |
| Current status | [CURRENT_STATUS.md](logbook/CURRENT_STATUS.md) |

Start each development session with the [mandatory handoff workflow](docs/DEVELOPMENT.md#session-workflow).

## Security and limitations

- **Status:** MVP acceptance is not met. The validation run could not execute every PostgreSQL-backed scenario. See the [integration validation report](docs/INTEGRATION_VALIDATION.md).
- **Scope:** PROXI protects only traffic that passes through it. Direct website or tool access is outside the boundary.
- **Authentication:** Loopback owner authentication is for local development, not production sign-in.
- **Browser egress:** Allowlist only trusted, read-only endpoints and enforce deployment egress controls.
- **Audit:** Records are append-only at the application layer. Privileged database access can alter them, and there is no independent tamper evidence.
- **AI output:** Intent proposals are advisory. Schema validation does not guarantee a proposal matches the user's intent.

Report vulnerabilities privately to the repository owner rather than opening a public issue. See [SECURITY.md](docs/SECURITY.md) for the threat model.

## Contributing

Issues and specifications live in [GitHub Issues](https://github.com/Suanloh/proxi/issues). Read [AGENTS.md](AGENTS.md) and the [development guide](docs/DEVELOPMENT.md) before making changes, keep the layer boundaries described above, and never add an alternate authorization path.

## License

Released under the [MIT License](LICENSE). Copyright (c) 2026 PROXI contributors.
