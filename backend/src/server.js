import { buildContext } from './context.js';
import { createApp } from './app.js';

const context = buildContext({ config: {} });
const app = createApp(context);
const { port } = context.config;

const server = app.listen(port, () => {
  const gemini = context.integrations.geminiEnabled ? `on (${context.config.gemini.model})` : 'off — rule-based fallback';
  const telegram = context.integrations.telegramEnabled ? 'on' : 'off — web console only';

  console.log('');
  console.log('  Agentic Approval Hub API');
  console.log(`  → http://localhost:${port}/api/health`);
  console.log(`  database : ${context.config.dbFile}`);
  console.log(`  Gemini   : ${gemini}`);
  console.log(`  Telegram : ${telegram}`);
  console.log('');
});

function shutdown(signal) {
  console.log(`\n${signal} received, shutting down.`);
  server.close(() => {
    try {
      context.db.close();
    } catch {
      /* already closed */
    }
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

export { app, server };
