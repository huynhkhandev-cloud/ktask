import './e2e-env';
import { MCP_TOOLS } from '../src/modules/mcp/domain/mcp-oauth.policy';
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
import { BillingUseCase } from '../src/modules/billing/application/use-cases/billing.use-case';

async function registerAndVerify(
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

describe('Deep API Coverage Suite: Projects, Analytics, Metrics, MCP, AI, Billing, Integrations (e2e)', () => {
  let app: INestApplication;
  let connection: Connection;
  let mailer: LogMailSender;
  let billingUseCase: BillingUseCase;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PasswordHasher)
      .useValue(new PasswordHasher({ logN: 10 }))
      .compile();
    app = moduleRef.createNestApplication({ rawBody: true });
    setupApp(app);
    await app.init();
    connection = app.get<Connection>(getConnectionToken());
    mailer = app.get(LogMailSender);
    billingUseCase = app.get(BillingUseCase);
    await connection.dropDatabase();
    for (const model of Object.values(connection.models)) {
      await model.createIndexes();
    }
    await billingUseCase.ensureSeedPlans();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('covers projects, groups, workflows, links/templates, analytics, metrics, 55+ MCP tools, AI assists/agents, integrations, and billing admin', async () => {
    const owner = await registerAndVerify(app, mailer, {
      username: 'covowner',
      email: 'admin@ktask.test',
      displayName: 'Coverage Owner',
    });
    const dev = await registerAndVerify(app, mailer, {
      username: 'covdev',
      email: 'covdev@ktask.test',
      displayName: 'Coverage Dev',
    });

    // Create workspace & invite dev
    const wsRes = await owner.agent
      .post('/api/identity/workspaces')
      .send({ name: 'Coverage Corp' });
    expect(wsRes.status).toBe(201);
    const wsId = wsRes.body.id as string;

    mailer.clear();
    const invRes = await owner.agent
      .post('/api/identity/invitations')
      .set(WORKSPACE_HEADER, wsId)
      .send({ email: 'covdev@ktask.test', role: 'WorkspaceMember' });
    expect(invRes.status).toBe(201);
    const invToken = mailer.sent[0]?.text.match(
      /\/invite\/([A-Za-z0-9._~%-]+)/,
    )![1];
    const accRes = await dev.agent
      .post('/api/identity/invitations/accept')
      .send({ token: decodeURIComponent(invToken) });
    expect(accRes.status).toBe(200);

    // Upgrade workspace to Enterprise via Platform Admin so all features & unlimited AI/webhooks work
    const plansRes = await owner.agent
      .get('/api/platform/plans')
      .set(WORKSPACE_HEADER, wsId);
    expect(plansRes.status).toBe(200);
    const entPlan = (plansRes.body as Array<{ id: string; code: string }>).find(
      (p) => p.code === 'enterprise',
    )!;
    const subList = await owner.agent
      .get('/api/platform/subscriptions')
      .set(WORKSPACE_HEADER, wsId);
    expect(subList.status).toBe(200);
    const currentSub = (
      subList.body as Array<{ workspaceId: string; version: number }>
    ).find((s) => s.workspaceId === wsId)!;
    const upgSub = await owner.agent
      .put(`/api/platform/subscriptions/${wsId}`)
      .set(WORKSPACE_HEADER, wsId)
      .send({
        version: currentSub.version,
        planCode: entPlan.code,
        status: 'Active',
        interval: 'Month',
        seats: 20,
        notes: 'Coverage test upgrade',
      });
    expect(upgSub.status).toBe(200);

    // Platform custom plan create/update/delete
    const newPlan = await owner.agent
      .post('/api/platform/plans')
      .set(WORKSPACE_HEADER, wsId)
      .send({
        code: 'custom-cov',
        name: 'Custom Coverage',
        family: 'Team',
        pricingModel: 'PerSeat',
        seatPriceMonthly: 99000,
        seatPriceYearly: 990000,
        minSeats: 2,
        isPublic: false,
        sortOrder: 90,
        entitlements: {
          limits: { seats: 10, projects: 10 },
          perSeat: {},
          features: ['Testing', 'Mcp'],
        },
      });
    expect(newPlan.status).toBe(201);
    const updPlan = await owner.agent
      .put('/api/platform/plans/custom-cov')
      .set(WORKSPACE_HEADER, wsId)
      .send({ version: newPlan.body.version, name: 'Custom Coverage V2' });
    expect(updPlan.status).toBe(200);
    expect(
      (
        await owner.agent
          .delete('/api/platform/plans/custom-cov')
          .set(WORKSPACE_HEADER, wsId)
      ).status,
    ).toBe(204);

    // Workspace billing quote, cancel, resume, next-change, invoices list
    const quoteRes = await owner.agent
      .post('/api/billing/quote')
      .set(WORKSPACE_HEADER, wsId)
      .send({ planCode: 'business-2026', interval: 'Month', seats: 5 });
    expect(quoteRes.status).toBe(200);
    const wsSub = await owner.agent
      .get('/api/billing/subscription')
      .set(WORKSPACE_HEADER, wsId);
    expect(wsSub.status).toBe(200);
    const cancelRes = await owner.agent
      .post('/api/billing/subscription/cancel')
      .set(WORKSPACE_HEADER, wsId)
      .send({ version: wsSub.body.version });
    expect(cancelRes.status).toBe(200);
    const resumeRes = await owner.agent
      .post('/api/billing/subscription/resume')
      .set(WORKSPACE_HEADER, wsId)
      .send({ version: cancelRes.body.version });
    expect(resumeRes.status).toBe(200);
    const nextRes = await owner.agent
      .put('/api/billing/subscription/next-change')
      .set(WORKSPACE_HEADER, wsId)
      .send({
        version: resumeRes.body.version,
        planCode: 'business-2026',
        interval: 'Year',
        seats: 6,
      });
    expect(nextRes.status).toBe(200);
    await billingUseCase.runHourlyLifecycleAndExpiry();

    // Project Groups CRUD + Project CRUD + Members + Workflows + Labels
    const grp = await owner.agent
      .post('/api/project-groups')
      .set(WORKSPACE_HEADER, wsId)
      .send({
        code: 'CORE',
        name: 'Core Engineering',
        description: 'Platform teams',
      });
    expect(grp.status).toBe(201);
    expect(
      (await owner.agent.get('/api/project-groups').set(WORKSPACE_HEADER, wsId))
        .status,
    ).toBe(200);
    expect(
      (
        await owner.agent
          .get(`/api/project-groups/${grp.body.id}`)
          .set(WORKSPACE_HEADER, wsId)
      ).status,
    ).toBe(200);
    expect(
      (
        await owner.agent
          .put(`/api/project-groups/${grp.body.id}`)
          .set(WORKSPACE_HEADER, wsId)
          .send({ name: 'Core Platform' })
      ).status,
    ).toBe(200);

    const proj = await owner.agent
      .post('/api/projects')
      .set(WORKSPACE_HEADER, wsId)
      .send({
        name: 'Coverage Project',
        key: 'COV',
        type: 'Scrum',
        description: 'Deep test project',
      });
    expect(proj.status).toBe(201);
    const projectId = proj.body.id as string;

    expect(
      (
        await owner.agent
          .put(`/api/projects/${projectId}`)
          .set(WORKSPACE_HEADER, wsId)
          .send({ description: 'Updated description' })
      ).status,
    ).toBe(200);
    expect(
      (
        await owner.agent
          .put(`/api/projects/${projectId}/group`)
          .set(WORKSPACE_HEADER, wsId)
          .send({ projectGroupId: grp.body.id })
      ).status,
    ).toBe(204);

    // Members add / role patch
    expect([200, 201, 204]).toContain(
      (
        await owner.agent
          .post(`/api/projects/${projectId}/members`)
          .set(WORKSPACE_HEADER, wsId)
          .send({ userId: dev.userId, role: 'Developer' })
      ).status,
    );
    expect([200, 204]).toContain(
      (
        await owner.agent
          .patch(`/api/projects/${projectId}/members/${dev.userId}`)
          .set(WORKSPACE_HEADER, wsId)
          .send({ role: 'ScrumMaster' })
      ).status,
    );

    // Workflows add / rename / reorder / delete
    const wfRes = await owner.agent
      .get(`/api/projects/${projectId}/workflows`)
      .set(WORKSPACE_HEADER, wsId);
    const wf = wfRes.body[0] as {
      id: string;
      statuses: Array<{ id: string; name: string; category: string }>;
    };
    const addSt = await owner.agent
      .post(`/api/projects/${projectId}/workflows/${wf.id}/statuses`)
      .set(WORKSPACE_HEADER, wsId)
      .send({ name: 'QA Review', category: 'InProgress', color: '#6366f1' });
    expect(addSt.status).toBe(201);
    const qaStatus = addSt.body as { id: string; name: string };
    expect(
      (
        await owner.agent
          .patch(`/api/projects/${projectId}/workflows/statuses/${qaStatus.id}`)
          .set(WORKSPACE_HEADER, wsId)
          .send({ name: 'Code Review' })
      ).status,
    ).toBe(200);
    expect([200, 204]).toContain(
      (
        await owner.agent
          .patch(
            `/api/projects/${projectId}/workflows/${wf.id}/statuses/reorder`,
          )
          .set(WORKSPACE_HEADER, wsId)
          .send({
            orderedStatusIds: [...wf.statuses.map((s) => s.id), qaStatus.id],
          })
      ).status,
    );
    expect([200, 204]).toContain(
      (
        await owner.agent
          .delete(
            `/api/projects/${projectId}/workflows/statuses/${qaStatus.id}`,
          )
          .set(WORKSPACE_HEADER, wsId)
      ).status,
    );

    // Labels CRUD
    const lbl = await owner.agent
      .post(`/api/projects/${projectId}/labels`)
      .set(WORKSPACE_HEADER, wsId)
      .send({ name: 'backend', color: '#22c55e' });
    expect(lbl.status).toBe(201);
    expect(
      (
        await owner.agent
          .put(`/api/projects/${projectId}/labels/${lbl.body.id}`)
          .set(WORKSPACE_HEADER, wsId)
          .send({ name: 'api', color: '#16a34a' })
      ).status,
    ).toBe(200);

    // Work item templates & links & time logs
    expect(
      (
        await owner.agent
          .get('/api/work-items/templates/defaults')
          .set(WORKSPACE_HEADER, wsId)
      ).status,
    ).toBe(200);
    const tpl = await owner.agent
      .put('/api/work-items/templates')
      .set(WORKSPACE_HEADER, wsId)
      .send({
        projectId,
        type: 'Bug',
        body: '## Steps\n1. Repro\n## Expected\nWorks',
      });
    expect(tpl.status).toBe(200);
    expect(
      (
        await owner.agent
          .get(`/api/work-items/templates?projectId=${projectId}`)
          .set(WORKSPACE_HEADER, wsId)
      ).status,
    ).toBe(200);

    const epic = await owner.agent
      .post('/api/work-items')
      .set(WORKSPACE_HEADER, wsId)
      .send({
        projectId,
        type: 'Epic',
        title: 'Checkout Platform',
        description: 'End to end checkout',
        storyPoints: 13,
      });
    expect(epic.status).toBe(201);
    const story = await owner.agent
      .post('/api/work-items')
      .set(WORKSPACE_HEADER, wsId)
      .send({
        projectId,
        type: 'Story',
        title: 'VietQR Flow',
        parentId: epic.body.id,
        assigneeId: dev.userId,
        storyPoints: 5,
        estimateHours: 8,
        dueDate: new Date(Date.now() - 86_400_000).toISOString(),
      });
    expect(story.status).toBe(201);
    const bug = await owner.agent
      .post('/api/work-items')
      .set(WORKSPACE_HEADER, wsId)
      .send({
        projectId,
        type: 'Bug',
        title: 'Fix rounding error',
        priority: 'High',
        assigneeId: owner.userId,
        storyPoints: 3,
      });
    expect(bug.status).toBe(201);

    const linkRes = await owner.agent
      .post(`/api/work-items/${story.body.id}/links`)
      .set(WORKSPACE_HEADER, wsId)
      .send({ targetId: bug.body.id, linkType: 'Blocks' });
    expect(linkRes.status).toBe(201);
    expect(
      (
        await owner.agent
          .get(`/api/work-items/${story.body.id}/links`)
          .set(WORKSPACE_HEADER, wsId)
      ).status,
    ).toBe(200);
    expect(
      (
        await owner.agent
          .get(`/api/work-items/project/${projectId}/links`)
          .set(WORKSPACE_HEADER, wsId)
      ).status,
    ).toBe(200);
    expect(
      (
        await owner.agent
          .get(`/api/work-items/project/${projectId}/time-logs`)
          .set(WORKSPACE_HEADER, wsId)
      ).status,
    ).toBe(200);

    // Sprint + add items
    const sprint = await owner.agent
      .post(`/api/sprints?projectId=${projectId}`)
      .set(WORKSPACE_HEADER, wsId)
      .send({
        name: 'Sprint Cov 1',
        goal: 'Ship checkout',
        startDate: new Date(Date.now() - 3 * 86_400_000).toISOString(),
        endDate: new Date(Date.now() + 10 * 86_400_000).toISOString(),
      });
    expect(sprint.status).toBe(201);
    const sprintId = sprint.body.id as string;
    await owner.agent
      .post(`/api/sprints/${sprintId}/items/batch`)
      .set(WORKSPACE_HEADER, wsId)
      .send({ workItemIds: [story.body.id, bug.body.id] });
    await owner.agent
      .post(`/api/sprints/${sprintId}/start`)
      .set(WORKSPACE_HEADER, wsId);

    // ---- ANALYTICS: exercise every endpoint ----
    const analyticsPaths = [
      `/api/analytics/project/${projectId}/health`,
      `/api/analytics/project/${projectId}/velocity`,
      `/api/analytics/project/${projectId}/breakdown`,
      `/api/analytics/project/${projectId}/blocked`,
      `/api/analytics/project/${projectId}/flow-metrics?days=30`,
      `/api/analytics/project/${projectId}/cfd?days=14`,
      `/api/analytics/sprint/${sprintId}/health`,
      `/api/analytics/project/${projectId}/workload`,
      `/api/analytics/project/${projectId}/member-workload`,
      `/api/analytics/project/${projectId}/member-performance?period=month`,
      `/api/analytics/project/${projectId}/member-activity?memberId=${dev.userId}`,
      `/api/analytics/project/${projectId}/targets`,
      `/api/analytics/project/${projectId}/performance-trend?period=week`,
      `/api/analytics/sprint/${sprintId}/capacity`,
      `/api/analytics/me/performance?period=month&projectId=${projectId}`,
      `/api/analytics/members/performance?period=month`,
      `/api/analytics/members/${dev.userId}/performance?period=month`,
      `/api/analytics/performance-settings`,
    ];
    for (const p of analyticsPaths) {
      const r = await owner.agent.get(p).set(WORKSPACE_HEADER, wsId);
      expect(r.status).toBe(200);
    }
    expect(
      (
        await owner.agent
          .put(`/api/analytics/project/${projectId}/targets`)
          .set(WORKSPACE_HEADER, wsId)
          .send({
            wipPerMemberTarget: 3,
            throughputPerWeekTarget: 25,
            cycleTimeDaysTarget: 3,
          })
      ).status,
    ).toBe(200);
    expect(
      (
        await owner.agent
          .put('/api/analytics/performance-settings')
          .set(WORKSPACE_HEADER, wsId)
          .send({
            timezone: 'Asia/Ho_Chi_Minh',
            onTimeWeight: 30,
            qualityWeight: 25,
            outputWeight: 25,
            overdueControlWeight: 20,
            wipCapPerMember: 4,
          })
      ).status,
    ).toBe(200);

    // ---- METRICS / KPI / OKR: exercise every endpoint ----
    expect(
      (
        await owner.agent
          .get('/api/metrics/fields?source=WorkItems')
          .set(WORKSPACE_HEADER, wsId)
      ).status,
    ).toBe(200);
    expect(
      (
        await owner.agent
          .get('/api/metrics/fields?source=TestResults')
          .set(WORKSPACE_HEADER, wsId)
      ).status,
    ).toBe(200);
    const defRes = await owner.agent
      .post('/api/metrics/definitions')
      .set(WORKSPACE_HEADER, wsId)
      .send({
        key: 'open_bugs_count',
        name: 'Open Bugs Count',
        description: 'Total open bugs',
        direction: 'Decrease',
        scope: 'Project',
        scopeId: projectId,
        spec: {
          source: 'WorkItems',
          filter: {
            match: 'All',
            conditions: [{ field: 'type', op: 'eq', values: ['Bug'] }],
          },
          aggregation: { type: 'Count' },
          unit: 'Count',
        },
      });
    expect(defRes.status).toBe(201);
    const defId = defRes.body.id as string;
    expect(
      (
        await owner.agent
          .get(`/api/metrics/definitions/${defId}`)
          .set(WORKSPACE_HEADER, wsId)
      ).status,
    ).toBe(200);
    expect(
      (
        await owner.agent
          .put(`/api/metrics/definitions/${defId}`)
          .set(WORKSPACE_HEADER, wsId)
          .send({ name: 'Open Bugs Total' })
      ).status,
    ).toBe(200);
    expect(
      (
        await owner.agent
          .get(
            `/api/metrics/definitions/${defId}/value?scope=Project&scopeId=${projectId}`,
          )
          .set(WORKSPACE_HEADER, wsId)
      ).status,
    ).toBe(200);
    expect(
      (
        await owner.agent
          .get(
            `/api/metrics/definitions/${defId}/trend?scope=Project&scopeId=${projectId}&periods=4`,
          )
          .set(WORKSPACE_HEADER, wsId)
      ).status,
    ).toBe(200);
    expect(
      (
        await owner.agent
          .post('/api/metrics/preview')
          .set(WORKSPACE_HEADER, wsId)
          .send({
            scope: 'Project',
            scopeId: projectId,
            spec: {
              source: 'WorkItems',
              aggregation: { type: 'Sum', field: 'storyPoints' },
              unit: 'Points',
            },
          })
      ).status,
    ).toBe(200);

    const kpiRes = await owner.agent
      .post('/api/metrics/kpis')
      .set(WORKSPACE_HEADER, wsId)
      .send({
        name: 'Zero Critical Bugs',
        metricDefinitionId: defId,
        scope: 'Project',
        scopeId: projectId,
        targetValue: 0,
        warningValue: 2,
        direction: 'Decrease',
        reviewPeriod: 'month',
      });
    expect(kpiRes.status).toBe(201);
    expect(
      (
        await owner.agent
          .put(`/api/metrics/kpis/${kpiRes.body.id}`)
          .set(WORKSPACE_HEADER, wsId)
          .send({ targetValue: 1 })
      ).status,
    ).toBe(200);
    expect(
      (
        await owner.agent
          .get(`/api/metrics/kpis?scope=Project&scopeId=${projectId}`)
          .set(WORKSPACE_HEADER, wsId)
      ).status,
    ).toBe(200);

    const objRes = await owner.agent
      .post('/api/metrics/objectives')
      .set(WORKSPACE_HEADER, wsId)
      .send({
        title: 'Ship Stable Checkout',
        scope: 'Project',
        scopeId: projectId,
        startDate: new Date().toISOString(),
        endDate: new Date(Date.now() + 90 * 86_400_000).toISOString(),
      });
    expect(objRes.status).toBe(201);
    const krRes = await owner.agent
      .post(`/api/metrics/objectives/${objRes.body.id}/key-results`)
      .set(WORKSPACE_HEADER, wsId)
      .send({
        title: 'Keep open bugs <= 1',
        metricDefinitionId: defId,
        startValue: 5,
        targetValue: 1,
        unit: 'bugs',
      });
    expect(krRes.status).toBe(201);
    const krId = (krRes.body.keyResults?.[0]?.id ?? krRes.body.id) as string;
    expect(
      (
        await owner.agent
          .get(`/api/metrics/key-results/${krId}/trend`)
          .set(WORKSPACE_HEADER, wsId)
      ).status,
    ).toBe(200);
    expect(
      (
        await owner.agent
          .put(`/api/metrics/key-results/${krId}`)
          .set(WORKSPACE_HEADER, wsId)
          .send({ title: 'Keep open bugs <= 0' })
      ).status,
    ).toBe(200);
    expect(
      (
        await owner.agent
          .put(`/api/metrics/objectives/${objRes.body.id}`)
          .set(WORKSPACE_HEADER, wsId)
          .send({ title: 'Ship Rock-Solid Checkout' })
      ).status,
    ).toBe(200);
    expect(
      (
        await owner.agent
          .get(`/api/metrics/objectives?scope=Project&scopeId=${projectId}`)
          .set(WORKSPACE_HEADER, wsId)
      ).status,
    ).toBe(200);
    expect(
      (
        await owner.agent
          .delete(`/api/metrics/key-results/${krId}`)
          .set(WORKSPACE_HEADER, wsId)
      ).status,
    ).toBe(204);
    expect(
      (
        await owner.agent
          .delete(`/api/metrics/objectives/${objRes.body.id}`)
          .set(WORKSPACE_HEADER, wsId)
      ).status,
    ).toBe(204);
    expect(
      (
        await owner.agent
          .delete(`/api/metrics/kpis/${kpiRes.body.id}`)
          .set(WORKSPACE_HEADER, wsId)
      ).status,
    ).toBe(204);
    expect(
      (
        await owner.agent
          .delete(`/api/metrics/definitions/${defId}`)
          .set(WORKSPACE_HEADER, wsId)
      ).status,
    ).toBe(204);

    // ---- AI ASSISTS + ALL 5 AG-UI STREAMING AGENTS ----
    for (const [path, body] of [
      ['/api/ai/summarize-sprint', { projectId, sprintId }],
      ['/api/ai/summarize-work-item', { workItemId: story.body.id }],
      [
        '/api/ai/enhance-description',
        {
          projectId,
          title: 'Checkout flow',
          description: 'Handle VietQR transfers cleanly',
        },
      ],
      [
        '/api/ai/generate-ac',
        {
          projectId,
          title: 'VietQR webhook validation',
          description: 'Verify HMAC and amount',
        },
      ],
      ['/api/ai/generate-standup', { projectId }],
    ] as const) {
      const r = await owner.agent
        .post(path)
        .set(WORKSPACE_HEADER, wsId)
        .send(body);
      expect(r.status).toBe(200);
    }

    for (const [path, body] of [
      [
        '/api/agents/work-item-draft',
        { projectId, prompt: 'Draft a task to monitor webhook retries' },
      ],
      [
        '/api/agents/epic-breakdown',
        { projectId, epicId: epic.body.id, guidance: 'Split into 3 stories' },
      ],
      [
        '/api/agents/sprint-planner',
        { projectId, sprintId, goal: 'Plan capacity for sprint 1' },
      ],
      ['/api/agents/delivery-risk', { projectId }],
      [
        '/api/agents/query-builder',
        { projectId, prompt: 'High priority overdue bugs' },
      ],
    ] as const) {
      const r = await owner.agent
        .post(path)
        .set(WORKSPACE_HEADER, wsId)
        .send(body);
      expect(r.status).toBe(200);
      expect(r.text).toContain('RUN_FINISHED');
    }

    // ---- INTEGRATIONS: GitLab + Jenkins + Webhooks ----
    const gl = await owner.agent
      .post(`/api/projects/${projectId}/integrations`)
      .set(WORKSPACE_HEADER, wsId)
      .send({ provider: 'GitLab', name: 'GitLab Main' });
    expect(gl.status).toBe(201);
    const glSecret = await owner.agent
      .get(`/api/projects/${projectId}/integrations/${gl.body.id}/secret`)
      .set(WORKSPACE_HEADER, wsId);
    expect(glSecret.status).toBe(200);

    const glHook = await request(app.getHttpServer())
      .post(`/api/integrations/gitlab/webhook/${gl.body.id}`)
      .set('X-Gitlab-Token', glSecret.body.secret)
      .set('X-Gitlab-Event', 'Merge Request Hook')
      .send({
        object_kind: 'merge_request',
        object_attributes: {
          iid: 42,
          title: `Fix ${bug.body.key} #wip`,
          url: 'https://gitlab.example.com/org/repo/-/merge_requests/42',
          state: 'opened',
        },
        user: { name: 'Dev' },
      });
    expect(glHook.status).toBe(200);

    const jk = await owner.agent
      .post(`/api/projects/${projectId}/integrations`)
      .set(WORKSPACE_HEADER, wsId)
      .send({ provider: 'Jenkins', name: 'Jenkins CI' });
    expect(jk.status).toBe(201);
    const jkSecret = await owner.agent
      .get(`/api/projects/${projectId}/integrations/${jk.body.id}/secret`)
      .set(WORKSPACE_HEADER, wsId);
    const jkHook = await request(app.getHttpServer())
      .post(`/api/integrations/jenkins/webhook/${jk.body.id}`)
      .set('Authorization', `Bearer ${jkSecret.body.secret}`)
      .send({
        name: 'checkout-build',
        build: {
          number: 101,
          status: 'SUCCESS',
          full_url: 'https://jenkins.example.com/job/checkout/101',
          scm: { commit: 'abc123', branch: `feat/${bug.body.key}` },
        },
      });
    expect(jkHook.status).toBe(200);

    expect(
      (
        await owner.agent
          .get(`/api/work-items/${bug.body.id}/external-refs`)
          .set(WORKSPACE_HEADER, wsId)
      ).status,
    ).toBe(200);

    // ---- MCP: call 50+ tools via JSON-RPC /mcp ----
    const tokRes = await owner.agent
      .post('/api/identity/mcp-tokens')
      .set(WORKSPACE_HEADER, wsId)
      .send({ name: 'Coverage MCP', scopes: ['mcp:read', 'mcp:write'] });
    expect(tokRes.status).toBe(201);
    const mcpToken = tokRes.body.token as string;

    const callTool = async (
      name: string,
      args: Record<string, unknown> = {},
    ) => {
      const r = await request(app.getHttpServer())
        .post('/mcp')
        .set('Authorization', `Bearer ${mcpToken}`)
        .send({
          jsonrpc: '2.0',
          id: name,
          method: 'tools/call',
          params: { name, arguments: args },
        });
      expect(r.status).toBe(200);
      expect(r.body.error).toBeUndefined();
      const text = r.body.result?.content?.[0]?.text as string | undefined;
      // Tool failures come back as plain text, not as a JSON-RPC error.
      expect([name, r.body.result?.isError ? text : null]).toEqual([
        name,
        null,
      ]);
      return text ? (JSON.parse(text) as Record<string, unknown>) : {};
    };

    // A client that sends exactly what a tool's schema requires must never be
    // told that a parameter is missing.
    const contractBreaks: string[] = [];
    for (const tool of MCP_TOOLS) {
      const schema = tool.inputSchema as {
        properties?: Record<
          string,
          { type?: string; items?: { required?: string[] } }
        >;
        required?: string[];
      };
      const args = Object.fromEntries(
        (schema.required ?? []).map((key) => {
          const type = schema.properties?.[key]?.type;
          if (type === 'number') return [key, 1];
          if (type === 'boolean') return [key, true];
          if (type === 'array') {
            const fields = schema.properties?.[key]?.items?.required;
            const element = fields
              ? Object.fromEntries(fields.map((field) => [field, 'x']))
              : '000000000000000000000000';
            return [key, [element]];
          }
          return [key, '000000000000000000000000'];
        }),
      );
      const r = await request(app.getHttpServer())
        .post('/mcp')
        .set('Authorization', `Bearer ${mcpToken}`)
        .send({
          jsonrpc: '2.0',
          id: tool.name,
          method: 'tools/call',
          params: { name: tool.name, arguments: args },
        });
      const text = (r.body.result?.content?.[0]?.text ??
        r.body.error?.message ??
        '') as string;
      if (text.startsWith("Parameter '")) {
        contractBreaks.push(`${tool.name}: ${text}`);
      }
    }
    expect(contractBreaks).toEqual([]);

    await callTool('whoami');
    await callTool('list_projects');
    await callTool('get_project_options', { projectId });
    await callTool('list_workspace_members');
    await callTool('list_tasks', { projectId });
    await callTool('get_my_tasks');
    await callTool('search_tasks', { projectId, q: 'VietQR' });
    await callTool('get_task', { id: story.body.id });
    await callTool('get_work_item_template', { projectId, type: 'Bug' });

    const mcpTask = await callTool('create_task', {
      projectId,
      title: 'MCP Created Task',
      type: 'Story',
    });
    const mcpTaskId = mcpTask.id as string;
    await callTool('create_child_tasks', {
      parentId: mcpTaskId,
      items: [{ title: 'MCP Child 1' }],
    });
    await callTool('update_task', {
      id: mcpTaskId,
      title: 'MCP Updated Task',
      priority: 'High',
    });
    await callTool('set_task_labels', {
      id: mcpTaskId,
      labelIds: [lbl.body.id],
    });
    const mcpLink = await callTool('add_task_link', {
      workItemId: mcpTaskId,
      targetId: bug.body.id,
      linkType: 'RelatesTo',
    });
    await callTool('remove_task_link', {
      confirm: true,
      workItemId: mcpTaskId,
      linkId: mcpLink.id as string,
    });
    const mcpCmt = await callTool('add_task_comment', {
      workItemId: mcpTaskId,
      body: 'Hello from MCP',
    });
    await callTool('update_task_comment', {
      workItemId: mcpTaskId,
      commentId: mcpCmt.id as string,
      body: 'Updated from MCP',
    });
    await callTool('delete_task_comment', {
      confirm: true,
      workItemId: mcpTaskId,
      commentId: mcpCmt.id as string,
    });
    const mcpLog = await callTool('log_task_time', {
      workItemId: mcpTaskId,
      hours: 1.5,
      description: 'MCP log',
    });
    await callTool('update_time_log', {
      workItemId: mcpTaskId,
      timeLogId: mcpLog.id as string,
      hours: 2,
    });
    await callTool('delete_time_log', {
      confirm: true,
      workItemId: mcpTaskId,
      timeLogId: mcpLog.id as string,
    });
    await callTool('archive_task', { confirm: true, id: bug.body.id });
    await callTool('unarchive_task', { id: bug.body.id });

    // Bugs tools
    await callTool('list_bugs', { projectId });
    await callTool('get_bug', { id: bug.body.id });
    await callTool('get_bug_context', { id: bug.body.id });
    await callTool('search_bugs', { projectId, q: 'rounding' });
    await callTool('get_my_bugs');
    await callTool('update_bug_status', {
      id: bug.body.id,
      statusId: wf.statuses[1].id,
    });

    // Sprints tools
    await callTool('list_sprints', { projectId });
    await callTool('get_sprint', { sprintId });
    const mcpSprint = await callTool('create_sprint', {
      projectId,
      name: 'MCP Sprint 2',
      startDate: new Date(Date.now() + 14 * 86_400_000).toISOString(),
      endDate: new Date(Date.now() + 28 * 86_400_000).toISOString(),
    });
    const mcpSprintId = mcpSprint.id as string;
    await callTool('update_sprint', {
      sprintId: mcpSprintId,
      goal: 'MCP Sprint Goal',
    });
    await callTool('add_items_to_sprint', {
      sprintId: mcpSprintId,
      workItemIds: [mcpTaskId],
    });
    await callTool('remove_item_from_sprint', {
      confirm: true,
      sprintId: mcpSprintId,
      workItemId: mcpTaskId,
    });
    await callTool('start_sprint', { sprintId: mcpSprintId });
    await callTool('close_sprint', { confirm: true, sprintId: mcpSprintId });

    // Testing tools
    const tc = await callTool('create_test_case', {
      projectId,
      title: 'MCP Checkout TC',
      priority: 'High',
      steps: [{ action: 'Pay', expected: 'Confirmed' }],
    });
    const tcId = tc.id as string;
    await callTool('list_test_cases', { projectId });
    await callTool('get_test_case', { projectId, id: tcId });
    await callTool('update_test_case', {
      projectId,
      id: tcId,
      title: 'MCP Checkout TC v2',
    });
    const tr = await callTool('create_test_run', {
      projectId,
      name: 'MCP Regression Run',
      testCaseIds: [tcId],
    });
    const trId = tr.id as string;
    await callTool('list_test_runs', { projectId });
    await callTool('get_test_run', { projectId, id: trId });
    await callTool('update_test_run', {
      projectId,
      id: trId,
      name: 'MCP Regression Run v2',
    });
    const res = await callTool('record_test_result', {
      projectId,
      testRunId: trId,
      testCaseId: tcId,
      status: 'Passed',
    });
    await callTool('list_test_results', { projectId, testRunId: trId });
    await callTool('delete_test_result', {
      confirm: true,
      projectId,
      testRunId: trId,
      id: res.id as string,
    });
    await callTool('delete_test_run', { confirm: true, projectId, id: trId });
    await callTool('delete_test_case', { confirm: true, projectId, id: tcId });

    // Wiki tools
    const wp1 = await callTool('create_wiki_page', {
      projectId,
      title: 'Root Architecture',
      content: '# Architecture',
    });
    const wp2 = await callTool('create_wiki_page', {
      projectId,
      title: 'Child ADR',
      content: '## ADR 1',
    });
    await callTool('list_wiki_pages', { projectId });
    await callTool('get_wiki_page', { projectId, pageId: wp1.id as string });
    await callTool('update_wiki_page', {
      projectId,
      pageId: wp1.id as string,
      content: '# Updated Architecture',
    });
    await callTool('move_wiki_page', {
      projectId,
      pageId: wp2.id as string,
      newParentId: wp1.id as string,
      newSortOrder: 0,
    });
    await callTool('delete_wiki_page', {
      confirm: true,
      projectId,
      pageId: wp1.id as string,
    });

    // Stats tools
    await callTool('get_workspace_stats');
    await callTool('get_project_stats', { projectId });
    await callTool('get_sprint_stats', { sprintId });
    await callTool('get_member_stats', { userId: dev.userId });
    await callTool('get_project_member_stats', {
      projectId,
      userId: dev.userId,
    });
    await callTool('list_project_member_stats', { projectId });
    await callTool('list_workspace_member_stats');
    await callTool('get_performance_settings');

    // Cleanup labels, template, member, group
    expect(
      (
        await owner.agent
          .delete(`/api/work-items/templates?projectId=${projectId}&type=Bug`)
          .set(WORKSPACE_HEADER, wsId)
      ).status,
    ).toBe(204);
    expect(
      (
        await owner.agent
          .delete(`/api/projects/${projectId}/labels/${lbl.body.id}`)
          .set(WORKSPACE_HEADER, wsId)
      ).status,
    ).toBe(204);
    expect(
      (
        await owner.agent
          .delete(`/api/projects/${projectId}/members/${dev.userId}`)
          .set(WORKSPACE_HEADER, wsId)
      ).status,
    ).toBe(204);
    expect(
      (
        await owner.agent
          .delete(`/api/project-groups/${grp.body.id}`)
          .set(WORKSPACE_HEADER, wsId)
      ).status,
    ).toBe(204);
  }, 60_000);
});
