import type { INestApplication } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { PasswordHasher } from '@nestjs/authentication';
import type { Connection } from 'mongoose';
import request from 'supertest';
import type { App } from 'supertest/types';
import { LogMailSender } from '../src/adapters/mail/log-mail-sender';
import { AppModule } from '../src/app.module';
import { setupApp } from '../src/app.setup';

function extractCookie(res: request.Response, name = 'sid'): string {
  const raw = res.headers['set-cookie'];
  const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const found = list.find((c) => c.startsWith(`${name}=`));
  if (!found) throw new Error(`Cookie ${name} not found`);
  return found.split(';')[0];
}

function extractToken(text: string, re: RegExp): string {
  const m = text.match(re);
  if (!m) throw new Error(`Token missing in: ${text}`);
  return decodeURIComponent(m[1]);
}

describe('Phase 2: Projects & Work Items (e2e)', () => {
  let app: INestApplication<App>;
  let connection: Connection;
  let mailer: LogMailSender;

  async function createVerifiedUser(
    username: string,
    email: string,
    displayName: string,
  ) {
    mailer.clear();
    const reg = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        username,
        email,
        displayName,
        password: 'Strong-Password-123!',
      });
    expect(reg.status).toBe(201);
    const cookie = extractCookie(reg);
    const tok = extractToken(mailer.sent[0].text, /token=([A-Za-z0-9._~%-]+)/);
    await request(app.getHttpServer())
      .post('/api/auth/email/verify')
      .send({ token: tok });
    return { cookie, userId: reg.body.userId as string };
  }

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

    connection = app.get<Connection>(getConnectionToken());
    mailer = app.get(LogMailSender);
    await Promise.all(
      Object.values(connection.models).map((model) => model.createIndexes()),
    );
  });

  beforeEach(async () => {
    mailer.clear();
    await Promise.all(
      Object.values(connection.collections).map((col) => col.deleteMany({})),
    );
  });

  afterAll(async () => {
    await connection.dropDatabase();
    await app?.close();
  });

  it('manages projects, permanent key reservation, groups, workflows, labels, and isolation', async () => {
    const owner = await createVerifiedUser(
      'p_owner',
      'admin@ktask.test',
      'Owner',
    );
    const wsA = (
      await request(app.getHttpServer())
        .post('/api/identity/workspaces')
        .set('Cookie', owner.cookie)
        .send({ name: 'WS Alpha' })
    ).body.id as string;
    const wsB = (
      await request(app.getHttpServer())
        .post('/api/identity/workspaces')
        .set('Cookie', owner.cookie)
        .send({ name: 'WS Beta' })
    ).body.id as string;

    // Create project group in WS A
    const groupRes = await request(app.getHttpServer())
      .post('/api/project-groups')
      .set('Cookie', owner.cookie)
      .set('X-Workspace-Id', wsA)
      .send({ code: 'CORE', name: 'Core Engineering', color: '#FF4B0B' });
    expect(groupRes.status).toBe(201);

    // Create project in WS A
    const projRes = await request(app.getHttpServer())
      .post('/api/projects')
      .set('Cookie', owner.cookie)
      .set('X-Workspace-Id', wsA)
      .send({
        key: 'ktk',
        name: 'Ktask Core',
        type: 'Mixed',
        projectGroupId: groupRes.body.id,
      });
    expect(projRes.status).toBe(201);
    expect(projRes.body.key).toBe('KTK');
    expect(projRes.body.settings.swimlanes).toBe(true);
    expect(projRes.body.defaultWorkflow.statuses).toHaveLength(5);

    const projectId = projRes.body.id as string;
    const statuses = projRes.body.defaultWorkflow.statuses as Array<{
      id: string;
      name: string;
      category: string;
    }>;

    // Workspace B cannot see WS A project
    const inWsB = await request(app.getHttpServer())
      .get(`/api/projects/${projectId}`)
      .set('Cookie', owner.cookie)
      .set('X-Workspace-Id', wsB);
    expect(inWsB.status).toBe(404);

    // Unknown status filter returns 400 with exact message
    const badStatus = await request(app.getHttpServer())
      .get('/api/projects?status=Bogus')
      .set('Cookie', owner.cookie)
      .set('X-Workspace-Id', wsA);
    expect(badStatus.status).toBe(400);
    expect(badStatus.body.error).toBe("Unknown project status 'Bogus'.");

    // Labels CRUD
    const lbl = await request(app.getHttpServer())
      .post(`/api/projects/${projectId}/labels`)
      .set('Cookie', owner.cookie)
      .set('X-Workspace-Id', wsA)
      .send({ name: 'backend', color: '#3B82F6' });
    expect(lbl.status).toBe(201);

    // Create a work item in To Do -> deleting To Do status must fail!
    const todoStatus = statuses.find((s) => s.category === 'ToDo')!;
    await request(app.getHttpServer())
      .post('/api/work-items')
      .set('Cookie', owner.cookie)
      .set('X-Workspace-Id', wsA)
      .send({ projectId, type: 'Task', title: 'Initial setup' });

    const delUsedStatus = await request(app.getHttpServer())
      .delete(`/api/projects/${projectId}/workflows/statuses/${todoStatus.id}`)
      .set('Cookie', owner.cookie)
      .set('X-Workspace-Id', wsA);
    expect(delUsedStatus.status).toBe(409);
    expect(delUsedStatus.body.error).toBe(
      'Cannot delete a status that has work items assigned to it.',
    );

    // Delete project group -> detaches project without deleting it
    const delGroup = await request(app.getHttpServer())
      .delete(`/api/project-groups/${groupRes.body.id}`)
      .set('Cookie', owner.cookie)
      .set('X-Workspace-Id', wsA);
    expect(delGroup.status).toBe(204);

    const afterDetach = await request(app.getHttpServer())
      .get(`/api/projects/${projectId}`)
      .set('Cookie', owner.cookie)
      .set('X-Workspace-Id', wsA);
    expect(afterDetach.body.projectGroupId).toBeNull();

    // Soft-delete project -> key 'KTK' stays permanently reserved in WS A
    const delProj = await request(app.getHttpServer())
      .delete(`/api/projects/${projectId}`)
      .set('Cookie', owner.cookie)
      .set('X-Workspace-Id', wsA);
    expect(delProj.status).toBe(204);

    const reuseKey = await request(app.getHttpServer())
      .post('/api/projects')
      .set('Cookie', owner.cookie)
      .set('X-Workspace-Id', wsA)
      .send({ key: 'KTK', name: 'Reuse Attempt', type: 'Scrum' });
    expect(reuseKey.status).toBe(409);
    expect(reuseKey.body.error).toContain('permanently reserved');
  });

  it('enforces work-item hierarchy, WIP limits, reopens, reporter inheritance, auto-assign, time logs, and delete/archive guards', async () => {
    const owner = await createVerifiedUser(
      'wi_owner',
      'admin@ktask.test',
      'Owner',
    );
    const wsId = (
      await request(app.getHttpServer())
        .post('/api/identity/workspaces')
        .set('Cookie', owner.cookie)
        .send({ name: 'Delivery WS' })
    ).body.id as string;

    // Invite & accept a Developer
    mailer.clear();
    await request(app.getHttpServer())
      .post('/api/identity/invitations')
      .set('Cookie', owner.cookie)
      .set('X-Workspace-Id', wsId)
      .send({ email: 'dev@ktask.test', role: 'WorkspaceMember' });
    const dev = await createVerifiedUser('dev1', 'dev@ktask.test', 'Dev One');

    const projRes = await request(app.getHttpServer())
      .post('/api/projects')
      .set('Cookie', owner.cookie)
      .set('X-Workspace-Id', wsId)
      .send({ key: 'APP', name: 'App Project', type: 'Scrum' });
    const projectId = projRes.body.id as string;
    const statuses = projRes.body.defaultWorkflow.statuses as Array<{
      id: string;
      name: string;
      category: string;
    }>;
    const inProgress = statuses.find((s) => s.name === 'In Progress')!;
    const done = statuses.find((s) => s.name === 'Done')!;

    await request(app.getHttpServer())
      .post(`/api/projects/${projectId}/members`)
      .set('Cookie', owner.cookie)
      .set('X-Workspace-Id', wsId)
      .send({ userId: dev.userId, role: 'Developer' });

    // Create Epic -> Story (inherits reporter from Epic) -> Batch Tasks (inherit from Epic through Story!)
    const epic = await request(app.getHttpServer())
      .post('/api/work-items')
      .set('Cookie', owner.cookie)
      .set('X-Workspace-Id', wsId)
      .send({ projectId, type: 'Epic', title: 'Auth Epic' });
    expect(epic.status).toBe(201);
    expect(epic.body.key).toBe('APP-1');
    expect(epic.body.effectiveReporterId).toBe(owner.userId);

    const story = await request(app.getHttpServer())
      .post('/api/work-items')
      .set('Cookie', dev.cookie)
      .set('X-Workspace-Id', wsId)
      .send({
        projectId,
        type: 'Story',
        title: 'Login Story',
        parentId: epic.body.id,
      });
    expect(story.status).toBe(201);
    expect(story.body.key).toBe('APP-2');
    expect(story.body.reporterInherited).toBe(true);
    expect(story.body.effectiveReporterId).toBe(owner.userId);
    expect(story.body.reporterInheritedFromKey).toBe('APP-1');

    // Invalid hierarchy: Task directly under Epic refused
    const badParent = await request(app.getHttpServer())
      .post('/api/work-items')
      .set('Cookie', dev.cookie)
      .set('X-Workspace-Id', wsId)
      .send({
        projectId,
        type: 'Task',
        title: 'Bad Task',
        parentId: epic.body.id,
      });
    expect(badParent.status).toBe(409);

    // Batch create 2 Tasks under Story
    const batch = await request(app.getHttpServer())
      .post(`/api/work-items/${story.body.id}/children/batch`)
      .set('Cookie', dev.cookie)
      .set('X-Workspace-Id', wsId)
      .send({
        items: [{ title: 'Task A' }, { title: 'Task B' }],
      });
    expect(batch.status).toBe(201);
    expect(batch.body).toHaveLength(2);
    const [taskA, taskB] = batch.body as Array<{ id: string; key: string }>;

    // Cannot delete Story with children; cannot archive Story with unfinished children
    expect(
      (
        await request(app.getHttpServer())
          .delete(`/api/work-items/${story.body.id}`)
          .set('Cookie', owner.cookie)
          .set('X-Workspace-Id', wsId)
      ).status,
    ).toBe(409);
    expect(
      (
        await request(app.getHttpServer())
          .patch(`/api/work-items/${story.body.id}/archive`)
          .set('Cookie', owner.cookie)
          .set('X-Workspace-Id', wsId)
      ).status,
    ).toBe(409);

    // Set WIP limit = 1 on In Progress
    await request(app.getHttpServer())
      .patch(`/api/projects/${projectId}/workflows/statuses/${inProgress.id}/wip-limit`)
      .set('Cookie', owner.cookie)
      .set('X-Workspace-Id', wsId)
      .send({ wipLimit: 1 });

    // Move Task A -> In Progress (ok), Move Task B -> In Progress (409 WIP limit!)
    const moveA = await request(app.getHttpServer())
      .patch(`/api/work-items/${taskA.id}/move`)
      .set('Cookie', dev.cookie)
      .set('X-Workspace-Id', wsId)
      .send({ statusId: inProgress.id, order: 0 });
    expect(moveA.status).toBe(200);

    const moveB = await request(app.getHttpServer())
      .patch(`/api/work-items/${taskB.id}/move`)
      .set('Cookie', dev.cookie)
      .set('X-Workspace-Id', wsId)
      .send({ statusId: inProgress.id, order: 1 });
    expect(moveB.status).toBe(409);
    expect(moveB.body.error).toBe(
      "WIP limit of 1 reached for column 'In Progress'",
    );

    // Move Task A -> Done -> back to In Progress => reopenCount === 1
    await request(app.getHttpServer())
      .patch(`/api/work-items/${taskA.id}/move`)
      .set('Cookie', dev.cookie)
      .set('X-Workspace-Id', wsId)
      .send({ statusId: done.id, order: 0 });

    const reopened = await request(app.getHttpServer())
      .patch(`/api/work-items/${taskA.id}/move`)
      .set('Cookie', dev.cookie)
      .set('X-Workspace-Id', wsId)
      .send({ statusId: inProgress.id, order: 0 });
    expect(reopened.status).toBe(200);
    expect(reopened.body.reopenCount).toBe(1);
    expect(reopened.body.reopenHistory[0]).toMatchObject({
      fromStatusName: 'Done',
      toStatusName: 'In Progress',
    });

    // Auto-assign Task B -> picks member with fewest InProgress items
    await request(app.getHttpServer())
      .patch(`/api/work-items/${taskA.id}/assignee`)
      .set('Cookie', owner.cookie)
      .set('X-Workspace-Id', wsId)
      .send({ assigneeId: owner.userId });

    const autoAssigned = await request(app.getHttpServer())
      .post(`/api/work-items/${taskB.id}/auto-assign`)
      .set('Cookie', owner.cookie)
      .set('X-Workspace-Id', wsId);
    expect(autoAssigned.status).toBe(200);
    expect(autoAssigned.body.assigneeId).toBe(dev.userId);

    // Time logs: Dev logs 2.5h, Owner cannot edit Dev's log, Dev updates to 4h -> spentHours === 4
    const logRes = await request(app.getHttpServer())
      .post(`/api/work-items/${taskA.id}/log-time`)
      .set('Cookie', dev.cookie)
      .set('X-Workspace-Id', wsId)
      .send({ hours: 2.5, description: 'Implemented API' });
    expect(logRes.status).toBe(201);

    const foreignEdit = await request(app.getHttpServer())
      .put(`/api/work-items/${taskA.id}/time-logs/${logRes.body.id}`)
      .set('Cookie', owner.cookie)
      .set('X-Workspace-Id', wsId)
      .send({ hours: 5 });
    expect(foreignEdit.status).toBe(403);
    expect(foreignEdit.body.error).toBe(
      'You can only change your own time entries.',
    );

    const ownEdit = await request(app.getHttpServer())
      .put(`/api/work-items/${taskA.id}/time-logs/${logRes.body.id}`)
      .set('Cookie', dev.cookie)
      .set('X-Workspace-Id', wsId)
      .send({ hours: 4 });
    expect(ownEdit.status).toBe(200);

    const detailA = await request(app.getHttpServer())
      .get(`/api/work-items/${taskA.id}`)
      .set('Cookie', dev.cookie)
      .set('X-Workspace-Id', wsId);
    expect(detailA.body.spentHours).toBe(4);

    // Concurrent time logs (atomic $inc inside MongoDB transaction): 6 x 0.5h = +3h -> 7h total
    const concurrentLogs = await Promise.all(
      Array.from({ length: 6 }, (_, idx) =>
        request(app.getHttpServer())
          .post(`/api/work-items/${taskA.id}/log-time`)
          .set('Cookie', idx % 2 === 0 ? dev.cookie : owner.cookie)
          .set('X-Workspace-Id', wsId)
          .send({ hours: 0.5, description: `Parallel log ${idx + 1}` }),
      ),
    );
    for (const res of concurrentLogs) {
      expect(res.status).toBe(201);
    }

    const detailAfterConcurrent = await request(app.getHttpServer())
      .get(`/api/work-items/${taskA.id}`)
      .set('Cookie', dev.cookie)
      .set('X-Workspace-Id', wsId);
    expect(detailAfterConcurrent.body.spentHours).toBe(7);

    // Delete original 4h log -> spentHours drops atomically to 3
    const delLog = await request(app.getHttpServer())
      .delete(`/api/work-items/${taskA.id}/time-logs/${logRes.body.id}`)
      .set('Cookie', dev.cookie)
      .set('X-Workspace-Id', wsId);
    expect(delLog.status).toBe(204);

    const detailAfterDelete = await request(app.getHttpServer())
      .get(`/api/work-items/${taskA.id}`)
      .set('Cookie', dev.cookie)
      .set('X-Workspace-Id', wsId);
    expect(detailAfterDelete.body.spentHours).toBe(3);
  });
});
