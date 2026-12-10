# Architecture — Agentic Approval Hub

## 1. Goal

Give a local autonomous coding agent a **blocking permission gate**: the agent describes the action it is about to
take, a human approves or rejects it from a phone or web console, and every step is recorded in tamper-evident
form. The hub optimises for three properties:

1. **No unreviewed execution** — the agent waits; nothing runs until a decision exists.
2. **Fast, informed decisions** — a three-line AI brief and risk score, not a 500-line raw diff.
3. **Provable history** — an append-only, hash-chained audit ledger.

Non-goals: multi-tenant auth, orchestrating agent workloads, running the approved command itself.

## 2. Runtime shape

```
┌──────────────── frontend/ (React SPA) ────────────────┐
│ Dashboard · Task detail (diff/AI brief/timeline) · Audit │
└───────────────────────┬───────────────────────────────┘
                        │ /api (fetch, x-web-key)
┌───────────────────────▼───────────────────────────────┐
│ backend/ Express app (app.js)                          │
│                                                        │
│  1_auth_webhook   2_task_state   3_ai_summarizer       │
│  4_notifier       5_audit_metrics                      │
│                                                        │
│  db/ repositories (SQLite)   context.js (DI root)      │
└───────┬───────────────────────────────┬────────────────┘
        │                               │
   Gemini REST                     Telegram Bot API
   (optional)                      (optional)
```

`createApp(context)` receives every dependency through `context.js`. Tests build the same context with an
in-memory database, a fake Gemini client and a fake Telegram sender — no network, no mocking of the app itself.

## 3. Modules

| Module | Files | Responsibility |
| --- | --- | --- |
| **1 · auth + webhook** | `auth.middleware.js`, `agent.service.js`, `webhook.validation.js`, `webhook.routes.js` | Agent registration, HMAC verification over raw bytes, schema guard, ingest endpoint |
| **2 · task state** | `state.machine.js`, `task.service.js`, `task.routes.js` | Legal transitions, idempotent creation, decision/complete, list + detail + pagination |
| **3 · AI summarizer** | `gemini.client.js`, `summarizer.service.js`, `heuristics.js`, `summarizer.routes.js` | Gemini prompt + JSON schema, deterministic fallback, risk merge, re-summarise endpoint |
| **4 · notifier** | `telegram.sender.js`, `notifier.service.js`, `telegram.routes.js` | Alert eligibility, inline keyboard, delivery records, callback → same state machine |
| **5 · audit + metrics** | `audit.service.js`, `metrics.service.js`, `audit.routes.js` (+ `db/repositories/audit.repo.js`) | SHA-256 chain append/verify, immutability guards, aggregate metrics |

Shared plumbing lives in `shared/` (`AppError`, crypto helpers, pagination) and `db/` (schema, repositories).

## 4. Ingest lifecycle

```
Agent                     API                        Gemini            Telegram           DB
  │  POST signed body       │                            │                 │              │
  ├────────────────────────▶│ verify HMAC (timing-safe)  │                 │              │
  │                         ├───────────────────────────────────────────────────────────▶│ agent lookup
  │                         │ validate schema            │                 │              │
  │                         ├───────────────────────────────────────────────────────────▶│ idempotency check
  │                         ├───────────────────────────────────────────────────────────▶│ INSERT task (pending)
  │                         ├───────────────────────────────────────────────────────────▶│ audit CREATED
  │                         ├───────────────────────────▶│ summarize       │              │
  │                         │◀───────────────────────────┤ JSON or error   │              │
  │                         ├───────────────────────────────────────────────────────────▶│ UPDATE summary+risk
  │                         ├───────────────────────────────────────────────────────────▶│ audit SUMMARIZED
  │                         │  if risk ≥ threshold       │                 │              │
  │                         ├──────────────────────────────────────────────────────────▶│ sendMessage
  │                         │◀──────────────────────────────────────────────┤ message_id  │
  │                         ├───────────────────────────────────────────────────────────▶│ delivery + NOTIFIED
  │◀── 201 {task, duplicate}│                            │                 │              │
```

