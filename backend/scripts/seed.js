// Demo seed: registers a local agent and a handful of tasks covering every
// state so the dashboard has something to show on first run.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildContext } from '../src/context.js';

const dirname = path.dirname(fileURLToPath(import.meta.url));
const credsFile = path.join(dirname, '.demo-agent.json');

const ctx = buildContext();
const agentName = process.env.DEMO_AGENT_NAME || 'OpenCode-Dell';

let agentRecord = ctx.repos.agents.findByName(agentName);
let webhookSecret = agentRecord?.webhookSecret ?? '';
let created = false;

if (!agentRecord) {
  const result = ctx.services.agents.register({ name: agentName });
  agentRecord = result.agent;
  webhookSecret = result.webhookSecret;
  created = true;
}

fs.writeFileSync(
  credsFile,
  JSON.stringify(
    {
      agentId: agentRecord.id,
      name: agentRecord.name,
      webhookSecret,
      createdAt: new Date().toISOString(),
    },
    null,
    2,
  ),
);

const samples = [
  {
    externalTaskId: 'demo-1001',
    title: 'Fix flaky auth session test',
    actionType: 'file_edit',
    rawPayload: {
      diff: [
        'diff --git a/src/auth/session.test.ts b/src/auth/session.test.ts',
        'index 1111111..2222222 100644',
        '--- a/src/auth/session.test.ts',
        '+++ b/src/auth/session.test.ts',
        '@@ -12,7 +12,7 @@ describe("session", () => {',
        '-  await page.click("#login");',
        '+  await page.getByTestId("login").click();',
        '   expect(await page.textContent("#user")).toBe("shivam");',
      ].join('\n'),
    },
  },
  {
    externalTaskId: 'demo-1002',
    title: 'Clean up generated build artefacts',
    actionType: 'shell_cmd',
    rawPayload: { command: 'rm -rf ./dist ./node_modules/.cache && cat .env.local' },
  },
  {
    externalTaskId: 'demo-1003',
    title: 'Push release branch to origin',
    actionType: 'git_push',
    rawPayload: { command: 'git push origin release/2026-12' },
  },
  {
    externalTaskId: 'demo-1004',
    title: 'Apply legacy sessions cleanup migration',
    actionType: 'shell_cmd',
    rawPayload: {
      command: 'psql "$DATABASE_URL" -c "DROP TABLE legacy_sessions"',
      logs: 'connecting to production replica us-east-1…',
    },
  },
];

const decisions = {
  'demo-1001': { decision: 'approved', channel: 'web', actor: 'seed', complete: true },
  'demo-1002': { decision: 'rejected', channel: 'telegram', actor: '@seed', note: 'Touches .env — rotate keys first.' },
  'demo-1003': { decision: 'approved', channel: 'telegram', actor: '@seed' },
};

for (const sample of samples) {
  if (ctx.repos.tasks.findByExternalId(agentRecord.id, sample.externalTaskId)) continue;

  const { task } = await ctx.services.tasks.createFromAgent({ agent: agentRecord, input: sample });
  const plan = decisions[task.externalTaskId];

  if (plan) {
    ctx.services.tasks.decide({
      taskId: task.id,
      decision: plan.decision,
      channel: plan.channel,
      actor: plan.actor,
      note: plan.note ?? null,
    });
    if (plan.complete) {
      ctx.services.tasks.complete({ taskId: task.id, actor: agentRecord.name });
    }
  }
}

const counts = ctx.repos.tasks.countsByStatus();

console.log('');
console.log('  Demo data ready');
console.log(`  agent     : ${agentRecord.name} (${agentRecord.id})`);
console.log(`  credentials: ${credsFile}`);
console.log(`  tasks     : ${JSON.stringify(counts)}`);
console.log(`  audit     : ${ctx.repos.audit.list({ limit: 1000 }).total} entries`);
if (created) {
  console.log('  note      : first run created the demo agent');
}
console.log('');
console.log('  Next: npm run dev  →  open the web console at http://localhost:5173');
console.log('        npm run demo  →  simulate an agent pausing for approval');
console.log('');
