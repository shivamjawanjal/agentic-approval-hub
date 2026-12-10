import express from 'express';
import { asyncHandler } from '../../shared/http.js';
import { unauthorized } from '../../shared/errors.js';
import { safeEqual } from '../../shared/crypto.js';

const CALLBACK_PATTERN = /^decision:(approve|reject):(.+)$/;

const escapeHtml = (value) =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');

/**
 * Module 4 — Telegram webhook. Handles inline-keyboard callbacks by routing
 * them through the exact same state machine used by the web UI.
 */
export function createTelegramRouter({ config, sender, taskService }) {
  const router = express.Router();

  router.post(
    '/telegram',
    asyncHandler(async (req, res) => {
      const configuredSecret = config.telegram?.webhookSecret ?? '';
      const providedSecret = req.get('x-telegram-bot-api-secret-token') ?? '';
      if (configuredSecret && !safeEqual(providedSecret, configuredSecret)) {
        throw unauthorized('Invalid Telegram webhook secret');
      }

      const callback = req.body?.callback_query;
      if (callback?.data) {
        // Acknowledge fast; Telegram retries updates that are slow or fail.
        res.json({ ok: true });
        await handleCallback(callback);
        return;
      }

      res.json({ ok: true });
    }),
  );

  async function handleCallback(callback) {
    const match = CALLBACK_PATTERN.exec(callback.data ?? '');
    if (!match) {
      await sender.answerCallbackQuery(callback.id, 'Unknown action').catch(() => {});
      return;
    }

    const [, verb, taskId] = match;
    const decision = verb === 'approve' ? 'approved' : 'rejected';
    const actor = callback.from?.username ? `@${callback.from.username}` : `telegram:${callback.from?.id ?? 'unknown'}`;

    try {
      const task = await taskService.decide({ taskId, decision, channel: 'telegram', actor });
      await sender
        .answerCallbackQuery(callback.id, decision === 'approved' ? 'Approved ✅' : 'Rejected ❌')
        .catch(() => {});

      const chatId = callback.message?.chat?.id;
      const messageId = callback.message?.message_id;
      if (chatId && messageId) {
        const verdict = decision === 'approved' ? '✅ Approved' : '❌ Rejected';
        const text = `${callback.message.text ?? `Task ${escapeHtml(task.id)}`}\n\n<b>${verdict}</b> by ${escapeHtml(actor)}`;
        await sender.editMessageText({ chatId, messageId, text }).catch(() => {});
      }
    } catch (error) {
      const message = error?.code === 'TASK_ALREADY_DECIDED' ? 'Task already decided' : 'Could not record decision';
      await sender.answerCallbackQuery(callback.id, message).catch(() => {});
    }
  }

  return router;
}

export default createTelegramRouter;
