import { nowIso, uid } from '../../shared/crypto.js';
import { badRequest, conflict, notFound, unprocessable } from '../../shared/errors.js';
import { canTransition, DECISIONS, isDecided } from './state.machine.js';

const isUniqueViolation = (error) => /UNIQUE constraint failed/i.test(error?.message ?? '');

/**
 * Module 2 — finite state machine + task ledger operations.
 *   pending → approved → completed
 *   pending → rejected
 * Every transition writes an immutable audit entry.
 */
export function createTaskService({ repos, auditService, summarizer, notifier, config }) {
  function mustGet(id) {
    const task = repos.tasks.findById(id);
    if (!task) throw notFound(`Task ${id} not found`);
    return task;
  }

  async function createFromAgent({ agent, input }) {
    const existing = repos.tasks.findByExternalId(agent.id, input.externalTaskId);
    if (existing) return { task: existing, created: false };

    let task;
    try {
      task = repos.tasks.insert({
        id: uid(),
        agentId: agent.id,
        externalTaskId: input.externalTaskId,
        title: input.title,
        actionType: input.actionType,
        rawPayload: input.rawPayload,
        status: 'pending',
        createdAt: nowIso(),
      });
    } catch (error) {
      // Lost an idempotency race: another request inserted the same event first.
      if (isUniqueViolation(error)) {
        const winner = repos.tasks.findByExternalId(agent.id, input.externalTaskId);
        if (winner) return { task: winner, created: false };
      }
      throw error;
    }

    auditService.append({
      taskId: task.id,
      eventType: 'CREATED',
      actor: `agent:${agent.name}`,
      metadata: {
        title: task.title,
        actionType: task.actionType,
        externalTaskId: task.externalTaskId,
        metadata: input.metadata ?? {},
      },
    });

    const summary = await summarizer.summarize({
      title: task.title,
      actionType: task.actionType,
      rawPayload: task.rawPayload,
    });

    const summarized = repos.tasks.updateSummary(task.id, summary);
    auditService.append({
      taskId: task.id,
      eventType: 'SUMMARIZED',
      actor: 'system:summarizer',
      metadata: {
        engine: summary.engine,
        riskLevel: summary.riskLevel,
        reasons: summary.riskReasons,
        affectedFiles: summary.affectedFiles,
        fallbackReason: summary.fallbackReason,
      },
    });

    await notifier.notifyTask(summarized);

    return { task: repos.tasks.findById(task.id), created: true };
  }

  function list(query = {}) {
    const status = query.status || undefined;
    const risk = query.risk || undefined;
    if (status && !['pending', ...DECISIONS, 'completed', 'expired'].includes(status)) {
      throw badRequest('"status" filter is invalid', { allowed: ['pending', 'approved', 'rejected', 'completed', 'expired'] });
    }
    if (risk && !['low', 'medium', 'high'].includes(risk)) {
      throw badRequest('"risk" filter is invalid', { allowed: ['low', 'medium', 'high'] });
    }
    return repos.tasks.list({
      status,
      risk,
      agentId: query.agent_id || query.agentId || undefined,
      actionType: query.action_type || query.actionType || undefined,
      search: query.search || undefined,
      offset: query.offset ?? 0,
      limit: query.limit ?? 20,
    });
  }

  function getById(id) {
    return mustGet(id);
  }

  function decide({ taskId, decision, channel = 'web', actor = 'human', note = null }) {
    if (!DECISIONS.includes(decision)) {
      throw badRequest('"decision" must be "approved" or "rejected"', { allowed: DECISIONS });
    }

    const task = mustGet(taskId);
    if (isDecided(task.status)) {
      throw conflict('TASK_ALREADY_DECIDED', `Task ${taskId} is already ${task.status}`);
    }
    if (!canTransition(task.status, decision)) {
      throw conflict('INVALID_TRANSITION', `Cannot move task from ${task.status} to ${decision}`);
    }

    const updated = repos.tasks.setDecision(taskId, {
      status: decision,
      decidedBy: channel,
      note,
      decidedAt: nowIso(),
    });

    auditService.append({
      taskId,
      eventType: decision === 'approved' ? 'APPROVED' : 'REJECTED',
      actor: `${channel}:${actor}`,
      metadata: {
        note,
        riskLevel: task.riskLevel,
        externalTaskId: task.externalTaskId,
        decidedBy: channel,
      },
    });

    return updated;
  }

  function complete({ taskId, actor = 'agent' }) {
    const task = mustGet(taskId);

    if (task.status === 'pending') {
      throw unprocessable('TASK_NOT_APPROVED', 'Task must be approved before it can be completed');
    }
    if (task.status !== 'approved') {
      throw conflict('TASK_NOT_COMPLETABLE', `Task ${taskId} is ${task.status} and cannot be completed`);
    }

    const completed = repos.tasks.setCompleted(taskId, nowIso());
    auditService.append({
      taskId,
      eventType: 'COMPLETED',
      actor: `agent:${actor}`,
      metadata: { externalTaskId: task.externalTaskId, decidedBy: task.decidedBy },
    });
    return completed;
  }

  return { createFromAgent, list, getById, decide, complete };
}

export default createTaskService;
