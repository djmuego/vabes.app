/**
 * Settings → Подключения: MCP vibes.app + LLM routing (loopback /api/owl + /api/mcp).
 */
import {
  PLANNING_DEFAULT_ARCHITECT_CHANNEL,
  PLANNING_ARCHITECT_ROUTE_AUTO_ID,
  normalizePlanningRouteSelection,
} from './lib/planning-compose-options.mjs';

// Display metadata only. The server owns executable presets and secret handling.
const MCP_CONNECTOR_CATALOG = [
  { id: 'vibes-app', label: 'MCP Vabes', kind: 'builtin', icon: '/mascot/vabes-mcp.svg' },
  { id: 'cursor', label: 'Cursor (subscription CLI)', kind: 'subscription-cli' },
  { id: 'codex', label: 'Codex (subscription CLI)', kind: 'subscription-cli' },
  { id: 'github', label: 'GitHub (read-only)', kind: 'stdio' },
];

const HEROES = [
  { id: '01-vabes', ru: 'Vabes', en: 'Vabes' },
  { id: '06-sofa', ru: 'Sofa', en: 'Sofa' },
  { id: '03-ada', ru: 'Ada', en: 'Ada' },
];

const CHANNELS = [
  { id: 'cursor', ru: 'Cursor (подписка, CLI)', en: 'Cursor (subscription, CLI)' },
  { id: 'codex', ru: 'Codex (CLI)', en: 'Codex (CLI)' },
  { id: 'claude', ru: 'Claude Code (CLI)', en: 'Claude Code (CLI)' },
  { id: 'gemini', ru: 'Gemini API', en: 'Gemini API' },
  { id: 'deepseek', ru: 'DeepSeek API', en: 'Deepseek API' },
];

function tx(lang, ru, en) {
  return lang === 'en' ? en : ru;
}

function tokenHeader() {
  const t = typeof globalThis.TOKEN !== 'undefined' ? globalThis.TOKEN : '';
  return { 'content-type': 'application/json', 'x-loops-token': t };
}

async function owlSave(patch, lang) {
  const r = await fetch('/api/owl', {
    method: 'POST',
    headers: tokenHeader(),
    body: JSON.stringify({ op: 'save', lang, ...patch }),
  });
  const j = await r.json();
  if (!j?.ok) throw new Error(j?.message || 'save-failed');
  return j.owl;
}

function connectorProviderLabel(row, lang) {
  const names = { codex: 'Codex', cursor: 'Cursor', claude: 'Claude Code' };
  return names[row.id] || row.id;
}

function connectorStatusPhrase(row, lang) {
  if (row.available) return tx(lang, 'доступен', 'available');
  if (row.blockedUntil) return tx(lang, `лимит до ${row.blockedUntil}`, `limit until ${row.blockedUntil}`);
  if (row.lastFailure?.class) return tx(lang, `ошибка: ${row.lastFailure.class}`, `error: ${row.lastFailure.class}`);
  return tx(lang, 'неизвестно', 'unknown');
}

function renderConnectorTruthTables(host, connectorStatus, lang) {
  let block = host.querySelector('#settingConnectorTruthHost');
  if (!block) {
    block = document.createElement('div');
    block.id = 'settingConnectorTruthHost';
    block.className = 'connections-status-schema';
    host.querySelector('#settingMcpStatus')?.insertAdjacentElement('beforebegin', block);
  }
  function appendConnectionStatusRow(list, status, label, detail) {
    const li = document.createElement('li');
    li.className = 'connections-status-schema__row';
    li.dataset.status = status;
    const dot = document.createElement('span');
    dot.className = 'connections-status-schema__dot';
    dot.setAttribute('aria-hidden', 'true');
    const labelEl = document.createElement('span');
    labelEl.className = 'connections-status-schema__label';
    labelEl.textContent = label;
    const detailEl = document.createElement('span');
    detailEl.className = 'connections-status-schema__detail';
    detailEl.textContent = detail;
    li.append(dot, labelEl, detailEl);
    list.append(li);
  }

  block.replaceChildren();
  if (!connectorStatus) {
    block.hidden = true;
    return;
  }
  block.hidden = false;
  const providers = Array.isArray(connectorStatus.providerRows) ? connectorStatus.providerRows : [];
  const mcpRows = Array.isArray(connectorStatus.mcpRows) ? connectorStatus.mcpRows : [];
  const summary = connectorStatus.mcpSummary?.label || `${connectorStatus.mcpSummary?.connected ?? 0} of ${connectorStatus.mcpSummary?.expected ?? 0}`;
  const hProviders = document.createElement('h4');
  hProviders.className = 'connections-status-schema__title';
  hProviders.textContent = tx(lang, 'Кто отвечает', 'Who answers');
  block.append(hProviders);
  const listP = document.createElement('ol');
  listP.className = 'connections-status-schema__list';
  if (!providers.length) {
    const li = document.createElement('li');
    li.className = 'settings-note';
    li.textContent = tx(lang, 'Нет данных по провайдерам.', 'No provider telemetry yet.');
    listP.append(li);
  } else for (const row of providers) {
    appendConnectionStatusRow(
      listP,
      row.available ? 'ok' : row.lastFailure ? 'bad' : 'warn',
      connectorProviderLabel(row, lang),
      connectorStatusPhrase(row, lang),
    );
  }
  block.append(listP);
  const hMcp = document.createElement('h4');
  hMcp.className = 'connections-status-schema__title';
  hMcp.textContent = tx(lang, 'Инструменты (MCP)', 'Tools (MCP)');
  block.append(hMcp);
  const summaryEl = document.createElement('p');
  summaryEl.className = 'settings-note';
  summaryEl.textContent = tx(lang, `Подключено: ${summary}`, `Connected: ${summary}`);
  block.append(summaryEl);
  const listM = document.createElement('ol');
  listM.className = 'connections-status-schema__list';
  if (!mcpRows.length) {
    const li = document.createElement('li');
    li.className = 'settings-note';
    li.textContent = tx(lang, 'Нет MCP-серверов в снимке.', 'No MCP servers in snapshot.');
    listM.append(li);
  } else for (const row of mcpRows) {
    const ok = row.state === 'running' && row.discovery === 'yes';
    const status = row.notInstalled ? 'idle' : ok ? 'ok' : row.state === 'error' ? 'bad' : 'warn';
    const tools = row.discoveredTools === null ? '—' : String(row.discoveredTools);
    const detail = row.notInstalled
      ? tx(lang, 'не установлен', 'not installed')
      : `${row.state} · ${tools} ${tx(lang, 'инстр.', 'tools')}`;
    appendConnectionStatusRow(listM, status, row.label || row.id, detail);
  }
  block.append(listM);
}

