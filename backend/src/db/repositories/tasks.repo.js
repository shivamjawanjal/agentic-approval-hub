function parseJson(value, fallback) {
  if (value === null || value === undefined) return fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

export function toTask(row) {
  if (!row) return null;
  return {
    id: row.id,
    agentId: row.agent_id,
    agentName: row.agent_name ?? undefined,
    externalTaskId: row.external_task_id,
    title: row.title,
    actionType: row.action_type,
    rawPayload: parseJson(row.raw_payload, {}),
    aiSummary: row.ai_summary,
    affectedFiles: parseJson(row.ai_affected_files, []),
    riskLevel: row.risk_level,
    riskReasons: parseJson(row.risk_reasons, []),
    summaryEngine: row.summary_engine,
    status: row.status,
    decidedBy: row.decided_by,
    decisionNote: row.decision_note,
    createdAt: row.created_at,
    decidedAt: row.decided_at,
    completedAt: row.completed_at,
  };
}

export function createTaskRepository(db) {
  const baseSelect = `
    SELECT t.*, a.name AS agent_name
    FROM tasks t
    JOIN agents a ON a.id = t.agent_id
  `;

  return {
    insert(task) {
      db.prepare(`
        INSERT INTO tasks (
          id, agent_id, external_task_id, title, action_type, raw_payload,
          status, risk_level, created_at
        ) VALUES (
          @id, @agent_id, @external_task_id, @title, @action_type, @raw_payload,
          @status, @risk_level, @created_at
        )
      `).run({
        id: task.id,
        agent_id: task.agentId,
        external_task_id: task.externalTaskId,
        title: task.title,
        action_type: task.actionType,
        raw_payload: JSON.stringify(task.rawPayload ?? {}),
        status: task.status ?? 'pending',
        risk_level: task.riskLevel ?? null,
        created_at: task.createdAt,
      });
      return this.findById(task.id);
    },

    findById(id) {
      return toTask(db.prepare(`${baseSelect} WHERE t.id = ?`).get(id));
    },

    findByExternalId(agentId, externalTaskId) {
      return toTask(
        db.prepare(`${baseSelect} WHERE t.agent_id = ? AND t.external_task_id = ?`).get(agentId, externalTaskId),
      );
    },

    list({ status, risk, agentId, actionType, search, offset = 0, limit = 20 } = {}) {
      const where = [];
      const params = {};
      if (status) {
        where.push('t.status = @status');
        params.status = status;
      }
      if (risk) {
        where.push('t.risk_level = @risk');
        params.risk = risk;
      }
      if (agentId) {
        where.push('t.agent_id = @agentId');
        params.agentId = agentId;
      }
      if (actionType) {
        where.push('t.action_type = @actionType');
        params.actionType = actionType;
      }
      if (search) {
        where.push('(t.title LIKE @search OR t.external_task_id LIKE @search)');
        params.search = `%${search}%`;
      }
      const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

      const total = db
        .prepare(`SELECT COUNT(*) AS c FROM tasks t ${whereSql}`)
        .get(params).c;

      const rows = db
        .prepare(`${baseSelect} ${whereSql} ORDER BY t.created_at DESC, t.id DESC LIMIT @limit OFFSET @offset`)
        .all({ ...params, limit, offset });

      return { items: rows.map(toTask), total };
    },

    updateSummary(id, { summary, riskLevel, affectedFiles, riskReasons, engine }) {
      db.prepare(`
        UPDATE tasks SET ai_summary = @summary, risk_level = @riskLevel,
          ai_affected_files = @affectedFiles, risk_reasons = @riskReasons,
          summary_engine = @engine
        WHERE id = @id
      `).run({
        id,
        summary,
        riskLevel,
        affectedFiles: JSON.stringify(affectedFiles ?? []),
        riskReasons: JSON.stringify(riskReasons ?? []),
        engine,
      });
      return this.findById(id);
    },

    setDecision(id, { status, decidedBy, note, decidedAt }) {
      db.prepare(`
        UPDATE tasks SET status = @status, decided_by = @decidedBy,
          decision_note = @note, decided_at = @decidedAt
        WHERE id = @id
      `).run({ id, status, decidedBy, note: note ?? null, decidedAt });
      return this.findById(id);
    },

    setCompleted(id, completedAt) {
      db.prepare('UPDATE tasks SET status = @status, completed_at = @completedAt WHERE id = @id').run({
        id,
        status: 'completed',
        completedAt,
      });
      return this.findById(id);
    },

    setExpired(id, expiredAt) {
      db.prepare(`
        UPDATE tasks SET status = 'expired', decided_by = 'system', decided_at = @expiredAt
        WHERE id = @id AND status = 'pending'
      `).run({ id, expiredAt });
      return this.findById(id);
    },

    countsByStatus() {
      const rows = db.prepare('SELECT status, COUNT(*) AS count FROM tasks GROUP BY status').all();
      return Object.fromEntries(rows.map((r) => [r.status, r.count]));
    },

    countsByRisk() {
      const rows = db
        .prepare("SELECT COALESCE(risk_level, 'unknown') AS risk, COUNT(*) AS count FROM tasks GROUP BY risk_level")
        .all();
      return Object.fromEntries(rows.map((r) => [r.risk, r.count]));
    },

    decisionsByChannel() {
      const rows = db
        .prepare(`
          SELECT decided_by AS channel, COUNT(*) AS count FROM tasks
          WHERE decided_by IS NOT NULL AND decided_by != 'system'
          GROUP BY decided_by
        `)
        .all();
      return Object.fromEntries(rows.map((r) => [r.channel, r.count]));
    },

    decidedRows() {
      return db
        .prepare("SELECT created_at, decided_at, risk_level, status FROM tasks WHERE decided_at IS NOT NULL")
        .all();
    },

    pendingRows() {
      return db.prepare("SELECT created_at FROM tasks WHERE status = 'pending'").all();
    },

    highRiskRejected() {
      return db
        .prepare("SELECT COUNT(*) AS c FROM tasks WHERE status = 'rejected' AND risk_level = 'high'")
        .get().c;
    },
  };
}

export default createTaskRepository;
