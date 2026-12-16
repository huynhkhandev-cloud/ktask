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

describe('Phase 3: Planning, Collaboration, Audit & Notifications (e2e)', () => {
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
  });

  beforeEach(async () => {
    mailer.clear();
    const collections = await connection.db!.collections();
    await Promise.all(collections.map((c) => c.deleteMany({})));
  });

  afterAll(async () => {
    await app.close();
  });

  async function bootstrapWorkspace() {
    const owner = await registerAndLogin(app, mailer, {
      username: 'owner3',
      email: 'admin@ktask.test',
      displayName: 'Owner Three',
    });
    const dev = await registerAndLogin(app, mailer, {
      username: 'dev3',
      email: 'dev3@ktask.test',
      displayName: 'Dev Three',
    });
    mailer.clear();

    const wsRes = await owner.agent
      .post('/api/identity/workspaces')
      .send({ name: 'Phase3 Corp' })
      .expect(201);
    const wsId = wsRes.body.id as string;

    mailer.clear();
    await owner.agent
      .post('/api/identity/invitations')
      .set(WORKSPACE_HEADER, wsId)
      .send({ email: 'dev3@ktask.test', role: 'WorkspaceMember' })
      .expect(201);
    const invMatch = mailer.sent[0]?.text.match(/\/invite\/([A-Za-z0-9._~%-]+)/);
    expect(invMatch).toBeTruthy();
    await dev.agent
      .post('/api/identity/invitations/accept')
      .send({ token: decodeURIComponent(invMatch![1]) })
      .expect(200);
    mailer.clear();

    const scrumRes = await owner.agent
      .post('/api/projects')
      .set(WORKSPACE_HEADER, wsId)
      .send({ key: 'SCR', name: 'Scrum Project', type: 'Scrum' })
      .expect(201);
    const projectId = scrumRes.body.id as string;

    await owner.agent
      .post(`/api/projects/${projectId}/members`)
      .set(WORKSPACE_HEADER, wsId)
      .send({ userId: dev.userId, role: 'Developer' })
      .expect(204);

    return { owner, dev, wsId, projectId };
  }

  it('enforces sprint state machine, Kanban guard, single-sprint invariant, batch results, and retros', async () => {
    const { owner, dev, wsId, projectId } = await bootstrapWorkspace();

    // Kanban project rejects sprints
    const kbRes = await owner.agent
      .post('/api/projects')
      .set(WORKSPACE_HEADER, wsId)
      .send({ key: 'KAN', name: 'Kanban Ops', type: 'Kanban' })
      .expect(201);
    const kanbanId = kbRes.body.id as string;

    const kanbanErr = await owner.agent
      .post(`/api/sprints?projectId=${kanbanId}`)
      .set(WORKSPACE_HEADER, wsId)
      .send({
        name: 'Sprint 1',
        startDate: '2026-05-01T00:00:00Z',
        endDate: '2026-05-14T00:00:00Z',
      })
      .expect(400);
    expect(kanbanErr.body.error).toBe(
      'Sprints are not available for Kanban projects.',
    );

    // Create two sprints in Scrum project
    const s1 = await owner.agent
      .post(`/api/sprints?projectId=${projectId}`)
      .set(WORKSPACE_HEADER, wsId)
      .send({
        name: 'Sprint 1',
        goal: 'Ship MVP',
        startDate: '2026-05-01T00:00:00Z',
        endDate: '2026-05-14T00:00:00Z',
      })
      .expect(201);
    const s2 = await owner.agent
      .post(`/api/sprints?projectId=${projectId}`)
      .set(WORKSPACE_HEADER, wsId)
      .send({
        name: 'Sprint 2',
        startDate: '2026-05-15T00:00:00Z',
        endDate: '2026-05-28T00:00:00Z',
      })
      .expect(201);

    // Switching project to Kanban is blocked while active/planning sprints exist!
    await owner.agent
      .put(`/api/projects/${projectId}`)
      .set(WORKSPACE_HEADER, wsId)
      .send({ type: 'Kanban' })
      .expect(409);

    // Create items in Scrum and Kanban
    const wi1 = await owner.agent
      .post('/api/work-items')
      .set(WORKSPACE_HEADER, wsId)
      .send({ projectId, type: 'Story', title: 'Story 1', storyPoints: 5 })
      .expect(201);
    const wi2 = await owner.agent
      .post('/api/work-items')
      .set(WORKSPACE_HEADER, wsId)
      .send({ projectId, type: 'Task', title: 'Task 2', storyPoints: 3 })
      .expect(201);
    const otherWi = await owner.agent
      .post('/api/work-items')
      .set(WORKSPACE_HEADER, wsId)
      .send({ projectId: kanbanId, type: 'Task', title: 'Kanban Task' })
      .expect(201);

    // Add wi1 to s1, then batch add [wi1, wi2, otherWi]
    await dev.agent
      .post(`/api/sprints/${s1.body.id}/items`)
      .set(WORKSPACE_HEADER, wsId)
      .send({ workItemId: wi1.body.id })
      .expect(204);

    const batch = await dev.agent
      .post(`/api/sprints/${s1.body.id}/items/batch`)
      .set(WORKSPACE_HEADER, wsId)
      .send({ workItemIds: [wi1.body.id, wi2.body.id, otherWi.body.id] })
      .expect(200);
    expect(batch.body).toEqual({
      added: [wi2.body.id],
      alreadyInSprint: [wi1.body.id],
      skipped: [otherWi.body.id],
    });

    // Single-sprint invariant: moving wi1 to s2 updates work_items.sprint_id
    await dev.agent
      .post(`/api/sprints/${s2.body.id}/items`)
      .set(WORKSPACE_HEADER, wsId)
      .send({ workItemId: wi1.body.id })
      .expect(204);
    const wi1Refetched = await owner.agent
      .get(`/api/work-items/${wi1.body.id}`)
      .set(WORKSPACE_HEADER, wsId)
      .expect(200);
    expect(wi1Refetched.body.sprintId).toBe(s2.body.id);

    // State machine: closing Planning sprint fails; Start -> Active -> Close -> Completed
    await owner.agent
      .post(`/api/sprints/${s1.body.id}/close`)
      .set(WORKSPACE_HEADER, wsId)
      .expect(400);
    await owner.agent
      .post(`/api/sprints/${s1.body.id}/start`)
      .set(WORKSPACE_HEADER, wsId)
      .expect(200);
    await owner.agent
      .post(`/api/sprints/${s1.body.id}/close`)
      .set(WORKSPACE_HEADER, wsId)
      .expect(200);

    // Adding item to completed sprint refused
    const completedErr = await dev.agent
      .post(`/api/sprints/${s1.body.id}/items`)
      .set(WORKSPACE_HEADER, wsId)
      .send({ workItemId: wi1.body.id })
      .expect(400);
    expect(completedErr.body.error).toBe(
      "Items can't be added to a completed sprint.",
    );

    // Retrospective: Developer can't create (needs SprintManage), Owner creates, Developer contributes & votes
    await dev.agent
      .post(`/api/retros?projectId=${projectId}`)
      .set(WORKSPACE_HEADER, wsId)
      .send({ title: 'Sprint 1 Retro', template: 'StartStopContinue' })
      .expect(403);
    const retro = await owner.agent
      .post(`/api/retros?projectId=${projectId}`)
      .set(WORKSPACE_HEADER, wsId)
      .send({ title: 'Sprint 1 Retro', template: 'StartStopContinue' })
      .expect(201);

    const addedItem = await dev.agent
      .post(`/api/retros/${retro.body.id}/items`)
      .set(WORKSPACE_HEADER, wsId)
      .send({ columnKey: 'start', content: 'More pairing' })
      .expect(201);
    const itemId = addedItem.body.items[0].id as string;

    // Owner cannot delete Dev's item
    await owner.agent
      .delete(`/api/retros/${retro.body.id}/items/${itemId}`)
      .set(WORKSPACE_HEADER, wsId)
      .expect(403);

    const voted = await owner.agent
      .post(`/api/retros/${retro.body.id}/items/${itemId}/vote`)
      .set(WORKSPACE_HEADER, wsId)
      .expect(200);
    expect(voted.body.items[0].votes).toBe(1);

    // Close retro -> adding items refused
    await owner.agent
      .post(`/api/retros/${retro.body.id}/close`)
      .set(WORKSPACE_HEADER, wsId)
      .expect(200);
    await dev.agent
      .post(`/api/retros/${retro.body.id}/items`)
      .set(WORKSPACE_HEADER, wsId)
      .send({ columnKey: 'stop', content: 'Too late' })
      .expect(400);
  });

  it('handles comments, mentions, attachments with signed URLs, activity, audit, and notification gates', async () => {
    const { owner, dev, wsId, projectId } = await bootstrapWorkspace();

    // Turn off Dev's Mention email preference to verify preference gate
    await dev.agent
      .put('/api/notifications/email-preferences')
      .set(WORKSPACE_HEADER, wsId)
      .send({
        preferences: [{ eventType: 'Mention', emailEnabled: false }],
      })
      .expect(200);

    // Unknown email flow returns 400 with exact message
    const unknownFlow = await dev.agent
      .put('/api/notifications/email-preferences')
      .set(WORKSPACE_HEADER, wsId)
      .send({
        preferences: [{ eventType: 'FakeFlow', emailEnabled: false }],
      })
      .expect(400);
    expect(unknownFlow.body.error).toBe('Unknown email flow.');

    // Create work item assigned to Dev -> triggers WorkItemAssigned notification & audit
    const wi = await owner.agent
      .post('/api/work-items')
      .set(WORKSPACE_HEADER, wsId)
      .send({
        projectId,
        type: 'Task',
        title: 'Implement attachment downloads',
        assigneeId: dev.userId,
      })
      .expect(201);
    const workItemId = wi.body.id as string;

    // Comment mentioning Dev + non-member + author (self)
    const comment = await owner.agent
      .post(`/api/work-items/${workItemId}/comments`)
      .set(WORKSPACE_HEADER, wsId)
      .send({
        body: `Hello @[Dev Three](user:${dev.userId}) and @[Ghost](user:non-member) and @[Self](user:${owner.userId})`,
      })
      .expect(201);
    expect(comment.body.mentionedUserIds).toEqual([dev.userId, owner.userId]);

    // Dev cannot edit Owner's comment
    await dev.agent
      .put(`/api/work-items/${workItemId}/comments/${comment.body.id}`)
      .set(WORKSPACE_HEADER, wsId)
      .send({ body: 'Tampered' })
      .expect(403);

    // Wait briefly for async EventEmitter listeners
    await new Promise((r) => setTimeout(r, 80));

    // Check Dev's notifications: should have mention in-app, but NO mention email (pref off)
    const devNotifs = await dev.agent
      .get('/api/notifications')
      .set(WORKSPACE_HEADER, wsId)
      .expect(200);
    expect(
      devNotifs.body.items.some(
        (n: { eventType: string }) => n.eventType === 'Mention',
      ),
    ).toBe(true);
    expect(
      mailer.sent.some((m) => m.subject.includes('mentioned you')),
    ).toBe(false);

    // Mark all read
    await dev.agent
      .post('/api/notifications/read-all')
      .set(WORKSPACE_HEADER, wsId)
      .expect(200);
    const unread = await dev.agent
      .get('/api/notifications/unread-count')
      .set(WORKSPACE_HEADER, wsId)
      .expect(200);
    expect(unread.body.count).toBe(0);

    // Upload attachment and verify signed download + inline preview vs tampered signature
    const uploaded = await owner.agent
      .post(`/api/work-items/${workItemId}/attachments`)
      .set(WORKSPACE_HEADER, wsId)
      .attach('file', Buffer.from('%PDF-1.4 sample'), {
        filename: 'spec.pdf',
        contentType: 'application/pdf',
      })
      .expect(201);
    expect(uploaded.body.isInlinePreviewable).toBe(true);

    const downloadRes = await request(app.getHttpServer())
      .get(uploaded.body.downloadUrl)
      .expect(200);
    expect(downloadRes.headers['content-disposition']).toContain('inline');

    // Tampered signature rejected
    await request(app.getHttpServer())
      .get(`${uploaded.body.downloadUrl}bad`)
      .expect(403);

    // Activity & Audit logs populated
    const activity = await owner.agent
      .get(`/api/work-items/${workItemId}/activity`)
      .set(WORKSPACE_HEADER, wsId)
      .expect(200);
    expect(activity.body.length).toBeGreaterThanOrEqual(1);

    const audit = await owner.agent
      .get(`/api/projects/${projectId}/audit`)
      .set(WORKSPACE_HEADER, wsId)
      .expect(200);
    expect(audit.body.items.length).toBeGreaterThanOrEqual(2);

    // Admin email template customization + preview + reset
    await owner.agent
      .put('/api/notifications/admin/email-settings/branding')
      .set(WORKSPACE_HEADER, wsId)
      .send({
        brandName: 'Acme Delivery',
        accentColor: '#1D4ED8',
      })
      .expect(200);

    const preview = await owner.agent
      .post('/api/notifications/admin/email-templates/Mention/preview')
      .set(WORKSPACE_HEADER, wsId)
      .send({
        bodyTemplate: '<p>Hi {{actorName}} <script>alert(1)</script></p>',
        sampleVariables: { actorName: '<b>Bob</b>' },
      })
      .expect(200);
    expect(preview.body.html).toContain('Acme Delivery');
    expect(preview.body.html).toContain('&lt;b&gt;Bob&lt;/b&gt;');
    expect(preview.body.html).not.toContain('<script>');
  });
});
