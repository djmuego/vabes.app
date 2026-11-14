import test from 'node:test';
import assert from 'node:assert/strict';
import { safeChildEnv } from './safe-child-env.mjs';

test('safeChildEnv drops API keys and keeps PATH + CLAUDE_CODE_OAUTH_TOKEN', () => {
  const prev = {
    PATH: process.env.PATH,
    OPENAI_API_KEY: process.env.OPENAI_API_KEY,
    ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
    GH_TOKEN: process.env.GH_TOKEN,
    CLAUDE_CODE_OAUTH_TOKEN: process.env.CLAUDE_CODE_OAUTH_TOKEN,
  };
  process.env.OPENAI_API_KEY = 'sk-test';
  process.env.ANTHROPIC_API_KEY = 'sk-ant-test';
  process.env.GH_TOKEN = 'ghp_test';
  process.env.CLAUDE_CODE_OAUTH_TOKEN = 'oauth-keep';
  try {
    const env = safeChildEnv({ VABES_MCP_ALLOWED_PROJECTS: 'vabes' });
    assert.ok(env.PATH || env.Path);
    assert.equal(env.OPENAI_API_KEY, undefined);
    assert.equal(env.ANTHROPIC_API_KEY, undefined);
    assert.equal(env.GH_TOKEN, undefined);
    assert.equal(env.CLAUDE_CODE_OAUTH_TOKEN, 'oauth-keep');
    assert.equal(env.VABES_MCP_ALLOWED_PROJECTS, 'vabes');
  } finally {
    for (const [key, value] of Object.entries(prev)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});