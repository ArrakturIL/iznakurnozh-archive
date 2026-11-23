import test from 'node:test';
import assert from 'node:assert/strict';
import { can, canAssignRole, isRole, ROLE_LABELS } from '../../src/server/roles.ts';

test('all four distinct roles have stable names', () => {
  for (const role of ['user', 'moderator', 'admin', 'superuser']) {
    assert.equal(isRole(role), true);
    assert.equal(typeof ROLE_LABELS[role], 'string');
  }
  assert.equal(isRole('root'), false);
  assert.equal(isRole('submitter'), false);
});

test('ordinary users can submit but never moderate, publish or manage accounts', () => {
  assert.equal(can('user', 'article:submit-own'), true);
  for (const permission of ['article:review', 'article:publish', 'user:manage', 'owner:manage']) {
    assert.equal(can('user', permission), false);
  }
  for (const target of ['user', 'moderator', 'admin', 'superuser']) {
    assert.equal(canAssignRole('user', target), false);
  }
});

test('moderator handles review but not publication, role assignment or owner access', () => {
  assert.equal(can('moderator', 'article:review'), true);
  assert.equal(can('moderator', 'article:hide'), true);
  assert.equal(can('moderator', 'article:publish'), false);
  assert.equal(canAssignRole('moderator', 'moderator'), false);
  assert.equal(can('moderator', 'system:configure'), false);
});

test('administrator can publish and assign moderators, never superuser or admin', () => {
  assert.equal(can('admin', 'article:publish'), true);
  assert.equal(canAssignRole('admin', 'moderator'), true);
  assert.equal(canAssignRole('admin', 'admin'), false);
  assert.equal(canAssignRole('admin', 'superuser'), false);
  assert.equal(can('admin', 'system:configure'), false);
});

test('superuser alone holds system and owner authority, but no API grants superuser role', () => {
  assert.equal(can('superuser', 'owner:manage'), true);
  assert.equal(can('superuser', 'system:configure'), true);
  assert.equal(canAssignRole('superuser', 'admin'), true);
  assert.equal(canAssignRole('superuser', 'superuser'), false);
});
