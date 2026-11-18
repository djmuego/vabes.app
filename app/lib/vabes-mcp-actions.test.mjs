import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { writeProjectNote } from './vabes-mcp-actions.mjs';

test('project note writes once and labels MCP text as untrusted', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-mcp-note-'));
  const requestId = 'mcp-note-test-0001';
  const args = { project: 'vabes', text: 'Review module readiness', requestId };
  const readStatus = async () => ({ project: { key: 'vabes' } });
  try {
    const first = await writeProjectNote(args, { root, readStatus });
    const second = await writeProjectNote(args, { root, readStatus });
    assert.equal(first.saved, true);
    assert.equal(first.duplicate, false);
    assert.equal(second.duplicate, true);
    const saved = JSON.parse(fs.readFileSync(path.join(root, '.dispatch', 'mcp-architect-notes', requestId + '.json'), 'utf8'));
    assert.equal(saved.source, 'mcp-agent-untrusted');
    assert.equal(saved.text, args.text);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('project note uses work scope even when status scope is star', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-mcp-note-'));
  try {
    await assert.rejects(writeProjectNote(
      { project: 'webmoon', text: 'hello', requestId: 'mcp-note-test-0004' },
      {
        root,
        env: { VABES_MCP_STATUS_PROJECTS: '*', VABES_MCP_ALLOWED_PROJECTS: 'vabes' },
        readStatus: async () => ({ project: { key: 'webmoon' } }),
      },
    ), /not available/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('project note refuses out-of-scope project and path-shaped request ID', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vabes-mcp-note-'));
  try {
    await assert.rejects(writeProjectNote({ project: 'luna', text: 'hello', requestId: 'mcp-note-test-0002' }, {
      root, readStatus: async () => ({ project: null, error: 'not available' }),
    }), /not available/);
    await assert.rejects(writeProjectNote({ project: 'vabes', text: 'hello', requestId: '../outside-000000' }, {
      root, readStatus: async () => ({ project: { key: 'vabes' } }),
    }), /Invalid/);
    assert.equal(fs.existsSync(path.join(root, '.dispatch')), false);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
