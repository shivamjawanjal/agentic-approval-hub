export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS agents (
  id             TEXT PRIMARY KEY,
  name           TEXT NOT NULL UNIQUE,
  api_key_hash   TEXT NOT NULL,
  webhook_secret TEXT NOT NULL,
  is_active      INTEGER NOT NULL DEFAULT 1,
  created_at     TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tasks (
  id                TEXT PRIMARY KEY,
  agent_id          TEXT NOT NULL REFERENCES agents(id) ON DELETE RESTRICT,
  external_task_id  TEXT NOT NULL,
  title             TEXT NOT NULL,
  action_type       TEXT NOT NULL CHECK (action_type IN ('shell_cmd','file_edit','git_push','api_call')),
  raw_payload       TEXT NOT NULL,
  ai_summary        TEXT,
  ai_affected_files TEXT NOT NULL DEFAULT '[]',
  risk_level        TEXT CHECK (risk_level IS NULL OR risk_level IN ('low','medium','high')),
  risk_reasons      TEXT NOT NULL DEFAULT '[]',
  summary_engine    TEXT,
  status            TEXT NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending','approved','rejected','completed','expired')),
  decided_by        TEXT CHECK (decided_by IS NULL OR decided_by IN ('web','telegram','system')),
  decision_note     TEXT,
  created_at        TEXT NOT NULL,
  decided_at        TEXT,
  completed_at      TEXT,
  UNIQUE (agent_id, external_task_id)
);

CREATE INDEX IF NOT EXISTS idx_tasks_status     ON tasks(status);
CREATE INDEX IF NOT EXISTS idx_tasks_risk       ON tasks(risk_level);
CREATE INDEX IF NOT EXISTS idx_tasks_created_at ON tasks(created_at);
CREATE INDEX IF NOT EXISTS idx_tasks_agent      ON tasks(agent_id);

-- Append-only audit trail. Triggers make tampering impossible at the SQL level,
-- on top of the repository layer refusing UPDATE / DELETE calls.
CREATE TABLE IF NOT EXISTS audit_logs (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  task_id       TEXT,
  event_type    TEXT NOT NULL CHECK (event_type IN
                  ('CREATED','SUMMARIZED','NOTIFIED','APPROVED','REJECTED','COMPLETED','EXPIRED','AGENT_REGISTERED')),
  actor         TEXT NOT NULL,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  prev_hash     TEXT,
  entry_hash    TEXT NOT NULL,
  timestamp     TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_task  ON audit_logs(task_id);
CREATE INDEX IF NOT EXISTS idx_audit_event ON audit_logs(event_type);

CREATE TRIGGER IF NOT EXISTS audit_logs_no_update
BEFORE UPDATE ON audit_logs
BEGIN
  SELECT RAISE(ABORT, 'audit_logs is append-only: UPDATE is forbidden');
END;

CREATE TRIGGER IF NOT EXISTS audit_logs_no_delete
BEFORE DELETE ON audit_logs
BEGIN
  SELECT RAISE(ABORT, 'audit_logs is append-only: DELETE is forbidden');
END;

CREATE TABLE IF NOT EXISTS notification_deliveries (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  task_id         TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  channel         TEXT NOT NULL DEFAULT 'telegram',
  message_id      TEXT,
  delivery_status TEXT NOT NULL CHECK (delivery_status IN ('queued','sent','failed','skipped')),
  error           TEXT,
  sent_at         TEXT
);
`;

export default SCHEMA_SQL;
