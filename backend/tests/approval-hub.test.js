import { createTestApp, postWebhook, registerAgent, sampleEvent } from './_helpers.js';

describe('Agentic Approval Hub', () => {
  test('1. valid webhook ingestion creates a pending task and records audit entries', async () => {
    const { api, context } = createTestApp();
    const { agent, webhookSecret } = registerAgent(context, { name: 'OpenCode-Dell' });

    const response = await postWebhook(api, {
      agentId: agent.id,
      secret: webhookSecret,
      body: sampleEvent({ external_task_id: 'evt-1', title: 'Fix add() regression' }),
    });

    expect(response.status).toBe(201);
    expect(response.body.duplicate).toBe(false);
    expect(response.body.data.status).toBe('pending');
    expect(response.body.data.agentName).toBe('OpenCode-Dell');
    expect(response.body.data.riskLevel).toBe('low');

    const audit = context.repos.audit.list({ taskId: response.body.data.id, limit: 20 });
    const events = audit.items.map((entry) => entry.eventType);
    expect(events).toEqual(expect.arrayContaining(['CREATED', 'SUMMARIZED']));
  });

  test('2. invalid HMAC signature is rejected and writes zero records', async () => {
    const { api, context } = createTestApp();
    const { agent } = registerAgent(context);

    const response = await postWebhook(api, {
      agentId: agent.id,
      secret: 'wrong-secret-not-matching',
      body: sampleEvent({ external_task_id: 'bad-sig' }),
    });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');

    const tasks = context.repos.tasks.list({ limit: 10 });
    expect(tasks.total).toBe(0);
    expect(context.repos.audit.list({ limit: 10 }).total).toBe(1); // AGENT_REGISTERED only
  });

  test('3. missing action_type or empty raw_payload is rejected with 400', async () => {
    const { api, context } = createTestApp();
    const { agent, webhookSecret } = registerAgent(context);

    const missingAction = await postWebhook(api, {
      agentId: agent.id,
      secret: webhookSecret,
      body: {
        external_task_id: 'x-1',
        title: 'No action type',
        raw_payload: { command: 'echo hi' },
      },
    });
    expect(missingAction.status).toBe(400);
    expect(missingAction.body.error.code).toBe('VALIDATION_ERROR');

    const emptyPayload = await postWebhook(api, {
      agentId: agent.id,
      secret: webhookSecret,
      body: {
        external_task_id: 'x-2',
        title: 'Empty payload',
        action_type: 'shell_cmd',
        raw_payload: {},
      },
    });
    expect(emptyPayload.status).toBe(400);
    expect(emptyPayload.body.error.message).toMatch(/raw_payload/i);
    expect(context.repos.tasks.list({ limit: 10 }).total).toBe(0);
  });

  test('4. duplicate external_task_id is idempotent and does not create a second task', async () => {
    const { api, context } = createTestApp();
    const { agent, webhookSecret } = registerAgent(context);

    const first = await postWebhook(api, {
      agentId: agent.id,
      secret: webhookSecret,
      body: sampleEvent({ external_task_id: 'same-evt' }),
    });
    const second = await postWebhook(api, {
      agentId: agent.id,
      secret: webhookSecret,
      body: sampleEvent({ external_task_id: 'same-evt', title: 'different title' }),
    });

    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    expect(second.body.duplicate).toBe(true);
    expect(second.body.data.id).toBe(first.body.data.id);
    expect(context.repos.tasks.list({ limit: 10 }).total).toBe(1);
  });

  test('5. approving a pending task records decision, timestamp and an APPROVED audit entry', async () => {
    const { api, context } = createTestApp();
    const { agent, webhookSecret } = registerAgent(context);
    const created = await postWebhook(api, {
      agentId: agent.id,
      secret: webhookSecret,
      body: sampleEvent({ external_task_id: 'approve-me' }),
    });

    const decision = await api
      .post(`/api/tasks/${created.body.data.id}/decision`)
      .send({ decision: 'approved', actor: 'shivam', note: 'Looks safe' });

    expect(decision.status).toBe(200);
    expect(decision.body.data.status).toBe('approved');
    expect(decision.body.data.decidedBy).toBe('web');
    expect(decision.body.data.decidedAt).toBeTruthy();

    const audit = context.repos.audit.list({ taskId: created.body.data.id, limit: 20 });
    const approved = audit.items.find((entry) => entry.eventType === 'APPROVED');
    expect(approved).toBeTruthy();
    expect(approved.actor).toBe('web:shivam');
    expect(approved.metadata.note).toBe('Looks safe');
  });

  test('6. double decision is rejected with 409 (approved then rejected)', async () => {
    const { api, context } = createTestApp();
    const { agent, webhookSecret } = registerAgent(context);
    const created = await postWebhook(api, {
      agentId: agent.id,
      secret: webhookSecret,
      body: sampleEvent({ external_task_id: 'double' }),
    });

    const first = await api.post(`/api/tasks/${created.body.data.id}/decision`).send({ decision: 'approved' });
    const second = await api.post(`/api/tasks/${created.body.data.id}/decision`).send({ decision: 'rejected' });

    expect(first.status).toBe(200);
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('TASK_ALREADY_DECIDED');

    const task = context.repos.tasks.findById(created.body.data.id);
    expect(task.status).toBe('approved');
  });

  test('7. completing a pending task is rejected with 422', async () => {
    const { api, context } = createTestApp();
    const { agent, webhookSecret } = registerAgent(context);
    const created = await postWebhook(api, {
      agentId: agent.id,
      secret: webhookSecret,
      body: sampleEvent({ external_task_id: 'complete-too-early' }),
    });

    const response = await api.post(`/api/tasks/${created.body.data.id}/complete`).send({});

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('TASK_NOT_APPROVED');
    expect(context.repos.tasks.findById(created.body.data.id).status).toBe('pending');
  });

  test('8. Gemini summarizer structured output is parsed into summary, risk and affected files', async () => {
    const geminiClient = {
      enabled: true,
      model: 'test-model',
      generateJson: async () => ({
        summary: 'Runs the test suite for the auth module.\nNo destructive commands detected.\nSafe to approve.',
        risk_level: 'low',
        affected_files: ['src/auth/session.test.ts'],
        risk_reasons: ['test-only change'],
      }),
    };
    const { api, context } = createTestApp({ geminiClient });
    const { agent, webhookSecret } = registerAgent(context);

    const response = await postWebhook(api, {
      agentId: agent.id,
      secret: webhookSecret,
      body: sampleEvent({ external_task_id: 'ai-structured' }),
    });

    expect(response.status).toBe(201);
    expect(response.body.data.summaryEngine).toBe('gemini');
    expect(response.body.data.riskLevel).toBe('low');
    expect(response.body.data.affectedFiles).toContain('src/auth/session.test.ts');
    expect(response.body.data.aiSummary).toMatch(/auth module/);
  });

  test('9. Gemini timeout/failure falls back to rule-based analysis and still flags high risk', async () => {
    const geminiClient = {
      enabled: true,
      model: 'test-model',
      generateJson: async () => {
        const error = new Error('Gemini timed out');
        error.name = 'AbortError';
        throw error;
      },
    };
    const { api, context } = createTestApp({ geminiClient });
    const { agent, webhookSecret } = registerAgent(context);

    const response = await postWebhook(api, {
      agentId: agent.id,
      secret: webhookSecret,
      body: sampleEvent({
        external_task_id: 'ai-fallback',
        title: 'Clean temp folder',
        action_type: 'shell_cmd',
        raw_payload: { command: 'rm -rf ./tmp && cat .env' },
      }),
    });

    expect(response.status).toBe(201);
    expect(response.body.data.summaryEngine).toBe('fallback');
    expect(response.body.data.riskLevel).toBe('high');
    expect(response.body.data.riskReasons.join(' ')).toMatch(/rm -rf|\.env/i);
    expect(response.body.data.aiSummary).toMatch(/Risk high/i);
  });

  test('10. high/medium risk task dispatches a Telegram alert with Approve and Reject buttons', async () => {
    const calls = [];
    const telegramSender = {
      enabled: true,
      sendTaskAlert: async (payload) => {
        calls.push(payload);
        return { messageId: 'msg-42', chatId: 'chat-1' };
      },
      answerCallbackQuery: async () => null,
      editMessageText: async () => null,
    };

    const { api, context } = createTestApp({ telegramSender, config: { notifyMinRisk: 'medium' } });
    const { agent, webhookSecret } = registerAgent(context);

    const response = await postWebhook(api, {
      agentId: agent.id,
      secret: webhookSecret,
      body: sampleEvent({
        external_task_id: 'notify-me',
        title: 'Push release branch',
        action_type: 'git_push',
        raw_payload: { command: 'git push origin release/2026-12' },
      }),
    });

    expect(response.status).toBe(201);
    expect(calls).toHaveLength(1);
    expect(calls[0].text).toMatch(/Push release branch/);
    const buttons = calls[0].buttons.flat();
    expect(buttons.some((b) => b.callback_data === `decision:approve:${response.body.data.id}`)).toBe(true);
    expect(buttons.some((b) => b.callback_data === `decision:reject:${response.body.data.id}`)).toBe(true);

    const deliveries = context.repos.deliveries.listByTask(response.body.data.id);
    expect(deliveries[0].deliveryStatus).toBe('sent');
    expect(deliveries[0].messageId).toBe('msg-42');
  });

  test('11. GET /api/tasks supports status/risk filtering and pagination metadata', async () => {
    const { api, context } = createTestApp();
    const { agent, webhookSecret } = registerAgent(context);

    const events = [
      sampleEvent({ external_task_id: 'p1', title: 'A', action_type: 'file_edit' }),
      sampleEvent({ external_task_id: 'p2', title: 'B', action_type: 'shell_cmd', raw_payload: { command: 'rm -rf /tmp/build' } }),
      sampleEvent({ external_task_id: 'p3', title: 'C', action_type: 'file_edit' }),
      sampleEvent({ external_task_id: 'p4', title: 'D', action_type: 'git_push', raw_payload: { command: 'git push origin main' } }),
      sampleEvent({ external_task_id: 'p5', title: 'E', action_type: 'file_edit' }),
      sampleEvent({ external_task_id: 'p6', title: 'F', action_type: 'file_edit' }),
    ];

    for (const event of events) {
      const res = await postWebhook(api, { agentId: agent.id, secret: webhookSecret, body: event });
      expect(res.status).toBe(201);
    }

    // Move one out of "pending" so the filter has something to exclude.
    const all = context.repos.tasks.list({ limit: 10 });
    await api.post(`/api/tasks/${all.items[0].id}/decision`).send({ decision: 'approved' });

    const page2 = await api.get('/api/tasks?status=pending&page=2&limit=2');
    expect(page2.status).toBe(200);
    expect(page2.body.data).toHaveLength(2);
    expect(page2.body.pagination).toMatchObject({
      page: 2,
      limit: 2,
      total: 5,
      totalPages: 3,
      hasNext: true,
      hasPrev: true,
    });
    expect(page2.body.data.every((task) => task.status === 'pending')).toBe(true);

    const highOnly = await api.get('/api/tasks?risk=high');
    expect(highOnly.status).toBe(200);
    expect(highOnly.body.data.length).toBeGreaterThanOrEqual(1);
    expect(highOnly.body.data.every((task) => task.riskLevel === 'high')).toBe(true);
  });

  test('12. audit log is append-only: repository rejects UPDATE/DELETE and SQL triggers block raw tampering', async () => {
    const { context } = createTestApp();
    const { agent, webhookSecret } = registerAgent(context, { name: 'Audit-Agent' });

    // Use the API path so a real task/audit chain exists.
    const { api } = { api: (await import('supertest')).default((await import('../src/app.js')).createApp(context)) };
    await postWebhook(api, {
      agentId: agent.id,
      secret: webhookSecret,
      body: sampleEvent({ external_task_id: 'immutable' }),
    });

    const audit = context.repos.audit.list({ limit: 10 });
    expect(audit.total).toBeGreaterThan(0);
    const entry = audit.items[0];

    expect(() => context.repos.audit.update(entry.id, { actor: 'hacker' })).toThrow(/append-only|read-only/i);
    expect(() => context.repos.audit.delete(entry.id)).toThrow(/append-only|read-only/i);

    // Even a raw SQL attempt is blocked by the SQLite trigger.
    expect(() => context.db.prepare('UPDATE audit_logs SET actor = ? WHERE id = ?').run('hacker', entry.id)).toThrow(
      /append-only/i,
    );
    expect(() => context.db.prepare('DELETE FROM audit_logs WHERE id = ?').run(entry.id)).toThrow(/append-only/i);

    // The chain is still intact.
    expect(context.services.audit.verifyChain()).toEqual(
      expect.objectContaining({ valid: true, checked: audit.total }),
    );
  });
});
