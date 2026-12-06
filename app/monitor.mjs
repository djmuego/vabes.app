// Vabes local cycle dashboard (loopback-only).
// Read-only status routes; control uses the page token and an allowed local Origin.
import http from 'node:http';
import { createMonitorChatImageRuntime, CHAT_IMAGE_PATHS } from './lib/monitor-chat-image-runtime.mjs';
import { createMonitorAnnotateStatic } from './lib/monitor-annotate-static.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import { createAudioGallery } from './audio-gallery-server.mjs';
import { attachMascotThemes, serveMascotRequest } from './mascot-delivery.mjs';
import { serveHashedAsset } from './lib/hashed-assets.mjs';
import { handleHubRoute } from './lib/hub-route.mjs';
import { hubVerificationDirectory, readHubVerificationEvents } from './lib/hub-verification-events.mjs';
import { createTelegramSettings } from './telegram-settings.mjs';
import { createTelegramBotInbound } from './telegram-bot-inbound.mjs';
import { createPdfReport, normalizeReportPeriod, selectReportData } from './pdf-report.mjs';
import { compactReportMarkdown, USEFUL_TYPES, isReportBlock } from './lib/report-compact.mjs';
import { mainMergeEvents } from './lib/report-main-merges.mjs';
import { createAttentionSettings, createAttentionIncidents, attentionDecisionEligible, appendAttentionHandoff } from './attention-settings.mjs';
import { createDownRestartSettings } from './lib/down-restart-settings.mjs';
import { applyDownRestartAlert, readDownRestartState, runDownRestartTick, writeDownRestartState } from './lib/monitor-down-restart.mjs';
import { providerLimitLabel } from './provider-limit.mjs';
import { resolveMonitorProviderLimit } from './lib/monitor-provider-limit.mjs';
import { scheduledSilenceThresholdMinutes } from './lib/monitor-lane-silence.mjs';
import { enrichMonitorOwlStatus } from './lib/monitor-owl-voice-module.mjs';
import { createProjectRegistry, pickProjectFolder, cancelProjectFolder } from './project-registry.mjs';
import { createManagedCycleFiles } from './managed-loop.mjs';
import { projectRegistryProviderDetails, managedProviderIdsFromDetails } from './lib/project-provider-registry.mjs';
import { handlePlanApiGet } from './lib/monitor-plan-api.mjs';
import { handleChatApi } from './lib/monitor-chat-api.mjs';
import { createChatExternalOpenRegistry } from './lib/chat-external-session.mjs';
import { createClaudeChatSessionBridge } from './lib/claude-chat-session.mjs';
import { handleChatExternalOpenApi } from './lib/monitor-chat-external-open-api.mjs';
import { CONV_API_PATHS, conversationApiEnabled, handleConversationApi } from './lib/monitor-conversation-api.mjs';
import { createLocalSttApi } from './lib/monitor-local-stt-api.mjs';
import { createMonitorAccountRuntime } from './lib/monitor-account-runtime.mjs';
import { buildMonitorAccountLicense } from './lib/monitor-account-license.mjs';
import {
  createLicenseObserveRuntime,
  effectiveLicenseActive,
} from './lib/license/license-observe.mjs';
import { createDeviceIdentity } from './lib/license/device-identity.mjs';
import { createWindowsDeviceIdentityDeps } from './lib/license/device-identity-windows.mjs';
import {
  applyMonitorActEntitlementObserve,
  buildMonitorChatApiEntitlementDeps,
} from './lib/monitor-entitlement-act.mjs';
import { handlePlanningChatState } from './lib/planning-chat-state.mjs';
import { createPlanningPassportRuntime } from './lib/monitor-planning-passport-api.mjs';
import { chatTerminalAsset, createChatTerminal } from './lib/chats-terminal.mjs';
import { captureCycleProcessOutput, createCycleFeed } from './lib/terminal-cycle-feed.mjs';
import { terminalCycleLaunch, terminalCycleScript, terminalCycleSupportsOnce } from './lib/terminal-cycle-launch.mjs';
import { handleChatFiles } from './lib/chats-files.mjs';
import { resolveChatDispatchDir as resolveChatProjectDir } from './lib/chat-sessions.mjs';
import { handleMonitorPowerPolicyApi } from './lib/monitor-power-policy-api.mjs';
import { createProjectCleanup } from './lib/project-cleanup.mjs';
import { handleMonitorProjectCleanupApi } from './lib/monitor-project-cleanup-api.mjs';
import { createWindowsPowerPolicy } from './lib/windows-power-policy.mjs';
import { createWifiSignalTelemetry } from './lib/monitor-network-telemetry.mjs';
import { projectConnectorStatus } from './lib/connector-status-projection.mjs';
import { handleMcpApi } from './lib/monitor-mcp-api.mjs';
import { serveDashboardBrowserModule } from './lib/dashboard-browser-modules.mjs';
import { createDashboardMessageTts } from './lib/project-release-message-tts.mjs';
import { readLocalVoiceConfig } from './lib/voice-local-config.mjs';
import { createVabesMcpStack, VABES_MCP_STACK_ALLOWED } from './lib/vabes-mcp-stack.mjs';
import { handleStackLibraryApi } from './lib/monitor-stack-library-api.mjs';
import { handleLibraryCatalogApi } from './lib/monitor-library-catalog-api.mjs';
import { createOwlDataBackup, lastOwlBackupMeta } from './lib/vabes-owl-backup.mjs';
import { handleProjectIntegrPost } from './lib/monitor-project-integr-api.mjs';
import { validateProjectPriorityPayload } from './lib/plan-model.mjs';
import { createOwlBrain, parseCommands, newCommandId } from './owl-brain.mjs';
import { spawn as rawSpawn, execFileSync } from 'node:child_process';
import { readPackageVersion, createClientBuildTracker } from './lib/monitor-client-build.mjs';
import { nodeMajorVersion } from './lib/resolve-node-candidates.mjs';
import { sessionTokenRouteAllowed } from './lib/monitor-session-token-route.mjs';
import {
  authorizeLocalRequest,
  applyReadOnlyCors,
  hostAllowed,
} from './lib/local-request-auth.mjs';
import { createRestartGate } from './lib/monitor-restart-gate.mjs';
import { appendBoardRestartEntry } from './lib/monitor-board-restart-ledger.mjs';
import { probeBoardStatus } from './lib/monitor-single-instance.mjs';
import { writeMonitorPageTokenFile } from './lib/monitor-page-token-file.mjs';
import { createMonitorStatusCache } from './lib/monitor-status-cache.mjs';
import { createMonitorHtmlCache } from './lib/monitor-html-cache.mjs';
import { parseStatusSectionQuery, pickStatusSections } from './lib/monitor-status-sections.mjs';
import { createIncrementalSectionedStatus } from './lib/monitor-status-build.mjs';
import { laneSectionSignature as computeLaneSectionSignature } from './lib/monitor-lane-section-signature.mjs';
import { createAsyncLogsSnapshot } from './lib/monitor-status-async-logs.mjs';
import { createMonitorDiskWatch } from './lib/monitor-disk-watch.mjs';
import { buildDiskStatusSlice } from './lib/monitor-disk-events.mjs';
import { createMonitorEscalationPolicy } from './lib/monitor-escalation-policy.mjs';
import { writeJsonAtomicSync } from './lib/fs-disk-full.mjs';
import { createStatusVersionStream } from './lib/monitor-status-stream.mjs';
import { createMonitorLoopLag } from './lib/monitor-loop-lag.mjs';
import { handleDiagnosticsApi } from './lib/monitor-diagnostics-api.mjs';
import { resolveMonitorLanesFile } from './lib/monitor-lanes-path.mjs';
import { defaultOwlDir, parentOfCodeRoot, readOwlWorkspaceForPaths, resolveVabesPaths } from './lib/paths.mjs';
function spawn(cmd, args, opts) { const c = rawSpawn(cmd, args, opts); c.on('error', (e) => { console.error('spawn error', cmd, e.message); slog(`spawn error ${cmd}: ${e.message}`); }); return c; }

const here = path.dirname(fileURLToPath(import.meta.url));
const annotateStatic = createMonitorAnnotateStatic(here);
const audioGallery = createAudioGallery({appDir:here,soundDir:path.join(here,'..','widget','sounds')});
const owlDirEarly = defaultOwlDir(process.env);
const lanesFile = resolveMonitorLanesFile(here, process.env, { owlDir: owlDirEarly });
const cfg = JSON.parse(fs.readFileSync(lanesFile, 'utf8'));
const vabesPaths = resolveVabesPaths({
  appDir: here,
  env: process.env,
  workspace: { ...(cfg.workspace || {}), ...readOwlWorkspaceForPaths(owlDirEarly) },
  runtime: cfg.runtime || {},
});
if (vabesPaths.toolDirs.length && !process.env.VABES_TOOL_DIRS) {
  process.env.VABES_TOOL_DIRS = vabesPaths.toolDirs.join(';');
}
const env = (s) => s.replace(/%([^%]+)%/g, (_, k) => process.env[k] ?? '');
const PORT = Number(process.env.LOOPS_MONITOR_PORT || cfg.port || 7090);
const LOGS = vabesPaths.logsDir;
const LT = path.join(LOGS, '_tools');
const LINE = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})\S*\s+(.*)$/;
const IS_WIN = process.platform === 'win32';
const wifiTelemetry = createWifiSignalTelemetry();
wifiTelemetry.start();
const VERSION = readPackageVersion(path.join(here, '..', 'package.json')); const STARTED = Date.now();
const TMP = path.join(here, '..', '.tmp'); try { fs.mkdirSync(TMP, { recursive: true }); } catch {}
function registryProviderDetails() {
  try {
    return projectRegistryProviderDetails(owlStatusSafe()?.providers || {});
  } catch {
    return projectRegistryProviderDetails({});
  }
}
function registryManagedProviders() {
  return managedProviderIdsFromDetails(registryProviderDetails());
}
function managedCycleUsesPs1(l) {
  return !!l?.managed && fs.existsSync(path.join(l.dir, 'cursor-loop.ps1'));
}
const projectRegistry = createProjectRegistry({ file: process.env.VABES_PROJECTS_FILE || path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), '.local', 'share'), 'Vabes', 'projects.json'), legacyProjects: cfg.projects || {}, legacyLanes: cfg.lanes || [], createManagedCycle: createManagedCycleFiles, managedProviders: registryManagedProviders, providerDetails: registryProviderDetails });
const projectCleanup = createProjectCleanup({
  journalPath: path.join(here, '..', '.tmp', 'project-cleanup.jsonl'),
  log: (msg) => slog(msg),
  readBoard: () => fs.promises.readFile(path.join(here, '..', 'BOARD.md'), 'utf8').catch(() => ''),
  defaultVolumeRoot: path.parse(vabesPaths.codeRoot).root,
});
projectRegistry.apply(cfg);
const SRVLOG = process.env.LOOPS_MONITOR_LOG || path.join(TMP, 'loops-monitor-server.log');
// Секреты (токены ботов, ключи API, приватные ключи) никогда не попадают в доски, OWNER-ANSWERS и журнал сервера.
const SECRET_RX = /\b\d{8,10}:[A-Za-z0-9_-]{30,}\b|\bsk-[A-Za-z0-9_-]{20,}\b|\bsk_[A-Za-z0-9]{30,}\b|\bAIza[0-9A-Za-z_-]{30,}\b|\bgh[pousr]_[A-Za-z0-9]{30,}\b|\bAKIA[0-9A-Z]{16}\b|\bxox[baprs]-[A-Za-z0-9-]{20,}\b|-----BEGIN [A-Z ]*PRIVATE KEY-----/g;
const maskSecrets = (s) => String(s).replace(SECRET_RX, '[SECRET]');
let owlBrain = null; // W77/W78 — создаётся ниже, перед сервером
function slog(msg) { try { fs.appendFileSync(SRVLOG, `${new Date().toISOString()} ${maskSecrets(msg)}\n`); } catch {} }
const loopLag = createMonitorLoopLag({ log: (line) => slog(line) });
process.on('uncaughtException', (e) => { slog('uncaught: ' + (e && e.stack || e)); });
process.on('unhandledRejection', (e) => { slog('unhandled: ' + (e && e.stack || e)); });
const NODE_VERSION = process.versions.node;
const NODE_OUTDATED = nodeMajorVersion(NODE_VERSION) < 24;
if (NODE_OUTDATED) slog(`node runtime outdated: ${NODE_VERSION}; board expects Node 24+`);