function mcpServerSummary(mcp, connectorStatus, lang) {
  if (connectorStatus?.mcpSummary?.label) {
    return tx(
      lang,
      `MCP: ${connectorStatus.mcpSummary.label}; провайдеров в снимке: ${connectorStatus.providerRows?.length ?? 0}.`,
      `MCP: ${connectorStatus.mcpSummary.label}; providers in snapshot: ${connectorStatus.providerRows?.length ?? 0}.`,
    );
  }
  if (!mcp?.runtime) {
    return tx(lang, 'MCP отключён переменной VABES_MCP_HOST=0.', 'MCP disabled by VABES_MCP_HOST=0.');
  }
  if (!mcp?.feature) {
    return tx(lang, 'MCP vibes.app не поднят — перезапусти табло.', 'MCP vibes.app not started — restart the dashboard.');
  }
  const servers = mcp.servers || [];
  const running = servers.filter((s) => s.state === 'running');
  const cli = running.filter((s) => s.id === 'cursor' || s.id === 'codex');
  const stdio = running.filter((s) => s.id !== 'cursor' && s.id !== 'codex');
  if (!mcp.enabled) {
    return tx(
      lang,
      'Включи MCP vibes.app ниже и локальную лицензию.',
      'Turn on MCP vibes.app below and local license.',
    );
  }
  if (!running.length) {
    return tx(
      lang,
      'MCP включён, но соединений пока нет. Нажми «Обновить сессии» и проверь состояния серверов.',
      'MCP is enabled but no servers are connected. Refresh sessions and check server states.',
    );
  }
  return tx(lang,
    `CLI: ${cli.map((s) => s.label).join(', ') || '—'}; MCP stdio: ${stdio.length}.`,
    `CLI: ${cli.map((s) => s.label).join(', ') || '—'}; MCP stdio: ${stdio.length}.`);
}

function renderMcpConnectorCatalog(host, mcp, lang) {
  const el = host.querySelector('#settingMcpConnectorCatalog');
  if (!el) return;
  el.replaceChildren();
  const byId = new Map((mcp?.servers || []).map((s) => [s.id, s]));
  for (const entry of MCP_CONNECTOR_CATALOG) {
    const live = byId.get(entry.id);
    const state = live?.state || tx(lang, 'не в config', 'not in config');
    const row = document.createElement('div');
    row.className = 'settings-note settings-mcp-catalog-row';
    const kind =
      entry.kind === 'subscription-cli'
        ? tx(lang, 'CLI подписка', 'subscription CLI')
        : entry.kind === 'stdio'
          ? 'stdio'
          : tx(lang, 'встроенный', 'builtin');
    if (entry.icon) {
      const icon = document.createElement('img');
      icon.src = entry.icon;
      icon.alt = '';
      icon.className = 'settings-mcp-brand-icon';
      row.append(icon);
    }
    const text = document.createElement('span');
    text.textContent = `${entry.label} · ${kind} · ${state}`;
    row.append(text);
    el.append(row);
  }
}

function renderMcpList(host, mcp, lang) {
  const el = host.querySelector('#settingMcpServers');
  if (!el) return;
  el.replaceChildren();
  for (const s of mcp?.servers || []) {
    const row = document.createElement('div');
    row.className = 'settings-note';
    row.textContent = `${s.label || s.id} · ${s.state || 'off'} · ${s.toolCount ?? 0}`;
    el.append(row);
  }
}

const MVP_ARCHITECT_CHANNEL_IDS = ['codex', 'cursor', 'claude'];
const ADVANCED_ARCHITECT_CHANNEL_IDS = ['gemini', 'deepseek'];

const ROUTE_LABELS = [
  { id: PLANNING_ARCHITECT_ROUTE_AUTO_ID, ru: 'Авто (Codex CLI)', en: 'Auto (Codex CLI)' },
  { id: 'cursor', ru: 'Cursor CLI', en: 'Cursor CLI' },
  { id: 'codex', ru: 'Codex CLI', en: 'Codex CLI' },
  { id: 'claude', ru: 'Claude CLI', en: 'Claude Code CLI' },
  { id: 'gemini', ru: 'Gemini API', en: 'Gemini API' },
  { id: 'deepseek', ru: 'DeepSeek API', en: 'DeepSeek API' },
  { id: 'mcp-vibes-app', ru: 'MCP vibes.app', en: 'MCP vibes.app' },
  { id: 'github', ru: 'GitHub MCP', en: 'GitHub MCP' },
  { id: 'local', ru: 'Локально', en: 'Local' },
];

