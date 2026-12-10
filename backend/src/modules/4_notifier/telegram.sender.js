const TELEGRAM_API = 'https://api.telegram.org/bot';

const escapeHtml = (value) =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');

/**
 * Module 4 — Telegram transport. Kept deliberately thin so tests can inject a
 * fake sender that records calls instead of hitting the network.
 */
export function createTelegramSender(cfg = {}) {
  const enabled = Boolean(cfg.botToken && cfg.chatId);
  const timeoutMs = cfg.timeoutMs ?? 10000;

  async function call(method, payload) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(`${TELEGRAM_API}${cfg.botToken}/${method}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.ok) {
        throw new Error(data?.description || `Telegram ${method} failed with HTTP ${response.status}`);
      }
      return data.result;
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    enabled,

    async sendTaskAlert({ text, buttons, chatId = cfg.chatId }) {
      if (!enabled) throw new Error('Telegram is not configured (TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID)');
      const result = await call('sendMessage', {
        chat_id: chatId,
        text,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
        reply_markup: { inline_keyboard: buttons },
      });
      return { messageId: String(result.message_id), chatId: String(result.chat?.id ?? chatId) };
    },

    async answerCallbackQuery(callbackQueryId, text) {
      if (!enabled) return null;
      return call('answerCallbackQuery', { callback_query_id: callbackQueryId, text, show_alert: false });
    },

    async editMessageText({ chatId, messageId, text }) {
      if (!enabled) return null;
      return call('editMessageText', {
        chat_id: chatId,
        message_id: messageId,
        text,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      });
    },

    async setWebhook({ url, secretToken }) {
      return call('setWebhook', {
        url,
        secret_token: secretToken || undefined,
        allowed_updates: ['callback_query', 'message'],
      });
    },

    escapeHtml,
  };
}

export default createTelegramSender;
