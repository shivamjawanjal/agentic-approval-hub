export function toDelivery(row) {
  if (!row) return null;
  return {
    id: row.id,
    taskId: row.task_id,
    channel: row.channel,
    messageId: row.message_id,
    deliveryStatus: row.delivery_status,
    error: row.error,
    sentAt: row.sent_at,
  };
}

export function createDeliveryRepository(db) {
  return {
    createQueued({ taskId, channel = 'telegram' }) {
      const info = db
        .prepare(`
          INSERT INTO notification_deliveries (task_id, channel, delivery_status)
          VALUES (?, ?, 'queued')
        `)
        .run(taskId, channel);
      return this.findById(info.lastInsertRowid);
    },

    findById(id) {
      return toDelivery(db.prepare('SELECT * FROM notification_deliveries WHERE id = ?').get(id));
    },

    markSent(id, { messageId, sentAt }) {
      db.prepare(`
        UPDATE notification_deliveries
        SET delivery_status = 'sent', message_id = ?, sent_at = ?
        WHERE id = ?
      `).run(messageId ?? null, sentAt, id);
      return this.findById(id);
    },

    markFailed(id, { error }) {
      db.prepare(`
        UPDATE notification_deliveries SET delivery_status = 'failed', error = ? WHERE id = ?
      `).run(error ?? 'unknown error', id);
      return this.findById(id);
    },

    markSkipped(id, { reason }) {
      db.prepare(`
        UPDATE notification_deliveries SET delivery_status = 'skipped', error = ? WHERE id = ?
      `).run(reason ?? null, id);
      return this.findById(id);
    },

    counts() {
      const rows = db
        .prepare('SELECT delivery_status AS status, COUNT(*) AS count FROM notification_deliveries GROUP BY delivery_status')
        .all();
      return Object.fromEntries(rows.map((r) => [r.status, r.count]));
    },

    listByTask(taskId) {
      return db
        .prepare('SELECT * FROM notification_deliveries WHERE task_id = ? ORDER BY id ASC')
        .all(taskId)
        .map(toDelivery);
    },
  };
}

export default createDeliveryRepository;