const MCP_STATE_LABELS = {
  running: { ru: 'работает', en: 'running' },
  missing: { ru: 'не найден (PATH)', en: 'missing (PATH)' },
  error: { ru: 'ошибка', en: 'error' },
  off: { ru: 'выключено', en: 'off' },
  absent: { ru: 'нет в config', en: 'not in config' },
};

let connectionSchemaVisible = false;
let lastMcpApiSnapshot = null;

function serverStateLabel(state, lang) {
  const bag = MCP_STATE_LABELS[state] || { ru: state || '—', en: state || '—' };
  return tx(lang, bag.ru, bag.en);
}

function connectorRowStatus(state, mcpEnabled, privacy, kind) {
  if (!mcpEnabled) return 'idle';
  if (state === 'running') return 'ok';
  if (state === 'missing' || state === 'error' || state === 'absent') return 'bad';
  if (state === 'off' && kind === 'stdio' && privacy) return 'warn';
  if (state === 'off') return 'warn';
  return 'warn';
}

/**
 * Honest loopback connection map for Settings → Подключения (no fake success).
 * @param {{ lang?: string, owl?: object, mcp?: object, api?: { ok?: boolean, error?: string, reason?: string, status?: number } }} input
 */
export function buildConnectionsStatusSchema(input = {}) {
  const lang = input.lang === 'en' ? 'en' : 'ru';
  const owl = input.owl || {};
  const mcp = input.mcp || {};
  const api = input.api || {};
  const licenseOn = input.licenseOn === true || owl.licenseActive === true;
  const mcpToggleOn = input.mcpEnabledToggle !== false && (input.mcpEnabledToggle === true || owl.mcp?.enabled !== false);
  const privacyOn = input.mcpPrivacy === true || owl.mcp?.privacy === true;
  const servers = Array.isArray(mcp.servers) ? mcp.servers : [];
  const byId = new Map(servers.map((s) => [s.id, s]));
  const rows = [];

  if (api.ok === false && api.error === 'mcp-disabled') {
    rows.push({
      id: 'api',
      status: 'bad',
      label: tx(lang, 'MCP API (loopback)', 'MCP API (loopback)'),
      detail: tx(lang, 'хост выключен (VABES_MCP_HOST=0)', 'host disabled (VABES_MCP_HOST=0)'),
    });
  } else if (api.ok === false) {
    rows.push({
      id: 'api',
      status: 'bad',
      label: tx(lang, 'MCP API (loopback)', 'MCP API (loopback)'),
      detail: tx(lang, `нет ответа${api.status ? ` · ${api.status}` : ''}`, `unavailable${api.status ? ` · ${api.status}` : ''}`),
    });
  } else {
    rows.push({
      id: 'api',
      status: 'ok',
      label: tx(lang, 'MCP API (loopback)', 'MCP API (loopback)'),
      detail: tx(lang, 'отвечает', 'responding'),
    });
  }

  rows.push({
    id: 'license',
    status: licenseOn ? 'ok' : 'bad',
    label: tx(lang, 'Локальная лицензия', 'Local license'),
    detail: licenseOn ? tx(lang, 'включена', 'on') : tx(lang, 'выключена', 'off'),
  });

  if (mcp.feature === false) {
    rows.push({
      id: 'host',
      status: 'bad',
      label: tx(lang, 'MCP-хост Vabes', 'Vabes MCP host'),
      detail: tx(lang, 'не поднят (kill-switch)', 'not started (kill-switch)'),
    });
  } else if (mcp.runtime === false) {
    rows.push({
      id: 'host',
      status: 'bad',
      label: tx(lang, 'MCP-хост Vabes', 'Vabes MCP host'),
      detail: tx(lang, 'перезапусти табло', 'restart the dashboard'),
    });
  } else {
    rows.push({
      id: 'host',
      status: 'ok',
      label: tx(lang, 'MCP-хост Vabes', 'Vabes MCP host'),
      detail: tx(lang, 'работает', 'running'),
    });
  }

  const hostEnabled = mcp.enabled === true;
  rows.push({
    id: 'mcp-switch',
    status: !licenseOn || !mcpToggleOn ? 'warn' : hostEnabled ? 'ok' : 'warn',
    label: tx(lang, 'MCP vibes.app', 'MCP vibes.app'),
    detail: !licenseOn
      ? tx(lang, 'нужна лицензия', 'license required')
      : !mcpToggleOn
        ? tx(lang, 'выключен в настройках', 'off in settings')
        : hostEnabled
          ? tx(lang, 'включён на сервере', 'enabled on server')
          : tx(lang, 'сохрани и обнови сессии', 'save and refresh sessions'),
  });

  if (privacyOn) {
    rows.push({
      id: 'privacy',
      status: 'warn',
      label: tx(lang, 'Приватность MCP', 'MCP privacy'),
      detail: tx(lang, 'внешние stdio отключены', 'external stdio blocked'),
    });
  }

  for (const entry of MCP_CONNECTOR_CATALOG) {
    const live = byId.get(entry.id);
    const state = live?.state || 'absent';
    const tools = live?.toolCount ?? 0;
    let detail = serverStateLabel(state, lang);
    if (state === 'running' && entry.kind !== 'subscription-cli') {
      detail = tx(lang, `${detail} · ${tools} инстр.`, `${detail} · ${tools} tools`);
    }
    rows.push({
      id: `srv-${entry.id}`,
      status:
        entry.id === 'github' && (state === 'missing' || state === 'absent')
          ? 'idle'
          : connectorRowStatus(state, hostEnabled && licenseOn && mcpToggleOn, privacyOn, entry.kind),
      label: entry.label,
      detail,
    });
  }

  const routeId = input.architectRoute || owlRouteFromSettings(owl);
  const routeMeta = ROUTE_LABELS.find((r) => r.id === routeId);
  const routeLabel = tx(lang, routeMeta?.ru || routeId, routeMeta?.en || routeId);
  let archStatus = 'idle';
  let archDetail = tx(lang, 'только чтение настроек', 'settings read only');
  if (!licenseOn) {
    archStatus = 'bad';
    archDetail = tx(lang, 'лицензия выключена', 'license off');
  } else if (routeId === 'gemini' || routeId === 'deepseek') {
    archStatus = 'warn';
    archDetail = tx(lang, 'API-канал (не подписка CLI)', 'API channel (not subscription CLI)');
  } else {
    const cliId =
      routeId === PLANNING_ARCHITECT_ROUTE_AUTO_ID || routeId === 'codex'
        ? 'codex'
        : routeId === 'cursor'
          ? 'cursor'
          : routeId === 'claude'
            ? 'claude'
            : null;
    if (cliId) {
      const cli = byId.get(cliId);
      const st = cli?.state || 'absent';
      archStatus = st === 'running' ? 'ok' : st === 'missing' || st === 'error' ? 'bad' : 'warn';
      archDetail = `${routeLabel} · ${serverStateLabel(st, lang)}`;
    } else {
      archStatus = hostEnabled ? 'warn' : 'idle';
      archDetail = tx(lang, 'нужен активный MCP/CLI', 'needs active MCP/CLI');
    }
  }
  rows.push({
    id: 'architect-route',
    status: archStatus,
    label: tx(lang, 'Маршрут архитектора', 'Architect route'),
    detail: archDetail,
  });

  const actionable = rows.filter((r) => r.status === 'ok').length;
  const problems = rows.filter((r) => r.status === 'bad').length;
  const overall =
    problems > 0 ? 'bad' : rows.some((r) => r.status === 'warn') ? 'warn' : actionable > 0 ? 'ok' : 'idle';

  return { rows, overall, checkedAt: Date.now() };
}