// ---------- чтение файлов ----------
const dec8 = new TextDecoder('utf-8', { fatal: true }); const dec1251 = new TextDecoder('windows-1251');
function decodeLines(buf) {
  const out = []; let start = 0;
  for (let i = 0; i <= buf.length; i++) {
    if (i === buf.length || buf[i] === 10) {
      const b = buf.subarray(start, i); start = i + 1;
      let t; try { t = dec8.decode(b); } catch { t = dec1251.decode(b); }
      out.push(t.replace(/\r$/, '').replace(/^\uFEFF/, ''));
    }
  }
  return out;
}
function tail(file, bytes = 96 * 1024) {
  try {
    const st = fs.statSync(file); const fd = fs.openSync(file, 'r');
    const len = Math.min(bytes, st.size); const buf = Buffer.alloc(len);
    fs.readSync(fd, buf, 0, len, st.size - len); fs.closeSync(fd);
    return { lines: decodeLines(buf), mtime: st.mtimeMs };
  } catch { return { lines: [], mtime: 0 }; }
}
const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '')); } catch { return null; } };
const readJsonAsync = async (f) => {
  try {
    const raw = await fs.promises.readFile(f, 'utf8');
    return JSON.parse(raw.replace(/^\uFEFF/, ''));
  } catch {
    return null;
  }
};
const readText = (f) => { try { return fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, ''); } catch { return null; } };
const mtimeOf = (f) => { try { return fs.statSync(f).mtimeMs; } catch { return 0; } };
function alive(pid) { if (!pid) return false; try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } }
const clean = (s) => String(s || '').replace(/\*\*|`/g, '').replace(/[^\x20-\x7E\u0400-\u04FF«»—–…№]/g, '').trim();

// ---------- перевод результатов на русский ----------
const TYPES = {
  RELEASE: ['Релиз', 'выпустил релиз'], REVIEW: ['Ревью', 'проверил работу'], IMPLEMENT: ['Код', 'написал код задачи'],
  FIX: ['Исправление', 'исправил по замечаниям'], REBASE: ['Обновление', 'обновил ветку под свежий main'], PLAN: ['План', 'написал план'],
  DECIDE: ['Решение', 'принял решение по'], POSTREVIEW: ['Проверка', 'проверил релиз после выпуска'], LANES: ['Очереди', 'обновил очереди задач'],
  MAP: ['Карта', 'обновил карту статуса'], STATUS: ['Статус', 'обновил статус проектов'], BLOCKED: ['Блок', 'упёрся'], IDLE: ['Простой', 'задач нет — ждёт'],
  NONE: ['Без отчёта', 'итерация закончилась без отчёта'],
};
function human(type, rest) {
  const toks = rest.split(/\s+/).filter(Boolean); let item = (toks[0] || '').replace(/[`*]/g, '');
  if (item === '-') item = '';
  const [label, verb] = TYPES[type] || [type, type.toLowerCase()];
  let text = item ? `${verb}: ${item}` : verb;
  if (type === 'BLOCKED') {
    if (item === 'MODEL_STRONG') { item = (toks[1] || '').replace(/[`*]/g, ''); text = `нужна сильная модель для ${item}`; }
    else if (/ENV/.test(rest)) text = `машина занята (слот или память): ${item}`;
    else text = `задача заблокирована: ${item}`;
  }
  if (type === 'IDLE') text = 'задач нет — ждёт';
  if (type === 'NONE') text = 'итерация без отчёта (ошибка запуска или таймаут)';
  if (type === 'STATUS') text = 'обновил статус проектов для табло';
  return { label, item, text };
}

// hop: слабая модель отдала задачу сильной (RESULT: BLOCKED MODEL_STRONG) — это маршрутизация, не работа: в дневной лимит не входит (runner cursor-loop.ps1 считает так же с 31.10)
const isHop = (r) => r.type === 'BLOCKED' && /^BLOCKED\s+MODEL_STRONG\b/.test(r.raw || '');

// ---------- задача и блок карты ----------
const UNIT = { IMPL: 'IMPLEMENT', IMPLEMENT: 'IMPLEMENT', REVIEW: 'REVIEW', FIX: 'FIX', REBASE: 'REBASE', RELEASE: 'RELEASE', PLAN: 'PLAN', DECIDE: 'DECIDE', POSTREVIEW: 'POSTREVIEW', MAP: 'MAP', LANES: 'LANES', VERIFY: 'REVIEW', IDLE: 'IDLE', BLOCKED: 'BLOCKED', STATUS: 'STATUS' };
const PKEY = { Luna: 'luna', WebMoon: 'webmoon', RedHub: 'redhub' };
const docCache = new Map(); const titleCache = new Map();
function docText(f) {
  try { const m = fs.statSync(f).mtimeMs; const c = docCache.get(f); if (c && c.m === m) return c.t; const t = decodeLines(fs.readFileSync(f)).join('\n'); docCache.set(f, { m, t }); return t; } catch { return ''; }
}
const reEsc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
let RU = {}; let WAIT = {};
function ruTitle(key, id) {
  const t = RU[key] || {}; let c = id || '';
  for (let k = 0; k < 4 && c; k++) { if (t[c]) return t[c]; const p = c.split('-'); if (p.length < 2) break; p.pop(); c = p.join('-'); }
  return '';
}
function mapTitle(key, id) {
  if (!id) return { block: '', title: '' }; const ck = key + '|' + id; if (titleCache.has(ck)) return titleCache.get(ck);
  const docs = (cfg.projects?.[key]?.mapDocs) || []; let cand = id; let title = '';
  for (let k = 0; k < 4 && !title && cand; k++) {
    const re = new RegExp('(?:^|[\\s|*#\\[(«-])' + reEsc(cand) + '(?![A-Za-z0-9.])[\\s*|:—–\\-\\])»]*([^|\\n]{6,120})', 'mi');
    for (const f of docs) { const m = docText(f).match(re); if (m && /[A-Za-zА-Яа-я]{3}/.test(m[1]) && !/^(cursor|codex|sonnet|lane|claim|done|go|no-go|verdict)\b/i.test(m[1].trim())) { title = m[1]; break; } }
    if (!title) { const parts = cand.split('-'); if (parts.length < 2) break; parts.pop(); cand = parts.join('-'); }
  }
  title = clean(title).replace(/\s+/g, ' ').replace(/^[—–:\-\s]+/, '').slice(0, 90);
  const r = title ? { block: cand, title } : { block: '', title: '' }; titleCache.set(ck, r); if (titleCache.size > 2000) titleCache.clear(); return r;
}
function itemRefs(laneKey, rawItem) { // "WebMoon/PLAT-03" → проект + id
  let k = laneKey, id = rawItem || '';
  if (id.includes('/')) { const [pp, ...rest] = id.split('/'); k = PKEY[pp] || k; id = rest.join('/'); }
  return { k, id };
}
function decorate(laneKey, r) {
  const { k, id } = itemRefs(laneKey, r.item);
  const mt = id && !['IDLE', 'NONE'].includes(r.type) ? mapTitle(k, id) : { title: '' };
  return { ...r, title: mt.title || '', ru: id ? ruTitle(k, id) : '' };
}
function currentTask(l, sinceT) {
  const pr = cfg.projects?.[l.key]; if (!pr) return null; let best = null;
  try {
    for (const name of fs.readdirSync(pr.claims)) {
      if (!name.endsWith('.claim')) continue; const full = path.join(pr.claims, name); const st = fs.statSync(full);
      if (sinceT && st.mtimeMs < sinceT - 120000) continue;
      let base = name.slice(0, -6), proj = l.key, laneOk = false;
      if (l.letter === 'O') { if (!base.startsWith('O-')) continue; const p = base.split('-'); proj = PKEY[p[1]] || l.key; base = p.slice(2).join('-'); laneOk = true; }
      else if (base.startsWith('O-')) continue;
      else { const txt = readText(full) || ''; const m = txt.match(/lane\s*[:=]?\s*([A-Z])/i); laneOk = !!m && m[1].toUpperCase() === l.letter; }
      if (!laneOk) continue;
      const i = base.indexOf('-'); if (i < 1) continue;
      const unit = UNIT[base.slice(0, i).toUpperCase()] || base.slice(0, i).toUpperCase(); const item = base.slice(i + 1);
      if (!best || st.mtimeMs > best.t) best = { t: st.mtimeMs, unit, item, proj };
    }
  } catch {}
  if (!best && sinceT) {
    try {
      const f = latestIterLog(l, sinceT);
      if (f) { const t = tail(f, 48 * 1024).lines.join('\n'); const ms = [...t.matchAll(/CLAIM\s+([A-Z-]+)\s+([A-Za-z0-9][A-Za-z0-9.\-]*)/g)]; const m = ms[ms.length - 1];
        if (m) best = { t: sinceT, unit: UNIT[m[1].split('-')[0]] || m[1], item: m[2], proj: l.key }; }
    } catch {}
  }
  if (!best) return null; const mt = mapTitle(best.proj, best.item);
  const [label] = TYPES[best.unit] || [best.unit];
  return { ...best, label, block: mt.block, title: mt.title, ru: ruTitle(best.proj, best.item) };
}
function latestIterLog(l, t) {
  try {
    const dd = path.join(l.dir, 'logs', new Date(t || Date.now()).toLocaleDateString('sv-SE'));
    return fs.readdirSync(dd).filter((x) => /^iteration-.*\.log$/i.test(x)).map((x) => path.join(dd, x)).sort((a, b) => mtimeOf(b) - mtimeOf(a))[0] || null;
  } catch { return null; }
}

// ---------- разбор лога цикла ----------
function parseLog(l, bytes = 96 * 1024) {
  const { lines: raw, mtime } = tail(path.join(l.dir, 'logs', 'loop.log'), bytes);
  const lines = raw.map((x) => x.match(LINE)).filter(Boolean).map((m) => ({ t: new Date(m[1]).getTime(), s: m[2] }));
  const iters = []; let open = null; let sessionStart = null;
  for (const x of lines) {
    const st = x.s.match(/^iteration (\d+) start/);
    if (st) { open = { k: +st[1], start: x.t }; if (+st[1] === 1) sessionStart = x.t; continue; }
    const en = x.s.match(/^iteration (\d+) end(?: exit=(-?\d+))?/);
    if (en) {
      const r = clean((x.s.split('RESULT:')[1] || 'none').trim()); const type = ((r.split(/\s+/)[0] || 'none').replace(/\W/g, '').toUpperCase()) || 'NONE';
      const h = human(type, r.split(/\s+/).slice(1).join(' '));
      const start = open && open.k === +en[1] ? open.start : null;
      iters.push({ k: +en[1], t: x.t, start, dur: start ? Math.round((x.t - start) / 60000) : null, exit: en[2] != null ? +en[2] : null, type, label: h.label, item: h.item, text: h.text, raw: r.slice(0, 220), timeout: /TIMEOUT/.test(x.s) });
      open = null;
    }
    if (/TIMEOUT/.test(x.s) && iters.length && !iters[iters.length - 1].timeout) iters[iters.length - 1].timeoutNext = true;
  }
  return { raw, lines, iters, open, mtime, sessionStart };
}

// ---------- состояние цикла ----------
const pendingRestart = new Map();
function laneProviderLimit(l, now, { open, iters }) {
  const last = iters.at(-1);
  return resolveMonitorProviderLimit({
    provider: l.vendor,
    now,
    latestAttemptAt: open?.start || last?.start || 0,
    successAt: Math.max(0, ...iters.filter(r => r.type !== 'NONE' && (r.exit === 0 || r.exit == null)).map(r => r.t)),
    iterLogTail: tail(latestIterLog(l, open?.start || last?.t), 64 * 1024),
  });
}
function laneStatus(l, now, P) {
  P = P || parseLog(l);
  const conf = readJson(path.join(l.dir, 'config.json')) || {};
  const stopTxt = readText(path.join(l.dir, 'STOP'));
  const pid = Number((readText(path.join(l.dir, 'loop.pid')) || '').trim()) || 0;
  const { lines, iters: results, open, mtime } = P;
  const providerLimit = laneProviderLimit(l, now, P);
  const last = lines[lines.length - 1];
  const dayStart = new Date(); dayStart.setHours(0, 0, 0, 0);
  let capFrom = dayStart.getTime(); if (conf.capSince) { const cs = new Date(conf.capSince).getTime(); if (cs > capFrom && cs <= now) capFrom = cs; }
  const today = results.filter((r) => r.t >= dayStart.getTime());
  const capUsed = results.filter((r) => r.t >= capFrom && r.type !== 'NONE' && !isHop(r)).length;
  const hopsToday = today.filter(isHop).length;
  const byType = {}; for (const r of today) byType[r.type] = (byType[r.type] || 0) + 1;
  const hours = Array(24).fill(0); for (const r of results) { const h = Math.floor((now - r.t) / 3600000); if (h >= 0 && h < 24) hours[23 - h]++; }
  let streakBlocked = 0; for (let i = results.length - 1; i >= 0 && results[i].type === 'BLOCKED'; i--) streakBlocked++;
  let streakNone = 0; for (let i = results.length - 1; i >= 0 && results[i].type === 'NONE'; i--) streakNone++;
  const inIteration = !!open;
  const timeoutMin = Number(conf.iterationTimeoutMinutes || 60);
  const procAlive = alive(pid) && !(last && /loop finished|exiting/.test(last.s));
  const iterMin = inIteration ? Math.round((now - open.start) / 60000) : null;
  let state, note = '';
  if (!procAlive) state = stopTxt && /HOLD/.test(stopTxt) ? 'hold' : 'stopped';
  else if (inIteration) { state = iterMin > timeoutMin + 5 ? 'stuck' : 'working'; note = `итерация ${iterMin} мин`; }
  else if (last && /cap reached/.test(last.s)) { state = 'cap'; note = 'дневной лимит'; }
  else if (last && /idle - sleeping/.test(last.s)) { state = 'idle'; note = 'нет задач, ждёт'; }
  else { state = 'pause'; note = 'пауза между итерациями'; }
  const staleSilenceMin = scheduledSilenceThresholdMinutes({
    conf,
    lastLine: last?.s || '',
    state,
    idleBase: GUARD.idleBase,
  });
  if (procAlive && state !== 'working' && state !== 'stuck' && now - mtime > staleSilenceMin * 60000) {
    state = 'stuck';
    note = `лог молчит ${Math.round((now - mtime) / 60000)} мин`;
  }
  const lastLine = lines.slice(-3).map((x) => x.s).join(' | ');
  let stopWhy = /too many failures/.test(lastLine) ? '3 ошибки запуска подряд' : /STOP file/.test(lastLine) ? 'остановлен кнопкой' : /loop finished|exiting/.test(lastLine) ? 'цикл завершился' : 'процесс не запущен';
  const intended = !!stopTxt && !/HOLD/.test(stopTxt);
  if (/HOLD/.test(stopTxt || '')) stopWhy = 'HOLD — ждёт решения владельца'; else if (intended && !procAlive) stopWhy = 'выключен кнопкой';
  // power: on / stopping / off (выключен намеренно) / hold / down (упал или не запущен)
  let power = procAlive ? (stopTxt ? 'stopping' : 'on') : (/HOLD/.test(stopTxt || '') ? 'hold' : intended ? 'off' : 'down');
  if (state === 'stopped' || state === 'hold') note = stopWhy;
  const quotaWaiting = providerLimit && !stopTxt && !pendingRestart.has(l.n);
  if (quotaWaiting) { state = 'provider-limit'; power = 'limited'; note = providerLimitLabel(providerLimit); }
  if (procAlive && stopTxt) note += ' · остановится после итерации';
  if (pendingRestart.has(l.n)) note += ' · перезапуск после итерации';
  const strong = {}; results.slice(-6).filter((r) => r.type === 'BLOCKED' && /нужна сильная/.test(r.text)).forEach((r) => { strong[r.item] = (strong[r.item] || 0) + 1; });
  const strongStuck = Object.entries(strong).find(([, c]) => c >= 2);
  const alerts = [];
  if (state === 'stuck') alerts.push({ level: 'red', text: `завис: ${note}`, action: 'restart' });
  if (power === 'down') alerts.push({ level: 'red', text: `остановлен: ${stopWhy}`, action: 'start' });
  applyDownRestartAlert(alerts, l.n, downRestartUi, 'ru');
  if (power === 'off') alerts.push({ level: 'gray', text: 'выключен кнопкой', action: 'start' });
  if (power === 'hold') alerts.push({ level: 'gray', text: stopWhy, action: null });
  if (quotaWaiting) alerts.push({ level: 'amber', text: note, action: null, kind: 'provider-limit' });
  const g = guardCheck(l, results, conf);
  if (quotaWaiting) g.burst = null;
  if (streakBlocked >= 2 && !g.burst) alerts.push({ level: 'orange', text: `буксует: ${streakBlocked} блока подряд — ${results[results.length - 1].text}`, action: 'log' });
  if (strongStuck && procAlive) alerts.push({ level: 'orange', text: `снова и снова отдаёт «сильной модели» одну задачу (${strongStuck[0]}) — убери её из списка цикла или отдай архитектору; перезапуск не поможет`, action: 'log' });
  if (streakNone >= 2 && procAlive && !quotaWaiting) alerts.push({ level: 'red', text: `${streakNone} итерации подряд без отчёта — ошибка запуска`, action: 'log' });
  if (g.dup > 1) alerts.push({ level: 'red', text: `цикл запущен ${g.dup} раза одновременно — лишние копии жгут лимит`, action: 'dedupe' });
  if (g.burst) alerts.push({ level: 'red', text: g.burst, action: procAlive ? 'restart' : 'log' });
  if (/AUTO-STOP/.test(stopTxt || '')) alerts.push({ level: 'orange', text: 'остановлен защитой: ' + clean(stopTxt.split(/\r?\n/)[0]).replace(/^AUTO-STOP[^:]*:\s*/, '').slice(0, 140), action: 'log' });
  const recent = results.slice(-8).reverse().map((r) => decorate(l.key, r));
  return {
    n: l.n, key: l.key, project: l.project, lane: l.lane, role: l.role, vendor: l.vendor, letter: l.letter, dup: g.dup, guard: g.burst || null,
    pauseSec: Number(conf.pauseSeconds || conf.pauseSec || 0) || null,
    model: conf.model || '', cap: Number(conf.dailyMaxIterations || 0), weeklyCap: Number(conf.weeklyMaxIterations || 0) || null, doneToday: today.length, capUsed, hopsToday, capFrom, byType, hours,
    state, power, note, alerts, providerLimit: quotaWaiting ? providerLimit : null, procAlive, inIteration, iterMin, timeoutMin, pendingRestart: pendingRestart.has(l.n),
    task: (state === 'working' || state === 'stuck') ? currentTask(l, inIteration ? open.start : 0) : null,
    waiting: (state === 'idle' || state === 'pause' || state === 'cap') ? ((WAIT[l.key] || {})[l.letter] || '') : '',
    lastResult: recent[0] || null, logAgeMin: mtime ? Math.round((now - mtime) / 60000) : null, recent,
    _today: today,
  };
}

// ---------- защита от дурака ----------
// 1) один цикл запущен дважды → тревога + кнопка «убрать лишние копии» + запуск с табло запрещён;
// 2) цикл «ходит по кругу» (много коротких итераций без результата или один и тот же блок подряд) → авто-STOP с пояснением;
//    повтор в течение 2 ч → HOLD (снимает только владелец). Пороги — lanes.json → guard.
const GUARD = Object.assign({ burstIters: 6, burstMin: 30, shortIterMin: 4, repeatSame: 4, repeatBlocked: 3, autoStop: true, capMax: 200, capConfirm: 100, idleBackoff: true, idleBase: 30, idleMax: 180, staleDecisionHours: 4 }, cfg.guard || {});
const attentionSettings = createAttentionSettings({ file: path.join(TMP, 'attention-policy.json'), defaultEnabled: GUARD.autoStop !== false && Number(GUARD.staleDecisionHours) > 0, defaultAfterMinutes: Number(GUARD.staleDecisionHours) > 0 ? Number(GUARD.staleDecisionHours) * 60 : 240 });
const DOWN_RESTART_STATE = path.join(TMP, 'down-restart-state.json');
const downRestartSettings = createDownRestartSettings({ file: path.join(TMP, 'down-restart.json'), fileDefaults: GUARD.downRestart });
let downRestartUi = { enabled: false, byLane: {} };
let downRestartState = readDownRestartState(DOWN_RESTART_STATE) || { downSince: {}, starts: {} };
const guardEvents = []; const guardSeen = new Map();
// 7.3.1: «то же самое» для сторожа = тот же тип + задача + то же доказательство (первый хеш коммита в строке итерации). Новый коммит — это прогресс, а не круг: раньше сторож останавливал кодера, который на каждой итерации делал новый коммит.
const evidenceKey = (r) => { const m = String((r && r.raw) || '').match(/\b(?=[0-9a-f]*\d)[0-9a-f]{7,40}\b/i); return m ? m[0].slice(0, 7).toLowerCase() : ''; };
const ruPlural = (n, one, few, many) => { const a = Math.abs(n) % 100, b = a % 10; return a > 10 && a < 20 ? many : b > 1 && b < 5 ? few : b === 1 ? one : many; };
function laneProcs(l) {
  const loops = (PROCS && PROCS.loops) || []; const d = l.dir.toLowerCase();
  // 7.1.4: список процессов кэшируется 30 с — после kill проверяем, что PID ещё жив, иначе «перезапуск» отказывался запускать цикл («процесс найден»)
  return loops.filter((p) => {
    const cmd = String(p.cmd || '').toLowerCase();
    const hit = cmd.includes(d) && (!p.pid || alive(Number(p.pid)));
    if (!hit) return false;
    if (l.managed && managedCycleUsesPs1(l)) return cmd.includes('cursor-loop.ps1');
    if (l.managed) return cmd.includes('managed-loop.mjs');
    return cmd.includes(d + '\\cursor-loop.ps1') || cmd.includes(d + '/cursor-loop.ps1');
  });
}
function guardCheck(l, results0, conf) {
  const now = Date.now(); const dup = laneProcs(l).length; const after = guardSeen.get(l.n) || 0;
  const results = results0.filter((r) => r.t > after);
  const recent = results.filter((r) => r.t >= now - GUARD.burstMin * 60000);
  const useless = recent.filter((r) => ['BLOCKED', 'NONE', 'IDLE'].includes(r.type)); // 7.1.2: короткая итерация с результатом — не «пустая» (Opus и быстрые ревью укладываются в 1–3 мин)
  let burst = null;
  const architect = l.letter === 'O'; // лейн архитектора защита не останавливает: он сам разбирает ASK ARCHITECT и перезапускает другие
  if (!architect && recent.length >= GUARD.burstIters && useless.length >= Math.ceil(recent.length * 0.8)) burst = `${recent.length} итераций за ${GUARD.burstMin} мин без результата — похоже на круг, жжёт лимит`;
  const tailR = results.slice(-GUARD.repeatSame);
  if (!burst && tailR.length === GUARD.repeatSame && tailR.every((r) => r.type === tailR[0].type && r.item && r.item === tailR[0].item && evidenceKey(r) === evidenceKey(tailR[0]) && ['BLOCKED', 'FIX', 'IMPLEMENT', 'REVIEW'].includes(r.type)) && (tailR[tailR.length - 1].t - tailR[0].t) < 3 * 3600000 && now - tailR[tailR.length - 1].t < 90 * 60000) burst = `${GUARD.repeatSame} раза подряд одно и то же: ${tailR[0].label} ${tailR[0].item} — кружит на месте`;
  const tb = results.slice(-GUARD.repeatBlocked); // один и тот же блок подряд (например MODEL_STRONG на одной задаче) — жжёт лимит впустую
  if (!burst && GUARD.repeatBlocked && tb.length === GUARD.repeatBlocked && tb.every((r) => r.type === 'BLOCKED' && r.item && r.item === tb[0].item) && (tb[tb.length - 1].t - tb[0].t) < 3 * 3600000) burst = `${GUARD.repeatBlocked} блока подряд на одной задаче (${tb[0].item}: ${tb[0].text}) — задача не по силам этому циклу`;
  return { dup, burst };
}
function downRestartLaneInput(l, now) {
  const st = laneStatus(l, now);
  const P = parseLog(l);
  const lastLine = P.lines.length ? P.lines[P.lines.length - 1].s : '';
  return {
    n: l.n,
    power: st.power,
    hasStop: fs.existsSync(path.join(l.dir, 'STOP')),
    hasRestart: fs.existsSync(path.join(l.dir, 'RESTART')),
    state: st.state,
    lastLogLine: lastLine,
    lastLogAgeMs: P.mtime ? now - P.mtime : Number.POSITIVE_INFINITY,
  };
}
function downRestartTick() {
  const now = Date.now();
  const settings = downRestartSettings.effectiveSettings();
  const m = machine();
  const out = runDownRestartTick({
    lanes: cfg.lanes,
    now,
    settings,
    state: downRestartState,
    ramFreeGB: m.ramFreeGB,
    laneInput: downRestartLaneInput,
    launch,
    slog,
    appendOwnerLog,
    guardEvents,
    stampLocal,
  });
  downRestartState = out.state;
  try { writeDownRestartState(DOWN_RESTART_STATE, downRestartState); } catch (e) { slog('down-restart state error ' + e.message); }
  downRestartUi = out.ui;
}
function guardTick() {
  if (!GUARD.autoStop) {
    try { downRestartTick(); } catch (e) { slog('down-restart error ' + e.message); }
    try { escalateStaleDecisions(); } catch (e) { slog('escalate error ' + e.message); }
    return;
  }
  for (const l of cfg.lanes) {
    try {
      const P = parseLog(l); const conf = readJson(path.join(l.dir, 'config.json')) || {};
      const st = laneStatus(l, Date.now(), P); if (!st.procAlive || !st.guard) continue;
      if (l.letter === 'O') continue; // лейн архитектора: только сигнал на табло, STOP не пишем
      const sf = path.join(l.dir, 'STOP'); if (readText(sf)) continue;
      const last = guardSeen.get(l.n) || 0; const again = Date.now() - last < 2 * 3600000;
      const txt = (again ? 'HOLD AUTO-STOP (табло, повтор за 2 ч): ' : 'AUTO-STOP (табло): ') + st.guard + ' — проверь журнал и запусти снова' + (again ? ' (HOLD снимается только вручную: удали файл STOP)' : '');
      fs.writeFileSync(sf, txt); guardSeen.set(l.n, Date.now());
      const ev = { t: Date.now(), n: l.n, project: l.project, lane: l.lane, text: txt }; guardEvents.unshift(ev); if (guardEvents.length > 50) guardEvents.pop();
      slog(`GUARD lane ${l.n}: ${txt}`); appendOwnerLog(l.key, `защита остановила цикл №${l.n} ${l.lane}: ${st.guard}`);
      if (attentionSettings.publicStatus().source === 'legacy') askArchitect(l.key, `ASK ARCHITECT · GUARD · lane ${l.n} ${l.lane} (${l.project}) · ${st.guard} · stopped by the board ${stampLocal()} — read the lane log (${path.join(l.dir, 'logs', 'loop.log')}), fix the queue/plan or reassign the item, then create an empty file RESTART in ${l.dir} (the board restarts the lane within a minute)`);
    } catch (e) { slog('guard error ' + e.message); }
  }
  try { idleBackoffTick(); } catch (e) { slog('idle backoff error ' + e.message); }
  try { restartFlagsTick(); } catch (e) { slog('restart flag error ' + e.message); }
  try { downRestartTick(); } catch (e) { slog('down-restart error ' + e.message); }
  try { escalateStaleDecisions(); } catch (e) { slog('escalate error ' + e.message); }
}
setInterval(guardTick, 60000);
// Снимок табло в файл — архитектор-агент (Opus) читает его файлом, HTTP у него нет: память машины, состояния циклов, события защиты.
const STATEFILE = path.join(LOGS, '_tools', 'board-state.json');
function writeBoardState() {
  try {
    const m = machine(); const now = Date.now();
    const lanes = cfg.lanes.map((l) => { const s = laneStatus(l, now); return { n: l.n, project: l.project, lane: l.lane, letter: l.letter, key: l.key, state: s.state, power: s.power, note: s.note, cap: s.cap, capUsed: s.capUsed, hopsToday: s.hopsToday, guard: s.guard || null, dir: l.dir }; });
    const out = { at: new Date(now).toISOString(), atLocal: stampLocal(), version: VERSION, machine: { ramFreeGB: m.ramFreeGB, ramTotalGB: m.ramTotalGB, cpu: m.cpu, slots: m.slots }, heavyOk: m.ramFreeGB >= 4.5, lanes, guardEvents: guardEvents.slice(0, 10), downRestart: { enabled: downRestartSettings.publicStatus().enabled } };
    const row = diskWatch.getStatus();
    const freeBytes = row.freeGb != null ? row.freeGb * 2 ** 30 : undefined;
    writeJsonAtomicSync(STATEFILE, out, { freeBytes });
  } catch (e) { slog('board-state error ' + e.message); }
}
setInterval(writeBoardState, 60000); setTimeout(writeBoardState, 5000);
function askArchitect(key, line) { try { const q = cfg.projects?.[key]?.questionsFile; if (q && fs.existsSync(q)) fs.appendFileSync(q, `\n${line}\n`); } catch (e) { slog('askArchitect error ' + e.message); } }
// Простой без задач: каждая пустая итерация стоит токенов. После 1 IDLE пауза как в конфиге, дальше удваивается до idleMax; любой результат, кроме IDLE, возвращает базу.
function idleBackoffTick() {
  if (!GUARD.idleBackoff) return;
  for (const l of cfg.lanes) {
    const f = path.join(l.dir, 'config.json'); const j = readJson(f); if (!j) continue;
    const base = Number(j.idleBaseMinutes || j.idlePauseMinutes || GUARD.idleBase) || GUARD.idleBase;
    const P = parseLog(l); let n = 0; for (let i = P.iters.length - 1; i >= 0 && P.iters[i].type === 'IDLE'; i--) n++;
    const maxI = l.letter === 'O' ? Math.min(GUARD.idleMax, 60) : GUARD.idleMax; // архитектор должен возвращаться к ASK ARCHITECT не реже раза в час
    const want = n <= 1 ? base : Math.min(maxI, base * Math.pow(2, n - 1));
    if (Number(j.idlePauseMinutes) === want && j.idleBaseMinutes) continue;
    if (!j.idleBaseMinutes) j.idleBaseMinutes = base;
    j.idlePauseMinutes = want; try { fs.writeFileSync(f, JSON.stringify(j, null, 2) + '\n'); slog(`idle backoff lane ${l.n}: ${want} min (idle streak ${n})`); } catch {}
  }
}
// Файл RESTART в папке цикла (кладёт архитектор-агент после разбора) → табло снимает STOP и запускает цикл.
function restartFlagsTick() {
  for (const l of cfg.lanes) {
    const rf = path.join(l.dir, 'RESTART'); if (!fs.existsSync(rf)) continue;
    const who = clean((readText(rf) || '').split(/\r?\n/)[0]).slice(0, 60) || 'architect';
    const sf = path.join(l.dir, 'STOP'); let r;
    if (laneRunning(l)) { if (fs.existsSync(sf)) { fs.unlinkSync(sf); r = 'стоп отменён — цикл продолжает'; } else r = 'уже работает'; }
    else { if (fs.existsSync(sf)) fs.unlinkSync(sf); guardSeen.set(l.n, Date.now()); r = launch(l); }
    try { fs.unlinkSync(rf); } catch {}
    slog(`RESTART lane ${l.n} (${who}): ${r}`); appendOwnerLog(l.key, `перезапуск цикла №${l.n} ${l.lane} по RESTART (${who}): ${r}`);
    guardEvents.unshift({ t: Date.now(), n: l.n, project: l.project, lane: l.lane, text: `RESTART от ${who}: ${r}` }); if (guardEvents.length > 50) guardEvents.pop();
  }
}
// Owner-timeout handoff obeys the saved policy and preserves owner-only permissions.
function escalatedDecision(key, d) {
  const t = readText(answersFile(key)); if (!t || !d.id) return null;
  const marker = `[VABES-OWNER-TIMEOUT:${crypto.createHash('sha256').update(`${key}\0${d.id}\0${d.since}`).digest('hex').slice(0, 24)}]`;
  if (t.includes(marker + '\n') || t.includes(marker + '\r\n')) return { at: Date.parse(d.since) || Date.now() };
  const re = new RegExp('^- (\\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2}) · ТАБЛО: решение ' + reEsc(d.id) + ' передано архитектору[^\\r\\n]*\\r?\\n', 'gm');
  const matches = [...t.matchAll(re)]; const m = matches[matches.length - 1]; if (!m || m[0].includes('[VABES-OWNER-TIMEOUT:')) return null;
  const at = new Date(m[1].replace(' ', 'T')).getTime(); if (d.since && at < new Date(d.since).getTime() - 60000) return null; return { at };
}
let attentionIncidents;
function escalateStaleDecisions() {
  const policy = attentionSettings.publicStatus(); if (!policy.enabled || policy.lastErrorCode) return;
  attentionIncidents ??= createAttentionIncidents({ file: path.join(TMP, 'attention-incidents.json') });
  const incidents = attentionIncidents(cfg.lanes.map(l => laneStatus(l, Date.now())));
  for (const [key, pr] of Object.entries(cfg.projects || {})) {
    if (!pr.questionsFile || !fs.existsSync(pr.questionsFile)) continue;
    const st = readJson(pr.statusFile);
    for (const d of [...((st && st.decisions) || []), ...incidents.filter(i => i.key === key)]) {
      if (!attentionDecisionEligible(policy, d, Date.now()) || answeredDecision(key, d) || escalatedDecision(key, d)) continue;
      if (!escalationPolicy.shouldEscalate(key, d)) continue;
      try {
        const outcome = appendAttentionHandoff({ key, decision: d, questionsFile: pr.questionsFile, answersFile: answersFile(key), afterMinutes: policy.afterMinutes, mode: policy.mode, stamp: stampLocal(), cleanText: value => maskSecrets(clean(value)) });
        if (outcome.handedOff && !outcome.already) {
          const row = escalationPolicy.recordHandoff(key, d);
          slog(`escalated ${key}/${d.id} to architect${outcome.recovered ? ' (handoff marker recovered)' : ''}${row ? ` ledger#${row.count}` : ''}`);
        }
      } catch { slog(`attention handoff failed for ${key}/${d.id}; will retry`); }
    }
  }
}
function dedupeLane(l) {
  if (!IS_WIN) return 'не Windows';
  const procs = laneProcs(l); if (procs.length < 2) return 'лишних копий нет';
  const keep = Number((readText(path.join(l.dir, 'loop.pid')) || '').trim()) || procs[0].pid; let killed = 0;
  for (const p of procs) { if (p.pid === keep) continue; try { execFileSync('taskkill', ['/PID', String(p.pid), '/T', '/F'], { windowsHide: true, timeout: 15000 }); killed++; } catch {} }
  refreshProcs(); return `убрано лишних копий: ${killed} (оставлен PID ${keep})`;
}
const stampLocal = () => { const d = new Date(); const z = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}`; };
function appendOwnerLog(key, text) { try { const pr = cfg.projects?.[key]; const f = path.join(path.dirname(pr.statusFile), 'OWNER-ANSWERS.md'); fs.appendFileSync(f, `- ${stampLocal()} · ТАБЛО: ${text}\n`); } catch {} }

// ---------- компьютер ----------
let cpuPrev = os.cpus();
function cpuLoad() {
  const cur = os.cpus(); let idle = 0, total = 0;
  cur.forEach((c, i) => { const p = cpuPrev[i]?.times || c.times; for (const k in c.times) total += c.times[k] - p[k]; idle += c.times.idle - p.idle; });
  cpuPrev = cur; return total > 0 ? Math.round(100 * (1 - idle / total)) : 0;
}
function machine() {
  let disk = null;
  try { const s = fs.statfsSync(cfg.disk || path.parse(vabesPaths.codeRoot).root); disk = { freeGB: +(s.bavail * s.bsize / 2 ** 30).toFixed(1), totalGB: +(s.blocks * s.bsize / 2 ** 30).toFixed(0) }; } catch {}
  const slotsDir = env(cfg.locks.machineSlotsDir);
  const slots = [1, 2, 3].map((i) => { const t = readText(path.join(slotsDir, `heavy-${i}.lock`)); return t === null ? (i <= 2 ? { i, busy: false } : null) : { i, busy: true, who: clean(t.replace(/\r?\n/g, ' · ')).slice(0, 80) }; }).filter(Boolean);
  const rel = readText(cfg.locks.lunaReleaseLock);
  const stand = (readText(cfg.locks.lunaStandLock) || '').split(/\r?\n/).filter((x) => /owner=/.test(x)).pop() || '';
  const rc = (stand.match(/rc\d+\s+[0-9a-f]{7,}/) || [''])[0];
  let release = null;
  if (rel) { const g = (k) => ((rel.match(new RegExp('^\\s*' + k + '\\s*=\\s*(.*)$', 'mi')) || [])[1] || '').trim(); const pur = g('purpose'), own = g('owner').replace(/^lane-/, ''), since = g('since');
    release = pur ? { what: pur.replace(/-release$/, '').replace(/^RELEASE\s+/i, ''), who: own, since: since ? since.slice(11, 16) : '' } : { what: clean(rel.replace(/\r?\n/g, ' · ')).slice(0, 60), who: '', since: '' }; }
  const wifi = wifiTelemetry.snapshot();
  return { ramFreeGB: +(os.freemem() / 2 ** 30).toFixed(1), ramTotalGB: +(os.totalmem() / 2 ** 30).toFixed(0), cpu: cpuLoad(), disk, slots, ...(wifi ? { wifi } : {}), release: release ? `${release.what}${release.who ? ' · ' + release.who : ''}${release.since ? ' · с ' + release.since : ''}` : null, releaseInfo: release, stand: rc, procs: PROCS };
}
// кто занимает память (Windows, раз в 30 с, асинхронно)
let PROCS = null;
function refreshProcs() {
  if (!IS_WIN) return;
  const ps = "$top = Get-Process | Group-Object ProcessName | ForEach-Object { [pscustomobject]@{ n=$_.Name; c=$_.Count; mb=[math]::Round((($_.Group | Measure-Object WorkingSet64 -Sum).Sum)/1MB) } } | Sort-Object mb -Descending | Select-Object -First 12; $loops = @(Get-CimInstance Win32_Process -Filter \"Name='powershell.exe' OR Name='node.exe'\" | Where-Object { $_.CommandLine -like '*cursor-loop.ps1*' -or $_.CommandLine -like '*managed-loop.mjs*' } | ForEach-Object { [pscustomobject]@{ pid=$_.ProcessId; cmd=$_.CommandLine } }); [pscustomobject]@{ top=@($top); loops=$loops } | ConvertTo-Json -Compress -Depth 3";
  try {
    const c = rawSpawn('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-Command', ps], { windowsHide: true });
    let out = ''; c.stdout.on('data', (b) => { out += b; }); c.on('error', () => {});
    c.on('close', () => { try { const j = JSON.parse(out); const top = j.top ? (Array.isArray(j.top) ? j.top : [j.top]) : (Array.isArray(j) ? j : [j]); const loops = j.loops ? (Array.isArray(j.loops) ? j.loops : [j.loops]) : []; PROCS = { at: Date.now(), list: top, loops }; } catch {} });
  } catch {}
}
if (IS_WIN) { setTimeout(refreshProcs, 3000); setInterval(refreshProcs, 30000); }
function logsState() {
  let running = false; const lm = mtimeOf(path.join(LT, '.sync.lock')); if (lm && Date.now() - lm < 30 * 60000) running = true;
  return { root: LOGS, sync: readJson(path.join(LT, 'last-sync.json')), running, export: readJson(path.join(LT, 'last-export.json')), exports: readJson(path.join(LT, 'exports.json')) };
}
async function logsStateAsyncRead() {
  let running = false;
  const lm = mtimeOf(path.join(LT, '.sync.lock'));
  if (lm && Date.now() - lm < 30 * 60000) running = true;
  const [sync, exp, exportsJ] = await Promise.all([
    readJsonAsync(path.join(LT, 'last-sync.json')),
    readJsonAsync(path.join(LT, 'last-export.json')),
    readJsonAsync(path.join(LT, 'exports.json')),
  ]);
  return { root: LOGS, sync, running, export: exp, exports: exportsJ };
}
const logsStateAsync = createAsyncLogsSnapshot({ read: logsState, readAsync: logsStateAsyncRead });
const REPO_ROOT = path.join(here, '..');
const diskWatch = createMonitorDiskWatch({ diskPath: cfg.disk || REPO_ROOT });
diskWatch.start();
const escalationPolicy = createMonitorEscalationPolicy({
  file: path.join(here, '..', '.dispatch', 'escalation-ledger.jsonl'),
});

function projectDiskFreeBytes() {
  const row = diskWatch.getStatus();
  return row.freeGb != null ? row.freeGb * 2 ** 30 : undefined;
}

function projectInputsSignature() {
  let s = '';
  for (const [key, pr] of Object.entries(cfg.projects || {})) {
    s += `${key}:${mtimeOf(pr.statusFile)};`;
  }
  return `${s}g:${galaxyReadinessAt}`;
}

function laneInputsSignature() {
  return cfg.lanes
    .map((l) => {
      const loopLog = path.join(l.dir, 'logs', 'loop.log');
      return `${l.n}:${mtimeOf(loopLog)}:${mtimeOf(path.join(l.dir, 'config.json'))}:${mtimeOf(path.join(l.dir, 'STOP'))}:${mtimeOf(path.join(l.dir, 'loop.pid'))}`;
    })
    .join('|');
}

function laneSectionSignature(now) {
  return computeLaneSectionSignature(cfg.lanes, now, {
    pathJoin: path.join,
    mtimeOf,
    readText,
    alive,
  });
}

// ---------- сводка ----------
const PROJ = [['luna', 'Луна'], ['webmoon', 'WebMoon'], ['redhub', 'Red Hub']];
function lamp(ls) {
  if (!ls.length) return { lamp: 'gray', on: 0, total: 0 };
  const on = ls.filter((l) => l.power === 'on' || l.power === 'stopping').length;
  let lampC = 'amber';
  if (ls.some((l) => l.power === 'down' || l.state === 'stuck')) lampC = 'red';
  else if (ls.every((l) => l.power === 'on')) lampC = 'green';
  else if (ls.every((l) => l.power === 'off' || l.power === 'hold')) lampC = 'gray';
  return { lamp: lampC, on, total: ls.length };
}
// Only the verified percentage leaves the plan API's protected scope.
let galaxyReadiness = new Map(), galaxyReadinessAt = 0;
function readGalaxyReadiness(projects, now) {
  if (now < galaxyReadinessAt) return galaxyReadiness;
  const next = new Map();
  for (const key of Object.keys(projects)) {
    try {
      const { body } = handlePlanApiGet(key, projects);
      const value = body.readiness?.verified ?? body.totals?.verified;
      if (body.state === 'ok' && Number.isFinite(value) && value >= 0 && value <= 100) next.set(key, value);
    } catch (error) {
      slog('galaxy readiness ' + key + ': ' + error.message);
    }
  }
  galaxyReadiness = next;
  galaxyReadinessAt = now + 30_000;
  return galaxyReadiness;
}
function lanesFromCtx(now, ctx) {
  const cached = ctx?.sectionSlice?.('lanes');
  if (cached?.lanes) return cached.lanes;
  return cfg.lanes.map((l) => laneStatus(l, now));
}

const statusSectioned = createIncrementalSectionedStatus({
  core: () => ({
    version: VERSION,
    started: STARTED,
    clientBuild: clientBuildTracker.clientBuild,
    node: NODE_VERSION,
    now: Date.now(),
  }),
  slices: {
    projects: {
      signature: () => projectInputsSignature(),
      build(now) {
        RU = {}; WAIT = {};
        const projectConfig = cfg.projects || {};
        const readiness = readGalaxyReadiness(projectConfig, now);
        const projects = Object.entries(projectConfig).map(([key, pr]) => {
          const st = readJson(pr.statusFile); const mt = mtimeOf(pr.statusFile);
          RU[key] = (st && st.tasks) || {}; WAIT[key] = (st && st.waiting) || {};
          return { key, name: pr.name || key, icon: typeof pr.icon === 'string' ? pr.icon : null, status: st, readiness: readiness.get(key) ?? null, ageMin: mt ? Math.round((now - mt) / 60000) : null };
        });
        return { projects, projectRegistry: projectRegistry.status() };
      },
    },
    lanes: {
      signature: (now) => laneSectionSignature(now),
      build(now) {
        const lanes = cfg.lanes.map((l) => laneStatus(l, now));
        const power = Object.entries(cfg.projects || {}).map(([key, project]) => ({ key, name: project.name || key, ...lamp(lanes.filter((l) => l.key === key)) }));
        power.push({ key: 'all', name: 'Все', ...lamp(lanes) });
        return {
          lanes,
          power,
          caps: { total: lanes.reduce((a, l) => a + (l.cap || 0), 0), used: lanes.reduce((a, l) => a + (l.capUsed || 0), 0) },
          guard: { ...GUARD, downRestart: downRestartSettings.publicStatus(), events: guardEvents.slice(0, 10), dups: lanes.filter((l) => l.dup > 1).map((l) => l.n) },
        };
      },
    },
    events: {
      signature: (now) => `${laneSectionSignature(now)}|${projectInputsSignature()}`,
      build(now, ctx) {
        const lanes = lanesFromCtx(now, ctx).map((l) => ({ ...l, _today: l._today ? [...l._today] : [] }));
        const flat = (type) => lanes.flatMap((l) => (l._today || []).filter((r) => r.type === type).map((r) => ({ ...decorate(l.key, r), n: l.n, project: l.project, lane: l.lane }))).sort((a, b) => b.t - a.t);
        const releasesToday = flat('RELEASE'); const blockedToday = flat('BLOCKED');
        const diskSlice = buildDiskStatusSlice(diskWatch.getStatus(), diskWatch.drainFeedEvents(), now);
        const feed = [...diskSlice.feed, ...lanes.flatMap((l) => l.recent.map((r) => ({ ...r, n: l.n, project: l.project, lane: l.lane, vendor: l.vendor })))]
          .sort((a, b) => b.t - a.t)
          .slice(0, 60);
        const m = machine(); const malerts = [];
        if (m.ramFreeGB < 4) malerts.push({ level: 'red', text: `память: свободно ${m.ramFreeGB} ГБ — тяжёлые задачи ждут`, action: null });
        for (const a of diskSlice.attention) malerts.push(a);
        const attention = [...malerts.map((a) => ({ ...a, who: 'Компьютер', n: null })), ...lanes.flatMap((l) => l.alerts.map((a) => ({ ...a, who: `${l.n} · ${l.project} · ${l.lane}`, n: l.n })))]
          .sort((a, b) => ({ red: 0, orange: 1, gray: 2 }[a.level] - { red: 0, orange: 1, gray: 2 }[b.level]));
        const busy2h = lanes.reduce((a, l) => a + l.recent.filter((r) => r.t > now - 2 * 3600000 && /машина занята/.test(r.text)).length, 0);
        const neck = [];
        const down = lanes.filter((l) => l.power === 'down' || l.state === 'stuck');
        const dups = lanes.filter((l) => l.dup > 1); if (dups.length) neck.push({ level: 'red', icon: '🛡', text: `Защита: циклы запущены дважды — ${dups.map((l) => '№' + l.n).join(', ')}. Нажми «убрать лишние копии» в тревогах` });
        const circ = lanes.filter((l) => l.guard); if (circ.length) neck.push({ level: 'red', icon: '🛡', text: `Защита: ходят по кругу — ${circ.map((l) => '№' + l.n).join(', ')} (остановлю сам через минуту)` });
        if (down.length) neck.push({ level: 'red', icon: '⛔', text: `Упали или зависли: ${down.map((l) => '№' + l.n).join(', ')} — нажми красную кнопку проекта или «Перезапустить»` });
        const gstop = lanes.filter((l) => (l.alerts || []).some((a) => /остановлен защитой/.test(a.text || '')));
        if (gstop.length) { const age = (n) => { const cl = cfg.lanes.find((x) => x.n === n); const t = cl ? mtimeOf(path.join(cl.dir, 'STOP')) : 0; return t ? Math.round((now - t) / 60000) : null; }; neck.push({ level: 'red', icon: '🛡', text: `Остановлены защитой, ждут разбора: ${gstop.map((l) => '№' + l.n + (age(l.n) != null ? ` (${age(l.n)} мин)` : '')).join(', ')}` }); }
        if (m.ramFreeGB < 4) neck.push({ level: 'red', icon: '🧠', text: `Память: свободно ${m.ramFreeGB} ГБ из ${m.ramTotalGB} — тесты и ревью ждут слот${busy2h ? ` (за 2 ч «машина занята» ${busy2h} раз)` : ''}. Закрой лишние программы или выключи один цикл`, pop: 'mem' });
        const projectList = ctx.sectionSlice('projects')?.projects;
        const decisions = (projectList || []).flatMap((p) => ((p.status && p.status.decisions) || []).map((d) => ({ ...d, answered: answeredDecision(p.key, d), escalated: escalatedDecision(p.key, d) })));
        const waitingOwner = decisions.filter((d) => !d.answered && !d.escalated);
        if (waitingOwner.length) neck.push({ level: 'amber', icon: '✋', text: `Ждёт тебя: ${waitingOwner.length} ${ruPlural(waitingOwner.length, 'решение', 'решения', 'решений')}` });
        const delegatedN = decisions.filter((d) => !d.answered && d.escalated);
        if (delegatedN.length) neck.push({ level: 'gray', icon: '🧭', text: `Передано архитектору: ${delegatedN.length} ${ruPlural(delegatedN.length, 'решение', 'решения', 'решений')}` });
        const count = (f) => lanes.filter(f).length;
        const sum = { working: count((l) => l.state === 'working'), idle: count((l) => l.state === 'idle' || l.state === 'pause'), cap: count((l) => l.state === 'cap'), stopped: count((l) => l.state === 'stopped' || l.state === 'hold'), stuck: count((l) => l.state === 'stuck'), attention: attention.filter((a) => a.level !== 'gray').length, warn: lanes.filter((l) => (l.alerts || []).some((a) => a.level !== 'gray')).length, releasesToday: releasesToday.length, blockedToday: blockedToday.length, unitsToday: lanes.reduce((a, l) => a + l.doneToday, 0) };
        return {
          feed,
          releasesToday,
          blockedToday,
          systemEvents: readHubVerificationEvents(hubVerificationDirectory(path.join(here, '..')), now),
          bottlenecks: neck,
          attention,
          apps: (cfg.apps || []).map((a) => ({ id: a.id, group: a.group, title: a.title, confirm: a.confirm || null, ok: !!findPult(a.file) })),
          summary: sum,
        };
      },
    },
    connectors: {
      signature: (now) => String(Math.floor(now / 2000)),
      build() {
        const mcpSnapshot = mcpStatusSafe();
        const owlPublic = owlStatusSafe();
        return {
          mcp: mcpSnapshot,
          owl: owlStatusSafe(),
          telegram: tgStatus(),
          connectorStatus: projectConnectorStatus({
            mcp: mcpSnapshot,
            providers: owlPublic?.providers,
            cliRoutes: [{ id: 'claude' }, { id: 'cursor' }, { id: 'codex' }],
          }),
        };
      },
    },
    diagnostics: {
      signature: (now) => `${Math.floor(now / 2000)}:${mtimeOf(path.join(LT, 'last-sync.json'))}`,
      build(now) {
        const m = machine();
        const diskRow = diskWatch.getStatus();
        if (m.disk) m.disk = { ...m.disk, usedPct: diskRow.usedPct, level: diskRow.level };
        const L2 = logsStateAsync.get();
        if (L2.sync) m.logs = { at: L2.sync.at, sizeGB: L2.sync.sizeGB };
        restartGate.tick();
        const gateView = restartGate.statusSnapshot();
        const clientBuild = clientBuildTracker.clientBuild;
        return {
          machine: m,
          logs: L2,
          runtime: {
            node: NODE_VERSION,
            nodeOutdated: NODE_OUTDATED,
            clientBuild,
            ...gateView,
          },
          diagnostics: { loopLag: loopLag.snapshot() },
          voiceLocal: {
            tts: voiceLocalConfig.tts ? 'ready' : 'unconfigured',
            stt: voiceLocalConfig.stt ? 'ready' : 'unconfigured',
          },
          ...gateView,
        };
      },
    },
    disk: {
      signature: () => String(Math.floor((diskWatch.lastSampleAt() || Date.now()) / 300_000)),
      build() {
        return { disk: diskWatch.getStatus() };
      },
    },
    ownerQuestions: {
      signature: () => projectInputsSignature(),
      build(now, ctx) {
        const projects = ctx.sectionSlice('projects')?.projects;
        const list = projects || Object.entries(cfg.projects || {}).map(([key, pr]) => {
          const st = readJson(pr.statusFile);
          return { key, name: pr.name || key, status: st };
        });
        const decisions = list.flatMap((p) => ((p.status && p.status.decisions) || []).map((d) => ({ ...d, project: p.name, key: p.key, answered: answeredDecision(p.key, d), escalated: escalatedDecision(p.key, d) }))).sort((a, b) => String(a.since || '').localeCompare(String(b.since || '')));
        return { decisions };
      },
    },
    tokensSummary: {
      signature: (now) => `${laneSectionSignature(now)}:${Math.floor(now / 30_000)}`,
      build(now, ctx) {
        let TOKS = {}; try { TOKS = tokensToday(); } catch (e) { slog('tokens error ' + e.message); }
        const lanes = lanesFromCtx(now, ctx).map((l) => ({ ...l, tokensToday: TOKS[l.n] || null }));
        return { tokens: TOKS, attentionPolicy: attentionSettings.publicStatus(), lanes };
      },
    },
  },
});

const STATUS_STREAM_REBUILD_MS = 5000;
const STATUS_STREAM_STALE_GUARD_MS = STATUS_STREAM_REBUILD_MS - 250;
let statusStreamRefreshTimer = null;
let statusStreamRebuildInFlight = false;
let lastStatusStreamFullBuildAt = 0;
function setStatusStreamRefresh(active) {
  if (statusStreamRefreshTimer) {
    clearInterval(statusStreamRefreshTimer);
    statusStreamRefreshTimer = null;
  }
  if (!active) return;
  statusStreamRefreshTimer = setInterval(() => {
    if (statusVersionStream.clientCount() <= 0) return;
    statusStreamRebuildInFlight = true;
    try {
      statusCache.get();
    } finally {
      statusStreamRebuildInFlight = false;
    }
  }, STATUS_STREAM_REBUILD_MS);
  if (statusStreamRefreshTimer.unref) statusStreamRefreshTimer.unref();
}
const statusVersionStream = createStatusVersionStream({
  heartbeatMs: 15_000,
  minIntervalMs: 500,
  onClientCount(count) {
    setStatusStreamRefresh(count > 0);
  },
});
let lastStreamVersions = '';
let lastStatusFullBody = null;
const statusCache = createMonitorStatusCache({
  ttlMs: 1000,
  compute() {
    const now = Date.now();
    if (
      statusStreamRebuildInFlight
      && lastStatusFullBody
      && now - lastStatusStreamFullBuildAt <= STATUS_STREAM_STALE_GUARD_MS
    ) {
      return { ...lastStatusFullBody, now };
    }
    const { body } = statusSectioned.refresh();
    lastStatusFullBody = body;
    lastStatusStreamFullBuildAt = now;
    const payload = JSON.stringify(body.versions || {});
    if (payload !== lastStreamVersions) {
      lastStreamVersions = payload;
      statusVersionStream.notify(body.versions || {});
    }
    return body;
  },
});
function status() {
  return statusCache.get().body;
}

// ---------- подробности цикла (поп-ап) ----------
function laneDetail(n) {
  const l = cfg.lanes.find((x) => x.n === n); if (!l) return null;
  const now = Date.now();
  RU = {}; WAIT = {}; for (const [key, pr] of Object.entries(cfg.projects || {})) { const st = readJson(pr.statusFile); RU[key] = (st && st.tasks) || {}; WAIT[key] = (st && st.waiting) || {}; }
  const P = parseLog(l, 512 * 1024); const base = laneStatus(l, now, P); delete base._today;
  const conf = readJson(path.join(l.dir, 'config.json')) || {};
  const dayStart = new Date(); dayStart.setHours(0, 0, 0, 0);
  const today = P.iters.filter((r) => r.t >= dayStart.getTime());
  const durs = today.filter((r) => r.dur != null && r.type !== 'IDLE').map((r) => r.dur).sort((a, b) => a - b);
  const useful = today.filter((r) => !['BLOCKED', 'NONE', 'IDLE'].includes(r.type)).length;
  const hours = Array.from({ length: 24 }, (_, i) => ({ h: new Date(now - (23 - i) * 3600000).getHours(), by: {}, total: 0 }));
  for (const r of P.iters) { const k = Math.floor((now - r.t) / 3600000); if (k >= 0 && k < 24) { const b = hours[23 - k]; b.by[r.type] = (b.by[r.type] || 0) + 1; b.total++; } }
  return {
    ...base,
    sensors: {
      today: today.length, cap: base.cap, capUsed: base.capUsed, useful, usefulPct: today.length ? Math.round(100 * useful / today.length) : null,
      avgMin: durs.length ? Math.round(durs.reduce((a, b) => a + b, 0) / durs.length) : null, medianMin: durs.length ? durs[Math.floor(durs.length / 2)] : null,
      maxMin: durs.length ? durs[durs.length - 1] : null, lastMin: [...P.iters].reverse().find((r) => r.dur != null)?.dur ?? null,
      blocked: today.filter((r) => r.type === 'BLOCKED').length, idle: today.filter((r) => r.type === 'IDLE').length, releases: today.filter((r) => r.type === 'RELEASE').length,
      timeouts: today.filter((r) => r.timeout || r.timeoutNext).length, sessionStart: P.sessionStart,
    },
    hours24: hours,
    iterations: (() => { let tk = {}; try { const T = tokensReport(3).lanes.find((x) => x.n === l.n); if (T) for (const q of T.perIter) tk[q.t] = q.tokens; } catch {} return P.iters.slice(-40).reverse().map((r) => ({ ...decorate(l.key, r), tokens: tk[r.t] ?? null })); })(),
    config: { cap: conf.dailyMaxIterations ?? null, weeklyCap: conf.weeklyMaxIterations ?? null, capSince: conf.capSince || null, timeout: conf.iterationTimeoutMinutes ?? null, pauseSec: conf.pauseBetweenIterationsSeconds ?? null, idleMin: conf.idlePauseMinutes ?? null, model: conf.model || '(по умолчанию)', strongModel: conf.strongModel || '', command: conf.command || '' },
    paths: { dir: l.dir, log: path.join(l.dir, 'logs', 'loop.log'), launcher: l.launcher || '' },
    rawTail: P.raw.filter(Boolean).slice(-30),
  };
}

// ---------- управление ----------
const TOKEN = crypto.randomBytes(16).toString('hex');
const voiceLocalConfig = readLocalVoiceConfig({
  tmpDir: TMP,
  env: process.env,
  fileExists: (p) => fs.existsSync(p),
  readFile: (p) => fs.readFileSync(p, 'utf8'),
  log: (line) => slog(line),
});
const dashboardMessageTts = createDashboardMessageTts({
  token: TOKEN,
  getPort: () => PORT,
  python: voiceLocalConfig.tts?.python,
  model: voiceLocalConfig.tts?.model,
});
const clientBuildTracker = createClientBuildTracker({ appDir: here });
let monitorInFlightWork = 0;
const restartGate = createRestartGate({ getInFlight: () => monitorInFlightWork });
const RESTART_LEDGER = path.join(TMP, 'board-restarts.jsonl');
const powerPolicy = createWindowsPowerPolicy();
const PULT = cfg.pult || process.env.VABES_PULT || path.join(parentOfCodeRoot(vabesPaths.codeRoot), '_ПУЛЬТ');
function findPult(name) { for (const d of ['Циклы', 'Приложения', 'Сервис', '']) { const f = path.join(PULT, d, name); if (fs.existsSync(f)) return f; } return null; }
function launcherOf(l) { if (l.launcher && fs.existsSync(l.launcher)) return l.launcher; return l.launcher ? findPult(path.basename(l.launcher)) : null; }
function laneRunning(l) { const pid = Number((readText(path.join(l.dir, 'loop.pid')) || '').trim()) || 0; const last = tail(path.join(l.dir, 'logs', 'loop.log'), 4096).lines.filter(Boolean).pop() || ''; return alive(pid) && !/loop finished|exiting/.test(last); }
const launchingLanes = new Map();
let licenseObserveAction = () => {};
const terminalStartPreparations = new Map();
function launch(l, { once = false, onLaunch, terminal } = {}) {
  if ((launchingLanes.get(l.n)?.until || 0) > Date.now() || laneProcs(l).length) return 'уже запущен (процесс найден) — второй раз не запускаю';
  const env = { ...process.env };
  delete env.VABES_LOOP_ONCE;
  if (once && !l.managed) env.VABES_LOOP_ONCE = '1';
  const opts = { env, detached: true, windowsHide: true, stdio: 'ignore' };
  let child, terminalPlan;
  if (terminal) {
    const system = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32');
    const local = process.env.LOCALAPPDATA;
    const toolDirs = IS_WIN ? [
      ...vabesPaths.toolDirs,
      ...(local ? [path.join(local, 'cursor-agent'), path.join(local, 'Programs', 'cursor', 'resources', 'app', 'bin')] : []),
    ].filter(dir => fs.existsSync(dir)) : [];
    terminalPlan = terminalCycleLaunch(l, {
      ...terminal, once, node: process.execPath, managedScript: path.join(here, 'managed-loop.mjs'),
      powershell: path.join(system, 'WindowsPowerShell', 'v1.0', 'powershell.exe'), cmd: path.join(system, 'cmd.exe'),
      env, toolDirs,
    });
    if (!terminalPlan) return 'нет лаунчера';
    child = spawn(terminalPlan.cmd, terminalPlan.args, terminalPlan.opts);
  } else if (l.managed && managedCycleUsesPs1(l)) {
    if (once) {
      child = spawn('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-ExecutionPolicy', 'Bypass', '-File', path.join(l.dir, 'cursor-loop.ps1')], opts);
    } else if (l.launcher && fs.existsSync(l.launcher)) {
      child = spawn('cmd.exe', ['/d', '/s', '/c', `""${l.launcher}""`], { ...opts, windowsVerbatimArguments: true });
    } else {
      child = spawn('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-ExecutionPolicy', 'Bypass', '-File', path.join(l.dir, 'cursor-loop.ps1')], opts);
    }
  } else if (l.managed) {
    child = spawn(process.execPath, [path.join(here, 'managed-loop.mjs'), '--cycle', l.dir, ...(once ? ['--once'] : [])], opts);
  } else {
    const lf = launcherOf(l); if (!lf) return 'нет лаунчера ' + (l.launcher || '');
    if (once) {
      child = spawn('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-ExecutionPolicy', 'Bypass', '-File', path.join(l.dir, 'cursor-loop.ps1')], opts);
    } else if (l.imported && /\.ps1$/i.test(lf)) {
      child = spawn('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-ExecutionPolicy', 'Bypass', '-File', lf], opts);
    } else {
      child = spawn('cmd.exe', ['/d', '/s', '/c', `""${lf}""`], { ...opts, windowsVerbatimArguments: true });
    }
  }
  const pending = { until: Date.now() + 15_000 };
  launchingLanes.set(l.n, pending);
  const clear = () => { if (launchingLanes.get(l.n) === pending) launchingLanes.delete(l.n); };
  child.once('error', clear);
  child.once('exit', clear);
  setTimeout(clear, 15_000).unref();
  child.unref();
  onLaunch?.(child, terminalPlan);
  return l.managed ? 'управляемый цикл запущен' : 'запущен';
}
function startLane(l, options) {
  licenseObserveAction('cycle.start');
  const sf = path.join(l.dir, 'STOP'); const st = readText(sf);
  if (st && (options?.terminal ? /HOLD|AUTO-STOP/i : /HOLD/).test(st)) return 'HOLD — ждёт решения владельца, не запускаю';
  if (st) { try { fs.unlinkSync(sf); } catch { return 'не удалось снять STOP'; } }
  if (laneRunning(l)) return st ? 'стоп отменён — цикл продолжает работу' : 'уже работает';
  return launch(l, options);
}
function stopLane(l) { terminalStartPreparations.delete(l.n); pendingRestart.delete(l.n); const sf = path.join(l.dir, 'STOP'); if (!readText(sf)) fs.writeFileSync(sf, 'stop (табло ' + new Date().toISOString() + ')'); return 'остановится после текущей итерации'; }
function pauseLane(l) {
  const st = laneStatus(l, Date.now());
  if (st.power === 'hold') return 'HOLD — ждёт решения владельца';
  if (st.power !== 'on') return st.power === 'stopping' ? 'уже выключается после итерации' : 'не работает — пауза не нужна';
  return stopLane(l);
}
function killLane(l) {
  if (!IS_WIN) return 'не Windows';
  const pid = Number((readText(path.join(l.dir, 'loop.pid')) || '').trim()) || 0; if (!pid || !alive(pid)) return 'gone';
  const managedPs1 = l.managed && managedCycleUsesPs1(l);
  const ps = "$p=Get-CimInstance Win32_Process -Filter ('ProcessId='+[int]$env:LANE_PID); if(-not $p){'gone';exit}; $valid=if($env:MANAGED_LOOP -eq '1'){$p.CommandLine -like ('*'+$env:LANE_DIR+'*cursor-loop.ps1*')}elseif($env:MANAGED_LOOP -eq '2'){$p.Name -eq 'node.exe' -and $p.CommandLine -like '*managed-loop.mjs*' -and $p.CommandLine -like ('*'+$env:LANE_DIR+'*')}else{$p.CommandLine -like ('*'+$env:LANE_DIR+'*cursor-loop.ps1*')}; if(-not $valid){'foreign';exit}; $t=$p.ProcessId; $pp=Get-CimInstance Win32_Process -Filter ('ProcessId='+[int]$p.ParentProcessId); if($pp -and $pp.Name -eq 'cmd.exe' -and $pp.CommandLine -like '*.cmd*'){$t=$pp.ProcessId}; taskkill /PID $t /T /F | Out-Null; 'killed'";
  try { return execFileSync('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-Command', ps], { env: { ...process.env, LANE_PID: String(pid), LANE_DIR: l.dir, MANAGED_LOOP: managedPs1 ? '1' : l.managed ? '2' : '0' }, windowsHide: true, timeout: 20000, encoding: 'utf8' }).trim(); } catch (e) { return 'kill error: ' + e.message; }
}
function restartLane(l) {
  terminalStartPreparations.delete(l.n);
  const st = laneStatus(l, Date.now());
  if (!st.procAlive) return startLane(l);
  if (st.inIteration && st.state !== 'stuck') { stopLane(l); pendingRestart.set(l.n, Date.now()); return 'идёт итерация — перезапущу сразу после неё'; }
  const k = killLane(l); if (k !== 'killed' && k !== 'gone') return 'не удалось остановить процесс (' + k + ')';
  const sf = path.join(l.dir, 'STOP'); try { if (readText(sf) && !/HOLD/.test(readText(sf))) fs.unlinkSync(sf); } catch {}
  return 'перезапуск: ' + launch(l);
}
setInterval(() => { for (const [n, at] of pendingRestart) { const l = cfg.lanes.find((x) => x.n === n); if (!l || Date.now() - at > 3 * 3600000) { pendingRestart.delete(n); continue; } if (!laneRunning(l)) { pendingRestart.delete(n); try { startLane(l); } catch {} } } }, 15000);
function fixLane(l) {
  const st = laneStatus(l, Date.now());
  if (st.power === 'hold') return 'HOLD — ждёт решения владельца';
  if (st.state === 'stuck') return restartLane(l);
  if (st.power === 'on') return 'работает';
  return startLane(l);
}
function laneSet(body) {
  if (body.lane) return cfg.lanes.filter((l) => l.n === Number(body.lane));
  if (body.project === 'all') return cfg.lanes;
  if (body.project) {
    const skipOpusStop = body.project === 'luna' && (body.action === 'stop' || body.action === 'pause');
    return cfg.lanes.filter((l) => l.key === body.project && !(skipOpusStop && l.letter === 'O'));
  }
  if (body.vendor) return cfg.lanes.filter((l) => l.vendor === body.vendor);
  return [];
}
function control(body) {
  const set = laneSet(body); const fn = { start: startLane, stop: stopLane, pause: pauseLane, restart: restartLane, fix: fixLane }[body.action];
  if (!fn) throw new Error('bad action');
  let delay = 0;
  return set.map((l) => {
    let r;
    try {
      if (body.action === 'stop' || body.action === 'pause') r = fn(l);
      else {
        const st = laneStatus(l, Date.now()); const needsLaunch = !st.procAlive || st.state === 'stuck';
        if (!needsLaunch || delay === 0) { r = fn(l); if (needsLaunch) delay++; }
        else { const d = delay * 20; setTimeout(() => { try { fn(l); } catch {} }, d * 1000); r = `в очереди (+${d} с)`; delay++; }
      }
    } catch (e) { r = 'ошибка: ' + e.message; }
    return `${l.n} · ${l.project} · ${l.lane}: ${r}`;
  });
}
function openPath(file, select) {
  if (!file || !fs.existsSync(file)) return 'файл не найден';
  if (select) spawn('explorer.exe', [`/select,"${file}"`], { windowsVerbatimArguments: true, detached: true, stdio: 'ignore' }).unref();
  else if (/\.(log|txt|md|json)$/i.test(file)) spawn('notepad.exe', [file], { detached: true, stdio: 'ignore' }).unref();
  else spawn('explorer.exe', [file], { detached: true, stdio: 'ignore' }).unref();
  return 'открываю';
}
const SYNC = path.join(LT, 'sync-logs.ps1'); const EXPORT = path.join(LT, 'export-logs.ps1');
function psHidden(script, args, logFile) { // запуск PowerShell-скрипта тем же способом, что и лаунчеры циклов (через cmd.exe) — проверенный путь на этой машине
  const q = (x) => '"' + String(x).replace(/"/g, '""') + '"';
  const line = `powershell -NoLogo -NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File ${q(script)} ${(args || []).map(q).join(' ')} >> ${q(logFile)} 2>&1`;
  const c = spawn('cmd.exe', ['/d', '/s', '/c', `"${line}"`], { windowsVerbatimArguments: true, windowsHide: true, detached: true, stdio: 'ignore' });
  c.on('exit', (code) => slog(`${path.basename(script)} exit ${code}`)); c.unref();
}
function runSync(force) {
  const lm = mtimeOf(path.join(LT, '.sync.lock')); if (lm && Date.now() - lm < 30 * 60000) return 'сбор уже идёт';
  if (!fs.existsSync(SYNC)) return 'нет скрипта сбора';
  psHidden(SYNC, [], path.join(LT, 'sync-run.log')); slog('sync-logs started'); return 'сбор логов запущен';
}
if (IS_WIN) { setTimeout(() => runSync(), 20000); setInterval(() => runSync(), 15 * 60000); }
function projectMutation(result) { if (!result.ok) return result; projectRegistry.apply(cfg); if (result.startRequested === true && result.cycle) { const lane = cfg.lanes.find(l => l.n === result.cycle.n); result.startResult = lane ? startLane(lane) : 'цикл не найден'; } return result; }
function updateProjectPriority(body) {
  const key = String(body?.key ?? '')
    .trim()
    .toLowerCase();
  if (!key || !cfg.projects?.[key]) return { ok: false, errorCode: 'project-not-found' };
  const valid = validateProjectPriorityPayload(body);
  if (!valid.ok) return { ok: false, errorCode: 'invalid-project', message: valid.reason };
  const pr = cfg.projects[key];
  const statusFile = String(pr.statusFile ?? '').trim();
  if (!statusFile) return { ok: false, errorCode: 'invalid-project' };
  let st;
  try {
    st = readJson(statusFile) || {};
  } catch {
    st = {};
  }
  if (!st.project) st.project = pr.name || key;
  st.priority = valid.priority;
  st.updated = new Date().toISOString();
  try {
    fs.mkdirSync(path.dirname(statusFile), { recursive: true });
    const tmp = statusFile + '.' + crypto.randomBytes(4).toString('hex') + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(st, null, 2) + '\n', 'utf8');
    fs.renameSync(tmp, statusFile);
  } catch {
    return { ok: false, errorCode: 'registry-write-error' };
  }
  return { ok: true, key, priority: st.priority };
}
function scheduleMonitorShutdown() {
  setImmediate(() => {
    slog('shutdown: closing board');
    mcpHealthStopped = true;
    clearTimeout(mcpHealthTimer);
    try { vabesMcpHost?.stopAll(); } catch (e) { slog('shutdown mcp: ' + e.message); }
    try { chatTerminal.dispose?.(); } catch (e) { slog('shutdown terminal: ' + e.message); }
    try { clientBuildTracker.stop(); } catch (e) { slog('shutdown clientBuild: ' + e.message); }
    try { accountRuntime.close(); } catch (e) { slog('shutdown account: ' + e.message); }
    void powerPolicy.dispose();
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 3000).unref();
  });
}

