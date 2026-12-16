import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PERMISSIONS, PROJECT_ROLES, allows, errorBodySchema } from '../dist/index.js';

test('stakeholder gets only its explicit permission set', () => {
  const granted = PERMISSIONS.filter((p) => allows('Stakeholder', p));
  assert.deepEqual(granted.sort(), ['AnalyticsSensitiveView', 'CommentWrite', 'ProjectRead']);
});

test('guest gets nothing', () => {
  assert.equal(PERMISSIONS.some((p) => allows('Guest', p)), false);
});

test('owner gets every permission', () => {
  assert.equal(PERMISSIONS.every((p) => allows('ProjectOwner', p)), true);
});

test('rank decides the boundary roles', () => {
  assert.equal(allows('Viewer', 'ProjectRead'), true);
  assert.equal(allows('Viewer', 'WorkItemWrite'), false);
  assert.equal(allows('Developer', 'SprintManage'), false);
  assert.equal(allows('ScrumMaster', 'SprintManage'), true);
  assert.equal(allows('ScrumMaster', 'WorkItemDelete'), false);
  assert.equal(allows('ProjectManager', 'ProjectAdmin'), false);
  assert.equal(PROJECT_ROLES.length, 9);
});

test('error body requires a message', () => {
  assert.equal(errorBodySchema.safeParse({ error: 'x' }).success, true);
  assert.equal(errorBodySchema.safeParse({}).success, false);
});
