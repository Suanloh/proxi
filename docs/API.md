# HTTP API

`GET /api/v1/health` returns HTTP 200 with `{"status":"ok"}`. This is liveness only: no database or external service is checked. Interactive OpenAPI documentation is at `/docs` on the backend.

Error responses use `{"error":{"code":"…","message":"…"}}`: `http_error` for HTTP errors, `validation_error` for invalid requests (422), and `internal_error` for unexpected failures (500). Raw exception details are not returned.

## Agent sessions and access prerequisites

All paths below are relative to `/api/v1/agents/{agent_id}/sessions`. Management routes require the [local owner bearer](DEVELOPMENT.md#agent-identity-api-local-development-only); `access-check` requires a separate agent bearer JWT.

| Method and path | Request and result |
| --- | --- |
| `POST` (collection) | Optional `ttl_seconds` (1–3600, default 3600); returns `201` and the new session. |
| `GET /{session_id}` | Returns the owned session, including derived status and timestamps. |
| `POST /{session_id}/revoke` | Revokes the session; returns `200` with the session. |
| `POST /{session_id}/credentials` | Returns `201` with `id`, `token`, and `expires_at`; the token is only returned on issuance, with `Cache-Control: no-store`. |
| `POST /{session_id}/credentials/{credential_id}/revoke` | Returns `204`. |
| `POST /{session_id}/capabilities` | Takes `task_id`, `action`, `resource`, and optional `ttl_seconds` (1–3600, default 300); returns `201` with the grant. |
| `POST /{session_id}/capabilities/{capability_id}/revoke` | Returns `204`. |
| `POST /{session_id}/access-check` | Takes `task_id`, `action`, `resource`, and `capability_id`; returns `204` only when all prerequisites pass. |

A grant covers one exact action/resource pair on one existing pending task owned by the agent. Intent submission can create a task, but does not create a grant. The grant and credential cannot outlive their session; credentials last at most five minutes. Revocation is idempotent.

A successful access check is **not** policy authorization or execution. A check returns `401` for missing/invalid credentials or an inactive agent or session, and `403` if the capability is missing, expired, revoked, or out of scope. Management returns `404` for unknown or mismatched resource IDs, `409` when provisioning requires an active agent or session, and `403` for a disabled owner or non-pending task. Access is unavailable (`503`) without the configured database and signing key.

## Intent proposals

Both routes require the [local owner bearer](DEVELOPMENT.md#agent-identity-api-local-development-only) and are under `/api/v1/agents/{agent_id}/intent-interpretations`.

- `POST` requires an active owned agent and a JSON body with `task` (1–4000 characters) and `share_with_deepseek: true`. Only submit non-sensitive task text. Consent allows the text to be sent to DeepSeek; it does not redact secrets or approve operations. Success returns `201` with `id`, `task_id`, `created_at`, `status: "proposed"`, `interpretation`, and `proposed_permissions`.
- `GET /{interpretation_id}` returns the stored proposal for review under its original agent. Unavailable proposals, including failed attempts, return `404`.

DeepSeek is the only wired intent provider; Gemini is not implemented. The dashboard can manage policy drafts from stored proposals, but task submission and proposal retrieval use these owner APIs. The proposal is advisory even when its schema is valid. It cannot itself create or alter policies, grant capabilities, authorize operations, or execute anything. The owner can use a stored proposal to create a draft through the policy API below. For example, a flight comparison proposal can suggest `browser.navigate` and `browser.read`, prohibit `payment.purchase` and personal-data disclosure, and flag `external_data_submission` for approval.

Missing provider configuration returns `503`, provider errors and invalid output return `502`, and timeouts return `504`. Each recorded failure has a local failure code and no proposal; it leaves existing authorization state unchanged. For `provider_error`, the backend logs the upstream HTTP status or HTTP client error type, without logging the key, task text, or provider response body. The backend uses `PROXI_DEEPSEEK_API_KEY`, `PROXI_DEEPSEEK_MODEL` (default `deepseek-flash`), and `PROXI_DEEPSEEK_TIMEOUT_SECONDS` (default `20`, maximum `120`).

## Policy management

These routes require the [local owner bearer](DEVELOPMENT.md#agent-identity-api-local-development-only) and are under `/api/v1/policies`. Agent credentials cannot manage policies.

| Route | Behavior |
| --- | --- |
| `POST /` | Accepts `agent_id` and `proposal_id` for a stored, validated proposal from the active owned agent. Returns `201` with a draft at version 1. |
| `GET /` | Lists the owner's managed policies. |
| `GET /{policy_id}` | Returns the policy's fixed owner, agent, task, and source proposal, with `latest` and `active_version`. |
| `GET /{policy_id}/versions` | Returns version snapshots in ascending order. |
| `POST /{policy_id}/versions` | Accepts `base_version` (the latest version number) and a complete `definition`. Returns `201` with a replacement draft. |
| `POST /{policy_id}/versions/{version}/submit` | Moves a draft to `pending_approval`. |
| `POST /{policy_id}/versions/{version}/approve` | Requires the JSON body `{"approve": true}`. Activates a pending version and atomically supersedes any prior active version. |
| `POST /{policy_id}/versions/{version}/revoke` | Revokes a draft, pending, or active version; does not reactivate an older version. |

A definition contains `allowed_actions`, `denied_actions`, `approval_required_actions`, `resource_scope`, `sensitive_resources`, and optional `conditions`. Conditions can specify `required_capability_ids`, timezone-aware `not_before` and `expires_at`, and `context_attributes` with string, integer or boolean values. The three action lists are disjoint. Revisions preserve prior definitions and allow at most one outstanding draft or pending version. An existing active version remains active until superseded or explicitly revoked.

Unknown or out-of-scope resources return `404`; invalid transitions, stale or unchanged revisions, and approval of an expired version return `409`; invalid request bodies return `422`. `active_version` is a lifecycle indicator, not a runtime authorization decision. Policy approval neither grants capabilities nor satisfies individual action approval requirements. The owner grants matching capabilities separately through the [access API](#agent-sessions-and-access-prerequisites).

## Authorization check

`POST /api/v1/authorization/check` requires an agent bearer JWT whose agent and session match the request. Send a JSON object with `request` and `capability_id`. The `request` contains `request_id`, `agent_id`, `session_id`, `action`, `resource`, `timestamp` (timezone-aware), `integration_type`, optional `params`, and optional `task_id`. Current capabilities require a pending task and bind to its exact action and resource, so omitting `task_id` or `capability_id` cannot authorize the request.

The endpoint returns HTTP `200` with `request_id`, `outcome` (`ALLOW`, `HOLD`, or `BLOCK`), `reason`, `failed_checks`, `matched_policy` (policy ID and version identifiers, when applicable), and `required_approval` for a hold. Missing, invalid, expired, or mismatched JWTs receive `401` before evaluation; the engine checks stored credential state again. The database and signing key must be configured. Responses with decisions are not cached. This endpoint does not accept trusted context, execute the action, or create an approval request. An `ALLOW` is not reusable execution authority. See [authorization and enforcement](SECURITY.md#authorization-and-enforcement).

## Controlled browser

`POST /api/v1/browser/actions` requires an agent JWT for the supplied `agent_id` and `session_id`. Submit `request_id`, `agent_id`, `session_id`, `task_id`, `capability_id` (UUIDs), `action`, `url` and a timezone-aware `timestamp`.

- `browser.navigate` fetches and renders the page, returning its URL and title. `browser.read` fetches it afresh and also returns bounded body text. Neither retains browser state. Other browser actions, including click, fill and download, cannot execute.
- Configure `PROXI_BROWSER_ALLOWED_PAGES` and `PROXI_BROWSER_DENIED_PAGES` as JSON arrays of exact URLs. The default empty allowlist blocks all pages and the denylist takes precedence. Use the same canonical URL in the capability, policy and request. URLs must use HTTPS with a DNS hostname (HTTP is also accepted on `127.0.0.1` for local demos) and cannot contain credentials, escaped characters, query strings or fragments.
- Responses include `decision`, `executed`, `approval_id` and `result`. `BLOCK` and `HOLD` have no page result. To continue a hold, the owner approves via the [approval API](#action-approvals), then the agent retries the same payload, including its request ID and timestamp. An adapter failure returns `502` without page/provider details.
- Decision and dispatch events are visible to the owner by `X-Correlation-ID` in [audit logs](#audit-and-security-monitoring). Page text is untrusted and is never treated as approval.

See the [local flight demo](DEVELOPMENT.md#controlled-browser-demo) and [security boundary](SECURITY.md#controlled-browser-boundary).

### Browser workspace and companion

- `GET /api/v1/browser/workspace/{agent_id}/{session_id}/{task_id}` requires a current agent JWT bound to a browser agent and session. The task must belong to the agent and be linked to that session by a browser capability. Returns the bound statuses, current task capabilities, pending task approvals, and up to 20 recent session browser events. This is a status read, not an authorization decision.
- `POST /api/v1/browser/companion/pairing` requires the local owner bearer, an empty JSON object, exact host `127.0.0.1:8000`, and no `Origin` or query parameters. Requires a configured Chrome extension ID. Returns a five-minute bearer and replaces any previous bearer in the backend process.
- `POST /api/v1/browser/companion/status` requires the companion bearer, the same host, origin `chrome-extension://<configured ID>`, an empty JSON object, and no query parameters. Returns adapter configuration, supported operations, and up to 20 scoped browser events without URLs, page content, or entity IDs. It cannot execute actions or review approvals.

See [local setup](DEVELOPMENT.md#proxi-browser-and-chrome-companion).

## Controlled MCP and local-agent tools

| `POST` route | Agent type | Policy and capability action |
| --- | --- | --- |
| `/api/v1/mcp/servers/catalog/tools/lookup` | `mcp` | `mcp.catalog.lookup` |
| `/api/v1/mcp/servers/flight-demo/tools/simulate-booking` | `mcp` | `mcp.flight.simulate_booking` |
| `/api/v1/local-agent/tools/catalog-lookup` | `local` | `local.catalog.lookup` |

These routes require an agent bearer credential bound to the supplied `agent_id` and `session_id`. The JSON body contains `request_id`, `agent_id`, `session_id` (UUIDs), a timezone-aware `timestamp`, and `resource`; `task_id` and `capability_id` are optional UUID fields in the schema. Supply the matching task and capability for the flight demo. Extra fields are rejected. The route fixes tool identity and exact resource: `catalog:proxi` for catalog tools, or `flight-demo:KUL-NRT:PX172:MYR1290` for the opt-in flight demo.

The response contains `decision`, `executed`, `approval_id`, and `result`. A block or hold does not execute the tool. An approval applies only to an exact retry under [the same rules as other actions](#action-approvals). The flight tool requires action approval even under an ordinary allow policy. Its result is `{"status":"simulated","flight":"PX 172","origin":"KUL","destination":"NRT","fare_myr":1290}`. The catalog result is `{"entry":"proxi","category":"demo"}`. An adapter failure returns a generic `502`; upstream error text is not returned.

These are PROXI HTTP routes, not a generic MCP protocol endpoint. Tool registration, enablement, disablement, and inspection are trusted backend operations, not agent-facing APIs.

## Action approvals

The enforcement controller persists a `HOLD` and returns an approval ID equal to the action's request UUID. The authorization check does not create holds. These endpoints require the local owner bearer, not an agent JWT, and only expose the owner's approvals.

| Method and path | Behavior |
| --- | --- |
| `GET /api/v1/approvals` | List pending requests, newest first. Use `history=true` for non-pending requests. `limit` defaults to 50 (max 100); `offset` defaults to 0. |
| `GET /api/v1/approvals/{approval_id}` | Return the action snapshot, hold reason, policy version IDs, expiry, reviewer and decision time, and claim time if consumed. |
| `POST /api/v1/approvals/{approval_id}/approve` | Approve a pending request. Does not execute it. |
| `POST /api/v1/approvals/{approval_id}/reject` | Reject a pending request. |
| `POST /api/v1/approvals/{approval_id}/cancel` | Cancel a pending request. |

A request starts `PENDING` and can become `APPROVED`, `REJECTED`, or `CANCELLED`. Unconsumed pending and approved requests become `EXPIRED` after five minutes; the original review is still visible in history. Repeating the same current decision returns it unchanged; conflicting or expired reviews return `409`. Unknown or out-of-scope IDs return `404`. To execute after approval, resubmit the exact action through the enforcement controller. The claim timestamp records use of the approval, not execution success.

## Trust review

`POST /api/v1/agents/{agent_id}/trust/review` requires the local owner bearer and has no request body. After the configured cooldown, an active owner can move an active owned agent up one band: suspended to restricted, or restricted to enhanced monitoring. The endpoint returns `204` without a body, `403` for an inactive owner, `404` for an unknown or unowned agent, and `409` for an inactive agent, ineligible band, or unelapsed cooldown. It cannot reactivate an agent, grant capabilities, change policy, or satisfy action approval.

The authorization check can return `BLOCK` with `reason: "trust_restricted"` for an otherwise eligible request. The enforcement controller can also apply behavior signals during final revalidation, so a preview `ALLOW` is not a dispatch guarantee.

## Audit and security monitoring

- `GET /api/v1/audit-logs` lists structured operation records.
- `GET /api/v1/security-events` lists classified security events. Each includes `audit_event_id` linking to its source operation.

Both routes require the configured owner bearer and an active stored owner. Results include only that owner's structured events; anonymous and legacy unscoped records are not exposed. Responses are `Cache-Control: no-store`. There are no write routes.

Filters combine with AND: `since` (inclusive) and `until` (exclusive) accept timezone-aware timestamps; `agent_id`, `event_type`, `action`, `decision` (`ALLOW`, `HOLD`, `BLOCK`), `severity`, and `correlation_id` are exact matches. Results are newest first, with `limit` (1–100, default 50) and `offset` (0–10000, default 0).

Use the server-generated `X-Correlation-ID` response header to find rows from a request. It is independent of the action's `request_id`; inbound correlation headers are ignored. A successful access prerequisite check is recorded separately from an authorization allowance or actual dispatch.

## Dashboard reads

These `GET` routes require the configured development owner bearer and an active stored owner. Successful responses have `Cache-Control: no-store`. Agent detail returns `404` for a missing or foreign agent.

| Endpoint | Response |
| --- | --- |
| `/api/v1/dashboard/overview` | Owner's active session and pending approval counts. The dashboard combines these with the existing agent, monitoring, trust, and integration reads. |
| `/api/v1/dashboard/agents/{agent_id}` | Sessions (without credentials), task and capability references, trust score and history, and current trust restrictions. |
| `/api/v1/dashboard/trust` | Per-agent trust score, band, and active session count. `score_persisted` distinguishes persisted scores from the configured initial score. |
| `/api/v1/dashboard/integrations` | Browser, MCP, and local-agent adapter configuration/registry status and supported operations. `connection_status` is `unknown`: no adapter is invoked or probed. |

The dashboard writes through the existing owner endpoints. An approval records an owner decision; only the backend enforcement path can revalidate and dispatch a later retry.
