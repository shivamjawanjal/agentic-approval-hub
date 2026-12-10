# API Specification — Agentic Approval Hub

Base URL: `http://localhost:4000` (dev proxy: `http://localhost:5173`). All responses are JSON.

## Authentication

| Scope | Mechanism |
| --- | --- |
| Agent ingest / completion | `X-Agent-Id` + `X-Agent-Signature: sha256=<hex HMAC of the exact raw body>` |
| Admin endpoints (`/api/agents`) | `X-Admin-Key: <ADMIN_API_KEY>` |
| Console endpoints (read, decide, summarise, audit, metrics) | `X-Web-Key: <WEB_API_KEY>` (admin key also accepted) |
| Telegram webhook | `X-Telegram-Bot-Api-Secret-Token: <TELEGRAM_WEBHOOK_SECRET>` |

If the corresponding key is not configured, that scope runs in open local-demo mode. Keys are compared with a
timing-safe equality check.

## Error envelope

```json
{ "error": { "code": "TASK_ALREADY_DECIDED", "message": "Task … is already approved", "details": {} } }
```

| Status | Codes |
| --- | --- |
| 400 | `VALIDATION_ERROR` |
| 401 | `UNAUTHORIZED` |
| 404 | `NOT_FOUND` |
| 409 | `TASK_ALREADY_DECIDED`, `INVALID_TRANSITION`, `TASK_NOT_COMPLETABLE`, `AGENT_EXISTS` |
| 422 | `TASK_NOT_APPROVED` |
| 500 | `AUDIT_LOG_READ_ONLY`, `INTERNAL_ERROR` |

## Task object

```json
{
  "id": "7f0d…",
  "agentId": "0c2a…",
  "agentName": "OpenCode-Dell",
  "externalTaskId": "agent-1733820000000",
  "title": "Purge stale caches and reload environment",
  "actionType": "shell_cmd",
  "rawPayload": { "command": "rm -rf ./tmp/cache .env.local" },
  "aiSummary": "Shell command: …\nRisk high: destructive delete (rm -rf); touches .env secrets.\nRecommend rejecting …",
  "affectedFiles": [],
  "riskLevel": "high",
  "riskReasons": ["destructive delete (rm -rf)", "touches .env secrets"],
  "summaryEngine": "gemini",
  "status": "pending",
  "decidedBy": null,
  "decisionNote": null,
  "createdAt": "2026-12-10T08:20:00.000Z",
  "decidedAt": null,
  "completedAt": null
}
```

---

## 1. `POST /api/agents` — register an agent

Admin. Returns the credentials **once**.

```json
{ "name": "OpenCode-Dell", "webhook_secret": "optional-fixed-secret-min-16-chars" }
```

`201`

```json
{
  "data": {
    "agent": { "id": "…", "name": "OpenCode-Dell", "isActive": true, "createdAt": "…" },
    "apiKey": "ah_live_…",
    "webhookSecret": "…"
  }
}
```

Errors: `400` invalid name/secret, `409 AGENT_EXISTS`, `401` bad admin key, `500` internal.

`GET /api/agents` (admin) lists registered agents without secrets.

## 2. `POST /api/webhooks/agent-event` — ingest a pending action

**Signed.** Headers: `content-type: application/json`, `x-agent-id`, `x-agent-signature`.

Body:

| Field | Type | Rules |
| --- | --- | --- |
| `external_task_id` | string | required, ≤ 200 chars, unique per agent (idempotency key) |
| `title` | string | required, ≤ 300 chars |
| `action_type` | enum | required: `shell_cmd` \| `file_edit` \| `git_push` \| `api_call` |
| `raw_payload` | object \| string | required, non-empty; keys `diff`, `command`, `logs`, `files`, `file` are understood |
| `metadata` | object | optional free-form context (host, IDE, scenario) |

`201` → `{ "data": Task, "duplicate": false }` — task summarised and notified.

`200` → `{ "data": Task, "duplicate": true }` when `external_task_id` was already ingested.

Side effects: `CREATED`, `SUMMARIZED`, optional `NOTIFIED` audit entries; optional Telegram message with inline
keyboard.

Errors: `401` (missing/bad signature, unknown/inactive agent), `400` (schema, payload too large > 200 000 chars).

```bash
BODY='{"external_task_id":"demo-1","title":"Clean cache","action_type":"shell_cmd","raw_payload":{"command":"rm -rf ./dist"}}'
SIG=$(printf '%s' "$BODY" | openssl dgst -sha256 -hmac "$WEBHOOK_SECRET" -hex | sed 's/^.* //')

curl -X POST http://localhost:4000/api/webhooks/agent-event \
  -H "content-type: application/json" \
  -H "x-agent-id: $AGENT_ID" \
  -H "x-agent-signature: sha256=$SIG" \
  -d "$BODY"
```

## 3. `GET /api/tasks` — list with filters and pagination

Query: `status` (`pending|approved|rejected|completed|expired`), `risk` (`low|medium|high`), `search`
(title / external id substring), `agent_id`, `action_type`, `page` (default 1), `limit` (default 20, max 100).
Sorted newest first.

```json
{
  "data": [ Task ],
  "pagination": { "page": 2, "limit": 5, "total": 12, "totalPages": 3, "hasNext": true, "hasPrev": true }
}
```

