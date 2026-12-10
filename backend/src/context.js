import { config as defaultConfig, mergeConfig } from './config/index.js';
import { createDatabase } from './db/index.js';
import { createAgentRepository } from './db/repositories/agents.repo.js';
import { createTaskRepository } from './db/repositories/tasks.repo.js';
import { createAuditRepository } from './db/repositories/audit.repo.js';
import { createDeliveryRepository } from './db/repositories/deliveries.repo.js';
import { createAuditService } from './modules/5_audit_metrics/audit.service.js';
import { createMetricsService } from './modules/5_audit_metrics/metrics.service.js';
import { createGeminiClient } from './modules/3_ai_summarizer/gemini.client.js';
import { createSummarizer } from './modules/3_ai_summarizer/summarizer.service.js';
import { createTelegramSender } from './modules/4_notifier/telegram.sender.js';
import { createNotifier } from './modules/4_notifier/notifier.service.js';
import { createTaskService } from './modules/2_task_state/task.service.js';
import { createAgentService } from './modules/1_auth_webhook/agent.service.js';
import {
  createAgentSignatureAuth,
  createKeyAuth,
  createAnyKeyAuth,
  createAgentOrKeyAuth,
} from './modules/1_auth_webhook/auth.middleware.js';

/**
 * Composition root. Tests pass an in-memory database plus fake Gemini /
 * Telegram clients; production uses the real ones from config.
 */
export function buildContext({ db, config: overrides = {}, geminiClient, telegramSender } = {}) {
  const cfg = mergeConfig(overrides);
  const database = db ?? createDatabase(cfg.dbFile);

  const repos = {
    agents: createAgentRepository(database),
    tasks: createTaskRepository(database),
    audit: createAuditRepository(database),
    deliveries: createDeliveryRepository(database),
  };

  const auditService = createAuditService(repos.audit);
  const gemini = geminiClient ?? createGeminiClient(cfg.gemini);
  const summarizer = createSummarizer({ gemini, config: cfg });
  const sender = telegramSender ?? createTelegramSender(cfg.telegram);
  const notifier = createNotifier({ sender, deliveries: repos.deliveries, auditService, config: cfg });

  const services = {
    agents: createAgentService({ agents: repos.agents, auditService }),
    tasks: createTaskService({ repos, auditService, summarizer, notifier, config: cfg }),
    audit: auditService,
    metrics: createMetricsService({ tasks: repos.tasks, deliveries: repos.deliveries }),
    summarizer,
  };

  const agentAuth = createAgentSignatureAuth({ agents: repos.agents });
  const adminAuth = createKeyAuth({ config: cfg, envKeys: ['adminApiKey'], header: 'x-admin-key' });
  const webAuth = createAnyKeyAuth({ config: cfg });

  const middlewares = {
    agentAuth,
    adminAuth,
    webAuth,
    agentOrKeyAuth: createAgentOrKeyAuth({ agentAuth, keyAuth: adminAuth }),
  };

  return {
    db: database,
    config: cfg,
    repos,
    services,
    middlewares,
    sender,
    gemini,
    integrations: { geminiEnabled: Boolean(gemini?.enabled), telegramEnabled: Boolean(sender?.enabled) },
  };
}

export { defaultConfig };
export default buildContext;