function act(body) {
  const l = body.lane ? cfg.lanes.find((x) => x.n === Number(body.lane)) : null;
  applyMonitorActEntitlementObserve(body, licenseObserveAction);
  switch (body.action) {
    case 'project-status': return [{ ok: true, projectRegistry: projectRegistry.status() }];
    case 'project-pick-folder': return [{ async: true, run: () => pickProjectFolder() }];
    case 'project-pick-cancel': return [cancelProjectFolder()];
    case 'project-create': return [projectMutation(projectRegistry.create(body))];
    case 'project-update': return [projectMutation(projectRegistry.update(body))];
    case 'project-delete': return [projectMutation(projectRegistry.remove(body))];
    case 'project-cycle-import': return [projectMutation(projectRegistry.importCycle(body))];
    case 'project-cycle-create': return [projectMutation(projectRegistry.createCycle(body))];
    case 'project-cycle-update': return [projectMutation(projectRegistry.updateCycle(body))];
    case 'project-cycle-remove': return [projectMutation(projectRegistry.removeCycle(body))];
    case 'project-priority': return [updateProjectPriority(body)];
    case 'open-log': return [openPath(l && path.join(l.dir, 'logs', 'loop.log'))];
    case 'open-iter': return [openPath(l && latestIterLog(l))];
    case 'open-dir': return [openPath(l && l.dir)];
    case 'logs-sync': return [runSync(true)];
    case 'logs-export': {
      const days = Math.max(1, Math.min(90, Number(body.days) || 7)); if (!fs.existsSync(EXPORT)) return ['нет скрипта выгрузки'];
      psHidden(EXPORT, ['-Days', String(days)], path.join(LT, 'export-run.log'));
      return [`выгружаю логи за ${days} дн. — когда архив будет готов, откроется папка`];
    }
    case 'logs-open': return [openPath(LOGS)];
    case 'pult-open': return [openPath(PULT)];
    case 'app': {
      const a = (cfg.apps || []).find((x) => x.id === body.id); if (!a) return ['нет такой кнопки'];
      const f = findPult(a.file); if (!f) return ['не найден файл ' + a.file];
      spawn('cmd.exe', ['/d', '/s', '/c', `"start "" "${f}""`], { windowsVerbatimArguments: true, windowsHide: true, detached: true, stdio: 'ignore' }).unref();
      return [`${a.title}: запускаю`];
    }
    case 'save-report': { const f = saveReport(); openPath(f); return [`отчёт сохранён: ${f}`]; }
    case 'save-compact-report': { const f = saveCompactReport(); openPath(f); return [`отчёт сохранён: ${f}`]; }
    case 'save-archive': { const f = saveArchive({ days: body.days, project: body.project, day: body.day, from: body.from, to: body.to }); openPath(f, true); return [`отчёт сохранён: ${f}`]; }
    case 'journal': return [addJournal(body.text)];
    case 'answer': return [answerDecision(body)];
    case 'cap': return setCap(body);
    case 'cap-reset': return resetCap(body);
    case 'agent-limits': return setAgentLimits(body);
    case 'dedupe': return [l ? `${l.n} · ${l.lane}: ${dedupeLane(l)}` : 'нет цикла'];
    case 'attention-status': return [{ ok: true, attentionPolicy: attentionSettings.publicStatus() }];
    case 'attention-configure': return [attentionSettings.configure(body)];
    case 'down-restart': return [downRestartSettings.configure(body)];
    case 'tg-status': return [{ ok: true, telegram: tgStatus() }];
    case 'tg-configure': return [telegram.configure(body)];
    case 'tg-verify': return [{ async: true, run: () => telegram.verify() }];
    case 'tg-open': return [tgOpen()];
    case 'tg-test': return [{ async: true, run: () => tgSend('✅ Табло циклов: связь с Telegram работает. Отчёты будут приходить сюда.').then(() => 'Telegram: сообщение доставлено') }];
    case 'tg-send': return [{ async: true, run: () => telegram.sendReport({ days: body.days || 1, project: body.project, day: body.day, from: body.from, to: body.to, language: body.language, compact: body.compact === true, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }).then(() => (body.language || tgStatus().language) === 'en' ? 'PDF report sent to Telegram' : 'PDF-отчёт отправлен в Telegram') }];
    case 'tg-bot-enable': return [{ async: true, run: () => telegramBot.ensurePolling().then((r) => (r.ok ? 'Telegram bot polling ready' : `Telegram bot: ${r.error}`)) }];
    case 'logs-open-export': { const e = readJson(path.join(LT, 'last-export.json')); return [openPath(e && e.zip, true)]; }
    case 'owl-backup': {
      const out = createOwlDataBackup(OWLDIR);
      return [`резервная копия базы: ${out.fileCount} файлов · ${out.at}`];
    }
    case 'owl-backup-open': {
      const last = lastOwlBackupMeta(OWLDIR);
      return [openPath(last?.dir || path.join(OWLDIR, 'backups'))];
    }
    case 'restart-request':
      return [restartGate.requestRestart({ reason: body.reason, by: body.by })];
    case 'shutdown': {
      const check = restartGate.validateShutdown({ grantId: body.grantId });
      if (!check.ok) return [{ ok: false, error: check.error }];
      restartGate.consumeShutdown();
      scheduleMonitorShutdown();
      return [{ ok: true, message: 'shutdown scheduled' }];
    }
    default: return control(body);
  }
}


