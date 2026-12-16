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

describe('Phase 4: Queries, Wiki & Test Management (e2e)', () => {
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
      username: 'owner4',
      email: 'admin@ktask.test',
      displayName: 'Owner Four',
    });
    const dev = await registerAndLogin(app, mailer, {
      username: 'dev4',
      email: 'dev4@ktask.test',
      displayName: 'Dev Four',
    });

    const ws = await owner.agent
      .post('/api/identity/workspaces')
      .send({ name: 'Phase4 Corp' })
      .expect(201);
    const wsId = ws.body.id as string;

    mailer.clear();
    await owner.agent
      .post('/api/identity/invitations')
      .set(WORKSPACE_HEADER, wsId)
      .send({ email: 'dev4@ktask.test', role: 'WorkspaceMember' })
      .expect(201);
    const invMatch = mailer.sent[0]?.text.match(/\/invite\/([A-Za-z0-9._~%-]+)/);
    await dev.agent
      .post('/api/identity/invitations/accept')
      .send({ token: decodeURIComponent(invMatch![1]) })
      .expect(200);

    const p1 = await owner.agent
      .post('/api/projects')
      .set(WORKSPACE_HEADER, wsId)
      .send({ key: 'QRY', name: 'Query Project', type: 'Scrum' })
      .expect(201);
    const p2 = await owner.agent
      .post('/api/projects')
      .set(WORKSPACE_HEADER, wsId)
      .send({ key: 'OTH', name: 'Other Project', type: 'Scrum' })
      .expect(201);

    await owner.agent
      .post(`/api/projects/${p1.body.id}/members`)
      .set(WORKSPACE_HEADER, wsId)
      .send({ userId: dev.userId, role: 'Developer' })
      .expect(204);

    return {
      owner,
      dev,
      wsId,
      projectId: p1.body.id as string,
      otherProjectId: p2.body.id as string,
    };
  }

  it('runs ad-hoc & saved queries, enforces ownership, widgets, and reports', async () => {
    const { owner, dev, wsId, projectId } = await bootstrap();

    const bug = await owner.agent
      .post('/api/work-items')
      .set(WORKSPACE_HEADER, wsId)
      .send({
        projectId,
        type: 'Bug',
        title: 'Critical payment bug',
        priority: 'Critical',
        assigneeId: dev.userId,
      })
      .expect(201);
    await owner.agent
      .post(`/api/work-items/${bug.body.id}/log-time`)
      .set(WORKSPACE_HEADER, wsId)
      .send({ hours: 3.5, description: 'Investigation' })
      .expect(201);

    await owner.agent
      .post('/api/work-items')
      .set(WORKSPACE_HEADER, wsId)
      .send({
        projectId,
        type: 'Story',
        title: 'Normal feature story',
        priority: 'Low',
      })
      .expect(201);

    // Presets work
    const presets = await owner.agent
      .get('/api/work-items/saved-queries/presets')
      .set(WORKSPACE_HEADER, wsId)
      .expect(200);
    expect(presets.body.length).toBeGreaterThanOrEqual(4);

    // Ad-hoc query with 2D work item grouping
    const adHoc = await owner.agent
      .post('/api/work-items/query')
      .set(WORKSPACE_HEADER, wsId)
      .send({
        projectId,
        definition: {
          match: 'all',
          conditions: [{ field: 'type', op: 'eq', values: ['Bug'] }],
          groupBy: 'priority',
          secondaryGroupBy: 'type',
          chartType: 'bar',
        },
      })
      .expect(200);
    expect(adHoc.body.total).toBe(1);
    expect(adHoc.body.groups[0].label).toBe('Critical');
    expect(adHoc.body.groups[0].secondary[0].label).toBe('Bug');

    // TimeLog axis grouping works; mixing WorkItem + TimeLog axis rejected
    const timeGrp = await owner.agent
      .post('/api/work-items/query')
      .set(WORKSPACE_HEADER, wsId)
      .send({
        projectId,
        definition: {
          match: 'all',
          conditions: [],
          groupBy: 'loggedMonth',
          chartType: 'bar',
        },
      })
      .expect(200);
    expect(timeGrp.body.groupByAxis).toBe('timeLog');
    expect(timeGrp.body.groups[0].value).toBe(3.5);

    await owner.agent
      .post('/api/work-items/query')
      .set(WORKSPACE_HEADER, wsId)
      .send({
        projectId,
        definition: {
          match: 'all',
          conditions: [{ field: 'type', op: '$where', values: ['Bug'] }],
        },
      })
      .expect(400);

    // Personal saved query ownership check
    const sq = await owner.agent
      .post('/api/work-items/saved-queries')
      .set(WORKSPACE_HEADER, wsId)
      .send({
        projectId,
        name: 'My critical bugs',
        scope: 'Personal',
        definition: {
          match: 'all',
          conditions: [{ field: 'priority', op: 'eq', values: ['Critical'] }],
          groupBy: 'type',
          chartType: 'pie',
        },
      })
      .expect(201);

    const editDenied = await dev.agent
      .put(`/api/work-items/saved-queries/${sq.body.id}`)
      .set(WORKSPACE_HEADER, wsId)
      .send({ name: 'Hijacked' })
      .expect(403);
    expect(editDenied.body.error).toBe('Only the owner can edit this saved query.');

    const runRes = await owner.agent
      .get(`/api/work-items/saved-queries/${sq.body.id}/run`)
      .set(WORKSPACE_HEADER, wsId)
      .expect(200);
    expect(runRes.body.total).toBe(1);

    // Dashboard widget pin + owner-only remove
    const widget = await owner.agent
      .post('/api/work-items/dashboard-widgets')
      .set(WORKSPACE_HEADER, wsId)
      .send({ savedQueryId: sq.body.id, projectId, scope: 'Personal' })
      .expect(201);

    const delWidgetDenied = await dev.agent
      .delete(`/api/work-items/dashboard-widgets/${widget.body.id}`)
      .set(WORKSPACE_HEADER, wsId)
      .expect(403);
    expect(delWidgetDenied.body.error).toBe(
      'You can only remove your own dashboard widgets.',
    );

    // Report creation
    const report = await owner.agent
      .post('/api/work-items/reports')
      .set(WORKSPACE_HEADER, wsId)
      .send({
        projectId,
        name: 'Weekly Quality Report',
        panels: [{ savedQueryId: sq.body.id, title: 'Critical bugs', chartType: 'bar' }],
      })
      .expect(201);
    expect(report.body.panels).toHaveLength(1);
  });

  it('enforces wiki hierarchy cycles, cascade subtree soft delete, and cross-project guards', async () => {
    const { owner, wsId, projectId, otherProjectId } = await bootstrap();

    const root = await owner.agent
      .post(`/api/projects/${projectId}/wiki`)
      .set(WORKSPACE_HEADER, wsId)
      .send({ title: 'Architecture', content: '# Overview' })
      .expect(201);
    const child = await owner.agent
      .post(`/api/projects/${projectId}/wiki`)
      .set(WORKSPACE_HEADER, wsId)
      .send({ parentId: root.body.id, title: 'Backend', content: 'NestJS' })
      .expect(201);
    const grand = await owner.agent
      .post(`/api/projects/${projectId}/wiki`)
      .set(WORKSPACE_HEADER, wsId)
      .send({ parentId: child.body.id, title: 'MongoDB', content: 'Schemas' })
      .expect(201);

    // Self-move and descendant-move cycles refused
    await owner.agent
      .post(`/api/projects/${projectId}/wiki/${root.body.id}/move`)
      .set(WORKSPACE_HEADER, wsId)
      .send({ newParentId: root.body.id, newSortOrder: 0 })
      .expect(400);
    await owner.agent
      .post(`/api/projects/${projectId}/wiki/${root.body.id}/move`)
      .set(WORKSPACE_HEADER, wsId)
      .send({ newParentId: grand.body.id, newSortOrder: 0 })
      .expect(400);

    // Cross-project access refused (404 because page belongs to projectId, not otherProjectId)
    await owner.agent
      .get(`/api/projects/${otherProjectId}/wiki/${root.body.id}`)
      .set(WORKSPACE_HEADER, wsId)
      .expect(404);

    // Deleting root cascades soft-delete across entire subtree
    await owner.agent
      .delete(`/api/projects/${projectId}/wiki/${root.body.id}`)
      .set(WORKSPACE_HEADER, wsId)
      .expect(204);

    const tree = await owner.agent
      .get(`/api/projects/${projectId}/wiki`)
      .set(WORKSPACE_HEADER, wsId)
      .expect(200);
    expect(tree.body).toHaveLength(0);
  });

  it('handles test cases, runs, concurrent execution sequences, run detach, and case hide', async () => {
    const { owner, wsId, projectId, otherProjectId } = await bootstrap();

    const wiOther = await owner.agent
      .post('/api/work-items')
      .set(WORKSPACE_HEADER, wsId)
      .send({ projectId: otherProjectId, type: 'Story', title: 'Other story' })
      .expect(201);

    // Cross-project work item cover rejected
    const crossErr = await owner.agent
      .post(`/api/projects/${projectId}/test-cases`)
      .set(WORKSPACE_HEADER, wsId)
      .send({ title: 'Checkout works', workItemId: wiOther.body.id })
      .expect(400);
    expect(crossErr.body.error).toBe(
      'A test case can only cover a work item in the same project.',
    );

    const tc1 = await owner.agent
      .post(`/api/projects/${projectId}/test-cases`)
      .set(WORKSPACE_HEADER, wsId)
      .send({
        title: 'User can complete checkout',
        estimatedMinutes: 5,
        steps: [{ order: 0, action: 'Click pay', expected: 'Receipt shown' }],
      })
      .expect(201);
    expect(tc1.body.key).toBe('TC-1');
    expect(tc1.body.latestStatus).toBe('NotRun');

    const run = await owner.agent
      .post(`/api/projects/${projectId}/test-runs`)
      .set(WORKSPACE_HEADER, wsId)
      .send({
        name: 'Release 1.0 Smoke',
        environment: 'QC',
        testCaseIds: [tc1.body.id],
      })
      .expect(201);
    expect(run.body.key).toBe('TR-1');

    // Concurrent executions get distinct atomic executionSequence 1 and 2
    const [r1, r2] = await Promise.all([
      owner.agent
        .post(`/api/projects/${projectId}/test-results`)
        .set(WORKSPACE_HEADER, wsId)
        .send({ testCaseId: tc1.body.id, testRunId: run.body.id, status: 'Failed' }),
      owner.agent
        .post(`/api/projects/${projectId}/test-results`)
        .set(WORKSPACE_HEADER, wsId)
        .send({ testCaseId: tc1.body.id, testRunId: run.body.id, status: 'Passed' }),
    ]);
    expect(r1.status).toBe(201);
    expect(r2.status).toBe(201);
    expect(
      [r1.body.executionSequence, r2.body.executionSequence].sort(
        (a: number, b: number) => a - b,
      ),
    ).toEqual([1, 2]);

    // Delete run detaches results (results still visible with testRunId = null)
    await owner.agent
      .delete(`/api/projects/${projectId}/test-runs/${run.body.id}`)
      .set(WORKSPACE_HEADER, wsId)
      .expect(204);
    const afterRunDel = await owner.agent
      .get(`/api/projects/${projectId}/test-results`)
      .set(WORKSPACE_HEADER, wsId)
      .expect(200);
    expect(afterRunDel.body).toHaveLength(2);
    expect(afterRunDel.body[0].testRunId).toBeNull();

    // Delete case hides its results
    await owner.agent
      .delete(`/api/projects/${projectId}/test-cases/${tc1.body.id}`)
      .set(WORKSPACE_HEADER, wsId)
      .expect(204);
    const afterCaseDel = await owner.agent
      .get(`/api/projects/${projectId}/test-results`)
      .set(WORKSPACE_HEADER, wsId)
      .expect(200);
    expect(afterCaseDel.body).toHaveLength(0);
  });
});
