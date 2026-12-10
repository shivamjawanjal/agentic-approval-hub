import { nowIso } from '../../shared/crypto.js';
import { riskRank } from '../5_audit_metrics/metrics.service.js';
import { ACTION_LABELS } from '../3_ai_summarizer/heuristics.js';

const escapeHtml = (value) =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');

const RISK_BADGE = { high: '🛑 HIGH RISK', medium: '⚠️ MEDIUM RISK', low: '🟢 LOW RISK' };

export function buildTaskMessage(task) {
  const lines = [
    `${RISK_BADGE[task.riskLevel] ?? 'RISK UNKNOWN'} — <b>${escapeHtml(task.title)}</b>`,
    '',
    `<b>Agent:</b> ${escapeHtml(task.agentName ?? task.agentId)}`,
    `<b>Action:</b> ${escapeHtml(ACTION_LABELS[task.actionType] ?? task.actionType)}`,
    `<b>Task:</b> <code>${escapeHtml(task.id)}</code>`,
  ];

  if (task.affectedFiles?.length) {
    lines.push(`<b>Files:</b> ${task.affectedFiles.slice(0, 6).map(escapeHtml).join(', ')}`);
  }
  if (task.aiSummary) {
    lines.push('', `<b>AI brief</b>`, escapeHtml(task.aiSummary));
  }
  lines.push('', 'Approve or reject from this chat, or open the web command center.');

  return {
    text: lines.join('\n'),
    buttons: [
      [
        { text: '✅ Approve', callback_data: `decision:approve:${task.id}` },
        { text: '❌ Reject', callback_data: `decision:reject:${task.id}` },
      ],
    ],
  };
}

/**
 * Module 4 — decides whether a task is worth a push notification, dispatches
 * it, records the delivery, and appends a NOTIFIED audit entry. Never throws:
 * a notification failure must not break task creation.
 */
export function createNotifier({ sender, deliveries, auditService, config }) {
  const minRank = riskRank(config.notifyMinRisk ?? 'medium') || 2;

  async function notifyTask(task) {
    if (!sender?.enabled || riskRank(task.riskLevel) < minRank) {
      const delivery = deliveries.createQueued({ taskId: task.id });
      deliveries.markSkipped(delivery.id, {
        reason: !sender?.enabled ? 'telegram not configured' : `risk ${task.riskLevel ?? 'unknown'} below notify threshold`,
      });
      return { status: 'skipped' };
    }

    const delivery = deliveries.createQueued({ taskId: task.id });
    try {
      const { text, buttons } = buildTaskMessage(task);
      const sent = await sender.sendTaskAlert({ text, buttons });
      deliveries.markSent(delivery.id, { messageId: sent.messageId, sentAt: nowIso() });
      auditService.append({
        taskId: task.id,
        eventType: 'NOTIFIED',
        actor: 'system:notifier',
        metadata: { channel: 'telegram', messageId: sent.messageId, riskLevel: task.riskLevel },
      });
      return { status: 'sent', messageId: sent.messageId };
    } catch (error) {
      deliveries.markFailed(delivery.id, { error: error?.message ?? 'unknown error' });
      auditService.append({
        taskId: task.id,
        eventType: 'NOTIFIED',
        actor: 'system:notifier',
        metadata: { channel: 'telegram', deliveryStatus: 'failed', error: error?.message ?? 'unknown error' },
      });
      return { status: 'failed', error: error?.message };
    }
  }

  return { notifyTask };
}

export default createNotifier;
