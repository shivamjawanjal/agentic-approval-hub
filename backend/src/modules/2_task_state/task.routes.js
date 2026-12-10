import express from 'express';
import { asyncHandler, parsePagination, paginationMeta } from '../../shared/http.js';

const normalizeDecision = (raw) => {
  if (raw === 'approve') return 'approved';
  if (raw === 'reject') return 'rejected';
  return raw;
};

export function createTaskRouter({ taskService, repos, agentOrKeyAuth, webAuth }) {
  const router = express.Router();

  router.get(
    '/tasks',
    webAuth,
    asyncHandler(async (req, res) => {
      const { page, limit, offset } = parsePagination(req.query);
      const { items, total } = taskService.list({ ...req.query, offset, limit });
      res.json({ data: items, pagination: paginationMeta({ page, limit, total }) });
    }),
  );

  router.get(
    '/tasks/:id',
    webAuth,
    asyncHandler(async (req, res) => {
      const task = taskService.getById(req.params.id);
      res.json({
        data: task,
        deliveries: repos.deliveries.listByTask(task.id),
      });
    }),
  );

  router.post(
    '/tasks/:id/decision',
    webAuth,
    asyncHandler(async (req, res) => {
      const decision = normalizeDecision(req.body?.decision ?? req.body?.status);
      const channel = req.body?.channel === 'telegram' ? 'telegram' : 'web';
      const task = taskService.decide({
        taskId: req.params.id,
        decision,
        channel,
        actor: req.body?.actor ?? 'web-console',
        note: req.body?.note ?? null,
      });
      res.json({ data: task });
    }),
  );

  // Agent callback: only an approved task can be marked completed.
  router.post(
    '/tasks/:id/complete',
    agentOrKeyAuth,
    asyncHandler(async (req, res) => {
      const actor = req.agent?.name ?? req.body?.actor ?? 'agent';
      const task = taskService.complete({ taskId: req.params.id, actor });
      res.json({ data: task });
    }),
  );

  return router;
}

export default createTaskRouter;
