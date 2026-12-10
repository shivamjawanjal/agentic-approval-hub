import express from 'express';
import { asyncHandler } from '../../shared/http.js';
import { validateAgentEvent } from './webhook.validation.js';

export function createAuthRouter({ agentService, taskService, agentAuth, adminAuth }) {
  const router = express.Router();

  router.post(
    '/webhooks/agent-event',
    agentAuth,
    asyncHandler(async (req, res) => {
      const input = validateAgentEvent(req.body);
      const { task, created } = await taskService.createFromAgent({ agent: req.agent, input });
      res.status(created ? 201 : 200).json({ data: task, duplicate: !created });
    }),
  );

  router.post(
    '/agents',
    adminAuth,
    asyncHandler(async (req, res) => {
      const { agent, apiKey, webhookSecret } = agentService.register({
        name: req.body?.name,
        webhookSecret: req.body?.webhook_secret ?? req.body?.webhookSecret,
      });
      res.status(201).json({ data: { agent, apiKey, webhookSecret } });
    }),
  );

  router.get(
    '/agents',
    adminAuth,
    asyncHandler(async (_req, res) => {
      res.json({ data: agentService.list() });
    }),
  );

  return router;
}

export default createAuthRouter;