// ---------- ответы владельца на решения (прямо с табло) ----------
// Пишутся в <root>\.dispatch\OWNER-ANSWERS.md (канон, читает Opus в TRIAGE) и дублируются строкой в файл вопросов проекта (append-only).
function answersFile(key) { const pr = cfg.projects?.[key]; return pr ? path.join(path.dirname(pr.statusFile), 'OWNER-ANSWERS.md') : null; }
function answeredDecision(key, d) {
  const f = answersFile(key); const t = readText(f); if (!t || !d.id) return null;
  const re = new RegExp('^- (\\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2}) · ОТВЕТ (ВЛАДЕЛЬЦА|АРХИТЕКТОРА) · ' + reEsc(d.id) + ' · (.*)$', 'mi');
  const lines = t.split(/\r?\n/).filter((x) => re.test(x)); const last = lines[lines.length - 1]; if (!last) return null;
  const m = last.match(re); const at = new Date(m[1].replace(' ', 'T')).getTime(); if (d.since && at < new Date(d.since).getTime() - 60000) return null;
  return { at, text: m[3].slice(0, 300), by: /АРХИТЕКТОРА/i.test(m[2]) ? 'архитектор' : 'ты' };
}
function answerDecision(body) {
  const key = String(body.project || ''); const pr = cfg.projects?.[key]; if (!pr) return 'нет такого проекта';
  const id = String(body.id || '').replace(/[^\w.\-\/]/g, '').slice(0, 60); const text = clean(String(body.text || '')).replace(/\s+/g, ' ').slice(0, 500);
  if (!id || !text) return 'пустой ответ';
  const stamp = stampLocal();
  // Секрет в ответе: значение в доску не пишем (доска лежит в git и читается всеми агентами) — кладём в файл только для этой машины, в доску — указатель.
  let secretNote = '';
  if (SECRET_RX.test(text)) {
    SECRET_RX.lastIndex = 0;
    const sdir = path.join(TGDIR, 'secrets'); fs.mkdirSync(sdir, { recursive: true });
    const sfile = path.join(sdir, `${key}-${id.replace(/[^\w.-]/g, '_')}.txt`);
    try { fs.writeFileSync(sfile, text + '\n', { mode: 0o600 }); } catch (e) { return 'не удалось сохранить секрет в файл: ' + e.message; }
    secretNote = `секрет сохранён в ${sfile}`;
  }
  SECRET_RX.lastIndex = 0;
  const boardText = secretNote ? `${maskSecrets(text)} [${secretNote} — агент читает его оттуда в переменную окружения и никогда не печатает]` : text;
  const f = answersFile(key); fs.mkdirSync(path.dirname(f), { recursive: true });
  if (!fs.existsSync(f)) fs.writeFileSync(f, '# Ответы владельца с табло (append-only; Opus: прочитать в TRIAGE, снять решение из status.json, действовать)\n');
  fs.appendFileSync(f, `- ${stamp} · ОТВЕТ ВЛАДЕЛЬЦА · ${id} · ${boardText}\n`);
  const q = pr.questionsFile; if (q && fs.existsSync(q)) { try { fs.appendFileSync(q, `\nOWNER ANSWER ${id} (${stamp}, с табло): ${boardText}\n`); } catch {} }
  slog(`answer ${key}/${id}: ${boardText}`);
  return secretNote ? `в ответе был секрет — в доску он не записан, ${secretNote}; архитектор-агент передаст его исполнителю через переменную окружения` : `ответ записан: ${id} — Opus заберёт его в ближайшей итерации (до 30 мин)`;
}

