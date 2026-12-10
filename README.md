# Agentic Approval Hub

A human-in-the-loop control plane for local AI coding agents.

Your agent (OpenCode, Antigravity, a custom IDE hook…) pauses before a risky action — a destructive shell
command, a `.env` edit, a force push, a migration — and asks a human. The hub verifies the request, asks Gemini
for a three-line risk brief, pushes an Approve / Reject card to Telegram, and keeps every state change in a
hash-chained, append-only audit ledger. Nothing executes until you tap.

```
[Local agent / IDE hook]
        │  HMAC-SHA256 signed POST
        ▼
[Module 1 · auth + webhook] ──▶ [Module 2 · state machine] ──▶ [Module 3 · AI summarizer]
                                        │                        (Gemini → rule fallback)
                                        ▼
                              [Module 4 · Telegram notifier]
                                        │
                     ┌──────────────────┴──────────────────┐
                     ▼                                     ▼
            [Telegram inline buttons]             [Web command center]
                     │                                     │
                     └──────────────┬──────────────────────┘
                                    ▼
                     [Module 2 · decision endpoint]
                                    │
                                    ▼
                  [Module 5 · audit ledger + metrics]
                  (append-only, SHA-256 hash chain)
```

## Stack

| Layer | Choice |
| --- | --- |
| Web console | React 19 + TypeScript + Vite + Tailwind CSS 4 + Framer Motion |
| API / webhook engine | Node.js 22 + Express 4 (ESM) |
| Persistence | SQLite (`better-sqlite3`) behind a repository layer — swap in Supabase Postgres without touching modules |
| AI | Gemini 2.5 Flash REST (`GEMINI_API_KEY`) with a deterministic rule-based fallback |
| Notifications | Telegram Bot API inline keyboards (optional) |
| Tests | Jest + Supertest — 12 cases |

## Folder structure

```
agentic-approval-hub/
├── backend/
│   ├── src/
│   │   ├── modules/
│   │   │   ├── 1_auth_webhook/     # HMAC verification, agent registration, schema guard
│   │   │   ├── 2_task_state/       # finite state machine + task service + routes
│   │   │   ├── 3_ai_summarizer/    # Gemini client, prompt, rule-based fallback
│   │   │   ├── 4_notifier/         # Telegram sender, alert builder, callback webhook
│   │   │   └── 5_audit_metrics/    # append-only audit chain, metrics aggregation
│   │   ├── db/                     # SQLite schema + repositories
│   │   ├── shared/                 # errors, crypto, HTTP helpers
│   │   ├── config/                 # env config
│   │   ├── context.js              # composition root (dependency injection)
│   │   ├── app.js                  # Express app factory
│   │   └── server.js               # process entry point
│   ├── scripts/
│   │   ├── seed.js                 # demo agent + tasks in every state
│   │   ├── demo-hook.js            # simulated agent that pauses for approval
│   │   └── set-telegram-webhook.js
│   └── tests/approval-hub.test.js  # the 12 required cases
├── frontend/
│   ├── public/                     # favicon + privacy.html / terms.html (served at the root)
│   └── src/
│       ├── landing/                # marketing primitives + product UI mocks
│       ├── pages/                  # Landing, Dashboard, TaskDetail, Audit
│       ├── components/             # DiffViewer, TaskCard, DecisionBar, MetricsBar, AuditTimeline…
│       └── lib/                    # typed API client, router, formatters
├── docs/
│   ├── ARCHITECTURE.md
│   ├── API_SPEC.md
│   └── screenshots/                # captured from the demo console
├── scripts/capture-screenshots.mjs # headless-Chrome screenshot + smoke check
├── AI_USAGE_LOG.md
└── README.md
```

## Quick start

Prerequisites: Node.js 20+ (developed on 22), npm.

```bash
# 1. install everything
npm run install:all

# 2. create the demo agent + sample tasks (SQLite file in backend/data/)
npm run seed

# 3. terminal A — API on :4000
npm run dev:backend

# 4. terminal B — console on :5173 (proxies /api → :4000)
npm run dev:frontend
```

Open <http://localhost:5173> for the landing page, or jump straight to the console at
<http://localhost:5173/#/queue>. You should see one high-risk task waiting, plus approved / rejected / completed
history, live metrics, and a verified audit chain.

### Screenshots (captured from the demo database)

| Landing | Queue |
| --- | --- |
| ![Landing page](docs/screenshots/landing-desktop.png) | ![Approval queue](docs/screenshots/dashboard-desktop.png) |

| Task detail | Audit ledger |
| --- | --- |
| ![Task detail with AI brief](docs/screenshots/task-detail-desktop.png) | ![Hash-chained audit trail](docs/screenshots/audit-desktop.png) |

| Landing, mobile | Queue, mobile |
| --- | --- |
| ![Landing page on a phone](docs/screenshots/landing-mobile.png) | ![Mobile queue](docs/screenshots/dashboard-mobile.png) |

Regenerate them with the API running:

```bash
node scripts/capture-screenshots.mjs
# optional: horizontal-overflow check at 320 / 360 / 390 / 768 / 1024 / 1440
node scripts/capture-screenshots.mjs --audit
```

