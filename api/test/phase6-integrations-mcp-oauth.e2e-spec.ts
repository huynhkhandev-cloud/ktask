import './e2e-env';
import { createHash } from 'node:crypto';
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

function pkceChallenge(verifier: string): string {
  return createHash('sha256').update(verifier, 'ascii').digest('base64url');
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

describe('Phase 6: Integrations, Webhooks, Automation, MCP, OAuth 2.1 & Public API (e2e)', () => {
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

  it('handles GitLab/Jenkins inbound webhooks, idempotent refs, #close status move, SSRF guard & automation', async () => {
    const { agent } = await registerAndLogin(app, mailer, {
      username: 'p6owner',
      email: 'admin@ktask.test',
      displayName: 'Phase6 Owner',
    });

    const wsRes = await agent
      .post('/api/identity/workspaces')
      .send({ name: 'P6 Org' });
    expect(wsRes.status).toBe(201);
    const wsId = wsRes.body.id as string;

    const projRes = await agent
      .post('/api/projects')
      .set(WORKSPACE_HEADER, wsId)
      .send({ name: 'Integration Proj', key: 'INT', type: 'Scrum' });
    expect(projRes.status).toBe(201);
    const projectId = projRes.body.id as string;

    // Create a work item INT-1
    const wiRes = await agent
      .post('/api/work-items')
      .set(WORKSPACE_HEADER, wsId)
      .send({
        projectId,
        type: 'Task',
        title: 'Wire inbound CI',
        priority: 'Medium',
      });
    expect(wiRes.status).toBe(201);
    const wiId = wiRes.body.id as string;
    const wiKey = wiRes.body.key as string;
    expect(wiKey).toBe('INT-1');

    // Create GitLab + Jenkins integrations
    const glCreate = await agent
      .post(`/api/projects/${projectId}/integrations`)
      .set(WORKSPACE_HEADER, wsId)
      .send({ provider: 'GitLab', name: 'Main GitLab' });
    expect(glCreate.status).toBe(201);
    const glId = glCreate.body.id as string;

    const glSecretRes = await agent
      .get(`/api/projects/${projectId}/integrations/${glId}/secret`)
      .set(WORKSPACE_HEADER, wsId);
    expect(glSecretRes.status).toBe(200);
    const glSecret = glSecretRes.body.secret as string;

    // Invalid secret rejected with 401
    const badGl = await request(app.getHttpServer())
      .post(`/api/integrations/gitlab/webhook/${glId}`)
      .set('X-Gitlab-Token', 'wrong-secret')
      .send({ commits: [] });
    expect(badGl.status).toBe(401);

    // Valid GitLab push mentioning INT-1 #close
    const pushPayload = {
      commits: [
        {
          id: 'abc123def456',
          message: 'feat: finish INT-1 #close',
          url: 'https://gitlab.example.com/org/repo/-/commit/abc123def456',
          author: { name: 'Dev Alice' },
        },
      ],
    };
    const glHook1 = await request(app.getHttpServer())
      .post(`/api/integrations/gitlab/webhook/${glId}`)
      .set('X-Gitlab-Token', glSecret)
      .send(pushPayload);
    expect(glHook1.status).toBe(200);
    expect(glHook1.body.matchedKeys).toEqual(['INT-1']);
    expect(glHook1.body.statusUpdates).toBe(1);

    // Duplicate delivery is idempotent
    const glHook2 = await request(app.getHttpServer())
      .post(`/api/integrations/gitlab/webhook/${glId}`)
      .set('X-Gitlab-Token', glSecret)
      .send(pushPayload);
    expect(glHook2.status).toBe(200);

    // Verify work item transitioned to Done
    const wfRes = await agent
      .get(`/api/projects/${projectId}/workflows`)
      .set(WORKSPACE_HEADER, wsId);
    const doneStatus = (
      wfRes.body[0].statuses as Array<{ id: string; category: string }>
    ).find((s) => s.category === 'Done');
    const wiAfter = await agent
      .get(`/api/work-items/${wiId}`)
      .set(WORKSPACE_HEADER, wsId);
    expect(wiAfter.status).toBe(200);
    expect(doneStatus?.id).toBeDefined();
    expect(wiAfter.body.statusId).toBe(doneStatus?.id);

    // Jenkins integration
    const jkCreate = await agent
      .post(`/api/projects/${projectId}/integrations`)
      .set(WORKSPACE_HEADER, wsId)
      .send({ provider: 'Jenkins', name: 'CI Jenkins' });
    expect(jkCreate.status).toBe(201);
    const jkId = jkCreate.body.id as string;
    const jkSecret = (
      await agent
        .get(`/api/projects/${projectId}/integrations/${jkId}/secret`)
        .set(WORKSPACE_HEADER, wsId)
    ).body.secret as string;

    const jkBad = await request(app.getHttpServer())
      .post(`/api/integrations/jenkins/webhook/${jkId}`)
      .set('Authorization', 'Bearer bad')
      .send({ name: 'deploy', build: { number: 7, status: 'SUCCESS' } });
    expect(jkBad.status).toBe(401);

    const jkGood = await request(app.getHttpServer())
      .post(`/api/integrations/jenkins/webhook/${jkId}`)
      .set('Authorization', `Bearer ${jkSecret}`)
      .send({
        name: 'deploy-main',
        build: {
          number: 42,
          status: 'SUCCESS',
          full_url: 'https://jenkins.example.com/job/deploy/42',
          scm: { message: 'Build for INT-1', author: 'CI Bot' },
        },
      });
    expect(jkGood.status).toBe(200);
    expect(jkGood.body.matchedKeys).toEqual(['INT-1']);

    // External refs list has exactly 2 refs (Commit + Build, no duplicates)
    const refsRes = await agent
      .get(`/api/work-items/${wiId}/external-refs`)
      .set(WORKSPACE_HEADER, wsId);
    expect(refsRes.status).toBe(200);
    expect(refsRes.body).toHaveLength(2);

    // Outbound webhook SSRF protection
    for (const badUrl of [
      'http://127.0.0.1:8080/hook',
      'http://localhost:3100/hook',
      'http://169.254.169.254/latest/meta-data',
    ]) {
      const ssrf = await agent
        .post(`/api/webhooks/project/${projectId}`)
        .set(WORKSPACE_HEADER, wsId)
        .send({ name: 'Bad Hook', targetUrl: badUrl, events: ['TaskCreated'] });
      expect(ssrf.status).toBe(400);
    }

    // Automation: reject invalid condition & unavailable trigger on save
    const badCond = await agent
      .post('/api/automation/rules')
      .set(WORKSPACE_HEADER, wsId)
      .send({
        projectId,
        name: 'Bad Cond',
        trigger: 'TaskCreated',
        conditions: [{ field: 'nonexistent', op: 'eq', value: 'x' }],
        action: 'EscalateToManager',
      });
    expect(badCond.status).toBe(400);

    const unavailTrigger = await agent
      .post('/api/automation/rules')
      .set(WORKSPACE_HEADER, wsId)
      .send({
        projectId,
        name: 'Unavailable Trigger',
        trigger: 'SprintStarted',
        conditions: [],
        action: 'EscalateToManager',
      });
    expect(unavailTrigger.status).toBe(400);

    // Valid automation rule fires on matching High-priority TaskCreated
    const ruleRes = await agent
      .post('/api/automation/rules')
      .set(WORKSPACE_HEADER, wsId)
      .send({
        projectId,
        name: 'Escalate High Priority',
        trigger: 'TaskCreated',
        conditions: [{ field: 'priority', op: 'eq', value: 'High' }],
        action: 'EscalateToManager',
      });
    expect(ruleRes.status).toBe(201);
    const ruleId = ruleRes.body.id as string;

    await agent
      .post('/api/work-items')
      .set(WORKSPACE_HEADER, wsId)
      .send({
        projectId,
        type: 'Bug',
        title: 'Urgent outage',
        priority: 'High',
      });

    const ruleAfter = await agent
      .get(`/api/automation/rules/${ruleId}`)
      .set(WORKSPACE_HEADER, wsId);
    expect(ruleAfter.status).toBe(200);
    expect(ruleAfter.body.runCount).toBe(1);

    // Toggle off -> does not run on next High item
    const toggleRes = await agent
      .patch(`/api/automation/rules/${ruleId}/toggle`)
      .set(WORKSPACE_HEADER, wsId);
    expect(toggleRes.status).toBe(200);
    expect(toggleRes.body.isEnabled).toBe(false);

    await agent
      .post('/api/work-items')
      .set(WORKSPACE_HEADER, wsId)
      .send({
        projectId,
        type: 'Bug',
        title: 'Second high bug',
        priority: 'High',
      });
    const ruleAfterOff = await agent
      .get(`/api/automation/rules/${ruleId}`)
      .set(WORKSPACE_HEADER, wsId);
    expect(ruleAfterOff.body.runCount).toBe(1);
  });

  it('enforces MCP personal token workspace scope, OAuth 2.1 PKCE/replay/rotation, MCP tools & Public API', async () => {
    const { agent } = await registerAndLogin(app, mailer, {
      username: 'p6mcp',
      email: 'admin@ktask.test',
      displayName: 'Phase6 MCP',
    });

    const wsA = (
      await agent.post('/api/identity/workspaces').send({ name: 'MCP Workspace A' })
    ).body.id as string;
    const wsB = (
      await agent.post('/api/identity/workspaces').send({ name: 'MCP Workspace B' })
    ).body.id as string;

    const projA = (
      await agent
        .post('/api/projects')
        .set(WORKSPACE_HEADER, wsA)
        .send({ name: 'Alpha', key: 'ALP', type: 'Scrum' })
    ).body.id as string;

    // Personal MCP token bound to wsA
    const mcpTokRes = await agent
      .post('/api/identity/mcp-tokens')
      .set(WORKSPACE_HEADER, wsA)
      .send({ name: 'My CLI Token' });
    expect(mcpTokRes.status).toBe(201);
    const mcpToken = mcpTokRes.body.token as string;
    expect(mcpToken.startsWith('ktk_mcp_')).toBe(true);

    // Unauthenticated /mcp returns 401 with WWW-Authenticate
    const unauthMcp = await request(app.getHttpServer())
      .post('/mcp')
      .send({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
    expect(unauthMcp.status).toBe(401);
    expect(unauthMcp.headers['www-authenticate']).toContain(
      '/.well-known/oauth-protected-resource/mcp',
    );

    // tools/list returns all 69 tools
    const listRes = await request(app.getHttpServer())
      .post('/mcp')
      .set('Authorization', `Bearer ${mcpToken}`)
      .send({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
    expect(listRes.status).toBe(200);
    expect(listRes.body.result.tools.length).toBe(69);

    // Create task via MCP
    const createTaskRes = await request(app.getHttpServer())
      .post('/mcp')
      .set('Authorization', `Bearer ${mcpToken}`)
      .send({
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: {
          name: 'create_task',
          arguments: { projectId: projA, type: 'Task', title: 'Created via MCP' },
        },
      });
    expect(createTaskRes.status).toBe(200);
    expect(createTaskRes.body.result.isError).toBeUndefined();
    const createdTaskId = createTaskRes.body.result.structuredContent.id as string;

    // Destructive tool rejected without confirm: true
    const delUnconfirmed = await request(app.getHttpServer())
      .post('/mcp')
      .set('Authorization', `Bearer ${mcpToken}`)
      .send({
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: { name: 'delete_task', arguments: { id: createdTaskId } },
      });
    expect(delUnconfirmed.body.result.isError).toBe(true);

    // Destructive tool succeeds with confirm: true
    const delConfirmed = await request(app.getHttpServer())
      .post('/mcp')
      .set('Authorization', `Bearer ${mcpToken}`)
      .send({
        jsonrpc: '2.0',
        id: 4,
        method: 'tools/call',
        params: {
          name: 'delete_task',
          arguments: { id: createdTaskId, confirm: true },
        },
      });
    expect(delConfirmed.body.result.isError).toBeUndefined();

    // Workspace isolation: personal token for wsA cannot switch to wsB
    const switchBlocked = await request(app.getHttpServer())
      .post('/mcp')
      .set('Authorization', `Bearer ${mcpToken}`)
      .send({
        jsonrpc: '2.0',
        id: 5,
        method: 'tools/call',
        params: { name: 'use_workspace', arguments: { workspaceId: wsB } },
      });
    expect(switchBlocked.body.result.isError).toBe(true);

    // ---- OAuth 2.1 Discovery, Dynamic Registration, PKCE, Code Replay & Refresh Rotation ----
    const meta = await request(app.getHttpServer()).get(
      '/.well-known/oauth-authorization-server',
    );
    expect(meta.status).toBe(200);
    expect(meta.body.code_challenge_methods_supported).toEqual(['S256']);

    const regClient = await request(app.getHttpServer())
      .post('/oauth/register')
      .send({
        client_name: 'Desktop MCP Client',
        redirect_uris: ['http://127.0.0.1:43210/callback'],
      });
    expect(regClient.status).toBe(201);
    const clientId = regClient.body.client_id as string;

    const verifier1 = 'v'.repeat(50);
    const authStart1 = await request(app.getHttpServer()).get(
      `/oauth/authorize?response_type=code&client_id=${encodeURIComponent(clientId)}&redirect_uri=${encodeURIComponent('http://127.0.0.1:43210/callback')}&code_challenge=${encodeURIComponent(pkceChallenge(verifier1))}&code_challenge_method=S256&state=st1`,
    );
    expect(authStart1.status).toBe(302);
    const reqId1 = new URL(authStart1.headers.location as string).searchParams.get(
      'requestId',
    )!;

    // Exact consent error messages
    const emptyWs = await agent
      .post(`/api/identity/oauth/requests/${reqId1}/decision`)
      .send({ approved: true, workspaceIds: [], defaultWorkspaceId: null });
    expect(emptyWs.status).toBe(400);
    expect(emptyWs.body.error).toBe(
      'Choose at least one workspace this app may open.',
    );

    const badDefault = await agent
      .post(`/api/identity/oauth/requests/${reqId1}/decision`)
      .send({ approved: true, workspaceIds: [wsA], defaultWorkspaceId: wsB });
    expect(badDefault.status).toBe(400);
    expect(badDefault.body.error).toBe(
      'The default workspace must be one of the chosen workspaces.',
    );

    // Approve both wsA & wsB
    const approved1 = await agent
      .post(`/api/identity/oauth/requests/${reqId1}/decision`)
      .send({
        approved: true,
        workspaceIds: [wsA, wsB],
        defaultWorkspaceId: wsA,
      });
    expect(approved1.status).toBe(200);
    const code1 = new URL(approved1.body.redirectUrl as string).searchParams.get(
      'code',
    )!;

    // Wrong PKCE verifier rejected
    const badPkce = await request(app.getHttpServer())
      .post('/oauth/token')
      .send({
        grant_type: 'authorization_code',
        code: code1,
        redirect_uri: 'http://127.0.0.1:43210/callback',
        client_id: clientId,
        code_verifier: 'wrong'.repeat(12),
      });
    expect(badPkce.status).toBe(400);

    // Valid exchange succeeds
    const tok1 = await request(app.getHttpServer())
      .post('/oauth/token')
      .send({
        grant_type: 'authorization_code',
        code: code1,
        redirect_uri: 'http://127.0.0.1:43210/callback',
        client_id: clientId,
        code_verifier: verifier1,
      });
    expect(tok1.status).toBe(200);
    expect((tok1.body.access_token as string).startsWith('ktk_oat_')).toBe(true);
    expect((tok1.body.refresh_token as string).startsWith('ktk_ort_')).toBe(true);

    // Code replay rejected AND revokes grant!
    const replay = await request(app.getHttpServer())
      .post('/oauth/token')
      .send({
        grant_type: 'authorization_code',
        code: code1,
        redirect_uri: 'http://127.0.0.1:43210/callback',
        client_id: clientId,
        code_verifier: verifier1,
      });
    expect(replay.status).toBe(400);

    const revokedAfterReplay = await request(app.getHttpServer())
      .post('/mcp')
      .set('Authorization', `Bearer ${tok1.body.access_token as string}`)
      .send({ jsonrpc: '2.0', id: 10, method: 'tools/list' });
    expect(revokedAfterReplay.status).toBe(401);

    // Fresh flow for refresh token rotation + reuse detection
    const verifier2 = 'w'.repeat(50);
    const authStart2 = await request(app.getHttpServer()).get(
      `/oauth/authorize?response_type=code&client_id=${encodeURIComponent(clientId)}&redirect_uri=${encodeURIComponent('http://127.0.0.1:43210/callback')}&code_challenge=${encodeURIComponent(pkceChallenge(verifier2))}&code_challenge_method=S256`,
    );
    const reqId2 = new URL(authStart2.headers.location as string).searchParams.get(
      'requestId',
    )!;
    const approved2 = await agent
      .post(`/api/identity/oauth/requests/${reqId2}/decision`)
      .send({ approved: true, workspaceIds: [wsA, wsB], defaultWorkspaceId: wsA });
    const code2 = new URL(approved2.body.redirectUrl as string).searchParams.get(
      'code',
    )!;
    const tok2 = await request(app.getHttpServer())
      .post('/oauth/token')
      .send({
        grant_type: 'authorization_code',
        code: code2,
        redirect_uri: 'http://127.0.0.1:43210/callback',
        client_id: clientId,
        code_verifier: verifier2,
      });
    expect(tok2.status).toBe(200);

    // OAuth token CAN switch between approved wsA and wsB via use_workspace
    const switchOk = await request(app.getHttpServer())
      .post('/mcp')
      .set('Authorization', `Bearer ${tok2.body.access_token as string}`)
      .send({
        jsonrpc: '2.0',
        id: 11,
        method: 'tools/call',
        params: { name: 'use_workspace', arguments: { workspaceId: wsB } },
      });
    expect(switchOk.status).toBe(200);
    expect(switchOk.body.result.structuredContent.activeWorkspaceId).toBe(wsB);

    // Rotate refresh token once -> succeeds
    const rotated = await request(app.getHttpServer())
      .post('/oauth/token')
      .send({
        grant_type: 'refresh_token',
        refresh_token: tok2.body.refresh_token as string,
        client_id: clientId,
      });
    expect(rotated.status).toBe(200);
    expect(rotated.body.refresh_token).not.toBe(tok2.body.refresh_token);

    // Reusing OLD refresh token triggers reuse detection -> revokes entire grant!
    const reused = await request(app.getHttpServer())
      .post('/oauth/token')
      .send({
        grant_type: 'refresh_token',
        refresh_token: tok2.body.refresh_token as string,
        client_id: clientId,
      });
    expect(reused.status).toBe(400);

    // New rotated access token is immediately dead after grant revocation
    const afterRevoke = await request(app.getHttpServer())
      .post('/mcp')
      .set('Authorization', `Bearer ${rotated.body.access_token as string}`)
      .send({ jsonrpc: '2.0', id: 12, method: 'tools/list' });
    expect(afterRevoke.status).toBe(401);

    // ---- Integration API Key & Public Reporting API ----
    const keyRes = await agent
      .post('/api/identity/integration-keys')
      .set(WORKSPACE_HEADER, wsA)
      .send({ name: 'BI Reporting Key' });
    expect(keyRes.status).toBe(201);
    const apiKey = keyRes.body.apiKey as string;
    expect(apiKey.startsWith('ktk_key_')).toBe(true);

    const pubUnauth = await request(app.getHttpServer()).get(
      '/api/public/v1/performance/organizations',
    );
    expect(pubUnauth.status).toBe(401);

    const badPage = await request(app.getHttpServer())
      .get('/api/public/v1/performance/projects?page=0')
      .set('X-Api-Key', apiKey);
    expect(badPage.status).toBe(400);

    const badRange = await request(app.getHttpServer())
      .get(
        '/api/public/v1/performance/projects?from=2026-05-10T00:00:00Z&to=2026-05-01T00:00:00Z',
      )
      .set('X-Api-Key', apiKey);
    expect(badRange.status).toBe(400);

    const orgPub = await request(app.getHttpServer())
      .get('/api/public/v1/performance/organizations')
      .set('Authorization', `Bearer ${apiKey}`);
    expect(orgPub.status).toBe(200);
    expect(orgPub.body.items).toHaveLength(1);
    expect(orgPub.body.items[0].workspaceId).toBe(wsA);

    const projPub = await request(app.getHttpServer())
      .get('/api/public/v1/performance/projects')
      .set('X-Api-Key', apiKey);
    expect(projPub.status).toBe(200);
    expect(projPub.body.items).toHaveLength(1);
    expect(projPub.body.items[0].projectId).toBe(projA);

    const projMembersPub = await request(app.getHttpServer())
      .get(`/api/public/v1/performance/projects/${projA}/members`)
      .set('X-Api-Key', apiKey);
    expect(projMembersPub.status).toBe(200);
    expect(projMembersPub.body.items.length).toBeGreaterThanOrEqual(1);

    const wsMembersPub = await request(app.getHttpServer())
      .get('/api/public/v1/performance/members')
      .set('X-Api-Key', apiKey);
    expect(wsMembersPub.status).toBe(200);
    expect(wsMembersPub.body.items.length).toBeGreaterThanOrEqual(1);
  });
});
