// One-off helper: point the Telegram bot at this backend.
// Requires TELEGRAM_BOT_TOKEN + TELEGRAM_WEBHOOK_SECRET in .env and a public
// HTTPS URL in PUBLIC_URL (use ngrok/cloudflared for a laptop demo).
import { createTelegramSender } from '../src/modules/4_notifier/telegram.sender.js';
import { config } from '../src/config/index.js';

const publicUrl = process.env.PUBLIC_URL;
if (!publicUrl) {
  console.error('Set PUBLIC_URL to your public HTTPS origin, e.g. https://abcd.ngrok.app');
  process.exit(1);
}

const sender = createTelegramSender(config.telegram);
if (!sender.enabled) {
  console.error('TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID must be set.');
  process.exit(1);
}

const result = await sender.setWebhook({
  url: `${publicUrl.replace(/\/$/, '')}/api/webhooks/telegram`,
  secretToken: config.telegram.webhookSecret,
});

console.log('Telegram webhook registered:', result);
