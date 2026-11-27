import fs from 'node:fs';
import path from 'node:path';
import { planDownRestarts } from './down-restart-policy.mjs';

const HOUR = 60 * 60 * 1000;

export function lanesOnePerLoopFolder(lanes) {
  const byDir = new Map();
  for (const l of lanes) {
    const dir = l.dir;
    if (!dir) continue;
    const prev = byDir.get(dir);
    if (!prev || l.n < prev.n) byDir.set(dir, l);
  }
  return [...byDir.values()].sort((a, b) => a.n - b.n);
}

export function readDownRestartState(file) {
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw;
  } catch (e) {
    if (e.code !== 'ENOENT') return null;
  }
  return { downSince: {}, starts: {} };
}

export function writeDownRestartState(file, state) {
  const temp = `${file}.${process.pid}.tmp`;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(temp, JSON.stringify(state, null, 2) + '\n', 'utf8');
  fs.renameSync(temp, file);
}

export function buildDownRestartUi({ enabled, settings, state, now, laneInputs }) {
  if (!enabled) return { enabled: false, byLane: {} };
  const byLane = {};
  for (const lane of laneInputs) {
    const key = String(lane.n);
    if (lane.power !== 'down' || lane.hasStop || lane.hasRestart || lane.state === 'provider-limit') continue;
    const since = state?.downSince?.[key];
    if (since == null) continue;
    const waitMs = settings.afterMinutes * 60 * 1000 - (now - since);
    const starts = Array.isArray(state?.starts?.[key]) ? state.starts[key] : [];
    const hourCount = starts.filter((t) => now - t < HOUR).length;
    if (hourCount >= settings.maxPerHour || starts.length >= settings.maxPerDay) {
      byLane[key] = { kind: 'limit', hourCount };
      continue;
    }
    if (waitMs > 0) byLane[key] = { kind: 'wait', minutes: Math.max(1, Math.ceil(waitMs / 60_000)) };
    else byLane[key] = { kind: 'soon' };
  }
  return { enabled: true, byLane };
}

export function applyDownRestartAlert(alerts, laneN, ui, lang) {
  if (!ui?.enabled) return;
  const hint = ui.byLane[String(laneN)];
  if (!hint) return;
  const down = alerts.find((a) => a.action === 'start' && a.level === 'red');
  if (!down) return;
  if (hint.kind === 'limit') {
    down.text = lang === 'en'
      ? `keeps crashing — ${hint.hourCount} automatic restarts in an hour did not help`
      : `падает снова и снова — ${hint.hourCount} автозапусков за час не помогли`;
    return;
  }
  if (hint.kind === 'wait') {
    down.text = lang === 'en'
      ? `crashed — restarting in ${hint.minutes} min`
      : `упал — запущу снова через ${hint.minutes} мин`;
    return;
  }
  down.text = lang === 'en' ? 'crashed — restarting soon' : 'упал — скоро запущу снова';
}

export function runDownRestartTick({
  lanes,
  now,
  settings,
  state,
  ramFreeGB,
  laneInput,
  launch,
  slog,
  appendOwnerLog,
  guardEvents,
  stampLocal,
}) {
  const laneList = lanesOnePerLoopFolder(lanes).map((l) => laneInput(l, now));
  const plan = planDownRestarts({
    lanes: laneList,
    now,
    state: state || { downSince: {}, starts: {} },
    settings,
    ramFreeGB,
  });
  const hourStarts = (list) => list.filter((t) => now - t < HOUR).length;
  for (const ev of plan.events) {
    if (ev.type !== 'limit') continue;
    const l = lanes.find((x) => x.n === ev.lane);
    const msg = `АВТОЗАПУСК не помогает: ${ev.count} запусков за час, цикл снова упал — нужен человек`;
    guardEvents.unshift({ t: now, n: ev.lane, project: l?.project, lane: l?.lane, text: msg });
    if (guardEvents.length > 50) guardEvents.pop();
    if (l) appendOwnerLog(l.key, msg);
    slog(`DOWN-RESTART lane ${ev.lane}: ${msg}`);
  }
  for (const n of plan.start) {
    const l = lanes.find((x) => x.n === n);
    if (!l) continue;
    const key = String(n);
    const count = hourStarts(plan.state.starts[key] || []);
    const r = launch(l);
    const msg = `АВТОЗАПУСК: процесс цикла пропал в ${stampLocal()} — запущен снова (${count}-й раз за час)`;
    guardEvents.unshift({ t: now, n, project: l.project, lane: l.lane, text: msg });
    if (guardEvents.length > 50) guardEvents.pop();
    slog(`DOWN-RESTART lane ${n}: ${r}`);
    appendOwnerLog(l.key, msg);
  }
  const ui = buildDownRestartUi({
    enabled: settings.enabled,
    settings,
    state: plan.state,
    now,
    laneInputs: laneList,
  });
  return { state: plan.state, ui };
}