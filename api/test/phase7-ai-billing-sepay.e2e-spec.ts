import './e2e-env';
import './sepay-e2e-env';
import type { INestApplication } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { PasswordHasher } from '@nestjs/authentication';
import type { Connection } from 'mongoose';
import request from 'supertest';
import { WORKSPACE_HEADER } from '@ktask/contracts';
import { LogMailSender } from '../src/adapters/mail/log-mail-sender';
import { AppModule } from '../src/app.module';
import { setupApp } from '../src/app.setup';
import { LLM_CLIENT, type LlmClient } from '../src/core/ports/llm-client';
import { signSePayWebhook } from '../src/modules/billing';

class FakeLlmClient implements LlmClient {
  calls = 0;

  generateText() {
    this.calls += 1;
    return Promise.resolve({
      text: 'Fake LLM structured response',
      model: 'fake-llm-v1',
      promptTokens: 42,
      completionTokens: 18,
    });
  }

  generateJson<T>(options: { fallback: () => T; parse: (raw: unknown) => T }) {
    this.calls += 1;
    return Promise.resolve({
      data: options.fallback(),
      model: 'fake-llm-v1',
      promptTokens: 50,
      completionTokens: 25,
    });
  }
}

async function registerAndLogin(
  app: INestApplication,
  mailer: LogMailSender,
  creds: { username: string; email: string; displayName: string },
) {
  mailer.clear();
  const agent = request.agent(app.getHttpServer());
  const reg = await agent
    .post('/api/auth/register')
    .send({ ...creds, password: 'Strong-Password-123!' });
  expect(reg.status).toBe(201);
  const tokMatch = mailer.sent[0]?.text.match(/token=([A-Za-z0-9._~%-]+)/);
  if (tokMatch) {
    await agent
      .post('/api/auth/email/verify')
      .send({ token: decodeURIComponent(tokMatch[1]) });
  }
  return { agent, userId: reg.body.userId as string };
}

