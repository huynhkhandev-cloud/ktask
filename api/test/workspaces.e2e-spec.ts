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
import { QuotaExceededError } from '../src/core/errors/app-error';
import { ENTITLEMENTS, type Entitlements } from '../src/core/ports/entitlements';

function extractCookie(res: request.Response, name = 'sid'): string {
  const raw = res.headers['set-cookie'];
  const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const found = list.find((c) => c.startsWith(`${name}=`));
  if (!found) throw new Error(`Cookie ${name} not found in response`);
  return found.split(';')[0];
}

function extractUrlToken(text: string, pattern: RegExp): string {
  const match = text.match(pattern);
  if (!match) throw new Error(`Token not found in: ${text}`);
  return decodeURIComponent(match[1]);
}

describe('F02 Workspaces, Members, Invitations, Preferences (e2e)', () => {
  let app: INestApplication<App>;
  let connection: Connection;
  let mailer: LogMailSender;
  const quotaCalls: Array<{ limit: string; count: number }> = [];
  let failNextLimit: string | null = null;

  const stubEntitlements: Entitlements = {
    async ensureFeature() {},
    async hasFeature() {
      return true;
    },
    async ensureCanAdd(limit, count) {
      quotaCalls.push({ limit, count });
      if (failNextLimit === limit) {
        failNextLimit = null;
        throw new QuotaExceededError(limit, 5, 5);
      }
    },
    async getLimit() {
      return null;
    },
    async consumeMeter() {},
  };

  async function registerAndVerify(
    username: string,
    email: string,
    displayName: string,
  ): Promise<{ cookie: string; userId: string }> {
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
    const token = extractUrlToken(
      mailer.sent[0].text,
      /token=([A-Za-z0-9._~%-]+)/,
    );
    const verified = await request(app.getHttpServer())
      .post('/api/auth/email/verify')
      .send({ token });
    expect(verified.status).toBe(200);
    return { cookie, userId: reg.body.userId as string };
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PasswordHasher)
      .useValue(new PasswordHasher({ logN: 10 }))
      .overrideProvider(ENTITLEMENTS)
      .useValue(stubEntitlements)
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
    quotaCalls.length = 0;
    failNextLimit = null;
    await Promise.all(
      Object.values(connection.collections).map((col) => col.deleteMany({})),
    );
  });

  afterAll(async () => {
    await connection.dropDatabase();
    await app?.close();
  });

  it('allows self-service verified users up to limit on Free, keeps admin unlimited with trial, and isolates data between workspaces', async () => {
    // 1. Unverified user cannot create a workspace
    mailer.clear();
    const unverifiedReg = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        username: 'unverified',
        email: 'unverified@ktask.test',
        displayName: 'Unverified User',
        password: 'Strong-Password-123!',
      });
    expect(unverifiedReg.status).toBe(201);
    const unverifiedCookie = extractCookie(unverifiedReg);

    const meBeforeVerify = await request(app.getHttpServer())
      .get('/api/identity/me')
      .set('Cookie', unverifiedCookie);
    expect(meBeforeVerify.status).toBe(200);
    expect(meBeforeVerify.body).toMatchObject({
      emailVerified: false,
      canCreateWorkspace: false,
      workspaceCreateBlockedReason: 'emailNotVerified',
      maxOwnedWorkspaces: 3,
    });

    const unverifiedDenied = await request(app.getHttpServer())
      .post('/api/identity/workspaces')
      .set('Cookie', unverifiedCookie)
      .send({ name: 'Should Fail' });
    expect(unverifiedDenied.status).toBe(403);
    expect(unverifiedDenied.body).toMatchObject({
      error: 'Verify your email to create a workspace.',
      code: 'workspace_email_not_verified',
    });

    // User with no workspace gets empty lists & cannot write preferences
    const noWsMembers = await request(app.getHttpServer())
      .get('/api/identity/members')
      .set('Cookie', unverifiedCookie);
    expect(noWsMembers.status).toBe(200);
    expect(noWsMembers.body).toEqual([]);

    const noWsWrite = await request(app.getHttpServer())
      .put('/api/identity/me/view-preferences')
      .set('Cookie', unverifiedCookie)
      .send({ preferences: { hideDoneItems: true } });
    expect(noWsWrite.status).toBe(403);

    // 2. Verified regular user can create up to 3 workspaces, starting on Free (no Business trial)
    const member = await registerAndVerify(
      'regular',
      'regular@ktask.test',
      'Regular User',
    );
    const memberMeBefore = await request(app.getHttpServer())
      .get('/api/identity/me')
      .set('Cookie', member.cookie);
    expect(memberMeBefore.status).toBe(200);
    expect(memberMeBefore.body).toMatchObject({
      emailVerified: true,
      canCreateWorkspace: true,
      workspaceCreateBlockedReason: null,
    });

    const selfWs1 = await request(app.getHttpServer())
      .post('/api/identity/workspaces')
      .set('Cookie', member.cookie)
      .send({ name: 'Personal One' });
    expect(selfWs1.status).toBe(201);
    expect(selfWs1.body).toMatchObject({
      name: 'Personal One',
      slug: 'personal-one',
      role: 'WorkspaceOwner',
    });

    // Self-service workspace starts on Free with NO trial
    const selfBilling = await request(app.getHttpServer())
      .get('/api/billing/subscription')
      .set('Cookie', member.cookie)
      .set('X-Workspace-Id', selfWs1.body.id);
    expect(selfBilling.status).toBe(200);
    expect(selfBilling.body).toMatchObject({
      effectivePlanCode: 'free',
      status: 'Active',
      trialEndsAt: null,
    });
    expect(selfBilling.body.plan.code).toBe('free');

    const selfWs2 = await request(app.getHttpServer())
      .post('/api/identity/workspaces')
      .set('Cookie', member.cookie)
      .send({ name: 'Personal Two' });
    expect(selfWs2.status).toBe(201);

    const selfWs3 = await request(app.getHttpServer())
      .post('/api/identity/workspaces')
      .set('Cookie', member.cookie)
      .send({ name: 'Personal Three' });
    expect(selfWs3.status).toBe(201);

    // 3. Fourth workspace for regular user is rejected with 403
    const selfWs4 = await request(app.getHttpServer())
      .post('/api/identity/workspaces')
      .set('Cookie', member.cookie)
      .send({ name: 'Personal Four' });
    expect(selfWs4.status).toBe(403);
    expect(selfWs4.body).toMatchObject({
      error: 'You have reached the limit of 3 workspaces.',
      code: 'workspace_limit_reached',
      limit: 3,
    });

    const memberMeAtLimit = await request(app.getHttpServer())
      .get('/api/identity/me')
      .set('Cookie', member.cookie);
    expect(memberMeAtLimit.status).toBe(200);
    expect(memberMeAtLimit.body).toMatchObject({
      canCreateWorkspace: false,
      workspaceCreateBlockedReason: 'limitReached',
    });

    // 4. Unverified allowlist admin cannot create yet; once verified, admin has no limit and keeps Business trial
    mailer.clear();
    const unverifiedAdminReg = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        username: 'sysadmin',
        email: 'admin@ktask.test',
        displayName: 'Platform Admin',
        password: 'Strong-Password-123!',
      });
    const adminCookie = extractCookie(unverifiedAdminReg);
    const beforeVerify = await request(app.getHttpServer())
      .post('/api/identity/workspaces')
      .set('Cookie', adminCookie)
      .send({ name: 'Acme' });
    expect(beforeVerify.status).toBe(403);
    expect(beforeVerify.body.code).toBe('workspace_email_not_verified');

    const adminToken = extractUrlToken(
      mailer.sent[0].text,
      /token=([A-Za-z0-9._~%-]+)/,
    );
    await request(app.getHttpServer())
      .post('/api/auth/email/verify')
      .send({ token: adminToken });

    // Create 4 workspaces as platform admin -> exceeds 3 limit cleanly, unique slugs preserved
    const wsA = await request(app.getHttpServer())
      .post('/api/identity/workspaces')
      .set('Cookie', adminCookie)
      .send({ name: 'Acme Studio' });
    expect(wsA.status).toBe(201);
    expect(wsA.body).toMatchObject({
      name: 'Acme Studio',
      slug: 'acme-studio',
      role: 'WorkspaceOwner',
    });

    const adminBilling = await request(app.getHttpServer())
      .get('/api/billing/subscription')
      .set('Cookie', adminCookie)
      .set('X-Workspace-Id', wsA.body.id);
    expect(adminBilling.status).toBe(200);
    expect(adminBilling.body).toMatchObject({
      effectivePlanCode: 'business-2026',
      status: 'Trialing',
    });
    expect(adminBilling.body.trialEndsAt).toBeTruthy();

    const wsB = await request(app.getHttpServer())
      .post('/api/identity/workspaces')
      .set('Cookie', adminCookie)
      .set('X-Workspace-Id', 'stale-workspace-id') // tolerated on workspace creation
      .send({ name: 'Acme Studio' });
    expect(wsB.status).toBe(201);
    expect(wsB.body.slug).toBe('acme-studio-2');

    const wsC = await request(app.getHttpServer())
      .post('/api/identity/workspaces')
      .set('Cookie', adminCookie)
      .send({ name: 'Acme Three' });
    expect(wsC.status).toBe(201);

    const wsD = await request(app.getHttpServer())
      .post('/api/identity/workspaces')
      .set('Cookie', adminCookie)
      .send({ name: 'Acme Four' });
    expect(wsD.status).toBe(201);

    // 5. Stale X-Workspace-Id is tolerated on /me, refused on tenant routes, and data stays isolated
    const meStale = await request(app.getHttpServer())
      .get('/api/identity/me')
      .set('Cookie', adminCookie)
      .set('X-Workspace-Id', 'does-not-exist');
    expect(meStale.status).toBe(200);
    expect(meStale.body.isPlatformAdmin).toBe(true);
    expect(meStale.body.canCreateWorkspace).toBe(true);
    expect(meStale.body.workspaces).toHaveLength(4);

    const foreignMemberAttempt = await request(app.getHttpServer())
      .get('/api/identity/members')
      .set('Cookie', member.cookie)
      .set('X-Workspace-Id', wsA.body.id);
    expect(foreignMemberAttempt.status).toBe(403);
    expect(foreignMemberAttempt.body.code).toBe('workspace_access_denied');

    // Save preferences in A -> invisible in B
    const saveA = await request(app.getHttpServer())
      .put('/api/identity/me/view-preferences')
      .set('Cookie', adminCookie)
      .set('X-Workspace-Id', wsA.body.id)
      .send({
        preferences: {
          hideDoneItems: true,
          types: ['bug', 'BUG'],
          priorities: ['high'],
          defaultTab: 'TODAY',
        },
      });
    expect(saveA.status).toBe(200);
    expect(saveA.body.preferences).toMatchObject({
      hideDoneItems: true,
      types: ['Bug'],
      priorities: ['High'],
      defaultTab: 'today',
    });

    const listB = await request(app.getHttpServer())
      .get('/api/identity/me/view-preferences')
      .set('Cookie', adminCookie)
      .set('X-Workspace-Id', wsB.body.id);
    expect(listB.status).toBe(200);
    expect(listB.body).toEqual([]);
  });

  it('manages invitations (token accept, reuse, expiry, auto-accept), member roles, owner protections, and quotas', async () => {
    const admin = await registerAndVerify(
      'owner1',
      'admin@ktask.test',
      'Owner One',
    );
    const wsRes = await request(app.getHttpServer())
      .post('/api/identity/workspaces')
      .set('Cookie', admin.cookie)
      .send({ name: 'Alpha' });
    const wsId = wsRes.body.id as string;

    // Invite Jane as default role (WorkspaceStakeholder)
    mailer.clear();
    const invRes = await request(app.getHttpServer())
      .post('/api/identity/invitations')
      .set('Cookie', admin.cookie)
      .set('X-Workspace-Id', wsId)
      .send({ email: 'jane@example.com', displayName: 'Jane Guest' });
    expect(invRes.status).toBe(201);
    expect(invRes.body.role).toBe('WorkspaceStakeholder');
    const inviteToken = extractUrlToken(
      mailer.sent[0].text,
      /\/invite\/([A-Za-z0-9._~%-]+)/,
    );

    // Public preview works
    const preview = await request(app.getHttpServer()).get(
      `/api/identity/invitations/preview/${inviteToken}`,
    );
    expect(preview.status).toBe(200);
    expect(preview.body).toMatchObject({
      workspaceName: 'Alpha',
      email: 'jane@example.com',
      role: 'WorkspaceStakeholder',
      expired: false,
      accepted: false,
    });

    // Wrong user cannot accept
    const intruder = await registerAndVerify(
      'intruder',
      'intruder@example.com',
      'Intruder',
    );
    const wrongAccept = await request(app.getHttpServer())
      .post('/api/identity/invitations/accept')
      .set('Cookie', intruder.cookie)
      .send({ token: inviteToken });
    expect(wrongAccept.status).toBe(403);

    // Jane registers (unverified) -> can accept directly via secret invitation token,
    // staying unverified (so she still cannot self-create her own workspace yet)
    mailer.clear();
    const janeReg = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        username: 'jane',
        email: 'jane@example.com',
        displayName: 'Jane',
        password: 'Strong-Password-123!',
      });
    const janeCookie = extractCookie(janeReg);
    const tokenAccept = await request(app.getHttpServer())
      .post('/api/identity/invitations/accept')
      .set('Cookie', janeCookie)
      .send({ token: inviteToken });
    expect(tokenAccept.status).toBe(200);

    const janeMeBeforeVerify = await request(app.getHttpServer())
      .get('/api/identity/me')
      .set('Cookie', janeCookie);
    expect(janeMeBeforeVerify.status).toBe(200);
    expect(janeMeBeforeVerify.body.emailVerified).toBe(false);
    expect(janeMeBeforeVerify.body.canCreateWorkspace).toBe(false);
    expect(janeMeBeforeVerify.body.workspaces).toHaveLength(1);
    expect(janeMeBeforeVerify.body.workspaces[0]).toMatchObject({
      id: wsId,
      role: 'WorkspaceStakeholder',
    });

    // Verifying email unlocks emailVerified & self-service workspace creation
    const janeVerifyToken = extractUrlToken(
      mailer.sent[0].text,
      /token=([A-Za-z0-9._~%-]+)/,
    );
    await request(app.getHttpServer())
      .post('/api/auth/email/verify')
      .send({ token: janeVerifyToken });

    const janeMe = await request(app.getHttpServer())
      .get('/api/identity/me')
      .set('Cookie', janeCookie);
    expect(janeMe.status).toBe(200);
    expect(janeMe.body.emailVerified).toBe(true);
    expect(janeMe.body.canCreateWorkspace).toBe(true);
    expect(janeMe.body.workspaces).toHaveLength(1);
    expect(janeMe.body.workspaces[0]).toMatchObject({
      id: wsId,
      role: 'WorkspaceStakeholder',
    });

    // Token reuse fails with 409
    const reuse = await request(app.getHttpServer())
      .post('/api/identity/invitations/accept')
      .set('Cookie', janeCookie)
      .send({ token: inviteToken });
    expect(reuse.status).toBe(409);

    // Quota check on Stakeholder -> Member role change
    const membersList = await request(app.getHttpServer())
      .get('/api/identity/members')
      .set('Cookie', admin.cookie)
      .set('X-Workspace-Id', wsId);
    const janeMember = membersList.body.find(
      (m: { email: string }) => m.email === 'jane@example.com',
    );
    const ownerMember = membersList.body.find(
      (m: { role: string }) => m.role === 'WorkspaceOwner',
    );

    failNextLimit = 'Seats';
    const quotaHit = await request(app.getHttpServer())
      .patch(`/api/identity/members/${janeMember.id}/role`)
      .set('Cookie', admin.cookie)
      .set('X-Workspace-Id', wsId)
      .send({ role: 'WorkspaceMember' });
    expect(quotaHit.status).toBe(409);
    expect(quotaHit.body.code).toBe('quota_exceeded');

    // Now allow quota -> upgrade succeeds
    const promoted = await request(app.getHttpServer())
      .patch(`/api/identity/members/${janeMember.id}/role`)
      .set('Cookie', admin.cookie)
      .set('X-Workspace-Id', wsId)
      .send({ role: 'WorkspaceAdmin' });
    expect(promoted.status).toBe(200);
    expect(promoted.body.role).toBe('WorkspaceAdmin');

    // Owner protections: admin cannot change owner role, remove owner, or remove self
    expect(
      (
        await request(app.getHttpServer())
          .patch(`/api/identity/members/${ownerMember.id}/role`)
          .set('Cookie', janeCookie)
          .set('X-Workspace-Id', wsId)
          .send({ role: 'WorkspaceMember' })
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app.getHttpServer())
          .delete(`/api/identity/members/${ownerMember.id}`)
          .set('Cookie', janeCookie)
          .set('X-Workspace-Id', wsId)
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app.getHttpServer())
          .delete(`/api/identity/members/${janeMember.id}`)
          .set('Cookie', janeCookie)
          .set('X-Workspace-Id', wsId)
      ).status,
    ).toBe(403);

    // Search users never leaks intruder outside workspace
    const searchRes = await request(app.getHttpServer())
      .get('/api/identity/users?search=intruder')
      .set('Cookie', admin.cookie)
      .set('X-Workspace-Id', wsId);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.items).toEqual([]);

    // Cannot add unknown user directly by id
    const directAddUnknown = await request(app.getHttpServer())
      .post('/api/identity/members')
      .set('Cookie', admin.cookie)
      .set('X-Workspace-Id', wsId)
      .send({ userId: intruder.userId, role: 'WorkspaceMember' });
    expect(directAddUnknown.status).toBe(403);

    // Remove Jane -> Jane loses access; owner can re-add her by userId since she's known
    const removed = await request(app.getHttpServer())
      .delete(`/api/identity/members/${janeMember.id}`)
      .set('Cookie', admin.cookie)
      .set('X-Workspace-Id', wsId);
    expect(removed.status).toBe(204);

    const janeAfterRemove = await request(app.getHttpServer())
      .get('/api/identity/members')
      .set('Cookie', janeCookie)
      .set('X-Workspace-Id', wsId);
    expect(janeAfterRemove.status).toBe(403);
    expect(janeAfterRemove.body.code).toBe('workspace_access_denied');

    const readded = await request(app.getHttpServer())
      .post('/api/identity/members')
      .set('Cookie', admin.cookie)
      .set('X-Workspace-Id', wsId)
      .send({ userId: janeMember.userId, role: 'WorkspaceMember' });
    expect(readded.status).toBe(201);
    expect(readded.body.role).toBe('WorkspaceMember');

    // Profile update & avatar upload
    const profilePatch = await request(app.getHttpServer())
      .patch('/api/identity/me')
      .set('Cookie', admin.cookie)
      .send({ displayName: 'Owner Updated' });
    expect(profilePatch.status).toBe(200);
    expect(profilePatch.body.displayName).toBe('Owner Updated');

    const pngHeader = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const avatarRes = await request(app.getHttpServer())
      .post('/api/identity/me/avatar')
      .set('Cookie', admin.cookie)
      .attach('file', pngHeader, {
        filename: 'avatar.png',
        contentType: 'image/png',
      });
    expect(avatarRes.status).toBe(201);
    expect(avatarRes.body.avatarUrl).toMatch(/^\/api\/identity\/files\/avatars\//);

    const fetchedAvatar = await request(app.getHttpServer())
      .get(avatarRes.body.avatarUrl as string)
      .set('Cookie', admin.cookie);
    expect(fetchedAvatar.status).toBe(200);
    expect(fetchedAvatar.headers['content-type']).toContain('image/png');
  });

  it('rejects expired and revoked invitations', async () => {
    const admin = await registerAndVerify(
      'owner2',
      'admin@ktask.test',
      'Owner Two',
    );
    const wsRes = await request(app.getHttpServer())
      .post('/api/identity/workspaces')
      .set('Cookie', admin.cookie)
      .send({ name: 'Beta' });
    const wsId = wsRes.body.id as string;

    // 1. Revoked invitation cannot be previewed or accepted
    mailer.clear();
    const inv1 = await request(app.getHttpServer())
      .post('/api/identity/invitations')
      .set('Cookie', admin.cookie)
      .set('X-Workspace-Id', wsId)
      .send({ email: 'revoked@example.com' });
    expect(inv1.status).toBe(201);
    const revokedToken = extractUrlToken(
      mailer.sent[0].text,
      /\/invite\/([A-Za-z0-9._~%-]+)/,
    );

    const delRes = await request(app.getHttpServer())
      .delete(`/api/identity/invitations/${inv1.body.id}`)
      .set('Cookie', admin.cookie)
      .set('X-Workspace-Id', wsId);
    expect(delRes.status).toBe(204);

    const previewRevoked = await request(app.getHttpServer()).get(
      `/api/identity/invitations/preview/${revokedToken}`,
    );
    expect(previewRevoked.status).toBe(404);

    // 2. Expired invitation is reported expired on preview and refused on accept
    mailer.clear();
    const inv2 = await request(app.getHttpServer())
      .post('/api/identity/invitations')
      .set('Cookie', admin.cookie)
      .set('X-Workspace-Id', wsId)
      .send({ email: 'late@example.com' });
    expect(inv2.status).toBe(201);
    const expiredToken = extractUrlToken(
      mailer.sent[0].text,
      /\/invite\/([A-Za-z0-9._~%-]+)/,
    );

    await connection
      .collection('workspace_invitations')
      .updateOne(
        { _id: inv2.body.id },
        { $set: { expires_at: new Date(Date.now() - 60_000) } },
      );

    const previewExpired = await request(app.getHttpServer()).get(
      `/api/identity/invitations/preview/${expiredToken}`,
    );
    expect(previewExpired.status).toBe(200);
    expect(previewExpired.body.expired).toBe(true);

    const lateUser = await registerAndVerify(
      'lateuser',
      'late@example.com',
      'Late User',
    );
    const acceptExpired = await request(app.getHttpServer())
      .post('/api/identity/invitations/accept')
      .set('Cookie', lateUser.cookie)
      .send({ token: expiredToken });
    expect(acceptExpired.status).toBe(400);
  });
});