### Single-process mode

```bash
npm run build       # builds frontend/dist
npm start           # Express serves the API, the landing page and the console on :4000
```

Then open <http://localhost:4000> for the landing page and <http://localhost:4000/#/queue> for the console.

### See the loop end-to-end

```bash
npm run demo              # risky scenario (rm -rf + .env)
npm run demo -- deploy    # force push to production
npm run demo -- safe      # benign file edit
```

The script signs an agent event, prints the AI brief and waits for your decision. Approve in the web console (or
Telegram) and the script resumes and marks the task completed; reject it and the agent aborts. Add
`WAIT_MS=60000` to shorten the wait.

## The 12 automated tests

```bash
npm test
```

| # | Case | Expected |
| --- | --- | --- |
| 1 | Valid signed webhook | `201`, status `pending`, CREATED + SUMMARIZED audit entries |
| 2 | Tampered payload / bad HMAC | `401`, zero records written |
| 3 | Missing `action_type` / empty `raw_payload` | `400` |
| 4 | Duplicate `external_task_id` | `200` with `duplicate: true`, no second row |
| 5 | Approve pending task | status `approved`, `decided_at` set, APPROVED audit entry |
| 6 | Decide again (approved → rejected) | `409 TASK_ALREADY_DECIDED` |
| 7 | Complete while still pending | `422 TASK_NOT_APPROVED` |
| 8 | Mocked Gemini structured output | parsed into summary / risk / affected files |
| 9 | Gemini timeout or 503 | rule-based fallback still flags `rm -rf` / `.env` as high risk |
| 10 | Medium/high risk creation | Telegram sender invoked with Approve + Reject callbacks |
| 11 | `GET /api/tasks?status=pending&page=2&limit=5` | exact slice + pagination metadata |
| 12 | Audit UPDATE/DELETE (repo and raw SQL) | read-only violation thrown, chain still valid |

## Configuration

Copy `backend/.env.example` to `backend/.env`. Everything is optional — with no keys the hub runs fully
offline using the rule engine and the web console.

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `4000` | API port |
| `DB_FILE` | `./data/approval-hub.db` | SQLite file (`:memory:` for ephemeral) |
| `ADMIN_API_KEY` | empty | Protects `/api/agents`; empty = open local demo mode |
| `WEB_API_KEY` | empty | Protects read/decision endpoints (sent as `x-web-key`) |
| `GEMINI_API_KEY` | empty | Enables LLM summaries; empty = rule engine only |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Gemini model id |
| `TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHAT_ID` | empty | Enables push alerts + inline decisions |
| `TELEGRAM_WEBHOOK_SECRET` | empty | Validates `X-Telegram-Bot-Api-Secret-Token` |
| `NOTIFY_MIN_RISK` | `medium` | Lowest risk that triggers an alert |

### Telegram setup (optional)

1. Create a bot with @BotFather, put the token and your chat id in `.env`.
2. Expose the backend over HTTPS (ngrok/cloudflared).
3. `node scripts/set-telegram-webhook.js` with `PUBLIC_URL=https://…`.

Approve / Reject buttons carry `callback_data` of `decision:approve:<taskId>` / `decision:reject:<taskId>`, so
Telegram decisions flow through the same state machine and audit ledger as the UI.

## Security model

- **Signed ingest** — every agent event is HMAC-SHA256 signed over the exact raw body; comparison is
  timing-safe. Unknown/inactive agents are rejected before validation.
- **Idempotency** — `UNIQUE(agent_id, external_task_id)` plus a race-safe catch, so retries are harmless.
- **Strict state machine** — `pending → approved → completed`, `pending → rejected`. Illegal transitions fail
  with `409`/`422`; terminal tasks cannot be re-decided.
- **Append-only audit** — repository methods throw on `update`/`delete`, and SQLite triggers `RAISE(ABORT)` on
  any raw `UPDATE`/`DELETE`. Each row stores `prev_hash` and `entry_hash`; `GET /api/audit-logs` recomputes the
  chain and reports `chain.valid`.
- **Trust but verify AI** — the LLM cannot downgrade the deterministic risk floor. If Gemini says "low" but the
  payload contains `rm -rf`, `.env`, `DROP TABLE`, a force push, etc., the task stays high risk.
- **Failure isolation** — Gemini timeouts and Telegram outages are swallowed by the pipeline; task creation
  still succeeds, with the fallback summary and a recorded `failed`/`skipped` delivery.

## Status & limitations

- SQLite is deliberate for a zero-setup local demo. The repository interfaces are the seam for a Postgres /
  Supabase adapter; no module code needs to change.
- The web console has no user accounts — it is a single-operator tool secured by `WEB_API_KEY` when exposed.
- Notification retries are not implemented; failures are recorded and visible on the task detail page.
- `docs/ARCHITECTURE.md` documents the request lifecycle, data model and the migration path in more detail.

## Documentation

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — modules, sequence, schema, audit chain, trade-offs
- [`docs/API_SPEC.md`](docs/API_SPEC.md) — every endpoint, payload, error code and curl example
- [`AI_USAGE_LOG.md`](AI_USAGE_LOG.md) — required AI-assistance tracker
