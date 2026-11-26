import { readArchitectChannelJournal } from './architect-channel-journal.mjs';
import { readBoardRestartEntries } from './monitor-board-restart-ledger.mjs';
import { buildDiagnosticsPayload } from './monitor-diagnostics.mjs';

export function buildMonitorDiagnostics(options = {}) {
  const snap = options.statusSnapshot?.() ?? {};
  const owl = snap.owl || {};
  const providers = owl.providers && typeof owl.providers === 'object' ? owl.providers : {};
  const machine = snap.machine || {};
  const disk = machine.disk ? {
    drive: machine.disk.drive ?? null,
    freeGb: machine.disk.freeGb ?? null,
    usedPercent: machine.disk.usedPercent ?? null,
  } : { label: 'нет данных' };
  const loopLag = snap.diagnostics?.loopLag ?? options.loopLag?.() ?? { label: 'нет данных' };
  return buildDiagnosticsPayload({
    now: snap.now || new Date().toISOString(),
    runtime: {
      version: snap.version ?? null,
      clientBuild: snap.clientBuild ?? null,
      node: snap.node ?? process.versions.node,
      startedAt: snap.started ? new Date(snap.started).toISOString() : null,
      uptime: snap.started ? Math.floor((Date.now() - snap.started) / 1000) : null,
      pid: process.pid,
    },
    providers,
    mcp: snap.mcp ?? null,
    loopLag,
    connectorStatus: snap.connectorStatus ?? null,
    restarts: readBoardRestartEntries(options.restartLedgerPath, 20),
    architectCalls: readArchitectChannelJournal(30),
    disk,
    account: { accountAvailable: false, accountReason: 'нет данных' },
    testsLastGate: null,
  });
}

export function handleDiagnosticsApi(req, res, options = {}) {
  if (req.method !== 'GET' || req.url?.split('?')[0] !== '/api/diagnostics') return false;
  const auth = options.authorize?.(req);
  if (!auth?.ok) {
    res.writeHead(auth?.status ?? 403);
    res.end(auth?.body ?? 'forbidden');
    return true;
  }
  const payload = buildMonitorDiagnostics(options);
  const body = JSON.stringify({ ok: true, diagnostics: payload });
  res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(body);
  return true;
}