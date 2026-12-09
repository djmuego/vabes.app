import { maskArchitectCliSecrets } from './architect-cli-errors.mjs';

export function scrubHomePaths(text, home = process.env.USERPROFILE || process.env.HOME || '') {
  if (!home || typeof text !== 'string') return text;
  const norm = home.replace(/\\/g, '/');
  return text.split(home).join('~').split(norm).join('~');
}

export function reduceDiagnosticsStatus({ providers = {}, loopLag, disk, mcp } = {}) {
  const reasons = [];
  let state = 'ok';
  for (const [id, row] of Object.entries(providers)) {
    if (row?.available === false && row?.blockedUntil) {
      reasons.push(`${id}: limit until ${row.blockedUntil}`);
      state = 'warn';
    } else if (row?.lastFailure?.class) {
      reasons.push(`${id}: ${row.lastFailure.class}`);
      state = state === 'ok' ? 'warn' : state;
    }
  }
  const lagMax = loopLag?.maxMs ?? loopLag?.worstMs;
  if (typeof lagMax === 'number' && lagMax > 500) {
    reasons.push(`event-loop lag ${lagMax} ms`);
    state = 'bad';
  }
  if (disk?.usedPercent != null && disk.usedPercent >= 95) {
    reasons.push(`disk ${disk.usedPercent}% full`);
    state = 'bad';
  } else if (disk?.usedPercent != null && disk.usedPercent >= 90) {
    reasons.push(`disk ${disk.usedPercent}% full`);
    if (state === 'ok') state = 'warn';
  }
  if (mcp?.enabled === true) {
    const rows = Array.isArray(mcp.servers) ? mcp.servers : [];
    const errors = rows.filter((s) => s.state === 'error').length;
    if (errors > 0) {
      reasons.push(`MCP errors: ${errors}`);
      state = 'bad';
    }
  }
  if (!reasons.length) return { state: 'ok', reasons: ['в норме'] };
  return { state, reasons };
}

export function buildDiagnosticsReportText(payload) {
  const lines = [
    `Vabes diagnostics ${payload.generatedAt}`,
    `version ${payload.runtime?.version ?? '—'} clientBuild ${payload.runtime?.clientBuild ?? '—'}`,
    `status: ${payload.status?.state ?? 'unknown'} — ${(payload.status?.reasons || []).join('; ')}`,
  ];
  if (payload.providers) {
    lines.push('providers:');
    for (const [id, row] of Object.entries(payload.providers)) {
      lines.push(`  ${id}: available=${row.available === true} blockedUntil=${row.blockedUntil ?? '—'}`);
    }
  }
  if (payload.loopLag) lines.push(`loopLag: max=${payload.loopLag.maxMs ?? '—'} worstHour=${payload.loopLag.worstHourMs ?? '—'}`);
  if (payload.disk) lines.push(`disk: free ${payload.disk.freeGb ?? '—'} GB (${payload.disk.usedPercent ?? '—'}% used)`);
  return scrubHomePaths(maskArchitectCliSecrets(lines.join('\n')));
}

export function buildDiagnosticsPayload(input = {}) {
  const providers = input.providers && typeof input.providers === 'object' ? input.providers : {};
  const loopLag = input.loopLag ?? null;
  const mcp = input.mcp ?? null;
  const disk = input.disk ?? null;
  const status = reduceDiagnosticsStatus({ providers, loopLag, disk, mcp });
  const tests = input.testsLastGate != null
    ? { lastGate: input.testsLastGate }
    : { lastGate: null, label: 'нет данных' };
  const account = input.accountAvailable === true
    ? { available: true, reason: null }
    : { available: false, reason: input.accountReason ?? 'нет данных' };
  return {
    generatedAt: input.now || new Date().toISOString(),
    runtime: input.runtime ?? { version: null, clientBuild: null, node: null, startedAt: null, uptime: null, pid: null },
    providers,
    mcp,
    loopLag: loopLag ?? { label: 'нет данных' },
    restarts: Array.isArray(input.restarts) ? input.restarts.slice(-20) : [],
    architectCalls: Array.isArray(input.architectCalls) ? input.architectCalls.slice(-30) : [],
    disk: disk ?? { label: 'нет данных' },
    account,
    tests,
    connectorStatus: input.connectorStatus ?? null,
    status,
  };
}