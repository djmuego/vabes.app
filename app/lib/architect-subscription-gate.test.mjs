import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARCHITECT_SUBSCRIPTION_GATE,
  gateArchitectSubscriptionRoute,
} from './architect-subscription-gate.mjs';

test('default meta-architect channel is Claude', () => {
  const g = gateArchitectSubscriptionRoute({
    licenseActive: true,
    mcp: { enabled: false, primaryConnector: false },
    skipProbe: true,
    probeResult: { ok: true },
  });
  assert.equal(g.allowed, true);
  assert.equal(g.channel, 'claude');
});

test('blocks API channels for meta-architect', () => {
  const g = gateArchitectSubscriptionRoute({ channel: 'gemini', lang: 'ru', skipProbe: true });
  assert.equal(g.allowed, false);
  assert.equal(g.code, ARCHITECT_SUBSCRIPTION_GATE.API_CHANNEL);
});

test('blocks disabled CLI channel', () => {
  const g = gateArchitectSubscriptionRoute({
    channel: 'codex',
    reasoning: { enabled: { codex: false } },
    skipProbe: true,
    probeResult: { ok: true },
  });
  assert.equal(g.allowed, false);
  assert.equal(g.code, ARCHITECT_SUBSCRIPTION_GATE.CHANNEL_DISABLED);
});

test('allows CLI when probe ok', () => {
  const g = gateArchitectSubscriptionRoute({
    channel: 'cursor',
    licenseActive: true,
    mcp: { enabled: false, primaryConnector: false },
    skipProbe: true,
    probeResult: { ok: true },
  });
  assert.equal(g.allowed, true);
  assert.equal(g.route, 'subscription-cli');
});

test('blocks when licenseActive is false', () => {
  const g = gateArchitectSubscriptionRoute({
    channel: 'cursor',
    licenseActive: false,
    skipProbe: true,
    probeResult: { ok: true },
  });
  assert.equal(g.allowed, false);
  assert.equal(g.code, ARCHITECT_SUBSCRIPTION_GATE.LICENSE);
});

test('allows when licenseActive is true', () => {
  const g = gateArchitectSubscriptionRoute({
    channel: 'cursor',
    licenseActive: true,
    skipProbe: true,
    probeResult: { ok: true },
  });
  assert.equal(g.allowed, true);
});

test('MCP tools never bypass a missing CLI model', () => {
  const g = gateArchitectSubscriptionRoute({
    channel: 'cursor',
    licenseActive: true,
    reasoning: { mode: 'mcp-connector' },
    skipProbe: true,
    probeResult: { ok: false },
    mcp: { enabled: true, primaryConnector: true },
    mcpSnapshot: {
      enabled: true,
      servers: [{ id: 'demo', state: 'running', toolCount: 1 }],
    },
  });
  assert.equal(g.allowed, false);
  assert.equal(g.code, ARCHITECT_SUBSCRIPTION_GATE.CLI_MISSING);
});

test('auto mode uses CLI when MCP ready (no MCP-primary gate)', () => {
  const g = gateArchitectSubscriptionRoute({
    channel: 'cursor',
    licenseActive: true,
    reasoning: { mode: 'auto' },
    skipProbe: true,
    probeResult: { ok: true },
    mcp: { enabled: true, primaryConnector: true },
    mcpSnapshot: {
      enabled: true,
      servers: [{ id: 'demo', state: 'running', toolCount: 1 }],
    },
  });
  assert.equal(g.allowed, true);
  assert.equal(g.route, 'subscription-cli');
});
