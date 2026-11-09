/**
 * Settings → Подключения: MCP vibes.app + LLM routing (loopback /api/owl + /api/mcp).
 */
import { MCP_CONNECTOR_CATALOG } from './lib/mcp-connector-catalog.mjs';
import {
  PLANNING_DEFAULT_ARCHITECT_CHANNEL,
  PLANNING_ARCHITECT_ROUTE_AUTO_ID,
  normalizePlanningRouteSelection,
} from './lib/planning-compose-options.mjs';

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

function mcpServerSummary(mcp, lang) {
  if (!mcp?.runtime) {
    return tx(lang, 'MCP отключён переменной VABES_MCP_HOST=0.', 'MCP disabled by VABES_MCP_HOST=0.');
  }
  if (!mcp?.feature) {
    return tx(lang, 'MCP vibes.app не поднят — перезапусти табло.', 'MCP vibes.app not started — restart the dashboard.');
  }
  const servers = mcp.servers || [];
  const running = servers.filter((s) => s.state === 'running');
  const tools = running.reduce((n, s) => n + (s.toolCount || 0), 0);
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
      'Нет активных серверов — положи mcp.local.json в config и нажми «Обновить».',
      'No active servers — add mcp.local.json under config and press Refresh.',
    );
  }
  return tx(
    lang,
    `Stdio: ${running.length} сервер(ов), ${tools} инструмент(ов).`,
    `Stdio: ${running.length} server(s), ${tools} tool(s).`,
  );
}

function renderMcpConnectorCatalog(host, mcp, lang) {
  const el = host.querySelector('#settingMcpConnectorCatalog');
  if (!el) return;
  el.replaceChildren();
  const byId = new Map((mcp?.servers || []).map((s) => [s.id, s]));
  for (const entry of MCP_CONNECTOR_CATALOG) {
    const preset = entry.preset();
    const live = byId.get(preset.id);
    const state = live?.state || tx(lang, 'не в config', 'not in config');
    const row = document.createElement('div');
    row.className = 'settings-note';
    const kind =
      entry.kind === 'subscription-cli'
        ? tx(lang, 'CLI подписка', 'subscription CLI')
        : entry.kind === 'stdio'
          ? 'stdio'
          : tx(lang, 'встроенный', 'builtin');
    row.textContent = `${preset.label} · ${kind} · ${state}`;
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
    for (const id of ['gemini', 'deepseek', 'mcp-vibes-app', 'github', 'local']) {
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
    advMode.innerHTML = `<span>${tx(lang, 'Режим MCP-first', 'MCP-first mode')}</span><select id="settingLlmModeAdvanced"><option value="mcp-connector">${tx(lang, 'MCP основной (stdio)', 'MCP primary (stdio)')}</option></select>`;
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
  const primaryRow = root.querySelector('#settingMcpPrimary')?.closest('label, .settings-toggle');
  if (primaryRow) {
    primaryRow.hidden = reasoningMode === 'auto' || reasoningMode === 'subscription';
  }
  const adv = root.querySelector('#settingLlmAdvanced');
  if (adv) adv.open = reasoningMode === 'mcp-connector';
}

export function renderConnectionsSettings(dashboard, lang = 'ru') {
  const root = document.getElementById('settingsConnectionsMcp');
  if (!root) return;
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

  const status = root.querySelector('#settingMcpStatus');
  if (status) status.textContent = mcpServerSummary(mcp, lang);
  renderMcpConnectorCatalog(root, mcp, lang);
  renderMcpList(root, mcp, lang);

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
        'MCP основной (stdio). CLI — запасной.',
        'MCP primary (stdio). CLI is fallback.',
      );
    } else if (reasoningMode === 'mcp-connector' && primaryOn) {
      route.textContent = tx(lang, 'MCP основной; обнови stdio-сессии.', 'MCP primary; refresh stdio sessions.');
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

/** One-shot persist for license + MCP toggles (Settings → Подключения). */
export function collectMcpBlockSavePatch() {
  const lic = document.getElementById('settingLicenseActive');
  const en = document.getElementById('settingMcpEnabled');
  const priv = document.getElementById('settingMcpPrivacy');
  const primary = document.getElementById('settingMcpPrimary');
  return {
    licenseActive: lic?.checked === true,
    mcp: {
      enabled: en?.checked === true,
      privacy: priv?.checked === true,
      primaryConnector: primary?.checked === true,
    },
  };
}

export async function saveMcpBlockFromUi(lang) {
  return owlSave(collectMcpBlockSavePatch(), lang);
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
      if (id === 'settingMcpEnabled') {
        savedOwl = await owlSave({ mcp: { enabled: box.checked } }, lang());
        feedback('settingMcpFeedback', 'MCP сохранён. Может понадобиться «Обновить».', 'MCP saved. You may need Refresh.');
      } else if (id === 'settingMcpPrivacy') {
        savedOwl = await owlSave({ mcp: { privacy: box.checked } }, lang());
        feedback('settingMcpFeedback', 'Режим приватности сохранён.', 'Privacy mode saved.');
      } else if (id === 'settingMcpPrimary') {
        savedOwl = await owlSave({ mcp: { primaryConnector: box.checked } }, lang());
        feedback('settingMcpFeedback', 'Приоритет коннектора сохранён.', 'Connector priority saved.');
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
        id.startsWith('settingMcp') ? 'settingMcpFeedback' : 'settingLlmFeedback',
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
        feedback('settingMcpFeedback', 'Сохранено.', 'Saved.');
        document.dispatchEvent(new CustomEvent('vabes-owl-settings-saved', { detail: { owl: savedOwl } }));
        if (typeof opts.onSaved === 'function') opts.onSaved(savedOwl);
      } catch {
        document.dispatchEvent(new Event('vabes-owl-settings-save-failed'));
        feedback('settingMcpFeedback', 'Не удалось сохранить.', 'Could not save.');
      } finally {
        btn.disabled = false;
        if (typeof opts.onRender === 'function') opts.onRender();
      }
      return;
    }
    if (event.target?.id !== 'settingMcpRefresh') return;
    const btn = event.target;
    btn.disabled = true;
    try {
      await refreshMcpFromUi(lang());
      feedback('settingMcpFeedback', 'Обновление stdio завершено.', 'Stdio refresh complete.');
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

globalThis.VabesSettingsConnections = { render: renderConnectionsSettings, bind: bindConnectionsSettings, HEROES, CHANNELS };
