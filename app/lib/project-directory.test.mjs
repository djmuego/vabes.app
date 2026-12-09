import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { projectDirectory } from './project-directory.mjs';

test('a missing stat does not erase a project directory', () => {
  const saved = path.join('D:', 'project', 'vabes.app');
  assert.equal(projectDirectory({ folder: saved, statusFile: '' }), saved);
  const root = path.join('D:', 'project', 'AI-Assistant-Luna');
  const statusFile = path.join(root, '.dispatch', 'status.json');
  assert.equal(projectDirectory({ name: 'Луна', statusFile, status: null }), root);
  assert.equal(projectDirectory({ statusFile: '' }), '');
  assert.equal(projectDirectory(null), '');
});
