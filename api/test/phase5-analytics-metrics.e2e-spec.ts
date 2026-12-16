import './e2e-env';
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

describe('Phase 5: Analytics, Performance Score & Dynamic Metrics/KPI/OKR (e2e)', () => {
  let app: INestApplication;
  let connection: Connection;
  let mailer: LogMailSender;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PasswordHasher)
      .useValue(new PasswordHasher({ logN: 10 }))
      .compile();

    app = moduleRef.createNestApplication();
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
    const collections = await connection.db!.collections();
    await Promise.all(collections.map((c) => c.deleteMany({})));
  });

  afterAll(async () => {
    await app.close();
  });

  async function bootstrap() {
    const owner = await registerAndLogin(app, mailer, {
      username: 'owner5',
      email: 'admin@ktask.test',
      displayName: 'Owner Five',
    });
    const dev = await registerAndLogin(app, mailer, {
      username: 'dev5',
      email: 'dev5@ktask.test',
      displayName: 'Dev Five',
    });

    const ws = await owner.agent
      .post('/api/identity/workspaces')
      .send({ name: 'Phase5 Corp' })
      .expect(201);
    const wsId = ws.body.id as string;

    mailer.clear();
    await owner.agent
      .post('/api/identity/invitations')
      .set(WORKSPACE_HEADER, wsId)
      .send({ email: 'dev5@ktask.test', role: 'WorkspaceMember' })
      .expect(201);
    const invMatch = mailer.sent[0]?.text.match(/\/invite\/([A-Za-z0-9._~%-]+)/);
    await dev.agent
      .post('/api/identity/invitations/accept')
      .send({ token: decodeURIComponent(invMatch![1]) })
      .expect(200);

    const p1 = await owner.agent
      .post('/api/projects')
      .set(WORKSPACE_HEADER, wsId)
      .send({ key: 'ANA', name: 'Analytics Project', type: 'Scrum' })
      .expect(201);
    await owner.agent
      .post(`/api/projects/${p1.body.id}/members`)
      .set(WORKSPACE_HEADER, wsId)
      .send({ userId: dev.userId, role: 'Developer' })
      .expect(204);

    return { owner, dev, wsId, projectId: p1.body.id as string, project: p1.body };
  }

  it('computes project health, flow, workload, performance score, and exact permission tiers', async () => {
    const { owner, dev, wsId, projectId, project } = await bootstrap();
    const statuses = project.defaultWorkflow.statuses as Array<{
      id: string;
      category: string;
    }>;
    const inProgId = statuses.find((s) => s.category === 'InProgress')!.id;
    const doneId = statuses.find((s) => s.category === 'Done')!.id;

    // Create a Task assigned to Dev, move InProgress -> Done
    const task = await owner.agent
      .post('/api/work-items')
      .set(WORKSPACE_HEADER, wsId)
      .send({
        projectId,
        type: 'Task',
        title: 'Ship analytics API',
        storyPoints: 5,
        assigneeId: dev.userId,
        dueDate: new Date(Date.now() + 7 * 86_400_000).toISOString(),
      })
      .expect(201);
    await dev.agent
      .patch(`/api/work-items/${task.body.id}/move`)
      .set(WORKSPACE_HEADER, wsId)
      .send({ statusId: inProgId, order: 0 })
      .expect(200);
    await dev.agent
      .patch(`/api/work-items/${task.body.id}/move`)
      .set(WORKSPACE_HEADER, wsId)
      .send({ statusId: doneId, order: 0 })
      .expect(200);

    // Health, breakdown, flow, CFD all accessible with ProjectRead (Developer)
    const health = await dev.agent
      .get(`/api/analytics/project/${projectId}/health`)
      .set(WORKSPACE_HEADER, wsId)
      .expect(200);
    expect(health.body.score).toBe(100);
    expect(health.body.doneCount).toBe(1);

    // Workload requires AnalyticsSensitiveView (Developer forbidden, Owner allowed)
    await dev.agent
      .get(`/api/analytics/project/${projectId}/workload`)
      .set(WORKSPACE_HEADER, wsId)
      .expect(403);
    const workload = await owner.agent
      .get(`/api/analytics/project/${projectId}/workload`)
      .set(WORKSPACE_HEADER, wsId)
      .expect(200);
    expect(workload.body.length).toBeGreaterThanOrEqual(2);

    // Performance trend: ProjectRead without memberId, AnalyticsSensitiveView with memberId
    await dev.agent
      .get(`/api/analytics/project/${projectId}/performance-trend`)
      .set(WORKSPACE_HEADER, wsId)
      .expect(200);
    await dev.agent
      .get(`/api/analytics/project/${projectId}/performance-trend?memberId=${dev.userId}`)
      .set(WORKSPACE_HEADER, wsId)
      .expect(403);

    // Self performance score works for Dev
    const myPerf = await dev.agent
      .get('/api/analytics/me/performance?period=month')
      .set(WORKSPACE_HEADER, wsId)
      .expect(200);
    expect(myPerf.body.completedItems).toBe(1);
    expect(myPerf.body.score).toBeGreaterThan(80);
    expect(myPerf.body.stage).toBe('high');

    // Exact check order for /members/:userId/performance:
    // 1. Non-owner gets 403
    await dev.agent
      .get(`/api/analytics/members/${owner.userId}/performance?period=invalid`)
      .set(WORKSPACE_HEADER, wsId)
      .expect(403);
    // 2. Owner querying non-member gets 404 with exact message BEFORE period validation
    const notMember = await owner.agent
      .get('/api/analytics/members/non-existent-id/performance?period=invalid')
      .set(WORKSPACE_HEADER, wsId)
      .expect(404);
    expect(notMember.body.error).toBe(
      'That member is not available in this workspace.',
    );
    // 3. Invalid period returns 400 with exact message
    const badPeriod = await owner.agent
      .get(`/api/analytics/members/${dev.userId}/performance?period=yearly`)
      .set(WORKSPACE_HEADER, wsId)
      .expect(400);
    expect(badPeriod.body.error).toBe('period must be week, month or quarter.');

    // Performance settings: read by anyone, PUT by admin/owner only
    await dev.agent
      .get('/api/analytics/performance-settings')
      .set(WORKSPACE_HEADER, wsId)
      .expect(200);
    await dev.agent
      .put('/api/analytics/performance-settings')
      .set(WORKSPACE_HEADER, wsId)
      .send({ timezone: 'UTC', onTimeWeight: 40 })
      .expect(403);
    await owner.agent
      .put('/api/analytics/performance-settings')
      .set(WORKSPACE_HEADER, wsId)
      .send({ timezone: 'UTC', onTimeWeight: 40 })
      .expect(200);
  });

  it('evaluates 14 built-in metrics across WorkItems & TestResults, KPIs, OKRs, and sensitive guards', async () => {
    const { owner, dev, wsId, projectId } = await bootstrap();

    const defs = await owner.agent
      .get('/api/metrics/definitions')
      .set(WORKSPACE_HEADER, wsId)
      .expect(200);
    expect(defs.body).toHaveLength(14);

    // Built-ins cannot be edited or deleted
    await owner.agent
      .delete(`/api/metrics/definitions/${defs.body[0].id}`)
      .set(WORKSPACE_HEADER, wsId)
      .expect(403);

    // Record TestResults and evaluate test_pass_rate built-in metric
    const tc = await owner.agent
      .post(`/api/projects/${projectId}/test-cases`)
      .set(WORKSPACE_HEADER, wsId)
      .send({ title: 'Verify login' })
      .expect(201);
    await owner.agent
      .post(`/api/projects/${projectId}/test-results`)
      .set(WORKSPACE_HEADER, wsId)
      .send({ testCaseId: tc.body.id, status: 'Passed', durationSeconds: 120 })
      .expect(201);
    await owner.agent
      .post(`/api/projects/${projectId}/test-results`)
      .set(WORKSPACE_HEADER, wsId)
      .send({ testCaseId: tc.body.id, status: 'Blocked', durationSeconds: 60 })
      .expect(201);

    const testPassDef = defs.body.find(
      (d: { key: string }) => d.key === 'test_pass_rate',
    );
    const val = await owner.agent
      .get(
        `/api/metrics/definitions/${testPassDef.id}/value?scope=Project&scopeId=${projectId}`,
      )
      .set(WORKSPACE_HEADER, wsId)
      .expect(200);
    // Blocked excluded from executed denominator -> 1 passed / 1 executed = 100%
    expect(val.body.value).toBe(100);
    expect(val.body.sampleSize).toBe(1);

    // Sensitive person field (executedBy) requires AnalyticsSensitiveView
    await dev.agent
      .post('/api/metrics/preview')
      .set(WORKSPACE_HEADER, wsId)
      .send({
        scope: 'Project',
        scopeId: projectId,
        spec: {
          source: 'TestResults',
          aggregation: { type: 'Count' },
          groupBy: 'executedBy',
          unit: 'Count',
        },
      })
      .expect(403);

    // Create KPI + Objective + Key Result backed by test_pass_rate
    const kpi = await owner.agent
      .post('/api/metrics/kpis')
      .set(WORKSPACE_HEADER, wsId)
      .send({
        name: 'Maintain 95% pass rate',
        metricDefinitionId: testPassDef.id,
        scope: 'Project',
        scopeId: projectId,
        targetValue: 95,
        warningValue: 85,
        direction: 'Increase',
        reviewPeriod: 'month',
      })
      .expect(201);
    expect(kpi.body.status).toBe('OnTrack');
    expect(kpi.body.currentValue).toBe(100);

    const obj = await owner.agent
      .post('/api/metrics/objectives')
      .set(WORKSPACE_HEADER, wsId)
      .send({
        title: 'Ship rock-solid Q2 release',
        scope: 'Project',
        scopeId: projectId,
        startDate: new Date(Date.now() - 86_400_000).toISOString(),
        endDate: new Date(Date.now() + 30 * 86_400_000).toISOString(),
      })
      .expect(201);

    const withKr = await owner.agent
      .post(`/api/metrics/objectives/${obj.body.id}/key-results`)
      .set(WORKSPACE_HEADER, wsId)
      .send({
        title: 'Hit 100% test pass rate',
        metricDefinitionId: testPassDef.id,
        startValue: 50,
        targetValue: 100,
        weight: 1,
      })
      .expect(201);
    expect(withKr.body.progress).toBe(1);
    expect(withKr.body.keyResults[0].progress).toBe(1);
  });
});