// ---------- дневные лимиты с табло ----------
function setCap(body) {
  const v = Math.round(Number(body.value)); if (!Number.isFinite(v) || v < 1 || v > GUARD.capMax) return [`лимит должен быть от 1 до ${GUARD.capMax}`];
  const set = laneSet({ ...body, action: 'cap' }); const out = [];
  for (const l of set) {
    const f = path.join(l.dir, 'config.json'); const raw = readText(f); if (raw == null) { out.push(`${l.n} · ${l.lane}: нет config.json`); continue; }
    let j; try { j = JSON.parse(raw); } catch { out.push(`${l.n} · ${l.lane}: config.json не читается`); continue; }
    const old = j.dailyMaxIterations; j.dailyMaxIterations = v; if (body.reset) j.capSince = new Date().toISOString();
    try { fs.copyFileSync(f, path.join(l.dir, '.tmp-config.bak')); } catch {}
    fs.writeFileSync(f, JSON.stringify(j, null, 2) + '\n'); out.push(`${l.n} · ${l.project} · ${l.lane}: лимит ${old ?? '—'} → ${v}${body.reset ? ', счётчик сброшен' : ''}`);
    appendOwnerLog(l.key, `лимит цикла №${l.n} ${l.lane}: ${old ?? '—'} → ${v}`);
  }
  return out.length ? out : ['нет циклов'];
}
function resetCap(body) {
  const set = laneSet({ ...body, action: 'cap-reset' }); const out = [];
  for (const l of set) { const f = path.join(l.dir, 'config.json'); const j = readJson(f); if (!j) { out.push(`${l.n}: нет config.json`); continue; } j.capSince = new Date().toISOString(); fs.writeFileSync(f, JSON.stringify(j, null, 2) + '\n'); out.push(`${l.n} · ${l.lane}: счётчик дня сброшен — цикл продолжит с лимитом ${j.dailyMaxIterations ?? '—'}`); }
  return out.length ? out : ['нет циклов'];
}

const WEEKLY_CAP_MAX = 700;

function parseLimitField(raw, max, label) {
  if (raw === undefined || raw === null || raw === '') return { skip: true };
  const v = Math.round(Number(raw));
  if (!Number.isFinite(v) || v < 1 || v > max) return { error: `${label} должен быть от 1 до ${max}` };
  return { value: v };
}

function setAgentLimits(body) {
  const set = laneSet(body);
  if (!set.length) return ['нет циклов'];
  const daily = parseLimitField(body.daily, GUARD.capMax, 'Дневной лимит');
  if (daily.error) return [daily.error];
  const weekly = parseLimitField(body.weekly, WEEKLY_CAP_MAX, 'Недельный лимит');
  if (weekly.error) return [weekly.error];
  if (daily.skip && weekly.skip) return ['укажи дневной или недельный лимит'];
  const out = [];
  for (const l of set) {
    const f = path.join(l.dir, 'config.json');
    const raw = readText(f);
    if (raw == null) { out.push(`${l.n} · ${l.lane}: нет config.json`); continue; }
    let j;
    try { j = JSON.parse(raw); } catch { out.push(`${l.n} · ${l.lane}: config.json не читается`); continue; }
    const parts = [];
    if (!daily.skip) {
      const old = j.dailyMaxIterations;
      j.dailyMaxIterations = daily.value;
      if (body.resetDay) j.capSince = new Date().toISOString();
      parts.push(`день ${old ?? '—'} → ${daily.value}`);
    }
    if (!weekly.skip) {
      const oldW = j.weeklyMaxIterations;
      j.weeklyMaxIterations = weekly.value;
      parts.push(`неделя ${oldW ?? '—'} → ${weekly.value}`);
    }
    try { fs.copyFileSync(f, path.join(l.dir, '.tmp-config.bak')); } catch {}
    fs.writeFileSync(f, JSON.stringify(j, null, 2) + '\n');
    out.push(`${l.n} · ${l.project} · ${l.lane}: ${parts.join('; ')}`);
    appendOwnerLog(l.key, `лимиты цикла №${l.n} ${l.lane}: ${parts.join('; ')}`);
  }
  return out.length ? out : ['нет циклов'];
}

// ---------- журнал владельца ----------
const JOURNAL = path.join(LOGS, '_journal', 'owner-journal.jsonl');
function addJournal(text) {
  const t = clean(String(text || '')).replace(/\s+/g, ' ').slice(0, 400); if (!t) return 'пустая запись';
  fs.mkdirSync(path.dirname(JOURNAL), { recursive: true }); fs.appendFileSync(JOURNAL, JSON.stringify({ at: new Date().toISOString(), text: t }) + '\n'); return 'записано в журнал';
}
function readJournal(fromT) { const t = readText(JOURNAL); if (!t) return []; return t.split(/\r?\n/).filter(Boolean).map((x) => { try { return JSON.parse(x); } catch { return null; } }).filter((j) => j && new Date(j.at).getTime() >= fromT); }

function licenseActiveEffective() {
  try { return effectiveLicenseActive(owlBrain.settings()); } catch { return false; }
}

// ---------- история работ (архив) ----------
function history(days, options = {}) {
  const d = Math.max(1, Math.min(90, Number(days) || 7)); const from = new Date(); from.setHours(0, 0, 0, 0); from.setDate(from.getDate() - (d - 1));
  const explicitRange = options.from !== undefined || options.to !== undefined;
  const range = explicitRange ? normalizeReportPeriod({ from: options.from, to: options.to, timeZone: options.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone }) : null;
  const fromT = range ? Date.parse(range.start + 'T00:00:00Z') - 2 * 86400000 : from.getTime(), toT = range ? Date.parse(range.end + 'T23:59:59Z') + 2 * 86400000 : Infinity;
  const formatter = range ? new Intl.DateTimeFormat('sv-SE', { timeZone: range.timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }) : null;
  const eventDay = t => formatter ? formatter.format(new Date(t)) : new Date(t).toLocaleDateString('sv-SE');
  const inRange = t => Number.isFinite(t) && t >= fromT && t <= toT && (!range || eventDay(t) >= range.start && eventDay(t) <= range.end);
  RU = {}; WAIT = {}; for (const [key, pr] of Object.entries(cfg.projects || {})) { const st = readJson(pr.statusFile); RU[key] = (st && st.tasks) || {}; WAIT[key] = (st && st.waiting) || {}; }
  const tokenRows = typeof tokensReport === 'function' ? tokensReport(range ? Math.min(90, Math.max(1, Math.ceil((Date.now()-fromT)/86400000)+1)) : d).lanes : [];
  const tokenIndex = new Map(tokenRows.flatMap(l => l.perIter.map(r => [l.n+':'+r.t, r.tokens])));
  const events = [];
  for (const l of cfg.lanes) {
    const conf = readJson(path.join(l.dir, 'config.json')) || {}; const model = conf.model || (l.vendor === 'cursor' ? 'auto' : '');
    const P = parseLog(l, range ? Number.MAX_SAFE_INTEGER : 8 * 1024 * 1024);
    for (const r of P.iters) { if (!inRange(r.t)) continue; const x = decorate(l.key, r); const { k } = itemRefs(l.key, r.item); const pk = cfg.projects?.[k] ? k : l.key;
      events.push({ tokens: tokenIndex.get(l.n+':'+r.t) ?? null, t: r.t, date: eventDay(r.t), n: l.n, key: pk, project: (cfg.projects?.[pk]?.name) || l.project, lane: l.lane, vendor: l.vendor, model, type: r.type, item: r.item, ru: x.ru, title: x.title, text: r.text, dur: r.dur, exit: r.exit, raw: r.raw }); }
  }
  const projectList = Object.entries(cfg.projects || {}).map(([key, pr]) => ({ key, name: pr.name || key }));
  events.push(...mainMergeEvents(projectList, { fromT: Math.max(fromT, 0), toT, inRange, eventDay }));
  const journal = readJournal(fromT).filter(j => inRange(new Date(j.at).getTime()));
  for (const j of journal) { const t = new Date(j.at).getTime(); events.push({ t, date: eventDay(t), n: null, key: 'owner', project: 'Алекс', lane: '', vendor: '', model: '', type: 'OWNER', item: '', ru: '', title: '', text: j.text, dur: null, exit: null, raw: j.text }); }
  events.sort((a, b) => b.t - a.t);
  const daysList = []; for (let i = 0; i < (range ? range.span : d); i++) { const x = range ? new Date(range.start + 'T12:00:00Z') : new Date(from); if (range) { x.setUTCDate(x.getUTCDate() + i); daysList.push(x.toISOString().slice(0, 10)); } else { x.setDate(from.getDate() + i); daysList.push(x.toLocaleDateString('sv-SE')); } }
  return { from: range ? range.start + 'T00:00:00.000Z' : from.toISOString(), ...(range ? { range: { from: range.start, to: range.end, timeZone: range.timeZone } } : {}), days: daysList, events, journal };
}
const USEFUL = new Set([...USEFUL_TYPES, 'OWNER']);
function archiveText(opts, html, H = history(opts.days, opts)) {
  let ev = H.events.filter((e) => (!opts.project || opts.project === 'all' || e.key === opts.project || e.key === 'owner') && (H.range || !opts.day || e.date === opts.day));
  const dates = [...new Set(ev.map((e) => e.date))].sort(); const fmt = (x) => x.split('-').reverse().join('.');
  const per = H.range ? H.range.from === H.range.to ? fmt(H.range.from) : `${fmt(H.range.from)} — ${fmt(H.range.to)}` : opts.day ? fmt(opts.day) : dates.length > 1 ? `${fmt(dates[0])} — ${fmt(dates[dates.length - 1])}` : fmt(dates[0] || new Date().toLocaleDateString('sv-SE'));
  const B = html ? (x) => `<b>${x}</b>` : (x) => x; const L = [B(`Отчёт по проектам · ${per}`), ''];
  for (const [key, pr] of Object.entries(cfg.projects || {})) {
    if (opts.project && opts.project !== 'all' && opts.project !== key) continue; const a = ev.filter((e) => e.key === key); if (!a.length) continue;
    const rel = a.filter((e) => e.type === 'RELEASE'); const items = [...new Set(rel.map((e) => e.ru || e.title || e.item).filter(Boolean))];
    L.push(`${B(pr.name || key)} — выпусков ${rel.length}, ревью ${a.filter((e) => e.type === 'REVIEW').length}, кода ${a.filter((e) => ['IMPLEMENT', 'FIX', 'REBASE'].includes(e.type)).length}, планов и решений ${a.filter((e) => ['PLAN', 'DECIDE'].includes(e.type)).length}`);
    if (items.length) L.push('  Сделано: ' + items.slice(0, 8).join('; ') + (items.length > 8 ? ` и ещё ${items.length - 8}` : ''));
  }
  const own = ev.filter((e) => e.type === 'OWNER'); if (own.length) { L.push('', B(`Записи Алекса (${own.length})`)); own.slice(0, 10).forEach((e) => L.push(`  ${new Date(e.t).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} — ${e.text}`)); }
  L.push('', `Итого: ${ev.filter((e) => USEFUL.has(e.type)).length} полезных действий, ${ev.filter((e) => e.type === 'RELEASE').length} выпусков; нейросети: Cursor, Codex, Claude.`);
  return L.join('\n');
}
function archiveMd(opts) {
  const H = history(opts.days, opts); const ev = H.events.filter((e) => (!opts.project || opts.project === 'all' || e.key === opts.project || e.key === 'owner') && (H.range || !opts.day || e.date === opts.day) && e.type !== 'IDLE' && e.type !== 'NONE');
  const summary = archiveText(opts, false, H).split('\n');
  const md = ['# ' + summary[0], '', summary.slice(2).join('\n'), '', '## Хроника', '', '| Дата | Время | Проект · цикл | Нейросеть · модель | Действие | Задача | Что именно |', '|---|---|---|---|---|---|---|'];
  const TLs = Object.fromEntries(Object.entries(TYPES).map(([k, v]) => [k, v[0]])); TLs.OWNER = 'Алекс';
  for (const e of ev) md.push(`| ${e.date.split('-').reverse().join('.')} | ${new Date(e.t).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })} | ${e.project}${e.lane ? ' · ' + e.lane : ''} | ${e.vendor ? e.vendor + (e.model ? ' · ' + e.model : '') : '—'} | ${TLs[e.type] || e.type} | ${e.item || ''} | ${(e.ru || e.title || e.text || '').replace(/\|/g, '/')} |`);
  return md.join('\n') + '\n';
}
function saveArchive(opts) {
  const period = opts.from !== undefined || opts.to !== undefined ? normalizeReportPeriod({ from: opts.from, to: opts.to, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }) : null;
  const dir = path.join(LOGS, '_reports-archive'); fs.mkdirSync(dir, { recursive: true });
  const f = path.join(dir, `${new Date().toLocaleDateString('sv-SE')}_${opts.project && opts.project !== 'all' ? opts.project + '_' : ''}${period ? period.start + '--' + period.end : opts.day ? opts.day : (opts.days || 7) + 'd'}.md`);
  fs.writeFileSync(f, archiveMd(opts), 'utf8'); return f;
}

