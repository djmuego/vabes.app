/**
 * Settings → Подключения: MCP vibes.app + LLM routing (loopback /api/owl + /api/mcp).
 */
import { MCP_CONNECTOR_CATALOG } from './lib/mcp-connector-catalog.mjs';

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

export function renderConnectionsSettings(dashboard, lang = 'ru') {
  const root = document.getElementById('settingsConnectionsMcp');
  if (!root) return;
  const owl = dashboard?.owl || {};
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
  if (primary && !primary.dataset.busy) primary.checked = mcpCfg.primaryConnector !== false;

  const mode = root.querySelector('#settingLlmMode');
  if (mode && document.activeElement !== mode) {
    const r = owl.reasoning || {};
    mode.value = r.mode === 'gemini' ? 'gemini' : r.mode === 'local' ? 'local' : 'subscription';
  }
  const ch = root.querySelector('#settingLlmChannel');
  if (ch && document.activeElement !== ch) {
    ch.value = owl.planning?.architectChannel || 'cursor';
  }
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

  const route = root.querySelector('#settingConnectorRoute');
  if (route) {
    const primaryOn = mcpCfg.primaryConnector !== false && mcpCfg.enabled !== false;
    const ready = mcp?.enabled && (mcp.servers || []).some((s) => s.state === 'running');
    route.textContent = primaryOn && ready
      ? tx(lang, 'Основной коннектор: MCP (stdio). CLI — запасной.', 'Primary connector: MCP (stdio). CLI is fallback.')
      : primaryOn
        ? tx(lang, 'Коннектор MCP включён; обнови серверы.', 'MCP connector on; refresh servers.')
        : tx(lang, 'Маршрут: подписка CLI.', 'Route: subscription CLI.');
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
    try {
      if (id === 'settingMcpEnabled') {
        await owlSave({ mcp: { enabled: box.checked } }, lang());
        feedback('settingMcpFeedback', 'MCP сохранён. Может понадобиться «Обновить».', 'MCP saved. You may need Refresh.');
      } else if (id === 'settingMcpPrivacy') {
        await owlSave({ mcp: { privacy: box.checked } }, lang());
        feedback('settingMcpFeedback', 'Режим приватности сохранён.', 'Privacy mode saved.');
      } else if (id === 'settingMcpPrimary') {
        await owlSave({ mcp: { primaryConnector: box.checked } }, lang());
        feedback('settingMcpFeedback', 'Приоритет коннектора сохранён.', 'Connector priority saved.');
      } else if (id === 'settingLlmMode') {
        await owlSave({ reasoning: { mode: box.value } }, lang());
        feedback('settingLlmFeedback', 'Режим маршрута сохранён.', 'Routing mode saved.');
      } else if (id === 'settingLlmChannel') {
        await owlSave({ planning: { architectChannel: box.value } }, lang());
        feedback('settingLlmFeedback', 'Канал архитектора сохранён.', 'Architect channel saved.');
      } else if (id === 'settingLlmHero') {
        await owlSave({ planning: { defaultHero: box.value } }, lang());
        feedback('settingLlmFeedback', 'Персонаж планирования сохранён.', 'Planning character saved.');
      } else if (id === 'settingLlmGeminiModel') {
        await owlSave({ gemini: { model: box.value.trim() } }, lang());
        feedback('settingLlmFeedback', 'Модель Gemini сохранена.', 'Gemini model saved.');
      }
      if (typeof opts.onSaved === 'function') opts.onSaved();
    } catch {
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
