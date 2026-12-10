import { ReadOnlyViolationError } from '../../shared/errors.js';

export function toAuditLog(row) {
  if (!row) return null;
  let metadata = {};
  try {
    metadata = JSON.parse(row.metadata_json);
  } catch {
    metadata = { raw: row.metadata_json };
  }
  return {
    id: row.id,
    taskId: row.task_id,
    eventType: row.event_type,
    actor: row.actor,
    metadata,
    metadataJson: row.metadata_json,
    prevHash: row.prev_hash,
    entryHash: row.entry_hash,
    timestamp: row.timestamp,
  };
}

export function createAuditRepository(db) {
  const lastHash = () => {
    const row = db.prepare('SELECT entry_hash FROM audit_logs ORDER BY id DESC LIMIT 1').get();
    return row ? row.entry_hash : null;
  };

  return {
    /** Serialises hash-chain reads and inserts so concurrent appends cannot fork the chain. */
    transaction(fn) {
      return db.transaction(fn)();
    },

    lastHash,

    insert({ taskId, eventType, actor, metadataJson, prevHash, entryHash, timestamp }) {
      const info = db
        .prepare(`
          INSERT INTO audit_logs (task_id, event_type, actor, metadata_json, prev_hash, entry_hash, timestamp)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `)
        .run(taskId ?? null, eventType, actor, metadataJson, prevHash ?? null, entryHash, timestamp);
      return this.findById(info.lastInsertRowid);
    },

    findById(id) {
      return toAuditLog(db.prepare('SELECT * FROM audit_logs WHERE id = ?').get(id));
    },

    list({ taskId, eventType, offset = 0, limit = 20 } = {}) {
      const where = [];
      const params = {};
      if (taskId) {
        where.push('task_id = @taskId');
        params.taskId = taskId;
      }
      if (eventType) {
        where.push('event_type = @eventType');
        params.eventType = eventType;
      }
      const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
      const total = db.prepare(`SELECT COUNT(*) AS c FROM audit_logs ${whereSql}`).get(params).c;
      const rows = db
        .prepare(`SELECT * FROM audit_logs ${whereSql} ORDER BY id ASC LIMIT @limit OFFSET @offset`)
        .all({ ...params, limit, offset });
      return { items: rows.map(toAuditLog), total };
    },

    all() {
      return db.prepare('SELECT * FROM audit_logs ORDER BY id ASC').all().map(toAuditLog);
    },

    // ---------------------------------------------------------------------
    // Append-only guard. These intentionally throw instead of touching SQL.
    // The database triggers in schema.js are the second line of defence.
    // ---------------------------------------------------------------------
    update() {
      throw new ReadOnlyViolationError();
    },

    delete() {
      throw new ReadOnlyViolationError();
    },

    deleteById() {
      throw new ReadOnlyViolationError();
    },
  };
}

export default createAuditRepository;