// ---------- Telegram: local credentials, verified channel, daily project report ----------
const TGDIR = cfg.telegramDir ? env(cfg.telegramDir) : path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), '.local', 'share'), 'luna-loops');
const TGFILE = path.join(TGDIR, 'telegram.json'); const TGSTATE = path.join(TGDIR, 'telegram-state.json');
function tgProjects() {
  const projects = new Map(Object.entries(cfg.projects || {}).map(([key, pr]) => [key, { key, name: pr.name || key }]));
  for (const lane of cfg.lanes || []) if (lane.key && !projects.has(lane.key)) projects.set(lane.key, { key: lane.key, name: lane.project || lane.key });
  return [...projects.values()];
}
const telegram = createTelegramSettings({ file: TGFILE, stateFile: TGSTATE, getProjects: tgProjects, getEvents: (options = {}) => history(Math.min(90, Math.max(4, (Number(options.days) || 2) + 2)), options).events, getPdfReport: createPdfReport, log: slog });
const TGBOTSTATE = path.join(TGDIR, 'telegram-bot-state.json');
function telegramWaitingSummary() {
  const decisions = (cfg.projects ? Object.keys(cfg.projects) : []).flatMap((key) => {
    const pr = cfg.projects[key];
    const st = readJson(pr.statusFile) || {};
    return ((st.decisions) || []).map((d) => ({ key, id: d.id, answered: answeredDecision(key, d) }));
  });
  const waiting = decisions.filter((d) => d.id && !d.answered);
  return waiting.length
    ? `Ждёт ответа: ${waiting.length}. Примеры: ${waiting.slice(0, 3).map((d) => `${d.key} · ${d.id}`).join('; ')}`
    : 'Нет открытых решений, ждущих ответа владельца.';
}
const telegramBot = createTelegramBotInbound({
  stateFile: TGBOTSTATE,
  getRuntime: () => telegram.runtimeConfig(),
  log: slog,
  handlers: {
    status: () => telegramWaitingSummary(),
    answer: (body) => answerDecision(body),
    stop: ({ lane }) => (control({ action: 'stop', lane })[0] || 'нет цикла'),
    start: ({ lane }) => (control({ action: 'start', lane })[0] || 'нет цикла'),
  },
});
function tgStatus() {
  const base = telegram.publicStatus();
  const runtime = telegram.runtimeConfig();
  base.bot = telegramBot.publicStatus(runtime);
  if (runtime.botControlEnabled && runtime.verified && runtime.token && runtime.ownerUserId) base.bot.pollingReady = true;
  return base;
}
function tgOpen() {
  fs.mkdirSync(TGDIR, { recursive: true });
  const ex = path.join(TGDIR, 'telegram.example.json');
  if (!fs.existsSync(ex)) fs.writeFileSync(ex, JSON.stringify({ token: '', chatId: '', daily: '06:00', timeZone: 'Asia/Bangkok', enabled: false, projectMode: 'all', projects: [], language: 'ru', ownerUserId: '', botControlEnabled: false }, null, 2), { mode: 0o600 });
  if (!fs.existsSync(TGFILE)) { const saved = telegram.configure({ enabled: false }); if (!saved.ok) throw new Error(saved.message); }
  if (IS_WIN) spawn('explorer.exe', [`/select,"${TGFILE}"`], { windowsVerbatimArguments: true, detached: true, stdio: 'ignore' }).unref();
  return 'Настройки доступны в разделе Telegram; токен хранится только на этом компьютере.';
}
async function tgSend(text) { return telegram.send(text, { html: true }); }
const escHtml = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
function tgReport(opts) { const lines = archiveText(opts, false).split('\n'); return lines.map((x, i) => { if (i === 0) return `<b>${escHtml(x)}</b>`; const m = x.match(/^(\S[^—]*?) — (.*)$/); if (m && !x.startsWith(' ')) return `<b>${escHtml(m[1])}</b> — ${escHtml(m[2])}`; const j = x.match(/^Записи Алекса \(\d+\)$/); return j ? `<b>${escHtml(x)}</b>` : escHtml(x); }).join('\n'); }
setInterval(() => void telegram.tick(), 60_000).unref();
setTimeout(() => void telegram.tick(), 2_000).unref();
setInterval(() => void telegramBot.tick(), 8_000).unref();

// ---------- токены: где и сколько съедено ----------
// Источники (честные, без оценок): Codex — строка «tokens used» в конце журнала итерации; Claude — JSONL-журналы Claude Code
// (%USERPROFILE%\.claude\projects\<папка>\*.jsonl, поле usage у ответов модели), привязка к циклу по cwd + модели + окну итерации;
// Cursor — в текстовом режиме токены не отдаёт → «нет данных».
const CLAUDE_DIR = env(cfg.claudeProjectsDir || path.join(os.homedir(), '.claude', 'projects'));
const codexTokCache = new Map(); // file -> { size, tokens }
function codexIterTokens(file) {
  try {
    const st = fs.statSync(file); const c = codexTokCache.get(file); if (c && c.size === st.size) return c.tokens;
    const t = tail(file, 4096).lines.join('\n'); const m = t.match(/tokens used\s*\n\s*([^\n]+)/i); const tokens = m ? Number(String(m[1]).replace(/\D/g, '')) || null : null;
    if (st.size > 0 && (tokens != null || st.mtimeMs < Date.now() - 3600000)) codexTokCache.set(file, { size: st.size, tokens }); return tokens;
  } catch { return null; }
}
function iterLogFiles(l, date) { // "iteration-HHMMSS-NNN.log" → { k, t, file }
  try { const dd = path.join(l.dir, 'logs', date); return fs.readdirSync(dd).map((x) => { const m = x.match(/^iteration-(\d{2})(\d{2})(\d{2})-(\d+)\.log$/); return m ? { k: +m[4], t: new Date(`${date}T${m[1]}:${m[2]}:${m[3]}`).getTime(), file: path.join(dd, x) } : null; }).filter(Boolean); } catch { return []; }
}
const claudeCache = new Map(); // file -> { size, offset, rest, sess: {sessionId, cwd, start, end, models:{}, in, out, cr, cw, n} }
function claudeScan(fromT) {
  if (!fs.existsSync(CLAUDE_DIR)) return [];
  const out = [];
  let dirs = []; try { dirs = fs.readdirSync(CLAUDE_DIR); } catch { return []; }
  for (const d of dirs) {
    const pd = path.join(CLAUDE_DIR, d); let files = []; try { files = fs.readdirSync(pd).filter((f) => f.endsWith('.jsonl')); } catch { continue; }
    for (const f of files) {
      const fp = path.join(pd, f); let st; try { st = fs.statSync(fp); } catch { continue; }
      if (st.mtimeMs < fromT - 86400000) continue;
      let c = claudeCache.get(fp); if (!c) { c = { size: 0, offset: 0, rest: '', sess: { file: fp, sessionId: f.replace('.jsonl', ''), cwd: '', start: 0, end: 0, models: {}, in: 0, out: 0, cr: 0, cw: 0, n: 0 } }; claudeCache.set(fp, c); }
      if (st.size > c.offset) {
        try {
          const fd = fs.openSync(fp, 'r'); const len = Math.min(st.size - c.offset, 64 * 1024 * 1024); const buf = Buffer.alloc(len); fs.readSync(fd, buf, 0, len, c.offset); fs.closeSync(fd);
          const text = c.rest + buf.toString('utf8'); const lines = text.split('\n'); c.rest = lines.pop() || ''; c.offset += len;
          for (const ln of lines) {
            if (!ln.includes('"usage"') && !ln.includes('"cwd"')) continue; let j; try { j = JSON.parse(ln); } catch { continue; }
            const S = c.sess; if (j.cwd && !S.cwd) S.cwd = String(j.cwd); const ts = j.timestamp ? Date.parse(j.timestamp) : 0;
            if (ts) { if (!S.start || ts < S.start) S.start = ts; if (ts > S.end) S.end = ts; }
            const u = j.message && j.message.usage; if (u && j.type === 'assistant') { S.in += u.input_tokens || 0; S.out += u.output_tokens || 0; S.cr += u.cache_read_input_tokens || 0; S.cw += u.cache_creation_input_tokens || 0; S.n++; const mdl = String(j.message.model || ''); if (mdl) S.models[mdl] = (S.models[mdl] || 0) + 1; }
          }
        } catch {}
        c.size = st.size;
      }
      if (c.sess.n && c.sess.end >= fromT) out.push(c.sess);
    }
  }
  return out;
}
const tokTotal = (S) => S.in + S.out + S.cr + S.cw;
function modelKey(m) { m = String(m || '').toLowerCase(); return m.includes('opus') ? 'opus' : m.includes('sonnet') ? 'sonnet' : m.includes('haiku') ? 'haiku' : m; }
function tokensReport(days) {
  const d = Math.max(1, Math.min(90, Number(days) || 7)); const from = new Date(); from.setHours(0, 0, 0, 0); from.setDate(from.getDate() - (d - 1)); const fromT = from.getTime();
  const daysList = []; for (let i = 0; i < d; i++) { const x = new Date(from); x.setDate(from.getDate() + i); daysList.push(x.toLocaleDateString('sv-SE')); }
  const lanes = []; const sessions = claudeScan(fromT); const used = new Set();
  for (const l of cfg.lanes) {
    const conf = readJson(path.join(l.dir, 'config.json')) || {}; const P = parseLog(l, 8 * 1024 * 1024);
    const iters = P.iters.filter((r) => r.t >= fromT); const byDay = {}; const perIter = [];
    const add = (date, t, extra) => { const b = byDay[date] || (byDay[date] = { total: 0, in: 0, out: 0, cr: 0, cw: 0, iters: 0, known: 0 }); b.iters++; if (t != null) { b.known++; b.total += t; if (extra) { b.in += extra.in; b.out += extra.out; b.cr += extra.cr; b.cw += extra.cw; } } };
    let source = null;
    if (l.vendor === 'codex') {
      source = 'codex-log'; const byDate = {};
      for (const r of iters) { const date = new Date(r.t).toLocaleDateString('sv-SE'); const files = byDate[date] || (byDate[date] = iterLogFiles(l, date)); const start = r.start || r.t;
        let best = null; for (const f of files) { if (f.k !== r.k) continue; const dt = Math.abs(f.t - start); if (!best || dt < best.dt) best = { ...f, dt }; }
        const tok = best && best.dt < 20 * 60000 ? codexIterTokens(best.file) : null; add(date, tok); perIter.push({ k: r.k, t: r.t, tokens: tok }); }
    } else if (l.vendor === 'claude') {
      source = 'claude-jsonl'; const wd = String(conf.workdir || '').toLowerCase().replace(/[\\/]+$/, ''); const mk = modelKey(conf.model);
      for (const r of iters) { const start = (r.start || r.t) - 2 * 60000, end = r.t + 60000; let sum = null, ex = { in: 0, out: 0, cr: 0, cw: 0 };
        for (const S of sessions) { if (used.has(S.file)) continue; const scwd = S.cwd.toLowerCase().replace(/[\\/]+$/, ''); if (wd && scwd !== wd) continue; const sm = Object.keys(S.models).map(modelKey); if (mk && sm.length && !sm.includes(mk)) continue; if (S.start < start || S.start > end) continue;
          used.add(S.file); sum = (sum || 0) + tokTotal(S); ex.in += S.in; ex.out += S.out; ex.cr += S.cr; ex.cw += S.cw; }
        add(new Date(r.t).toLocaleDateString('sv-SE'), sum, sum != null ? ex : null); perIter.push({ k: r.k, t: r.t, tokens: sum }); }
    } else { for (const r of iters) add(new Date(r.t).toLocaleDateString('sv-SE'), null); }
    lanes.push({ n: l.n, key: l.key, project: l.project, lane: l.lane, vendor: l.vendor, model: conf.model || (l.vendor === 'cursor' ? 'auto' : ''), source, byDay, perIter });
  }
  // сессии Claude Code вне циклов (ручная работа владельца и других инструментов)
  const manual = {}; for (const S of sessions) { if (used.has(S.file)) continue; const date = new Date(S.start).toLocaleDateString('sv-SE'); const key = S.cwd || '?'; const m = manual[key] || (manual[key] = {}); const b = m[date] || (m[date] = { total: 0, sessions: 0, models: {} }); b.total += tokTotal(S); b.sessions++; for (const k of Object.keys(S.models)) b.models[modelKey(k)] = (b.models[modelKey(k)] || 0) + S.models[k]; }
  return { days: daysList, lanes, manual, sources: { codex: 'строка «tokens used» в журнале итерации', claude: fs.existsSync(CLAUDE_DIR) ? `JSONL Claude Code: ${CLAUDE_DIR}` : `папка Claude Code не найдена: ${CLAUDE_DIR}`, cursor: 'Cursor в текстовом режиме токены не отдаёт — нет данных' } };
}
let TOK_TODAY = { at: 0, byLane: {} };
function tokensToday() { if (Date.now() - TOK_TODAY.at < 120000) return TOK_TODAY.byLane; const r = tokensReport(1); const d = r.days[0]; const byLane = {}; for (const l of r.lanes) { const b = l.byDay[d]; byLane[l.n] = b && b.known ? { total: b.total, known: b.known, iters: b.iters } : null; } TOK_TODAY = { at: Date.now(), byLane }; return byLane; }

// ---------- отчёт за день (для анализа; автосохранение в 23:50 в logsDir\_reports-daily) ----------
function dayReport() {
  const S = status(); const now = Date.now(); const day = new Date(now).toLocaleDateString('ru-RU');
  const dayStart = new Date(now); dayStart.setHours(0, 0, 0, 0);
  const fromT = dayStart.getTime(), toT = now;
  const inRange = (t) => Number.isFinite(t) && t >= fromT && t <= toT;
  const projects = tgProjects();
  const main = mainMergeEvents(projects, { fromT, toT, inRange, eventDay: (t) => new Date(t).toLocaleDateString('sv-SE') });
  const per = cfg.lanes.map((l) => { const P = parseLog(l, 512 * 1024); const t = P.iters.filter((r) => inRange(r.t)); return { l, t }; });
  const useful = (t) => t.filter((r) => USEFUL_TYPES.has(r.type)).length;
  const pct = (a, b) => (b ? Math.round((100 * a) / b) + '%' : '—');
  const all = per.flatMap((x) => x.t);
  const md = [];
  md.push(`# Отчёт за день — ${day}`, '', `_Сформирован ${new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}. Итерации — техническая метрика; результат — выпуски и строки проектов._`, '');
  md.push('## Итог', '', `- Итераций: **${all.length}**, полезных: **${pct(useful(all), all.length)}**`, `- Выпусков в main: **${all.filter((r) => r.type === 'RELEASE').length + main.length}**, блоков: **${all.filter(isReportBlock).length}**, без отчёта: **${all.filter((r) => r.type === 'NONE').length}**, простоев: **${all.filter((r) => r.type === 'IDLE').length}**`, '');
  md.push('## По нейросетям', '', '| Нейросеть | Итераций | Полезных | Выпусков | Блоков |', '|---|---|---|---|---|');
  for (const v of ['cursor', 'codex', 'claude']) { const t = per.filter((x) => x.l.vendor === v).flatMap((x) => x.t); md.push(`| ${v === 'cursor' ? 'Cursor' : v === 'codex' ? 'Codex' : 'Claude'} | ${t.length} | ${pct(useful(t), t.length)} | ${t.filter((r) => r.type === 'RELEASE').length} | ${t.filter(isReportBlock).length} |`); }
  md.push('', '## Что тормозит (на момент отчёта)', '');
  (S.bottlenecks.length ? S.bottlenecks : [{ icon: '✓', text: 'ничего не тормозит' }]).forEach((b) => md.push(`- ${b.icon} ${b.text}`));
  if (S.decisions.length) { md.push('', '## Ждёт решения Алекса', ''); S.decisions.forEach((d) => md.push(`- **${d.project}**: ${d.what}${d.waitCost ? ` — пока ждём: ${d.waitCost}` : ''}`)); }
  for (const { key, name } of projects) {
    const pr = S.projects.find((p) => p.key === key); const st = pr && pr.status;
    md.push('', `## ${name}`, '');
    if (st) { if (st.goal) md.push(`- Цель: ${st.goal}`); if (st.blocker) md.push(`- Блокер: ${st.blocker}`); if (st.nextStep) md.push(`- Дальше: ${st.nextStep}`); md.push(''); }
    md.push('| Цикл | Итераций | Полезных | Выпусков | Блоков | Сейчас |', '|---|---|---|---|---|---|');
    for (const x of per.filter((y) => y.l.key === key)) { const ls = S.lanes.find((q) => q.n === x.l.n); md.push(`| ${x.l.n} · ${x.l.lane} | ${x.t.length} | ${pct(useful(x.t), x.t.length)} | ${x.t.filter((r) => r.type === 'RELEASE').length} | ${x.t.filter(isReportBlock).length} | ${ls ? (ls.state === 'working' && ls.task ? 'работает: ' + ls.task.item : ({ working: 'работает', idle: 'ждёт задач', pause: 'пауза', cap: 'лимит', stuck: 'ЗАВИС', stopped: 'остановлен', hold: 'HOLD' })[ls.state]) : ''} |`); }
    const mainReleases = main.filter((r) => r.key === key);
    // Main landings have no provider or loop iteration; keep technical totals lane-only.
    if (mainReleases.length) md.push(`| 0 · main | 0 | — | ${mainReleases.length} | 0 | — |`);
    // This detail list intentionally remains loop.log-only, as does S.releasesToday.
    const rel = S.releasesToday.filter((r) => S.lanes.find((q) => q.n === r.n)?.key === key);
    if (rel.length) { md.push('', 'Выпуски:'); rel.forEach((r) => md.push(`- ${new Date(r.t).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })} ${r.item}${r.ru ? ' — ' + r.ru : ''}`)); }
    const bl = {}; S.blockedToday.filter((r) => S.lanes.find((q) => q.n === r.n)?.key === key).forEach((r) => { bl[r.text] = (bl[r.text] || 0) + 1; });
    const top = Object.entries(bl).sort((a, b) => b[1] - a[1]).slice(0, 5); if (top.length) { md.push('', 'Частые блоки:'); top.forEach(([t, c]) => md.push(`- ×${c} ${t}`)); }
  }
  return md.join('\n') + '\n';
}
function mdToHtml(md) {
  const e = (x) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/_(.+?)_/g, '<i>$1</i>');
  const out = []; let inList = false, inTbl = false;
  for (const line of md.split('\n')) {
    if (/^\|/.test(line)) { if (/^\|---/.test(line)) continue; const cells = line.split('|').slice(1, -1).map((c) => e(c.trim())); if (!inTbl) { out.push('<table>'); inTbl = true; out.push('<tr>' + cells.map((c) => `<th>${c}</th>`).join('') + '</tr>'); } else out.push('<tr>' + cells.map((c) => `<td>${c}</td>`).join('') + '</tr>'); continue; }
    if (inTbl) { out.push('</table>'); inTbl = false; }
    if (/^- /.test(line)) { if (!inList) { out.push('<ul>'); inList = true; } out.push(`<li>${e(line.slice(2))}</li>`); continue; }
    if (inList) { out.push('</ul>'); inList = false; }
    const h = line.match(/^(#{1,3}) (.*)$/); if (h) { out.push(`<h${h[1].length}>${e(h[2])}</h${h[1].length}>`); continue; }
    if (line.trim()) out.push(`<p>${e(line)}</p>`);
  }
  if (inList) out.push('</ul>'); if (inTbl) out.push('</table>');
  return out.join('\n');
}
function saveReport() {
  const dir = path.join(LOGS, '_reports-daily'); fs.mkdirSync(dir, { recursive: true });
  const f = path.join(dir, new Date().toLocaleDateString('sv-SE') + '.md'); fs.writeFileSync(f, dayReport(), 'utf8'); return f;
}
function compactWeeklyReport() {
  return selectReportData({ events: history(7).events, projects: tgProjects(), days: 7, includeOwner: false, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone });
}
function saveCompactReport() {
  const dir = path.join(LOGS, '_reports-archive'); fs.mkdirSync(dir, { recursive: true });
  const f = path.join(dir, `${new Date().toLocaleDateString('sv-SE')}_7d-compact.md`);
  fs.writeFileSync(f, compactReportMarkdown(compactWeeklyReport()) + '\n', 'utf8'); return f;
}
setInterval(() => { const d = new Date(); if (d.getHours() === 23 && d.getMinutes() >= 50) { const f = path.join(LOGS, '_reports-daily', d.toLocaleDateString('sv-SE') + '.md'); if (!fs.existsSync(f)) { try { saveReport(); slog('daily report saved ' + f); } catch (e) { slog('report error ' + e.message); } } } }, 5 * 60000);

// ---------- HTTP ----------
const pageHtmlCache = createMonitorHtmlCache({
  indexPath: path.join(here, 'index.html'),
  build: (raw) => attachMascotThemes(audioGallery.inject(raw.replace('__TOKEN__', TOKEN))),
});
function sendJson(res, obj, code = 200) { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(obj)); }
function reportOptions(search, defaultDays = 1) {
  return { days: search.get('days') || defaultDays, project: search.get('project') || 'all', day: search.get('day') || null,
    from: search.has('from') ? search.get('from') : undefined, to: search.has('to') ? search.get('to') : undefined,
    timeZone: search.get('timeZone') || Intl.DateTimeFormat().resolvedOptions().timeZone, language: search.get('language') === 'en' ? 'en' : 'ru' };
}
function reportRequestError(res, error, language) {
  const code = ['invalid-report-range', 'invalid-timezone'].includes(error?.code) ? error.code : 'report-error';
  const message = code === 'invalid-report-range' ? language === 'en' ? 'Enter both ISO dates in order, spanning no more than 366 inclusive days.' : 'Укажи обе даты ГГГГ-ММ-ДД по порядку, не более 366 дней включительно.' : code === 'invalid-timezone' ? language === 'en' ? 'Invalid time zone.' : 'Неверный часовой пояс.' : language === 'en' ? 'Could not create the report.' : 'Не удалось сформировать отчёт.';
  return sendJson(res, { errorCode: code, message }, 400);
}
// CORS только для чтения (GET /api/status, /api/lane) — для Луны (C1). Управление (POST) никогда не открывается для других сайтов.
function cors(req, res) { applyReadOnlyCors(req, res); }

