import crypto from 'node:crypto';
import request from 'supertest';
import { buildContext } from '../src/context.js';
import { createApp } from '../src/app.js';

export function createTestApp({ config = {}, geminiClient, telegramSender } = {}) {
  const context = buildContext({
    config: {
      dbFile: ':memory:',
      corsOrigin: '*',
      adminApiKey: '',
      webApiKey: '',
      gemini: { apiKey: '' },
      telegram: { botToken: '', chatId: '' },
      ...config,
    },
    geminiClient,
    telegramSender,
  });

  const app = createApp(context);
  const api = request(app);

  return { app, api, context };
}

export function registerAgent(context, { name = 'Test-Agent' } = {}) {
  return context.services.agents.register({ name });
}

export function sign(secret, rawBody) {
  return `sha256=${crypto.createHmac('sha256', secret).update(rawBody).digest('hex')}`;
}

export function postWebhook(api, { agentId, secret, body }) {
  const raw = JSON.stringify(body);
  return api
    .post('/api/webhooks/agent-event')
    .set('content-type', 'application/json')
    .set('x-agent-id', agentId)
    .set('x-agent-signature', sign(secret, raw))
    .send(raw);
}

export const sampleEvent = (overrides = {}) => ({
  external_task_id: overrides.external_task_id ?? `ext-${Math.random().toString(16).slice(2)}`,
  title: overrides.title ?? 'Run tests',
  action_type: overrides.action_type ?? 'file_edit',
  raw_payload: overrides.raw_payload ?? {
    diff: [
      'diff --git a/src/math.ts b/src/math.ts',
      '--- a/src/math.ts',
      '+++ b/src/math.ts',
      '@@ -1,1 +1,1 @@',
      '-export const add = (a,b)=>a-b',
      '+export const add = (a,b)=>a+b',
    ].join('\n'),
  },
  ...overrides,
});
