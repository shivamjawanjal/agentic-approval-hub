import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { AppError } from './shared/errors.js';
import { createAuthRouter } from './modules/1_auth_webhook/webhook.routes.js';
import { createTaskRouter } from './modules/2_task_state/task.routes.js';
import { createSummarizerRouter } from './modules/3_ai_summarizer/summarizer.routes.js';
import { createTelegramRouter } from './modules/4_notifier/telegram.routes.js';
import { createAuditRouter } from './modules/5_audit_metrics/audit.routes.js';

const dirname = path.dirname(fileURLToPath(import.meta.url));

export function errorHandler(error, _req, res, _next) {
  const status = error instanceof AppError ? error.status : Number.isInteger(error?.status) ? error.status : 500;
  const body = error instanceof AppError ? error.toJSON() : { code: 'INTERNAL_ERROR', message: 'Internal server error' };

  if (status >= 500) {
    console.error('[error]', error);
  }

  res.status(status).json({ error: body });
}

export function createApp(context) {
  const { config, repos, services, middlewares, integrations } = context;
  const app = express();

  app.disable('x-powered-by');
  app.use(cors({ origin: config.corsOrigin === '*' ? true : config.corsOrigin.split(',').map((v) => v.trim()) }));
  app.use(
    express.json({
      limit: '1mb',
      verify: (req, _res, buffer) => {
        // Keep the exact bytes for HMAC verification.
        req.rawBody = buffer;
      },
    }),
  );

  app.get('/api/health', (_req, res) => {
    res.json({
      data: {
        status: 'ok',
        uptimeSeconds: Math.round(process.uptime()),
        gemini: integrations?.geminiEnabled ?? false,
        telegram: integrations?.telegramEnabled ?? false,
        now: new Date().toISOString(),
      },
    });
  });

  app.use(
    '/api',
    createAuthRouter({
      agentService: services.agents,
      taskService: services.tasks,
      agentAuth: middlewares.agentAuth,
      adminAuth: middlewares.adminAuth,
    }),
  );

  app.use(
    '/api',
    createTaskRouter({
      taskService: services.tasks,
      repos,
      agentOrKeyAuth: middlewares.agentOrKeyAuth,
      webAuth: middlewares.webAuth,
    }),
  );

  app.use(
    '/api',
    createSummarizerRouter({
      repos,
      summarizer: services.summarizer,
      auditService: services.audit,
      webAuth: middlewares.webAuth,
    }),
  );

  app.use('/api', createTelegramRouter({ config, sender: context.sender, taskService: services.tasks }));

  app.use(
    '/api',
    createAuditRouter({
      auditService: services.audit,
      metricsService: services.metrics,
      adminAuth: middlewares.webAuth,
    }),
  );

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'API route not found' } });
  });

  // Serve the built React console when it exists (single-process demo mode).
  const distDir = path.resolve(dirname, '../../frontend/dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get(/^\/(?!api).*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.use(errorHandler);
  return app;
}

export default createApp;