function denyUnlessTokenRoute(req, res) {
  const auth = authorizeLocalRequest(req, { token: TOKEN, port: PORT, requireToken: true });
  if (!auth.ok) {
    res.writeHead(403);
    res.end('forbidden');
    return false;
  }
  return true;
}
// ---------- сова: мозг (Gemini) и голос (ElevenLabs) — W77/W78; команды владельца архитектору — W70 ----------
// Ключи — только в %LOCALAPPDATA%\Vabes\secrets (вводит владелец в Настройках), в ответы/логи/доски не попадают.
const OWLDIR = vabesPaths.owlDir;
let licenseDeviceDfp = null;
let licenseDeviceDkt = null;
const licenseKeyDir = path.join(OWLDIR, 'license');
const licenseDeviceIdentity = createDeviceIdentity(
  process.platform === 'win32'
    ? { keyDir: licenseKeyDir, ...createWindowsDeviceIdentityDeps({ keyDir: licenseKeyDir }) }
    : { platform: process.platform },
);
void (async () => {
  try {
    const fp = await licenseDeviceIdentity.getFingerprintHash();
    const dkt = await licenseDeviceIdentity.getDeviceKeyThumbprint();
    if (fp?.ok) licenseDeviceDfp = fp.hash;
    if (dkt?.ok) licenseDeviceDkt = dkt.thumbprint;
  } catch (e) { slog('license device: ' + e.message); }
})();
const licenseObserve = createLicenseObserveRuntime({
  owlDir: OWLDIR,
  repoRoot: path.join(here, '..'),
  get deviceFingerprintHash() { return licenseDeviceDfp; },
  get deviceKeyThumbprint() { return licenseDeviceDkt; },
  appendJournal: (text) => { addJournal(text); },
  countProjects: () => {
    try {
      return (projectRegistry.status().projects || []).filter((p) => p.editable !== false).length;
    } catch { return 0; }
  },
  countAgents: () => {
    try {
      return (projectRegistry.status().projects || []).reduce((n, p) => n + (p.cycles?.length || 0), 0);
    } catch { return 0; }
  },
});
licenseObserveAction = (action, extra) => {
  try {
    licenseObserve.beforeEntitlementAction(action, owlBrain.settings(), extra);
  } catch (e) { slog('license observe: ' + e.message); }
};
const planningPassport = createPlanningPassportRuntime({
  rootDir: path.join(OWLDIR, 'conversation-passports'),
  accountId: 'local-' + crypto.createHash('sha256').update(path.resolve(OWLDIR)).digest('hex').slice(0, 24),
  projects: () => cfg.projects || {},
  token: TOKEN,
});
const cmdCache = new Map();
function ownerCommands(limit = 8) {
  const out = [];
  for (const [key, pr] of Object.entries(cfg.projects || {})) {
    const f = answersFile(key); if (!f) continue; const mt = mtimeOf(f); if (!mt) continue;
    let c = cmdCache.get(f); if (!c || c.mt !== mt) { c = { mt, list: parseCommands(readText(f) || '', key, pr.name || key) }; cmdCache.set(f, c); }
    out.push(...c.list);
  }
  return out.sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, limit);
}
function appendOwnerCommand(key, text, via) {
  const pr = cfg.projects?.[key]; if (!pr) throw new Error('нет такого проекта');
  const body = maskSecrets(clean(String(text || '')).replace(/\s+/g, ' ')).slice(0, 800); if (body.length < 2) throw new Error('пустая команда');
  const id = newCommandId(); const stamp = stampLocal(); const f = answersFile(key); fs.mkdirSync(path.dirname(f), { recursive: true });
  if (!fs.existsSync(f)) fs.writeFileSync(f, '# Ответы владельца с табло (append-only; Opus: прочитать в TRIAGE, снять решение из status.json, действовать)\n');
  fs.appendFileSync(f, `- ${stamp} · КОМАНДА ВЛАДЕЛЬЦА · ${id} · ${body}\n`);
  const q = pr.questionsFile; if (q && fs.existsSync(q)) { try { fs.appendFileSync(q, `\nOWNER COMMAND ${id} (${stamp}, через ${via || 'сову'}): ${body}\n`); } catch {} }
  slog(`owner command ${key}/${id} via ${via || 'сову'}: ${body}`);
  return { id, key, name: pr.name || key, text: body, at: stamp };
}
let vabesMcpHost = null;
// W196: registered project folders, for the «Папка проектов» suggestion and «Все проекты».
function chatProjectFolders() {
  const projects = cfg.projects || {};
  return Object.keys(projects).map((key) => {
    try {
      const r = resolveChatProjectDir(key, projects);
      return r.ok ? { key, folder: r.pr.folder || path.dirname(r.dispatchDir) } : null;
    } catch { return null; }
  }).filter(Boolean);
}
const chatWorkspaceSettings = () => (owlBrain ? owlBrain.settings().workspace : null);
const chatExternalOpen = createChatExternalOpenRegistry();
const claudeChatBridge = createClaudeChatSessionBridge(OWLDIR, fs, { externalOpen: chatExternalOpen });
const REPO_ROOT = path.resolve(here, '..');
owlBrain = createOwlBrain({
  dir: OWLDIR,
  externalOpen: chatExternalOpen,
  claudeChatBridge,
  projectFolders: chatProjectFolders,
  getStatus: () => status(),
  beforeEntitlementAction: (action, settings, extra) => {
    licenseObserve.beforeEntitlementAction(action, settings ?? owlBrain.settings(), extra);
  },
  projects: () => Object.entries(cfg.projects || {}).map(([key, p]) => ({
    key,
    name: p.name || key,
    icon: typeof p.icon === 'string' ? p.icon : null,
    planningHero: typeof p.planningHero === 'string' ? p.planningHero : typeof p.architectHero === 'string' ? p.architectHero : '',
    systemPrompt: typeof p.systemPrompt === 'string' ? p.systemPrompt : '',
  })),
  forward: appendOwnerCommand,
  readCommands: ownerCommands,
  log: slog,
  getMcpHost: () => vabesMcpHost,
  mcpSnapshot: () => (vabesMcpHost ? vabesMcpHost.list() : null),
  loadPlanningPassport: (identity, options) => planningPassport.handoff(identity, options),
  runCycleControl: (payload) => control(payload),
  logOwnerCycleAction: (key, text) => appendOwnerLog(key, text),
});
if (VABES_MCP_STACK_ALLOWED) {
  licenseObserveAction('mcp.host');
  vabesMcpHost = createVabesMcpStack({
    owlDir: OWLDIR,
    licenseActive: licenseActiveEffective,
    mcpSettings: () => owlBrain.settings().mcp,
    log: (message, fields) => slog(`mcp ${message}${fields ? ' ' + JSON.stringify(fields) : ''}`),
  });
}
function owlStatusSafe() { try { const raw = owlBrain ? owlBrain.publicStatus() : null; return enrichMonitorOwlStatus(raw); } catch (e) { slog('owl status error ' + e.message); return null; } }
function mcpStatusSafe() {
  if (!VABES_MCP_STACK_ALLOWED || !vabesMcpHost) return { feature: false, runtime: false };
  try {
    const s = owlBrain?.settings?.().mcp;
    return {
      feature: true,
      runtime: true,
      primaryConnector: s?.primaryConnector !== false,
      ...vabesMcpHost.list(),
    };
  } catch (e) {
    slog('mcp status error ' + e.message);
    return { feature: true, runtime: true, enabled: false, servers: [] };
  }
}
function owlRoute(req, res) {
  if (!denyUnlessTokenRoute(req, res)) return;
  // AUDIT-1111 hotfix (A-17): the limit was 64 KB and the refusal was plain text sent while the page was still uploading,
  // so a long chat (message + history, 2 bytes per Cyrillic character) surfaced as «Нет связи с табло».
  // Now: 512 KB, the body is drained, and the refusal is JSON the page can show.
  const OWL_BODY_LIMIT = 512 * 1024; const OWL_BODY_HARD_STOP = 8 * 1024 * 1024;
  const chunks = []; let size = 0; let tooBig = false;
  req.on('data', (c) => { size += c.length; if (size > OWL_BODY_LIMIT) { tooBig = true; chunks.length = 0; if (size > OWL_BODY_HARD_STOP) req.destroy(); } else chunks.push(c); });
  req.on('end', async () => {
    if (tooBig) return sendJson(res, { ok: false, error: 'too-large', limitBytes: OWL_BODY_LIMIT, gotBytes: size, message: `Сообщение слишком большое: ${Math.ceil(size / 1024)} КБ при пределе ${OWL_BODY_LIMIT / 1024} КБ. Сократи текст или сожми сессию. / The message is too large: ${Math.ceil(size / 1024)} KB, limit ${OWL_BODY_LIMIT / 1024} KB.` }, 413);
    let body; try { body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); } catch { res.writeHead(400); return res.end('bad json'); }
    monitorInFlightWork++;
    try {
      const out = await owlBrain.handle(body);
      if (out.type === 'audio') { res.writeHead(200, { 'content-type': out.contentType || 'audio/mpeg', 'cache-control': 'no-store', 'x-owl-cache': out.cached ? '1' : '0' }); return res.end(out.buffer); }
      return sendJson(res, out.data, out.code || 200);
    } catch (e) { slog('owl route error ' + (e && e.message)); try { sendJson(res, { ok: false, error: 'internal', message: maskSecrets(String(e && e.message || e)) }, 500); } catch {} }
    finally { monitorInFlightWork = Math.max(0, monitorInFlightWork - 1); restartGate.tick(); }
  });
}

function terminalLaneActive(lane) {
  return laneRunning(lane) || laneProcs(lane).length > 0;
}

function terminalLaneStarting(id) {
  return (launchingLanes.get(id)?.until || 0) > Date.now() || pendingRestart.has(id);
}

function terminalLaneLaunchInputs(lane) {
  const launcher = lane.managed ? null : launcherOf(lane);
  const script = terminalCycleScript(lane, launcher, fs.existsSync);
  return { launcher, script, once: terminalCycleSupportsOnce(lane, script, readText) };
}

async function terminalAttachedLaneRunning(lane) {
  const pid = await fs.promises.readFile(path.join(lane.dir, 'loop.pid'), 'utf8')
    .then(text => Number(text.trim()), () => 0);
  return (Number.isSafeInteger(pid) && pid > 0 && alive(pid)) || laneProcs(lane).length > 0;
}

function restoreTerminalStop(file, stop) {
  if (!stop) return;
  try { fs.writeFileSync(file, stop, { flag: 'wx' }); } catch {}
}

const terminalCycles = {
  list(project) {
    return cfg.lanes.filter(lane => lane.key === project).map(lane => {
      const active = terminalLaneActive(lane);
      const loopPath = path.join(lane.dir, 'logs', 'loop.log');
      const stop = readText(path.join(lane.dir, 'STOP'));
      const blocked = /HOLD|AUTO-STOP/i.test(stop || '') ? 'cycle-hold'
        : !active && terminalLaneStarting(lane.n) ? 'cycle-starting' : null;
      return {
        id: lane.n, name: lane.lane, once: terminalLaneLaunchInputs(lane).once, active, blocked,
        runKey: active ? String(mtimeOf(loopPath)) : null,
      };
    });
  },
  async open(project, id, mode) {
    const matches = row => row.key === project && row.n === id;
    const lane = cfg.lanes.find(matches);
    if (!lane) return { ok: false, status: 404, error: 'cycle-unknown' };
    if (mode === 'attach') {
      if (!terminalLaneActive(lane)) return { ok: false, status: 409, error: 'cycle-not-active' };
      const feed = await createCycleFeed(lane.dir, { attach: true, mask: maskSecrets });
      let observed = true, goneSince = 0;
      return {
        ok: true, name: lane.lane,
        message: 'Подключено к выводу цикла · ' + lane.lane + '\r\n',
        async read(options) { return feed.read(options); },
        async running() {
          if (await terminalAttachedLaneRunning(lane)) { observed = true; goneSince = 0; return true; }
          if (observed) { goneSince ||= Date.now(); return Date.now() - goneSince < 1000; }
          return false;
        },
        exitCode() { return null; },
      };
    }
    const once = mode === 'once';
    const inputs = terminalLaneLaunchInputs(lane);
    if (once && !inputs.once) return { ok: false, error: 'cycle-once-unsupported' };
    const attach = terminalLaneActive(lane);
    if (once && attach) return { ok: false, error: 'cycle-active' };
    if (!attach && terminalLaneStarting(id)) return { ok: false, error: 'cycle-starting' };
    if (!attach && !lane.managed && !inputs.script && !inputs.launcher) return { ok: false, error: 'cycle-no-launcher' };

    const stopPath = path.join(lane.dir, 'STOP');
    const initialStop = attach ? null : readText(stopPath);
    if (/HOLD|AUTO-STOP/i.test(initialStop || '')) return { ok: false, error: 'cycle-hold' };
    const loopPath = path.join(lane.dir, 'logs', 'loop.log');
    const startedAfter = mtimeOf(loopPath);
    const preparation = attach ? null : {};
    if (preparation) terminalStartPreparations.set(id, preparation);
    let feed;
    try {
      feed = await createCycleFeed(lane.dir, { attach, mask: maskSecrets });
      if (preparation && terminalStartPreparations.get(id) !== preparation) {
        return { ok: false, error: 'cycle-start-cancelled' };
      }
    } finally {
      if (preparation && terminalStartPreparations.get(id) === preparation) terminalStartPreparations.delete(id);
    }
    const current = cfg.lanes.find(matches);
    if (!current || current.dir !== lane.dir || current.launcher !== lane.launcher ||
        current.managed !== lane.managed || current.imported !== lane.imported) {
      return { ok: false, status: 404, error: 'cycle-unknown' };
    }

    let child, direct, done = false, failed = false, readProcess = () => '';
    let observed = attach, goneSince = 0;
    const deadline = Date.now() + 20_000;
    if (!attach) {
      // The log baseline is async. Recheck all launch gates before changing STOP.
      if (terminalLaneActive(lane)) return { ok: false, error: once ? 'cycle-active' : 'cycle-starting' };
      if (terminalLaneStarting(id)) return { ok: false, error: 'cycle-starting' };
      const stop = readText(stopPath);
      if (/HOLD|AUTO-STOP/i.test(stop || '')) return { ok: false, error: 'cycle-hold' };
      if (stop !== initialStop) return { ok: false, error: 'cycle-start-cancelled' };
      if (laneProviderLimit(lane, Date.now(), parseLog(lane))) return { ok: false, error: 'cycle-limit' };
      try {
        startLane(lane, { once, terminal: inputs, onLaunch: (process, plan) => {
          child = process;
          direct = plan.direct;
          readProcess = captureCycleProcessOutput(child, { mask: maskSecrets, skipLoggedStdout: direct && !lane.managed && !lane.imported });
          child.once('error', () => {
            failed = true;
            restoreTerminalStop(stopPath, stop);
          });
          child.once('close', (code, signal) => {
            done = true;
            if (code !== 0 || signal) {
              failed = true;
              if (mtimeOf(loopPath) === startedAfter) restoreTerminalStop(stopPath, stop);
            }
          });
        } });
      } catch {
        restoreTerminalStop(stopPath, stop);
        return { ok: false, error: 'cycle-launch-failed' };
      }
      if (!child) {
        restoreTerminalStop(stopPath, stop);
        return { ok: false, error: 'cycle-launch-failed' };
      }
    }
    return {
      ok: true, name: lane.lane,
      message: (attach ? 'Подключено к выводу цикла' : once ? 'Запрошена одна итерация' : 'Запрошен запуск цикла') + ' · ' + lane.lane + '\r\n',
      async read(options) {
        const logs = await feed.read(options);
        return readProcess() + logs;
      },
      async running() {
        if (failed) return false;
        if (direct) return !done;
        if (await terminalAttachedLaneRunning(lane)) { observed = true; goneSince = 0; return true; }
        if (observed) { goneSince ||= Date.now(); return Date.now() - goneSince < 1000; }
        if (done && mtimeOf(loopPath) !== startedAfter) return false;
        return Date.now() < deadline;
      },
      exitCode() {
        if (failed || (!observed && mtimeOf(loopPath) === startedAfter)) return child?.exitCode || 1;
        return child?.exitCode ?? null;
      },
    };
  },
};

