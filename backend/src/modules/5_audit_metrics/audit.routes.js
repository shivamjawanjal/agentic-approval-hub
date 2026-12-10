import express from 'express';
import { asyncHandler, parsePagination, paginationMeta } from '../../shared/http.js';

export function createAuditRouter({ auditService, metricsService, adminAuth }) {
  const router = express.Router();

  router.get(
    '/audit-logs',
    adminAuth,
    asyncHandler(async (req, res) => {
      const { page, limit, offset } = parsePagination(req.query, { defaultLimit: 25 });
      const { items, total } = auditService.list({
        taskId: req.query.task_id || req.query.taskId || undefined,
        eventType: req.query.event_type || req.query.eventType || undefined,
        offset,
        limit,
      });
      res.json({
        data: items,
        pagination: paginationMeta({ page, limit, total }),
        chain: auditService.verifyChain(),
      });
    }),
  );

  router.get(
    '/metrics',
    adminAuth,
    asyncHandler(async (_req, res) => {
      res.json({ data: metricsService.snapshot() });
    }),
  );

  return router;
}

export default createAuditRouter;
