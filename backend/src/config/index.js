import 'dotenv/config';

const int = (value, fallback) => {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};

export const config = {
  port: int(process.env.PORT, 4000),
  corsOrigin: process.env.CORS_ORIGIN || '*',
  dbFile: process.env.DB_FILE || './data/approval-hub.db',
  adminApiKey: process.env.ADMIN_API_KEY || '',
  webApiKey: process.env.WEB_API_KEY || '',
  gemini: {
    apiKey: process.env.GEMINI_API_KEY || '',
    model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
    timeoutMs: int(process.env.GEMINI_TIMEOUT_MS, 8000),
  },
  telegram: {
    botToken: process.env.TELEGRAM_BOT_TOKEN || '',
    chatId: process.env.TELEGRAM_CHAT_ID || '',
    webhookSecret: process.env.TELEGRAM_WEBHOOK_SECRET || '',
  },
  notifyMinRisk: process.env.NOTIFY_MIN_RISK || 'medium',
};

export function mergeConfig(overrides = {}) {
  return {
    ...config,
    ...overrides,
    gemini: { ...config.gemini, ...(overrides.gemini || {}) },
    telegram: { ...config.telegram, ...(overrides.telegram || {}) },
  };
}