describe('Phase 7: F16 Billing, F17 SePay Payments & F14 AI/Agents (e2e)', () => {
  let app: INestApplication;
  let connection: Connection;
  let mailer: LogMailSender;
  let fakeLlm: FakeLlmClient;

  beforeAll(async () => {
    fakeLlm = new FakeLlmClient();
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PasswordHasher)
      .useValue(new PasswordHasher({ logN: 10 }))
      .overrideProvider(LLM_CLIENT)
      .useValue(fakeLlm)
      .compile();

    app = moduleRef.createNestApplication({ rawBody: true });
    setupApp(app);
    await app.init();
    connection = moduleRef.get<Connection>(getConnectionToken());
    mailer = app.get(LogMailSender);
    await Promise.all(
      Object.values(connection.models).map((m) => m.createIndexes()),
    );
  });

  beforeEach(async () => {
    mailer.clear();
    fakeLlm.calls = 0;
    const collections = await connection.db!.collections();
    await Promise.all(collections.map((c) => c.deleteMany({})));
  });

  afterAll(async () => {
    await app.close();
  });

  it('enforces real entitlements, quotas, optimistic concurrency, platform admin & SePay VietQR payment lifecycle', async () => {
    const admin = await registerAndLogin(app, mailer, {
      username: 'platadmin7',
      email: 'admin@ktask.test',
      displayName: 'Platform Admin',
    });
    const member = await registerAndLogin(app, mailer, {
      username: 'member7',
      email: 'member7@ktask.test',
      displayName: 'Regular Member',
    });

    const wsRes = await admin.agent
      .post('/api/identity/workspaces')
      .send({ name: 'Billing Corp' })
      .expect(201);
    const wsId = wsRes.body.id as string;

    // Invite member7 as WorkspaceAdmin (not owner)
    mailer.clear();
    await admin.agent
      .post('/api/identity/invitations')
      .set(WORKSPACE_HEADER, wsId)
      .send({ email: 'member7@ktask.test', role: 'WorkspaceAdmin' })
      .expect(201);
    const invToken = mailer.sent[0]?.text.match(/\/invite\/([A-Za-z0-9._~%-]+)/)![1];
    await member.agent
      .post('/api/identity/invitations/accept')
      .send({ token: decodeURIComponent(invToken) })
      .expect(200);

    // 1. Auto-created 14-day business-2026 trial with 10 seats
    const subRes = await admin.agent
      .get('/api/billing/subscription')
      .set(WORKSPACE_HEADER, wsId)
      .expect(200);
    expect(subRes.body.status).toBe('Trialing');
    expect(subRes.body.plan.code).toBe('business-2026');
    expect(subRes.body.seats).toBe(10);
    expect(subRes.body.effectiveFeatures).toContain('Mcp');
    expect(subRes.body.effectiveFeatures).toContain('PerformanceKpis');
    const subVersion = subRes.body.version as number;

    // Non-platform-admin blocked from /api/platform/* with exact message
    const nonPlat = await member.agent.get('/api/platform/subscriptions');
    expect(nonPlat.status).toBe(403);
    expect(nonPlat.body.error).toBe(
      'Only platform administrators can manage subscriptions.',
    );

    // Non-owner blocked from creating invoices
    const nonOwnerQuote = await member.agent
      .post('/api/billing/quote')
      .set(WORKSPACE_HEADER, wsId)
      .send({ planCode: 'team-2026', interval: 'Month', seats: 3 });
    expect(nonOwnerQuote.status).toBe(403);

    // 2. Platform admin downgrades workspace to Expired (falls back to free: max 3 projects, no MCP)
    const staleWrite = await admin.agent
      .put(`/api/platform/subscriptions/${wsId}`)
      .send({
        planCode: 'free',
        status: 'Expired',
        interval: 'None',
        seats: 5,
        notes: 'Test stale write',
        version: subVersion + 99,
      });
    expect(staleWrite.status).toBe(409);
    expect(staleWrite.body.error).toBe(
      'Send the version you read, so a change made since then is not overwritten.',
    );

    await admin.agent
      .put(`/api/platform/subscriptions/${wsId}`)
      .send({
        planCode: 'free',
        status: 'Expired',
        interval: 'None',
        seats: 5,
        notes: 'Simulate trial expiry',
        version: subVersion,
      })
      .expect(200);

    // Feature gate enforced: MCP token creation returns 403 feature_not_in_plan
    const mcpBlocked = await admin.agent
      .post('/api/identity/mcp-tokens')
      .set(WORKSPACE_HEADER, wsId)
      .send({ name: 'Should fail on free' });
    expect(mcpBlocked.status).toBe(403);
    expect(mcpBlocked.body.code).toBe('feature_not_in_plan');

    // Quota enforced: Free plan allows 3 projects; 4th fails with 409 quota_exceeded
    for (let i = 1; i <= 3; i += 1) {
      await admin.agent
        .post('/api/projects')
        .set(WORKSPACE_HEADER, wsId)
        .send({ name: `Proj ${i}`, key: `P${i}`, type: 'Scrum' })
        .expect(201);
    }
    const fourthProj = await admin.agent
      .post('/api/projects')
      .set(WORKSPACE_HEADER, wsId)
      .send({ name: 'Proj 4', key: 'P4', type: 'Scrum' });
    expect(fourthProj.status).toBe(409);
    expect(fourthProj.body.code).toBe('quota_exceeded');

    // Protected plan cannot be deleted
    const delProtected = await admin.agent.delete('/api/platform/plans/free');
    expect(delProtected.status).toBe(409);

    // 3. F17 SePay: Owner quotes & creates Team invoice (3 seats x 150,000 = 450,000 VND)
    const quoteRes = await admin.agent
      .post('/api/billing/quote')
      .set(WORKSPACE_HEADER, wsId)
      .send({ planCode: 'team-2026', interval: 'Month', seats: 3 })
      .expect(200);
    expect(quoteRes.body.amount).toBe(450_000);
    expect(quoteRes.body.kind).toBe('New');

    const inv1 = await admin.agent
      .post('/api/billing/invoices')
      .set(WORKSPACE_HEADER, wsId)
      .send({ planCode: 'team-2026', interval: 'Month', seats: 3 })
      .expect(201);
    const inv2 = await admin.agent
      .post('/api/billing/invoices')
      .set(WORKSPACE_HEADER, wsId)
      .send({ planCode: 'team-2026', interval: 'Month', seats: 3 })
      .expect(201);

    // First invoice automatically voided when second created
    const inv1Reload = await admin.agent
      .get(`/api/billing/invoices/${inv1.body.id as string}`)
      .set(WORKSPACE_HEADER, wsId)
      .expect(200);
    expect(inv1Reload.body.status).toBe('Void');
    expect(inv2.body.status).toBe('Open');
    expect(inv2.body.paymentInstructions.qrImageUrl).toContain('vietqr.app/img');
    const payCode = inv2.body.paymentCode as string;

    const sendSignedSePay = (
      payloadObj: Record<string, unknown>,
      override?: { ts?: number; sig?: string },
    ) => {
      const raw = JSON.stringify(payloadObj);
      const ts = override?.ts ?? Math.floor(Date.now() / 1000);
      const sig =
        override?.sig ??
        signSePayWebhook(process.env.SEPAY_WEBHOOK_SECRET!, ts, raw);
      return request(app.getHttpServer())
        .post('/api/webhooks/sepay')
        .set('Content-Type', 'application/json')
        .set('X-SePay-Timestamp', String(ts))
        .set('X-SePay-Signature', sig)
        .send(raw);
    };

    // Bad signature -> 401
    const badSig = await sendSignedSePay(
      {
        id: 1001,
        gateway: 'VCB',
        transactionDate: '2026-12-11 08:00:00',
        accountNumber: '1012345678',
        code: payCode,
        content: payCode,
        transferType: 'in',
        transferAmount: 450_000,
        referenceCode: 'FT001',
      },
      { sig: 'sha256=deadbeef' },
    );
    expect(badSig.status).toBe(401);

    // Stale timestamp (>5 min) -> 401
    const staleTs = await sendSignedSePay(
      {
        id: 1002,
        gateway: 'VCB',
        transactionDate: '2026-12-11 08:00:00',
        accountNumber: '1012345678',
        code: payCode,
        content: payCode,
        transferType: 'in',
        transferAmount: 450_000,
        referenceCode: 'FT002',
      },
      { ts: Math.floor(Date.now() / 1000) - 600 },
    );
    expect(staleTs.status).toBe(401);

    // Partial payment (200,000 VND) -> invoice stays Open with 250,000 remaining
    const partialRes = await sendSignedSePay({
      id: 2001,
      gateway: 'VCB',
      transactionDate: '2026-12-11 08:01:00',
      accountNumber: '1012345678',
      code: payCode,
      content: `Transfer ${payCode}`,
      transferType: 'in',
      transferAmount: 200_000,
      referenceCode: 'FT2001',
    });
    expect(partialRes.status).toBe(200);
    expect(partialRes.body).toEqual({ success: true });

    const invAfterPartial = await admin.agent
      .get(`/api/billing/invoices/${inv2.body.id as string}`)
      .set(WORKSPACE_HEADER, wsId)
      .expect(200);
    expect(invAfterPartial.body.status).toBe('Open');
    expect(invAfterPartial.body.amountPaid).toBe(200_000);
    expect(invAfterPartial.body.remainingAmount).toBe(250_000);

    // Remaining payment (250,000 VND, code null -> extracted from content!) activates Team plan!
    const finishPayload = {
      id: 2002,
      gateway: 'VCB',
      transactionDate: '2026-12-11 08:02:00',
      accountNumber: '1012345678',
      code: null,
      content: `KTASK thanh toan ${payCode.toLowerCase()} xong`,
      transferType: 'in',
      transferAmount: 250_000,
      referenceCode: 'FT2002',
    };
    const finishRes = await sendSignedSePay(finishPayload);
    expect(finishRes.status).toBe(200);
    expect(finishRes.body).toEqual({ success: true });

    // Replaying exact same webhook id returns 200 and does NOT double-credit
    const replayRes = await sendSignedSePay(finishPayload);
    expect(replayRes.status).toBe(200);
    expect(replayRes.body).toEqual({ success: true });

    const invPaid = await admin.agent
      .get(`/api/billing/invoices/${inv2.body.id as string}`)
      .set(WORKSPACE_HEADER, wsId)
      .expect(200);
    expect(invPaid.body.status).toBe('Paid');
    expect(invPaid.body.amountPaid).toBe(450_000);

    const subActive = await admin.agent
      .get('/api/billing/subscription')
      .set(WORKSPACE_HEADER, wsId)
      .expect(200);
    expect(subActive.body.status).toBe('Active');
    expect(subActive.body.plan.code).toBe('team-2026');
    expect(subActive.body.seats).toBe(3);

    // MCP feature is now unlocked immediately!
    const mcpNowOk = await admin.agent
      .post('/api/identity/mcp-tokens')
      .set(WORKSPACE_HEADER, wsId)
      .send({ name: 'Unlocked after SePay payment' });
    expect(mcpNowOk.status).toBe(201);

    // Unmatched payment -> visible in /api/platform/payments?status=Unmatched & ignorable
    await sendSignedSePay({
      id: 3001,
      gateway: 'VCB',
      transactionDate: '2026-12-11 08:05:00',
      accountNumber: '1012345678',
      code: null,
      content: 'Random transfer without code',
      transferType: 'in',
      transferAmount: 50_000,
      referenceCode: 'FT3001',
    }).expect(200);

    const unmatched = await admin.agent
      .get('/api/platform/payments?status=Unmatched')
      .expect(200);
    expect(unmatched.body).toHaveLength(1);
    const unmatchedId = unmatched.body[0].id as string;

    const ignored = await admin.agent
      .post(`/api/platform/payments/${unmatchedId}/ignore`)
      .send({ reason: 'Non-Ktask transfer' })
      .expect(200);
    expect(ignored.body.status).toBe('Ignored');
  });

  it('runs F14 AI assists and propose-only AG-UI SSE agents without DB writes and enforces permissions & quota', async () => {
    const owner = await registerAndLogin(app, mailer, {
      username: 'aiowner7',
      email: 'admin@ktask.test',
      displayName: 'AI Owner',
    });
    const viewer = await registerAndLogin(app, mailer, {
      username: 'aiviewer7',
      email: 'aiviewer7@ktask.test',
      displayName: 'AI Viewer',
    });

    const wsId = (
      await owner.agent
        .post('/api/identity/workspaces')
        .send({ name: 'AI Corp' })
        .expect(201)
    ).body.id as string;

    // Invite viewer
    mailer.clear();
    await owner.agent
      .post('/api/identity/invitations')
      .set(WORKSPACE_HEADER, wsId)
      .send({ email: 'aiviewer7@ktask.test', role: 'WorkspaceMember' })
      .expect(201);
    const invTok = mailer.sent[0]?.text.match(/\/invite\/([A-Za-z0-9._~%-]+)/)![1];
    await viewer.agent
      .post('/api/identity/invitations/accept')
      .send({ token: decodeURIComponent(invTok) })
      .expect(200);

    const projectId = (
      await owner.agent
        .post('/api/projects')
        .set(WORKSPACE_HEADER, wsId)
        .send({ name: 'AI Project', key: 'AIP', type: 'Scrum' })
        .expect(201)
    ).body.id as string;

    await owner.agent
      .post(`/api/projects/${projectId}/members`)
      .set(WORKSPACE_HEADER, wsId)
      .send({ userId: viewer.userId, role: 'Viewer' })
      .expect(204);

    // Create 1 Epic & 1 Sprint for agents to read
    const epicId = (
      await owner.agent
        .post('/api/work-items')
        .set(WORKSPACE_HEADER, wsId)
        .send({ projectId, type: 'Epic', title: 'Checkout v2', priority: 'High' })
        .expect(201)
    ).body.id as string;

    const sprintId = (
      await owner.agent
        .post(`/api/sprints?projectId=${projectId}`)
        .set(WORKSPACE_HEADER, wsId)
        .send({
          name: 'Sprint 1',
          startDate: new Date().toISOString(),
          endDate: new Date(Date.now() + 14 * 86_400_000).toISOString(),
        })
        .expect(201)
    ).body.id as string;

    // Text assist succeeds for owner, 403 for Viewer
    const enhOk = await owner.agent
      .post('/api/ai/enhance-description')
      .set(WORKSPACE_HEADER, wsId)
      .send({ projectId, title: 'Fix checkout', description: 'slow' })
      .expect(200);
    expect(enhOk.body.text).toBe('Fake LLM structured response');
    expect(enhOk.body.promptVersion).toBe('enhance-description@v1');

    const viewerBlocked = await viewer.agent
      .post('/api/ai/enhance-description')
      .set(WORKSPACE_HEADER, wsId)
      .send({ projectId, title: 'Fix checkout', description: 'slow' });
    expect(viewerBlocked.status).toBe(403);

    // Propose-only SSE agents stream AG-UI events and NEVER write to work_items
    const draftSse = await owner.agent
      .post('/api/agents/work-item-draft')
      .set(WORKSPACE_HEADER, wsId)
      .send({ projectId, prompt: 'High priority bug fixing login timeout' })
      .expect(200);
    expect(draftSse.headers['content-type']).toContain('text/event-stream');
    expect(draftSse.text).toContain('event: RUN_STARTED');
    expect(draftSse.text).toContain('event: TOOL_CALL_START');
    expect(draftSse.text).toContain('event: STATE_SNAPSHOT');
    expect(draftSse.text).toContain('event: RUN_FINISHED');

    const breakdownSse = await owner.agent
      .post('/api/agents/epic-breakdown')
      .set(WORKSPACE_HEADER, wsId)
      .send({ projectId, epicId })
      .expect(200);
    expect(breakdownSse.text).toContain('event: STATE_SNAPSHOT');

    const planSse = await owner.agent
      .post('/api/agents/sprint-planner')
      .set(WORKSPACE_HEADER, wsId)
      .send({ projectId, sprintId })
      .expect(200);
    expect(planSse.text).toContain('event: STATE_SNAPSHOT');

    const riskSse = await owner.agent
      .post('/api/agents/delivery-risk')
      .set(WORKSPACE_HEADER, wsId)
      .send({ projectId })
      .expect(200);
    expect(riskSse.text).toContain('event: STATE_SNAPSHOT');

    const querySse = await owner.agent
      .post('/api/agents/query-builder')
      .set(WORKSPACE_HEADER, wsId)
      .send({ projectId, prompt: 'All high priority overdue bugs' })
      .expect(200);
    expect(querySse.text).toContain('event: STATE_SNAPSHOT');

    // Verify ZERO work items were written by any agent (only the 1 Epic we created exists!)
    const itemsAfter = await owner.agent
      .get(`/api/work-items/project/${projectId}`)
      .set(WORKSPACE_HEADER, wsId)
      .expect(200);
    expect(itemsAfter.body.total).toBe(1);

    // Verify AI request meter incremented accurately (1 assist + 5 agents = 6)
    const subNow = await owner.agent
      .get('/api/billing/subscription')
      .set(WORKSPACE_HEADER, wsId)
      .expect(200);
    const aiMeter = (
      subNow.body.usage as Array<{ limit: string; used: number }>
    ).find((u) => u.limit === 'AiRequests');
    expect(aiMeter?.used).toBe(6);

    // Cap AI requests to 6 via override -> 7th request fails with 409 quota_exceeded!
    await owner.agent
      .put(`/api/platform/subscriptions/${wsId}`)
      .send({
        planCode: 'business-2026',
        status: 'Trialing',
        interval: 'None',
        seats: 10,
        entitlementOverrides: { limits: { AiRequests: 6 }, perSeat: {}, features: [] },
        notes: 'Cap AI requests for quota test',
        version: subNow.body.version,
      })
      .expect(200);

    const quotaHit = await owner.agent
      .post('/api/ai/generate-ac')
      .set(WORKSPACE_HEADER, wsId)
      .send({ projectId, title: 'Exceeded', description: '' });
    expect(quotaHit.status).toBe(409);
    expect(quotaHit.body.code).toBe('quota_exceeded');
  });
});