function renderConnectionsStatusSchema(root, schema, lang) {
  const host = root.querySelector('#settingMcpConnSchema');
  const list = root.querySelector('#settingMcpConnSchemaList');
  if (!host || !list || !schema) return;
  list.replaceChildren();
  for (const row of schema.rows) {
    const li = document.createElement('li');
    li.className = 'connections-status-schema__row';
    li.dataset.status = row.status || 'idle';
    const dot = document.createElement('span');
    dot.className = 'connections-status-schema__dot';
    dot.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span');
    label.className = 'connections-status-schema__label';
    label.textContent = row.label;
    const detail = document.createElement('span');
    detail.className = 'connections-status-schema__detail';
    detail.textContent = row.detail;
    li.append(dot, label, detail);
    list.append(li);
  }
  const title = root.querySelector('#settingMcpConnSchemaTitle');
  if (title) {
    const stamp = schema.checkedAt
      ? new Date(schema.checkedAt).toLocaleTimeString(lang === 'en' ? 'en-GB' : 'ru-RU', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      : '';
    title.textContent =
      schema.overall === 'ok'
        ? tx(lang, `Схема соединения · ок${stamp ? ` · ${stamp}` : ''}`, `Connection map · ok${stamp ? ` · ${stamp}` : ''}`)
        : schema.overall === 'bad'
          ? tx(lang, `Схема соединения · есть ошибки${stamp ? ` · ${stamp}` : ''}`, `Connection map · errors${stamp ? ` · ${stamp}` : ''}`)
          : tx(lang, `Схема соединения · проверь предупреждения${stamp ? ` · ${stamp}` : ''}`, `Connection map · check warnings${stamp ? ` · ${stamp}` : ''}`);
  }
  host.hidden = false;
  connectionSchemaVisible = true;
}

function mergeMcpForUi(dashboardMcp, apiBody) {
  const dash = dashboardMcp || {};
  return {
    feature: dash.feature,
    runtime: dash.runtime,
    enabled: apiBody?.enabled ?? dash.enabled,
    servers: apiBody?.servers ?? dash.servers ?? [],
    primaryConnector: dash.primaryConnector,
  };
}

function applyConnectionCheckUi(root, dashboard, lang, apiResult) {
  const patch = collectMcpBlockSavePatch();
  const mcp = mergeMcpForUi(dashboard?.mcp, apiResult?.ok ? apiResult : lastMcpApiSnapshot);
  const schema = buildConnectionsStatusSchema({
    lang,
    owl: dashboard?.owl || {},
    mcp,
    api: {
      ok: apiResult?.ok !== false,
      error: apiResult?.error,
      reason: apiResult?.reason,
      status: apiResult?.status,
    },
    licenseOn: patch.licenseActive,
    mcpEnabledToggle: patch.mcp?.enabled,
    mcpPrivacy: patch.mcp?.privacy,
    architectRoute: document.getElementById('settingLlmRoute')?.value,
  });
  renderConnectionsStatusSchema(root, schema, lang);
  renderMcpConnectorCatalog(root, mcp, lang);
  renderMcpList(root, mcp, lang);
  const status = root.querySelector('#settingMcpStatus');
  const connectorStatus = typeof globalThis.D !== 'undefined' ? globalThis.D?.connectorStatus : undefined;
  if (status) status.textContent = mcpServerSummary(mcp, connectorStatus, lang);
  renderConnectorTruthTables(root, connectorStatus, lang);
  return schema;
}

function ensureLlmRouteUi(root, lang) {
  const mode = root.querySelector('#settingLlmMode');
  const channel = root.querySelector('#settingLlmChannel');
  let route = root.querySelector('#settingLlmRoute');
  if (!route) {
    const row = document.createElement('label');
    row.className = 'settings-row';
    row.innerHTML = `<span data-settings-copy="llmRoute">${tx(lang, 'Архитектор (маршрут)', 'Architect (route)')}</span>`;
    route = document.createElement('select');
    route.id = 'settingLlmRoute';
    row.append(route);
    const anchor = mode?.closest('.settings-row') || channel?.closest('.settings-row');
    if (anchor) anchor.replaceWith(row);
    else root.querySelector('h3[data-settings-copy="llmRoutingTitle"]')?.insertAdjacentElement('afterend', row);
    mode?.closest('.settings-row')?.remove();
    channel?.closest('.settings-row')?.remove();
  }
  if (!route.dataset.mvpOptions) {
    route.replaceChildren();
    for (const id of [PLANNING_ARCHITECT_ROUTE_AUTO_ID, 'cursor', 'codex', 'claude']) {
      const meta = ROUTE_LABELS.find((c) => c.id === id);
      const opt = document.createElement('option');
      opt.value = id;
      opt.textContent = tx(lang, meta.ru, meta.en);
      route.append(opt);
    }
    const more = document.createElement('optgroup');
    more.label = tx(lang, 'Ещё…', 'More…');
    for (const id of ['gemini', 'deepseek', 'local']) {
      const meta = ROUTE_LABELS.find((c) => c.id === id);
      const opt = document.createElement('option');
      opt.value = id;
      opt.textContent = tx(lang, meta?.ru || id, meta?.en || id);
      more.append(opt);
    }
    route.append(more);
    route.dataset.mvpOptions = '1';
  }
  let details = root.querySelector('#settingLlmAdvanced');
  if (!details) {
    details = document.createElement('details');
    details.id = 'settingLlmAdvanced';
    details.className = 'settings-advanced';
    details.hidden = true;
    details.innerHTML = `<summary>${tx(lang, 'Расширенные режимы', 'Advanced modes')}</summary>`;
    const advMode = document.createElement('label');
    advMode.className = 'settings-row';
    advMode.innerHTML = `<span>${tx(lang, 'MCP-инструменты', 'MCP tools')}</span><select id="settingLlmModeAdvanced"><option value="mcp-connector">${tx(lang, 'Ответы через CLI', 'Replies via CLI')}</option></select>`;
    details.append(advMode);
    route.closest('.settings-card')?.append(details) || root.append(details);
  }
  if (!root.querySelector('#settingLlmAutoHint') && route.parentElement) {
    const hint = document.createElement('p');
    hint.className = 'settings-note';
    hint.id = 'settingLlmAutoHint';
    route.parentElement.insertAdjacentElement('afterend', hint);
  }
}

function owlRouteFromSettings(owl) {
  const r = owl.reasoning || {};
  const mode = String(r.mode || 'auto');
  const ch = String(owl.planning?.architectChannel || PLANNING_DEFAULT_ARCHITECT_CHANNEL).toLowerCase();
  if (mode === 'gemini' || ch === 'gemini') return 'gemini';
  if (ch === 'deepseek') return 'deepseek';
  if (ch === 'mcp-vibes-app' || ch === 'github') return ch;
  if (mode === 'local') return 'local';
  if (mode === 'mcp-connector') return 'mcp-vibes-app';
  if (ch === 'cursor' || ch === 'claude') return ch;
  if (ch === 'codex' && mode === 'subscription') return 'codex';
  return PLANNING_ARCHITECT_ROUTE_AUTO_ID;
}

export function patchFromLlmRoute(routeId) {
  const route = normalizePlanningRouteSelection(routeId);
  if (route === 'gemini') return { reasoning: { mode: 'gemini' }, planning: { architectChannel: 'gemini' } };
  if (route === 'deepseek') return { reasoning: { mode: 'auto' }, planning: { architectChannel: 'deepseek' } };
  if (route === 'local') return { reasoning: { mode: 'local' }, planning: { architectChannel: 'codex' } };
  if (route === 'mcp-vibes-app' || route === 'github') {
    return { reasoning: { mode: 'mcp-connector' }, planning: { architectChannel: route } };
  }
  if (route === PLANNING_ARCHITECT_ROUTE_AUTO_ID) {
    return { reasoning: { mode: 'auto' }, planning: { architectChannel: 'codex' } };
  }
  return { reasoning: { mode: 'auto' }, planning: { architectChannel: route } };
}

function syncMvpArchitectRouteSelect(root, lang, owl) {
  const route = root.querySelector('#settingLlmRoute');
  if (!route) return;
  if (document.activeElement !== route) {
    const pick = owlRouteFromSettings(owl);
    route.value = [...route.options].some((o) => o.value === pick)
      ? pick
      : PLANNING_ARCHITECT_ROUTE_AUTO_ID;
  }
}

function syncMvpSettingsVisibility(root, reasoningMode) {
  const gemRow = root.querySelector('#settingLlmGeminiModel')?.closest('.settings-row');
  if (gemRow) gemRow.hidden = reasoningMode !== 'gemini';
  const adv = root.querySelector('#settingLlmAdvanced');
  if (adv) adv.open = reasoningMode === 'mcp-connector';
}

export function renderConnectionsSettings(dashboard, lang = 'ru') {
  const root = document.getElementById('settingsConnectionsMcp');
  if (!root) return;
  const actions = root.querySelector('#settingMcpSave')?.closest('.settings-buttons');
  const feedback = root.querySelector('#settingMcpFeedback');
  if (actions && feedback && feedback.previousElementSibling !== actions) actions.after(feedback);
  if (feedback) feedback.setAttribute('aria-live', 'polite');
  ensureLlmRouteUi(root, lang);
  const owl = dashboard?.owl || {};
  const reasoningMode = owl.reasoning?.mode || 'auto';
  const mcp = dashboard?.mcp || {};
  const mcpCfg = owl.mcp || {};

  const enHost = root.querySelector('#settingMcpEnabled');
  if (enHost && !enHost.dataset.busy) {
    enHost.checked = mcpCfg.enabled !== false;
    enHost.disabled = !owl.licenseActive;
  }
  const priv = root.querySelector('#settingMcpPrivacy');
  if (priv && !priv.dataset.busy) priv.checked = mcpCfg.privacy === true;
  const primary = root.querySelector('#settingMcpPrimary');
  if (primary && !primary.dataset.busy) primary.checked = mcpCfg.primaryConnector === true;

  const advMode = root.querySelector('#settingLlmModeAdvanced');
  const adv = root.querySelector('#settingLlmAdvanced');
  if (adv) adv.hidden = reasoningMode !== 'mcp-connector';
  if (advMode && document.activeElement !== advMode) {
    advMode.value = reasoningMode === 'mcp-connector' ? 'mcp-connector' : 'mcp-connector';
  }
  syncMvpArchitectRouteSelect(root, lang, owl);
  root.querySelector('#settingLlmMode')?.closest('.settings-row')?.setAttribute('hidden', '');
  root.querySelector('#settingLlmChannel')?.closest('.settings-row')?.setAttribute('hidden', '');
  const hero = root.querySelector('#settingLlmHero');
  if (hero && document.activeElement !== hero) {
    hero.value = owl.planning?.defaultHero || '01-vabes';
  }
  const gemModel = root.querySelector('#settingLlmGeminiModel');
  if (gemModel && document.activeElement !== gemModel) {
    gemModel.value = owl.gemini?.model || 'gemini-flash-latest';
  }

  const connectorStatus = dashboard?.connectorStatus;
  const status = root.querySelector('#settingMcpStatus');
  if (status) status.textContent = mcpServerSummary(mcp, connectorStatus, lang);
  renderConnectorTruthTables(root, connectorStatus, lang);
  renderMcpConnectorCatalog(root, mcp, lang);
  renderMcpList(root, mcp, lang);
  if (connectionSchemaVisible && lastMcpApiSnapshot) {
    applyConnectionCheckUi(
      root,
      dashboard,
      lang,
      lastMcpApiSnapshot.ok === false ? lastMcpApiSnapshot : { ...lastMcpApiSnapshot, ok: true },
    );
  }

  syncMvpSettingsVisibility(root, reasoningMode);
  const route = root.querySelector('#settingConnectorRoute');
  if (route) {
    const primaryOn = mcpCfg.primaryConnector === true && mcpCfg.enabled !== false;
    const ready = mcp?.enabled && (mcp.servers || []).some((s) => s.state === 'running' && (s.toolCount || 0) > 0);
    if (reasoningMode === 'auto' || reasoningMode === 'subscription') {
      route.textContent = ready
        ? tx(
            lang,
            'Авто: сначала подписка CLI; MCP подключится, когда stdio готов.',
            'Auto: subscription CLI first; MCP joins when stdio is ready.',
          )
        : tx(
            lang,
            'Авто: подписка CLI (Cursor/Codex). MCP — по желанию после «Обновить».',
            'Auto: subscription CLI (Cursor/Codex). MCP optional after Refresh.',
          );
    } else if (reasoningMode === 'mcp-connector' && primaryOn && ready) {
      route.textContent = tx(
        lang,
        'Ответы через CLI; MCP-инструменты подключены.',
        'Replies use CLI; MCP tools are connected.',
      );
    } else if (reasoningMode === 'mcp-connector' && primaryOn) {
      route.textContent = tx(lang, 'Ответы через CLI; проверь MCP-инструменты.', 'Replies use CLI; check MCP tools.');
    } else {
      route.textContent = tx(lang, 'Маршрут: подписка CLI.', 'Route: subscription CLI.');
    }
  }

  const autoHint = root.querySelector('#settingLlmAutoHint');
  if (autoHint) {
    autoHint.textContent = tx(
      lang,
      'В планировании не выбирай GitHub (MCP) и MCP vibes.app, пока сервер не running — иначе тихий запасной CLI. Асинхронно: «Передай архитектору: …». Каталог проверенных стеков — позже в библиотеке знаний.',
      'In planning, avoid GitHub (MCP) and MCP vibes.app until the server is running — silent CLI fallback otherwise. Async: “Forward to architect: …”. Verified stack catalog — later in the knowledge library.',
    );
  }
}

async function refreshMcpFromUi(lang) {
  const r = await fetch('/api/mcp/refresh', {
    method: 'POST',
    headers: tokenHeader(),
  });
  const j = await r.json();
  if (!j?.ok) throw new Error(j?.error || 'mcp-refresh-failed');
  return j;
}

/** Safe GET /api/mcp — returns structured result (no throw) for honest UI. */
export async function fetchMcpSnapshotFromApi() {
  const r = await fetch('/api/mcp', { headers: tokenHeader(), cache: 'no-store' });
  let j = {};
  try {
    j = await r.json();
  } catch {
    j = {};
  }
  return {
    ok: r.ok && j?.ok === true,
    status: r.status,
    error: j?.error || (!r.ok ? `http-${r.status}` : undefined),
    reason: j?.reason,
    enabled: j?.enabled,
    servers: j?.servers,
  };
}

function mcpCheckMessage(snapshot, lang) {
  if (!snapshot.enabled) return tx(lang, 'MCP выключен. Проверь лицензию и галочку включения.', 'MCP is off. Check the license and enable switch.');
  const running = (snapshot.servers || []).filter((server) => server.state === 'running');
  if (!running.length) return tx(lang, 'Соединения нет. Открой «Серверы и инструменты» для причины.', 'Not connected. Open Servers and tools for the cause.');
  const cli = running.filter((server) => server.id === 'cursor' || server.id === 'codex');
  const stdio = running.filter((server) => server.id !== 'cursor' && server.id !== 'codex');
  return tx(lang,
    `CLI доступны: ${cli.map((s) => s.label).join(', ') || '—'}; MCP stdio: ${stdio.map((s) => s.label).join(', ') || 'нет'}.`,
    `CLI available: ${cli.map((s) => s.label).join(', ') || '—'}; MCP stdio: ${stdio.map((s) => s.label).join(', ') || 'none'}.`);
}

/** Persist only the field the owner changed; other browser tabs may have newer values. */
export function mcpSavePatchForControl(id, checked) {
  if (id === 'settingLicenseActive') return { licenseActive: checked === true };
  const field = {
    settingMcpEnabled: 'enabled',
    settingMcpPrivacy: 'privacy',
    settingMcpPrimary: 'primaryConnector',
  }[id];
  return field ? { mcp: { [field]: checked === true } } : null;
}

let lastMcpSave = Promise.resolve();
let lastFailedMcpPatch = null;
export function saveMcpBlockFromUi(lang, patch = lastFailedMcpPatch) {
  if (!patch) return lastMcpSave;
  const next = lastMcpSave.catch(() => undefined).then(() => owlSave(patch, lang));
  next.then(
    () => { if (lastFailedMcpPatch === patch) lastFailedMcpPatch = null; },
    () => { lastFailedMcpPatch = patch; },
  );
  lastMcpSave = next;
  return next;
}

export function bindConnectionsSettings(opts = {}) {
  const lang = () => (opts.lang === 'en' ? 'en' : globalThis.LANG === 'en' ? 'en' : 'ru');
  const feedback = (id, ru, en) => {
    const el = document.getElementById(id);
    if (el) el.textContent = tx(lang(), ru, en);
  };

  document.addEventListener('change', async (event) => {
    const id = event.target?.id;
    if (!id || !event.target.closest('#settingsConnectionsMcp')) return;
    const box = event.target;
    if (box.dataset.busy) return;
    box.dataset.busy = '1';
    box.disabled = true;
    let savedOwl;
    try {
      if (['settingLicenseActive', 'settingMcpEnabled', 'settingMcpPrivacy', 'settingMcpPrimary'].includes(id)) {
        savedOwl = await saveMcpBlockFromUi(lang(), mcpSavePatchForControl(id, box.checked));
        feedback('settingMcpFeedback', 'Настройки сохранены. Подключаю инструменты…', 'Settings saved. Connecting tools…');
        try {
          const snapshot = await refreshMcpFromUi(lang());
          lastMcpApiSnapshot = { ok: true, ...snapshot };
          if (connectionSchemaVisible) {
            const root = document.getElementById('settingsConnectionsMcp');
            const dashboard = typeof globalThis.D !== 'undefined' ? globalThis.D : { owl: savedOwl || {}, mcp: {} };
            if (root) applyConnectionCheckUi(root, dashboard, lang(), lastMcpApiSnapshot);
          }
          feedback('settingMcpFeedback', mcpCheckMessage(snapshot, 'ru'), mcpCheckMessage(snapshot, 'en'));
        } catch {
          feedback('settingMcpFeedback', 'Настройки сохранены, но MCP пока не подключился. Проверь соединение.', 'Settings saved, but MCP did not connect. Check connection.');
        }
      } else if (id === 'settingLlmRoute') {
        savedOwl = await owlSave(patchFromLlmRoute(box.value), lang());
        feedback('settingLlmFeedback', 'Маршрут архитектора сохранён.', 'Architect route saved.');
      } else if (id === 'settingLlmModeAdvanced') {
        savedOwl = await owlSave({ reasoning: { mode: box.value } }, lang());
        feedback('settingLlmFeedback', 'Расширенный режим сохранён.', 'Advanced mode saved.');
      } else if (id === 'settingLlmHero') {
        savedOwl = await owlSave({ planning: { defaultHero: box.value } }, lang());
        feedback('settingLlmFeedback', 'Персонаж планирования сохранён.', 'Planning character saved.');
      } else if (id === 'settingLlmGeminiModel') {
        savedOwl = await owlSave({ gemini: { model: box.value.trim() } }, lang());
        feedback('settingLlmFeedback', 'Модель Gemini сохранена.', 'Gemini model saved.');
      }
      if (savedOwl) document.dispatchEvent(new CustomEvent('vabes-owl-settings-saved', { detail: { owl: savedOwl } }));
      if (typeof opts.onSaved === 'function') opts.onSaved(savedOwl);
    } catch {
      document.dispatchEvent(new Event('vabes-owl-settings-save-failed'));
      feedback(
        id.startsWith('settingMcp') || id === 'settingLicenseActive' ? 'settingMcpFeedback' : 'settingLlmFeedback',
        'Не удалось сохранить.',
        'Could not save.',
      );
    } finally {
      delete box.dataset.busy;
      box.disabled = false;
      if (typeof opts.onRender === 'function') opts.onRender();
    }
  });

  document.addEventListener('click', async (event) => {
    if (event.target?.id === 'settingMcpSave') {
      const btn = event.target;
      btn.disabled = true;
      try {
        const savedOwl = await saveMcpBlockFromUi(lang());
        feedback('settingMcpFeedback', 'Сохранено. Подключаю инструменты…', 'Saved. Connecting tools…');
        document.dispatchEvent(new CustomEvent('vabes-owl-settings-saved', { detail: { owl: savedOwl } }));
        if (typeof opts.onSaved === 'function') opts.onSaved(savedOwl);
        try {
          const snapshot = await refreshMcpFromUi(lang());
          lastMcpApiSnapshot = { ok: true, ...snapshot };
          if (connectionSchemaVisible) {
            const root = document.getElementById('settingsConnectionsMcp');
            const dashboard = typeof globalThis.D !== 'undefined' ? globalThis.D : { owl: savedOwl || {}, mcp: {} };
            if (root) applyConnectionCheckUi(root, dashboard, lang(), lastMcpApiSnapshot);
          }
          feedback('settingMcpFeedback', mcpCheckMessage(snapshot, 'ru'), mcpCheckMessage(snapshot, 'en'));
        } catch {
          feedback('settingMcpFeedback', 'Сохранено, но соединение не установлено. Нажми «Проверить соединение».', 'Saved, but not connected. Press Check connection.');
        }
      } catch {
        document.dispatchEvent(new Event('vabes-owl-settings-save-failed'));
        feedback('settingMcpFeedback', 'Не удалось сохранить.', 'Could not save.');
      } finally {
        btn.disabled = false;
        if (typeof opts.onRender === 'function') opts.onRender();
      }
      return;
    }
    if (event.target?.id === 'settingMcpCheck') {
      const btn = event.target;
      const root = document.getElementById('settingsConnectionsMcp');
      btn.disabled = true;
      feedback('settingMcpFeedback', 'Считываю состояние с сервера…', 'Reading server state…');
      try {
        const apiResult = { ok: true, ...(await refreshMcpFromUi(lang())) };
        lastMcpApiSnapshot = apiResult;
        if (typeof globalThis.tick === 'function') await globalThis.tick();
        const dashboard = typeof globalThis.D !== 'undefined' ? globalThis.D : { owl: {}, mcp: {} };
        if (root) applyConnectionCheckUi(root, dashboard, lang(), apiResult);
        if (apiResult.ok) {
          feedback('settingMcpFeedback', mcpCheckMessage(apiResult, 'ru'), mcpCheckMessage(apiResult, 'en'));
        } else if (apiResult.error === 'mcp-disabled') {
          feedback(
            'settingMcpFeedback',
            'MCP-хост выключен на сервере. См. схему соединения.',
            'MCP host is off on the server. See the connection map.',
          );
        } else {
          feedback(
            'settingMcpFeedback',
            'MCP API не отвечает. См. схему соединения.',
            'MCP API is unavailable. See the connection map.',
          );
        }
        if (typeof opts.onRender === 'function') opts.onRender();
      } catch (error) {
        const hostOff = String(error?.message || '').includes('mcp-disabled');
        feedback(
          'settingMcpFeedback',
          hostOff ? 'MCP-хост выключен на сервере. Проверь лицензию и настройку MCP.' : 'Не удалось проверить MCP. Смотри состояние сервера и повтори проверку.',
          hostOff ? 'MCP host is off. Check the license and MCP setting.' : 'Could not check MCP. Inspect the server status and retry.',
        );
      } finally {
        btn.disabled = false;
      }
      return;
    }
    if (event.target?.id !== 'settingMcpRefresh') return;
    const btn = event.target;
    btn.disabled = true;
    try {
      const snapshot = await refreshMcpFromUi(lang());
      lastMcpApiSnapshot = { ok: true, ...snapshot };
      const root = document.getElementById('settingsConnectionsMcp');
      const dashboard = typeof globalThis.D !== 'undefined' ? globalThis.D : { owl: {}, mcp: {} };
      if (connectionSchemaVisible && root) applyConnectionCheckUi(root, dashboard, lang(), lastMcpApiSnapshot);
      feedback('settingMcpFeedback', mcpCheckMessage(snapshot, 'ru'), mcpCheckMessage(snapshot, 'en'));
      if (typeof opts.onSaved === 'function') opts.onSaved();
    } catch {
      feedback('settingMcpFeedback', 'Нет связи с MCP API или хост выключен.', 'MCP API unreachable or host off.');
    } finally {
      btn.disabled = false;
      if (typeof opts.onRender === 'function') opts.onRender();
    }
  });
}

if (typeof document !== 'undefined') {
  bindConnectionsSettings({
    onSaved: () => {
      if (typeof globalThis.tick === 'function') void globalThis.tick();
    },
    onRender: () => {
      if (typeof globalThis.renderSettings === 'function') globalThis.renderSettings();
    },
  });
}

globalThis.VabesSettingsConnections = {
  render: renderConnectionsSettings,
  bind: bindConnectionsSettings,
  buildConnectionsStatusSchema,
  HEROES,
  CHANNELS,
};
