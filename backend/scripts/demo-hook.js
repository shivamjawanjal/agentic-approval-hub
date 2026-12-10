// Simulates a local coding agent (IDE hook) pausing before a risky action.
// It signs an event, waits for a human decision, then reports the outcome and
// marks the task completed when approved.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const dirname = path.dirname(fileURLToPath(import.meta.url));
const credsFile = path.join(dirname, '.demo-agent.json');
const baseUrl = process.env.API_BASE_URL || 'http://localhost:4000';
const webKey = process.env.WEB_API_KEY || '';

if (!fs.existsSync(credsFile)) {
  console.error('No demo agent found. Run `npm run seed` first.');
  process.exit(1);
}

const creds = JSON.parse(fs.readFileSync(credsFile, 'utf8'));
const sign = (body) => crypto.createHmac('sha256', creds.webhookSecret).update(body).digest('hex');

const scenarios = {
  risky: {
    title: 'Purge stale caches and reload environment',
    actionType: 'shell_cmd',
    rawPayload: { command: 'rm -rf ./tmp/cache .env.local && npm run build' },
  },
  deploy: {
    title: 'Force push hotfix to production branch',
    actionType: 'git_push',
    rawPayload: { command: 'git push --force origin main', logs: 'production deploy pipeline ready' },
  },
  safe: {
    title: 'Add retry helper for HTTP client',
    actionType: 'file_edit',
    rawPayload: {
      diff: [
        'diff --git a/src/lib/http.ts b/src/lib/http.ts',
        '--- a/src/lib/http.ts',
        '+++ b/src/lib/http.ts',
        '@@ -1,3 +1,9 @@',
        '+export async function withRetry(fn, attempts = 3) {',
        '+  for (let i = 0; i < attempts; i += 1) {',
        '+    try { return await fn(); } catch (error) { if (i === attempts - 1) throw error; }',
        '+  }',
        '+}',
      ].join('\n'),
    },
  },
};

const scenarioName = process.argv[2] || 'risky';
const scenario = scenarios[scenarioName] ?? scenarios.risky;
const externalTaskId = `agent-${Date.now()}`;

const event = {
  external_task_id: externalTaskId,
  title: scenario.title,
  action_type: scenario.actionType,
  raw_payload: scenario.rawPayload,
  metadata: { host: 'local-workstation', ide: 'OpenCode', scenario: scenarioName },
};

const body = JSON.stringify(event);
const response = await fetch(`${baseUrl}/api/webhooks/agent-event`, {
  method: 'POST',
  headers: {
    'content-type': 'application/json',
    'x-agent-id': creds.agentId,
    'x-agent-signature': `sha256=${sign(body)}`,
  },
  body,
});

const payload = await response.json();
if (!response.ok) {
  console.error('Webhook rejected:', response.status, payload);
  process.exit(1);
}

const task = payload.data;
console.log('');
console.log(`  Agent paused  : ${task.title}`);
console.log(`  Task id       : ${task.id}`);
console.log(`  Risk          : ${task.riskLevel} (${task.summaryEngine})`);
console.log(`  AI brief      : ${String(task.aiSummary).split('\n').join('\n                  ')}`);
console.log('');
console.log('  Waiting for a human decision (web console or Telegram)…');

const headers = webKey ? { 'x-web-key': webKey } : {};
const deadline = Date.now() + Number(process.env.WAIT_MS || 600000);

while (Date.now() < deadline) {
  await new Promise((resolve) => setTimeout(resolve, 2000));
  const poll = await fetch(`${baseUrl}/api/tasks/${task.id}`, { headers });
  if (!poll.ok) continue;
  const { data: current } = await poll.json();

  if (current.status === 'approved') {
    console.log('  ✅ Approved — resuming agent work.');
    const completeBody = '{}';
    const complete = await fetch(`${baseUrl}/api/tasks/${task.id}/complete`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-agent-id': creds.agentId,
        'x-agent-signature': `sha256=${sign(completeBody)}`,
      },
      body: completeBody,
    });
    console.log('  Task marked completed:', complete.status);
    process.exit(0);
  }

  if (current.status === 'rejected') {
    console.log('  ❌ Rejected — agent aborts the action. Nothing was executed.');
    process.exit(0);
  }

  process.stdout.write('.');
}

console.error('\n  Timed out waiting for a decision.');
process.exit(2);