Latency budget: the webhook responds only after summarisation and (best-effort) notification, typically < 1 s
with the fallback and 1–3 s with Gemini. Both external calls are bounded (`GEMINI_TIMEOUT_MS`, 10 s Telegram) and
failures never fail ingestion.

## 5. State machine

```
                    ┌──────────── approved ────────────▶ completed
                    │              │
pending ────────────┤              └── (terminal)
                    │
                    └──────────── rejected ────────────▶ (terminal)

pending ────────────▶ expired (reserved for a cleanup job; not scheduled in v1)
```

Rules enforced in `task.service.js`:

| Attempt | Result |
| --- | --- |
| decide a `pending` task | 200, decision recorded |
| decide an already-decided task | `409 TASK_ALREADY_DECIDED` |
| complete a `pending` task | `422 TASK_NOT_APPROVED` |
| complete a `rejected` / `expired` / `completed` task | `409 TASK_NOT_COMPLETABLE` |
| invalid decision value | `400 VALIDATION_ERROR` |

Every successful transition writes exactly one audit entry with the actor (`web:<name>`, `telegram:<user>`,
`agent:<name>`, `system:…`) and metadata (note, risk, external id).

## 6. Data model

SQLite, `journal_mode=WAL`, foreign keys on. Schema in `backend/src/db/schema.js`.

**agents** — `id`, `name` (unique), `api_key_hash` (SHA-256), `webhook_secret` (shared secret), `is_active`,
`created_at`.

**tasks** — `id`, `agent_id`, `external_task_id`, `title`, `action_type` (`shell_cmd | file_edit | git_push |
api_call`), `raw_payload` (JSON: diff / command / logs), `ai_summary`, `ai_affected_files` (JSON array),
`risk_level` (`low|medium|high`), `risk_reasons` (JSON), `summary_engine` (`gemini|fallback`), `status`,
`decided_by` (`web|telegram|system`), `decision_note`, `created_at`, `decided_at`, `completed_at`.
`UNIQUE(agent_id, external_task_id)` makes ingest idempotent. Indexes on status, risk, created_at, agent.

**audit_logs** — `id` autoincrement, `task_id` (nullable: agent registration has no task), `event_type`,
`actor`, `metadata_json`, `prev_hash`, `entry_hash`, `timestamp`. No foreign key by design: audit rows must
outlive any future task archival.

**notification_deliveries** — `id`, `task_id`, `channel`, `message_id`, `delivery_status`
(`queued|sent|failed|skipped`), `error`, `sent_at`.

### Audit chain

```
entry_hash = SHA256( prev_hash || "|" || timestamp || "|" || event_type || "|" ||
                     (task_id ?? "") || "|" || actor || "|" || metadata_json )
prev_hash  = previous row's entry_hash  (null / "GENESIS" for the first row)
```

`GET /api/audit-logs` recomputes the full chain on every read and returns `chain: { valid, checked, head }` or
`{ valid: false, brokenAtId }`. Two independent guards prevent mutation:

1. `createAuditRepository()` exposes `update`/`delete` methods that throw `ReadOnlyViolationError`.
2. SQLite `BEFORE UPDATE` / `BEFORE DELETE` triggers `RAISE(ABORT, …)`, so even raw SQL fails.

Appends are serialised inside a transaction so concurrent requests cannot fork the chain.

## 7. Risk engine

Deterministic analysis always runs; Gemini is an additive layer.

1. Build the text corpus from title, command, diff and logs.
2. Match high-risk patterns: `rm -rf`, `DROP TABLE`, `TRUNCATE`, `DELETE FROM`, `.env`, secret-ish identifiers,
   force push, hard reset, `sudo`, `chmod 777`, `curl | sh`, `terraform destroy`, `kubectl delete`, `npm publish`,
   production references.
3. Match medium-risk patterns: migrations, lockfiles/manifests, Dockerfile/compose, CI workflows, `git push`,
   dependency installs, deploy/release language.