const chatTerminal = createChatTerminal({
  token: TOKEN, projects: () => cfg.projects || {}, cycles: terminalCycles, workspace: chatWorkspaceSettings, appRoot: here,
  onSessionClose: (session) => {
    if (session.externalOpenKey) chatExternalOpen.releaseTerminal(session.id);
  },
});
const localSttApi = createLocalSttApi({
  token: TOKEN,
  pythonPath: voiceLocalConfig.stt?.python,
  modelPaths: { ru: voiceLocalConfig.stt?.modelRu, en: voiceLocalConfig.stt?.modelEn },
});
process.once('exit', () => localSttApi.close());
const accountLicense = buildMonitorAccountLicense({
  webmoonBaseUrl: owlBrain.settings().license?.webmoonBaseUrl,
  deviceIdentity: licenseDeviceIdentity,
  licenseObserve,
  owlDir: OWLDIR,
  repoRoot: path.join(here, '..'),
  getDeviceFingerprintHash: () => licenseDeviceDfp,
  getDeviceKeyThumbprint: () => licenseDeviceDkt,
});
const accountRuntime = await createMonitorAccountRuntime({
  dataDir: path.join(OWLDIR, 'account'),
  baseURL: `http://127.0.0.1:${PORT}`,
  log: slog,
  license: accountLicense,
  localPassword: owlBrain.settings().account?.localPassword === true,
});
const chatImageRuntime = createMonitorChatImageRuntime({ token: TOKEN, projects: () => cfg.projects || {}, settings: () => owlBrain.settings(), appDir: here, port: PORT });
chatImageRuntime.start();
const server = http.createServer((req, res) => {
  try {
    if (!hostAllowed(req, PORT)) {
      res.writeHead(403);
      return res.end('forbidden');
    }
    const pathname = req.url?.split('?')[0];
    if (CHAT_IMAGE_PATHS.has(pathname)) {
      return void chatImageRuntime.handle(req, res).catch(() => {
        if (!res.headersSent) sendJson(res, { ok: false, error: 'image-integration-unavailable' }, 503);
      });
    }
    if (pathname === '/account' || pathname?.startsWith('/account/')
      || pathname?.startsWith('/api/account/') || pathname?.startsWith('/api/auth/')) {
      return void accountRuntime.handle(req, res).then(found => {
        if (!found && !res.headersSent) { res.writeHead(404); res.end(); }
      }).catch(() => {
        if (!res.headersSent) sendJson(res, { error: 'account-unavailable' }, 503);
      });
    }
    if (pathname === '/api/chat-files') {
      return void handleChatFiles(req, res, { token: TOKEN, projects: cfg.projects || {}, workspace: chatWorkspaceSettings }).catch(() => {
        if (!res.headersSent) sendJson(res, { ok: false, error: 'file-error' }, 500);
      });
    }
    if (req.method === 'GET' && (pathname === '/annotate-bridge.js' || pathname === '/chat-workspace/browser.js')) {
      if (annotateStatic.respond(pathname, res)) return;
    }
    if (req.method === 'GET' && pathname === '/chat-workspace/files.js') {
      res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
      return res.end(fs.readFileSync(path.join(here, 'chats-files-ui.js')));
    }
    if (req.method === 'GET' && (pathname === '/chats-conv-client.js' || pathname === '/chats-conv-page.js')) {
      const file = pathname === '/chats-conv-client.js' ? 'chats-conv-client.js' : 'chats-conv-page.js';
      res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
      return res.end(fs.readFileSync(path.join(here, file)));
    }
    if (pathname === '/api/chat-terminal') {
      return void chatTerminal.handle(req, res).catch(() => {
        if (!res.headersSent) sendJson(res, { ok: false, error: 'terminal-failed' }, 500);
      });
    }
    if (req.url?.split('?')[0] === '/api/chat/external-open') {
      return void handleChatExternalOpenApi(req, res, {
        token: TOKEN,
        port: PORT,
        projects: cfg.projects || {},
        owlDir: OWLDIR,
        repoRoot: REPO_ROOT,
        settings: () => owlBrain.settings(),
        bridge: claudeChatBridge,
        externalOpen: chatExternalOpen,
        terminal: chatTerminal,
      }).catch(() => {
        if (!res.headersSent) sendJson(res, { ok: false, error: 'external-open-failed' }, 500);
      });
    }
    if (pathname === '/api/voice-local-stt') {
      return void localSttApi.handle(req, res).catch(() => {
        if (!res.headersSent) sendJson(res, { ok: false, error: 'local-stt-failed' }, 500);
      });
    }
    if (req.method === 'GET' && pathname?.startsWith('/chat-terminal/')) {
      const asset = pathname === '/chat-terminal/ui.js'
        ? { type: 'text/javascript', data: fs.readFileSync(path.join(here, 'chats-terminal-ui.js')) }
        : chatTerminalAsset(pathname);
      if (!asset) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'content-type': asset.type + '; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
      return res.end(asset.data);
    }
    if (pathname === '/api/planning-chat-state') {
      return void handlePlanningChatState(req, res, { token: TOKEN, projects: cfg.projects || {}, port: PORT }).catch((error) => {
        slog('planning chat state error ' + (error && error.message));
        try { if (!res.headersSent) sendJson(res, { ok: false, error: 'backup-failed' }, 500); } catch {}
      });
    }
    if (pathname === '/api/planning-passport') {
      return void planningPassport.handle(req, res).catch((error) => {
        slog('planning passport error ' + (error && error.message));
        try { if (!res.headersSent) sendJson(res, { ok: false, error: 'passport-unavailable' }, 503); } catch {}
      });
    }
    if (req.url?.split('?')[0] === '/api/power-policy') {
      return void handleMonitorPowerPolicyApi(req, res, { token: TOKEN, controller: powerPolicy, port: PORT }).catch((error) => {
        slog('power policy api error ' + (error && error.message));
        try { if (!res.headersSent) sendJson(res, { ok: false, error: 'power-policy-unavailable' }, 503); } catch {}
      });
    }
    if (pathname?.startsWith('/api/project-cleanup/')) {
      let registryData = { projects: [], cycles: [] };
      try {
        registryData = JSON.parse(fs.readFileSync(process.env.VABES_PROJECTS_FILE || path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), '.local', 'share'), 'Vabes', 'projects.json'), 'utf8').replace(/^\uFEFF/, ''));
      } catch { /* empty registry */ }
      const projects = Object.fromEntries((registryData.projects || []).map((p) => [p.key, p]));
      return void handleMonitorProjectCleanupApi(req, res, {
        token: TOKEN,
        port: PORT,
        cleanup: projectCleanup,
        projects: { ...(cfg.projects || {}), ...projects },
        cycles: registryData.cycles || [],
      }).catch((error) => {
        slog('project cleanup api error ' + (error && error.message));
        try { if (!res.headersSent) sendJson(res, { ok: false, error: 'project-cleanup-failed' }, 503); } catch {}
      });
    }
    if (req.method === 'GET' && pathname === '/project-cleanup/ui.js') {
      res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
      return res.end(fs.readFileSync(path.join(here, 'project-cleanup-ui.js')));
    }
    if (serveHashedAsset(req, res, here)) return;
    if (serveMascotRequest(req,res)) return;
    if (audioGallery.handle(req,res)) return;
    if (serveDashboardBrowserModule(req, res, here)) return;
    if (pathname === '/api/tts') {
      return void dashboardMessageTts.handle(req, res).catch(() => {
        if (!res.headersSent) sendJson(res, { error: 'local-unavailable' }, 503);
      });
    }
    if (handleHubRoute(req, res, { appDir: here })) return;
    if (conversationApiEnabled(owlBrain?.settings?.())) {
      const convPath = req.url?.split('?')[0];
      if (convPath && CONV_API_PATHS.includes(convPath)) {
        return void handleConversationApi(req, res, {
          token: TOKEN,
          port: PORT,
          projects: cfg.projects || {},
          mcpHost: vabesMcpHost,
          settings: () => owlBrain.settings(),
          streamingProviders: true,
          getFreeBytes: projectDiskFreeBytes,
        }).catch((e) => {
          slog('conv api error ' + (e && e.message));
          try { if (!res.headersSent) sendJson(res, { ok: false, error: 'internal' }, e?.status || 500); } catch {}
        });
      }
    }
    if (req.url && (req.url.split('?')[0] === '/api/chat' || req.url.split('?')[0] === '/api/chat/events')) {
      return void handleChatApi(req, res, {
        token: TOKEN,
        port: PORT,
        projects: cfg.projects || {},
        log: slog,
        licenseActive: licenseActiveEffective,
        reasoning: () => owlBrain.settings().reasoning,
        mcpSettings: () => owlBrain.settings().mcp,
        mcpSnapshot: () => (vabesMcpHost ? vabesMcpHost.list() : null),
        mcpHost: vabesMcpHost,
        ...buildMonitorChatApiEntitlementDeps(licenseObserveAction),
      }).catch((e) => {
        slog('chat api error ' + (e && e.message));
        try { if (!res.headersSent) sendJson(res, { ok: false, error: 'internal' }, 500); } catch {}
      });
    }
    if (req.url && (req.url.split('?')[0] === '/api/mcp' || req.url.split('?')[0] === '/api/mcp/refresh')) {
      return void handleMcpApi(req, res, { token: TOKEN, host: vabesMcpHost, log: slog }).catch((e) => {
        slog('mcp api error ' + (e && e.message));
        try { if (!res.headersSent) sendJson(res, { ok: false, error: 'internal' }, 500); } catch {}
      });
    }
    if (req.url && req.url.split('?')[0] === '/api/library/catalog') {
      cors(req, res);
      return void handleLibraryCatalogApi(req, res, { token: TOKEN, log: slog }).catch((e) => {
        slog('library catalog api error ' + (e && e.message));
        try { if (!res.headersSent) sendJson(res, { ok: false, error: 'internal' }, 500); } catch {}
      });
    }
    if (req.url && req.url.split('?')[0].startsWith('/api/stack-library')) {
      cors(req, res);
      return void handleStackLibraryApi(req, res, {
        token: TOKEN,
        configDir: path.join(OWLDIR, 'config'),
        licenseActive: licenseActiveEffective,
        log: slog,
      }).catch((e) => {
        slog('stack-library api error ' + (e && e.message));
        try { if (!res.headersSent) sendJson(res, { ok: false, error: 'internal' }, 500); } catch {}
      });
    }
    if (req.method === 'GET' && req.url?.split('?')[0] === '/api/session/token') {
      const allowed = sessionTokenRouteAllowed(req, PORT);
      if (!allowed.ok) { res.writeHead(403); return res.end('forbidden'); }
      return sendJson(res, { token: TOKEN, started: STARTED, clientBuild: clientBuildTracker.clientBuild });
    }
    if (handleDiagnosticsApi(req, res, {
      authorize: (r) => {
        const gate = authorizeLocalRequest(r, { token: TOKEN, port: PORT, requireToken: true });
        return gate.ok ? { ok: true } : { ok: false, status: 403, body: 'forbidden' };
      },
      statusSnapshot: () => statusCache.get().body,
      loopLag,
      restartLedgerPath: RESTART_LEDGER,
    })) return;
    if (req.method === 'GET' && req.url.split('?')[0] === '/api/status/events') {
      cors(req, res);
      if (!hostAllowed(req, PORT)) {
        res.writeHead(403);
        return res.end('forbidden');
      }
      res.writeHead(200, {
        'content-type': 'text/event-stream; charset=utf-8',
        'cache-control': 'no-store',
        connection: 'keep-alive',
      });
      statusVersionStream.subscribe(res);
      const versions = statusSectioned.versions();
      if (Object.values(versions).some((n) => n > 0)) {
        res.write(`data: ${JSON.stringify({ versions })}\n\n`);
      }
      return;
    }
    if (req.method === 'GET' && req.url.startsWith('/api/status')) {
      cors(req, res);
      const inm = req.headers['if-none-match'];
      const { body: full, etag } = statusCache.get();
      const wanted = parseStatusSectionQuery(new URL(req.url, 'http://x').searchParams.get('sections'));
      const body = wanted ? pickStatusSections(full, wanted) : full;
      if (!wanted && inm && etag && inm === etag) {
        res.writeHead(304, { etag, 'cache-control': 'no-store' });
        return res.end();
      }
      const json = JSON.stringify(body);
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', etag: wanted ? undefined : etag });
      return res.end(json);
    }
    if (req.method === 'GET' && req.url.startsWith('/api/lane')) { cors(req, res); const n = Number(new URL(req.url, 'http://x').searchParams.get('n')); const d = laneDetail(n); return d ? sendJson(res, d) : sendJson(res, { error: 'нет такого цикла' }, 404); }
    if (req.method === 'GET' && req.url.startsWith('/api/tokens')) { cors(req, res); const d = new URL(req.url, 'http://x').searchParams.get('days'); return sendJson(res, tokensReport(d)); }
    if (req.method === 'GET' && req.url.startsWith('/api/history')) { cors(req, res); const options = reportOptions(new URL(req.url, 'http://x').searchParams, 7); try { return sendJson(res, history(options.days, options)); } catch (e) { return reportRequestError(res, e, options.language); } }
    if (req.method === 'GET' && req.url.split('?')[0] === '/api/plan') {
      if (!denyUnlessTokenRoute(req, res)) return;
      const projectKey = new URL(req.url, 'http://x').searchParams.get('project');
      const { status, body } = handlePlanApiGet(projectKey, cfg.projects || {});
      return sendJson(res, body, status);
    }
    if (req.url === '/api/project-integr' && req.method === 'POST') {
      if (!denyUnlessTokenRoute(req, res)) return;
      let raw = '';
      req.on('data', (c) => { raw += c; if (raw.length > 16000) req.destroy(); });
      return req.on('end', async () => {
        try {
          const body = JSON.parse(raw || '{}');
          const { status, body: out } = await handleProjectIntegrPost(body, cfg.projects || {}, { log: slog });
          sendJson(res, out, status);
        } catch (e) {
          sendJson(res, { ok: false, error: 'bad-json', message: String(e?.message || e) }, 400);
        }
      });
    }
    if (req.method === 'GET' && req.url.split('?')[0] === '/api/report.pdf') {
      if (!denyUnlessTokenRoute(req, res)) return;
      const options = reportOptions(new URL(req.url, 'http://x').searchParams);
      return void (async () => { try {
        normalizeReportPeriod(options);
        const report = await createPdfReport({ ...options, projects: tgProjects(), events: history(options.days, options).events });
        res.writeHead(200, { 'content-type': 'application/pdf', 'content-disposition': `attachment; filename="${report.filename}"`, 'content-length': report.buffer.length, 'cache-control': 'no-store' }); res.end(report.buffer);
      } catch (e) { reportRequestError(res, e, options.language); } })();
    }
    if (req.method === 'GET' && req.url.startsWith('/fonts/')) {
      const name = path.basename(req.url.split('?')[0]); const f = path.join(here, 'fonts', name);
      if (!/^[a-z0-9\-]+\.woff2$/.test(name) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'content-type': 'font/woff2', 'cache-control': 'public, max-age=604800' }); return res.end(fs.readFileSync(f));
    }
    if (req.method === 'GET' && req.url.split('?')[0] === '/dashboard-site-v2.css') {
      const f = path.join(here, 'dashboard-site-v2.css');
      if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'content-type': 'text/css; charset=utf-8', 'cache-control': 'no-store' });
      return res.end(fs.readFileSync(f));
    }
    if (req.method === 'GET' && req.url.startsWith('/report')) {
      const weekly = new URL(req.url, 'http://localhost').searchParams.get('days') === '7';
      const body = mdToHtml(weekly ? compactReportMarkdown(compactWeeklyReport()) : dayReport());
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
      return res.end(`<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>${weekly ? 'Отчёт за 7 дней' : 'Отчёт за день'}</title><style>body{font:14px/1.5 "Segoe UI",system-ui,sans-serif;max-width:980px;margin:24px auto;padding:0 18px;color:#0f172a;background:#fff}h1{font-size:22px}h2{font-size:17px;margin-top:26px;border-bottom:1px solid #e2e8f0;padding-bottom:4px}table{border-collapse:collapse;width:100%;font-size:13px;margin:6px 0}th,td{border:1px solid #e2e8f0;padding:5px 8px;text-align:left}th{background:#f8fafc}.bar{position:sticky;top:0;background:#fff;padding:8px 0;display:flex;flex-wrap:wrap;gap:8px;border-bottom:1px solid #e2e8f0}button{font:inherit;padding:6px 12px;border-radius:8px;border:1px solid #cbd5e1;background:#f8fafc;cursor:pointer}button:disabled{opacity:.55;cursor:wait}button[aria-current=page]{background:#e8edf4;border-color:#94a3b8}.message{color:#64748b;align-self:center}@media print{.bar{display:none}}</style></head><body><div class="bar"><button onclick="location.href='/'">← Назад</button><button aria-current="${weekly ? 'false' : 'page'}" onclick="location.href='/report'">Сегодня</button><button aria-current="${weekly ? 'page' : 'false'}" onclick="location.href='/report?days=7'">7 дней</button><button onclick="save()">💾 Сохранить в логи</button><button onclick="print()">🖨 Печать / PDF</button><button onclick="send7(this)">↗ Отправить 7 дней в Telegram</button><button onclick="location.reload()">⟳ Обновить</button><span id="m" class="message" role="status" aria-live="polite"></span></div>${body}<script>const reportAction=async action=>{try{const r=await fetch('/api/control',{method:'POST',headers:{'content-type':'application/json','x-loops-token':'${TOKEN}'},body:JSON.stringify(action)});const value=r.ok?await r.json():null;document.getElementById('m').textContent=value?value.join(' '):'Ошибка запроса';}catch{document.getElementById('m').textContent='Нет связи с ядром';}};function save(){return reportAction({action:'${weekly ? 'save-compact-report' : 'save-report'}'})}async function send7(button){button.disabled=true;await reportAction({action:'tg-send',days:7,compact:true});button.disabled=false}</script></body></html>`);
    }
    if (req.method === 'GET' && (req.url === '/' || req.url.startsWith('/?'))) {
      const inm = req.headers['if-none-match'];
      const { body, etag } = pageHtmlCache.get();
      const headers = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', 'x-frame-options': 'SAMEORIGIN', etag };
      if (inm && etag && inm === etag) { res.writeHead(304, headers); return res.end(); }
      res.writeHead(200, headers);
      return res.end(body);
    }
    if (req.url === '/api/owl' && req.method === 'POST') return owlRoute(req, res);
    if (req.url === '/api/control' && req.method === 'POST') {
      if (!denyUnlessTokenRoute(req, res)) return;
      let b = ''; req.on('data', (c) => { b += c; if (b.length > 4000) req.destroy(); });
      return req.on('end', async () => { try { const out = act(JSON.parse(b || '{}')); const flat = []; for (const x of out) { if (x && x.async) { try { flat.push(await x.run()); } catch (e) { flat.push('ошибка: ' + e.message); } } else flat.push(x); } sendJson(res, flat); } catch (e) { res.writeHead(400); res.end(String(e.message)); } });
    }
    if (req.url === '/favicon.ico') { res.writeHead(204); return res.end(); }
    res.writeHead(404); res.end();
  } catch (e) { slog('request error: ' + (e && e.stack || e)); try { res.writeHead(500); res.end(String(e.message)); } catch {} }
});
server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    void probeBoardStatus(PORT).then((st) => {
      if (st) {
        slog('already running');
        console.log('already running');
        process.exit(0);
      } else {
        slog(`listen error on ${PORT}: ${e.code || e.message}`);
        console.error('listen error', e.code || e.message);
        process.exit(1);
      }
    });
    return;
  }
  slog(`listen error on ${PORT}: ${e.code || e.message}`);
  console.error('listen error', e.code || e.message);
  process.exit(1);
});
let mcpHealthTimer;
let mcpHealthStopped = false;
function scheduleMcpHealthCheck() {
  if (!vabesMcpHost || mcpHealthStopped) return;
  mcpHealthTimer = setTimeout(async () => {
    try {
      if (licenseActiveEffective() && owlBrain.settings().mcp.enabled) {
        licenseObserveAction('mcp.host');
        await vabesMcpHost.refresh();
      }
    } catch (error) {
      slog(`mcp health error ${error?.message || error}`);
    } finally {
      scheduleMcpHealthCheck();
    }
  }, 60_000);
  mcpHealthTimer.unref?.();
}
server.on('close', () => {
  void dashboardMessageTts.close();
  setStatusStreamRefresh(false);
  statusVersionStream.closeAll();
  accountRuntime.close();
  mcpHealthStopped = true;
  clearTimeout(mcpHealthTimer);
  vabesMcpHost?.stopAll();
  chatTerminal.dispose();
  void powerPolicy.dispose();
});
server.listen(PORT, '127.0.0.1', () => {
  try { writeMonitorPageTokenFile(TMP, TOKEN); } catch (e) { slog('page token file: ' + e.message); }
  try {
    appendBoardRestartEntry(RESTART_LEDGER, {
      at: new Date().toISOString(),
      by: 'monitor',
      reason: 'start',
      version: VERSION,
      clientBuild: clientBuildTracker.clientBuild,
      node: NODE_VERSION,
    });
  } catch (e) { slog('restart ledger: ' + e.message); }
  slog(`started v${VERSION} on ${PORT}`);
  console.log(`Табло циклов v${VERSION}: http://127.0.0.1:${PORT}`);
  // Restore authorized connectors from the persisted owl.json + mcp.local.json after every dashboard restart.
  if (vabesMcpHost && licenseActiveEffective() && owlBrain.settings().mcp.enabled) {
    licenseObserveAction('mcp.host');
    void vabesMcpHost.refresh().then((snapshot) => {
      slog(`mcp restored ${snapshot.servers.filter((s) => s.state === 'running').length}/${snapshot.servers.length}`);
    }).catch((error) => slog(`mcp restore error ${error?.message || error}`));
  }
  scheduleMcpHealthCheck();
});
