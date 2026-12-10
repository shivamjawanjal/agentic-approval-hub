import express from 'express';
import { asyncHandler } from '../../shared/http.js';
import { notFound } from '../../shared/errors.js';

export function createSummarizerRouter({ repos, summarizer, auditService, webAuth }) {
  const router = express.Router();

  router.post(
    '/tasks/:id/summarize',
    webAuth,
    asyncHandler(async (req, res) => {
      const task = repos.tasks.findById(req.params.id);
      if (!task) throw notFound(`Task ${req.params.id} not found`);

      const summary = await summarizer.summarize({
        title: task.title,
        actionType: task.actionType,
        rawPayload: task.rawPayload,
      });

      const updated = repos.tasks.updateSummary(task.id, summary);
      auditService.append({
        taskId: task.id,
        eventType: 'SUMMARIZED',
        actor: 'system:summarizer',
        metadata: {
          engine: summary.engine,
          riskLevel: summary.riskLevel,
          reasons: summary.riskReasons,
          regenerated: true,
          fallbackReason: summary.fallbackReason,
        },
      });

      res.json({ data: updated, engine: summary.engine });
    }),
  );

  return router;
}

export default createSummarizerRouter;
