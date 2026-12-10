import { conflict } from '../../shared/errors.js';
import { requireString } from '../../shared/http.js';
import { randomSecret } from '../../shared/crypto.js';
import { hashApiKey } from '../../db/repositories/agents.repo.js';

export function createAgentService({ agents, auditService }) {
  return {
    register({ name, webhookSecret }) {
      const cleanName = requireString(name, 'name', { max: 80 });
      if (agents.findByName(cleanName)) {
        throw conflict('AGENT_EXISTS', `Agent "${cleanName}" is already registered`);
      }

      const apiKey = `ah_live_${randomSecret(24)}`;
      const secret = webhookSecret
        ? requireString(webhookSecret, 'webhook_secret', { min: 16, max: 128 })
        : randomSecret(32);

      const agent = agents.create({ name: cleanName, webhookSecret: secret, apiKeyHash: hashApiKey(apiKey) });

      auditService.append({
        taskId: null,
        eventType: 'AGENT_REGISTERED',
        actor: 'admin:web',
        metadata: { agentId: agent.id, name: agent.name },
      });

      // Secrets are returned exactly once, at registration time.
      return {
        agent: { ...agent, webhookSecret: undefined, apiKeyHash: undefined, hasWebhookSecret: true },
        apiKey,
        webhookSecret: secret,
      };
    },

    list() {
      return agents.list().map((agent) => ({
        id: agent.id,
        name: agent.name,
        isActive: agent.isActive,
        createdAt: agent.createdAt,
      }));
    },
  };
}

export default createAgentService;