4. Diff statistics (`+`/`-` counts, affected files from `+++` / `diff --git` headers).
5. Score: high hit → 3; medium hit → 2; > 400 changed lines → 2; `shell_cmd`/`git_push` floor → 2; else 1.
6. Ask Gemini for `{summary, risk_level, affected_files, risk_reasons}` with a response schema.
7. **Merge**: `finalRisk = max(aiRisk, heuristicRisk)`. The LLM can escalate but never downgrade.
8. On timeout, HTTP error or malformed JSON → keep the heuristic result and tag `summary_engine = "fallback"`.

The same function powers the "Re-summarise" button, which appends another `SUMMARIZED` audit entry.

## 8. Failure handling

| Failure | Behaviour |
| --- | --- |
| Bad/missing HMAC | `401`, nothing written |
| Unknown/inactive agent | `401` |
| Schema violation | `400`, nothing written |
| Duplicate event | `200 duplicate:true`, no new task/audit |
| Gemini timeout / 503 / bad JSON | rule-based summary, task still `201` |
| Telegram down / not configured | delivery `failed` / `skipped`, alert failure audited, task unaffected |
| Decision race | first write wins; second gets `409` |
| Audit tamper attempt | repository throws; SQL trigger aborts; verification reports the break |

## 9. Frontend

Hash-based routing (`#/`, `#/queue`, `#/tasks/:id`, `#/audit`) keeps static hosting trivial and works when the SPA is
served by Express. The empty hash and any unknown path render the marketing landing page; the console lives at
`#/queue`, so in-page anchors on the landing page (`#security`, `#quickstart`) do not collide with app routes.
The API client is typed, stores an optional `x-web-key` in `localStorage`, and raises `ApiError` with
the server's `code`. The dashboard polls tasks + metrics every 10 s; the detail page polls only while the task is
pending. Mobile-first: single column, sticky bottom navigation, touch-sized approve/reject controls, horizontally
scrollable filters and diff.

The landing page is a separate visual system from the console: warm paper, graphite ink, burnt amber, a serif
display face (Newsreader) and static product-UI mocks built from the console's own palette. It has no scroll
animations and no generated imagery. Legal pages (`/privacy.html`, `/terms.html`) are plain static HTML in
`frontend/public/` so they work with or without JavaScript.

Key components: `TaskCard` (queue), `DecisionBar` (approve/reject + note), `DiffViewer` (unified diff parser with
old/new line numbers), `AuditTimeline`, `MetricsBar`, `Pager`, `KeyDialog`.

## 10. Migrating to Supabase Postgres

The modules depend on repository interfaces, not SQL:

- `agents`: `create/findById/findByName/list/setActive`
- `tasks`: `insert/findById/findByExternalId/list/updateSummary/setDecision/setCompleted/…`
- `audit`: `insert/findById/list/all/lastHash/transaction`
- `deliveries`: `createQueued/markSent/markFailed/markSkipped/listByTask/counts`

Port those four files to `pg`, keep the signatures, and replace `context.js` wiring. For Supabase:

- move `audit_logs` to an insert-only table with RLS (`INSERT` allowed, `UPDATE`/`DELETE` denied) and a
  `BEFORE UPDATE/DELETE` trigger;
- wrap the hash-chain append in a Postgres function with `SELECT … FOR UPDATE` on the head row, or use a
  serialised `pg_advisory_xact_lock`;
- keep `UNIQUE(agent_id, external_task_id)` for idempotency.

## 11. Trade-offs

- **SQLite over Supabase** — zero setup, synchronous transactions simplify the chain, and the repository layer
  keeps the exit cheap. Trade-off: single-process writes.
- **Polling over websockets** — 10 s polling is sufficient for an approval queue and removes a moving part.
- **Gemini REST without SDK** — one `fetch`, explicit timeout, response schema; easier to fake in tests.
- **Hash chain without external anchoring** — detects tampering in the DB, not a full rewrite that recomputes
  every hash. Anchoring the head hash externally (or only storing the head in an append-only log service) is the
  next step.
- **No retry queue** — notification failures are recorded, visible, and intentionally non-blocking.