Errors: `400` invalid filter value.

## 4. `GET /api/tasks/:id` — full task + deliveries

```json
{ "data": Task, "deliveries": [ { "id": 1, "channel": "telegram", "deliveryStatus": "sent", "messageId": "42", … } ] }
```

Errors: `404 NOT_FOUND`.

## 5. `POST /api/tasks/:id/decision` — approve or reject

Console or Telegram. Body:

```json
{ "decision": "approved", "note": "verified rollback plan", "channel": "web", "actor": "web-console" }
```

`decision` accepts `approved|rejected` (aliases `approve|reject`). `channel` is normalised to `web` unless
`telegram`.

`200` → `{ "data": Task }` with `status`, `decidedBy`, `decidedAt`, and a new `APPROVED`/`REJECTED` audit entry.

Errors: `400` invalid decision, `404` unknown task, `409 TASK_ALREADY_DECIDED` / `INVALID_TRANSITION`.

## 6. `POST /api/tasks/:id/summarize` — (re)generate AI summary

Empty body. Runs Gemini (or fallback), overwrites summary + risk, appends `SUMMARIZED`.

`200` → `{ "data": Task, "engine": "gemini" | "fallback" }`

Errors: `404`, `401` when a web key is configured.

## 7. `POST /api/tasks/:id/complete` — agent callback

**Signed** (agent HMAC) or admin key. Empty JSON body.

`200` → `{ "data": Task }` with `status: "completed"`, `completedAt`, `COMPLETED` audit entry.

Errors: `422 TASK_NOT_APPROVED` while pending, `409 TASK_NOT_COMPLETABLE` for rejected/expired/completed,
`404`, `401`.

```bash
BODY='{}'
SIG=$(printf '%s' "$BODY" | openssl dgst -sha256 -hmac "$WEBHOOK_SECRET" -hex | sed 's/^.* //')
curl -X POST "http://localhost:4000/api/tasks/$TASK_ID/complete" \
  -H "content-type: application/json" \
  -H "x-agent-id: $AGENT_ID" -H "x-agent-signature: sha256=$SIG" -d "$BODY"
```

## 8. `POST /api/webhooks/telegram` — Telegram updates

Secret header required when `TELEGRAM_WEBHOOK_SECRET` is set. Handles `callback_query` with
`data = decision:approve:<taskId>` or `decision:reject:<taskId>`. Acknowledges immediately, then routes the
decision through the same state machine, answers the callback, and edits the message to show the verdict.
Always returns `{ "ok": true }`; failures are surfaced via `answerCallbackQuery` text.

## 9. `GET /api/audit-logs` — immutable ledger

Query: `task_id`, `event_type` (`CREATED|SUMMARIZED|NOTIFIED|APPROVED|REJECTED|COMPLETED|EXPIRED|AGENT_REGISTERED`),
`page`, `limit` (default 25, max 100). Ascending by id.

```json
{
  "data": [
    {
      "id": 1,
      "taskId": null,
      "eventType": "AGENT_REGISTERED",
      "actor": "admin:web",
      "metadata": { "agentId": "…", "name": "OpenCode-Dell" },
      "prevHash": null,
      "entryHash": "9c1f…",
      "timestamp": "2026-12-10T08:19:00.000Z"
    }
  ],
  "pagination": { "page": 1, "limit": 25, "total": 13, "totalPages": 1, "hasNext": false, "hasPrev": false },
  "chain": { "valid": true, "checked": 13, "head": "9c1f…" }
}
```

`chain.valid: false` includes `brokenAtId`. Updates and deletes are impossible (repository guard + SQL triggers).

## 10. `GET /api/metrics` — execution analytics

```json
{
  "data": {
    "generatedAt": "…",
    "totals": { "tasks": 4, "pending": 1, "approved": 1, "rejected": 1, "completed": 1, "expired": 0 },
    "rates": { "approvalRate": 66.7, "rejectionRate": 33.3, "decidedTotal": 3 },
    "latency": { "avgApprovalSeconds": 0, "medianApprovalSeconds": 0, "oldestPendingSeconds": 320 },
    "risk": { "low": 1, "medium": 1, "high": 2, "unclassified": 0, "highRiskBlocked": 1 },
    "channels": { "web": 2, "telegram": 1 },
    "notifications": { "sent": 1, "failed": 0, "skipped": 2 }
  }
}
```

## 11. `GET /api/health`

`{ "data": { "status": "ok", "uptimeSeconds": 42, "gemini": false, "telegram": false, "now": "…" } }`

---

## Status codes at a glance

| Endpoint | Success | Notable failures |
| --- | --- | --- |
| `POST /webhooks/agent-event` | 201 / 200 duplicate | 400, 401 |
| `GET /tasks` | 200 | 400 |
| `GET /tasks/:id` | 200 | 404 |
| `POST /tasks/:id/decision` | 200 | 400, 404, 409 |
| `POST /tasks/:id/summarize` | 200 | 404 |
| `POST /tasks/:id/complete` | 200 | 401, 404, 409, 422 |
| `GET /audit-logs` | 200 | 400 |
| `GET /metrics` | 200 | 401 (when keyed) |
