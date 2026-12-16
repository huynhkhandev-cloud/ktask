import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createWorkspaceSchema,
  inviteMemberSchema,
  registerSchema,
  saveViewPreferenceSchema,
  usernameSchema,
} from '../dist/index.js';

test('username normalizes to lowercase and blocks reserved words', () => {
  assert.equal(usernameSchema.parse('  Alice.Dev_1  '), 'alice.dev_1');
  assert.equal(usernameSchema.safeParse('admin').success, false);
  assert.equal(usernameSchema.safeParse('ab').success, false);
  assert.equal(usernameSchema.safeParse('bad user').success, false);
});

test('register schema validates password bounds and email', () => {
  const ok = registerSchema.safeParse({
    username: 'jane_doe',
    email: 'Jane@Example.COM',
    displayName: 'Jane Doe',
    password: 'long-enough-password',
  });
  assert.equal(ok.success, true);
  assert.equal(ok.data.email, 'jane@example.com');

  const short = registerSchema.safeParse({
    username: 'jane_doe',
    email: 'jane@example.com',
    displayName: 'Jane Doe',
    password: 'short',
  });
  assert.equal(short.success, false);
});

test('workspace creation validates 2 to 200 characters', () => {
  const bad = createWorkspaceSchema.safeParse({ name: 'a' });
  assert.equal(bad.success, false);
  assert.equal(
    bad.error.issues[0].message,
    'Workspace name must be 2 to 200 characters.',
  );
  assert.equal(createWorkspaceSchema.parse({ name: '  Acme Corp  ' }).name, 'Acme Corp');
});

test('invitation defaults to WorkspaceStakeholder and rejects WorkspaceOwner', () => {
  const ok = inviteMemberSchema.parse({ email: 'Guest@Org.io' });
  assert.equal(ok.role, 'WorkspaceStakeholder');
  assert.equal(ok.email, 'guest@org.io');
  assert.equal(
    inviteMemberSchema.safeParse({ email: 'a@b.co', role: 'WorkspaceOwner' }).success,
    false,
  );
});

test('view preferences reject unknown type or priority with exact messages', () => {
  const badType = saveViewPreferenceSchema.safeParse({
    preferences: { types: ['Feature'] },
  });
  assert.equal(badType.success, false);
  assert.equal(badType.error.issues[0].message, 'Unknown work item type.');

  const badPriority = saveViewPreferenceSchema.safeParse({
    preferences: { priorities: ['Urgent'] },
  });
  assert.equal(badPriority.success, false);
  assert.equal(badPriority.error.issues[0].message, 'Unknown priority.');
});
