import { sha256, nowIso, uid } from '../../shared/crypto.js';

export function createAgentRepository(db) {
  const insertStmt = db.prepare(`
    INSERT INTO agents (id, name, api_key_hash, webhook_secret, is_active, created_at)
    VALUES (@id, @name, @api_key_hash, @webhook_secret, @is_active, @created_at)
  `);

  return {
    create({ name, webhookSecret, apiKeyHash }) {
      const row = {
        id: uid(),
        name,
        api_key_hash: apiKeyHash,
        webhook_secret: webhookSecret,
        is_active: 1,
        created_at: nowIso(),
      };
      insertStmt.run(row);
      return this.findById(row.id);
    },

    findById(id) {
      return toAgent(db.prepare('SELECT * FROM agents WHERE id = ?').get(id));
    },

    findByName(name) {
      return toAgent(db.prepare('SELECT * FROM agents WHERE name = ?').get(name));
    },

    findByApiKeyHash(hash) {
      return toAgent(db.prepare('SELECT * FROM agents WHERE api_key_hash = ?').get(hash));
    },

    list() {
      return db
        .prepare('SELECT * FROM agents ORDER BY created_at ASC')
        .all()
        .map(toAgent);
    },

    setActive(id, isActive) {
      db.prepare('UPDATE agents SET is_active = ? WHERE id = ?').run(isActive ? 1 : 0, id);
      return this.findById(id);
    },
  };
}

export function toAgent(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    apiKeyHash: row.api_key_hash,
    webhookSecret: row.webhook_secret,
    isActive: row.is_active === 1,
    createdAt: row.created_at,
  };
}

export const hashApiKey = (apiKey) => sha256(apiKey);

export default createAgentRepository;
