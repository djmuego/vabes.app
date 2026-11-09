/**
 * Settings → Подключения: MCP vibes.app + LLM routing (loopback /api/owl + /api/mcp).
 */
import { MCP_CONNECTOR_CATALOG } from './lib/mcp-connector-catalog.mjs';
import { PLANNING_DEFAULT_ARCHITECT_CHANNEL } from './lib/planning-compose-options.mjs';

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

function ensureLlmAutoModeUi(root, lang) {
  const mode = root.querySelector('#settingLlmMode');
  if (mode) {
    const want = [
      { value: 'auto', ru: 'Авто (CLI, затем MCP)', en: 'Auto (CLI, then MCP)' },
      { value: 'subscription', ru: 'Подписка CLI', en: 'Subscription CLI' },
      { value: 'gemini', ru: 'Gemini API', en: 'Gemini API' },
      { value: 'local', ru: 'Локально', en: 'Local' },
    ];
    if (!mode.dataset.mvpOptions) {
      mode.replaceChildren();
      for (const o of want) {
        const opt = document.createElement('option');
        opt.value = o.value;
        opt.textContent = tx(lang, o.ru, o.en);
        mode.append(opt);
      }
      mode.dataset.mvpOptions = '1';
    }
    let details = root.querySelector('#settingLlmAdvanced');
    if (!details) {
      details = document.createElement('details');
      details.id = 'settingLlmAdvanced';
      details.className = 'settings-advanced';
      details.innerHTML = `<summary>${tx(lang, 'Расширенные режимы', 'Advanced modes')}</summary>`;
      const advMode = document.createElement('label');
      advMode.className = 'settings-row';
      advMode.innerHTML = `<span>${tx(lang, 'Режим MCP-first', 'MCP-first mode')}</span><select id="settingLlmModeAdvanced"><option value="mcp-connector">${tx(lang, 'MCP основной (stdio)', 'MCP primary (stdio)')}</option></select>`;
      details.append(advMode);
      mode.closest('.settings-card')?.append(details) || root.append(details);
    }
  }
  if (!root.querySelector('#settingLlmAutoHint') && mode?.parentElement) {
    const hint = document.createElement('p');
    hint.className = 'settings-note';
    hint.id = 'settingLlmAutoHint';
    mode.parentElement.insertAdjacentElement('afterend', hint);
  }
}

function syncMvpArchitectChannelSelect(root, lang, owl, advanced) {
  const ch = root.querySelector('#settingLlmChannel');
  if (!ch) return;
  const selected = owl.planning?.architectChannel || PLANNING_DEFAULT_ARCHITECT_CHANNEL;
  const ids = advanced
    ? [...MVP_ARCHITECT_CHANNEL_IDS, ...ADVANCED_ARCHITECT_CHANNEL_IDS]
    : MVP_ARCHITECT_CHANNEL_IDS;
  if (ch.dataset.mvpAdvanced !== (advanced ? '1' : '0')) {
    ch.replaceChildren();
    for (const id of ids) {
      const meta = CHANNELS.find((c) => c.id === id);
      if (!meta) continue;
      const opt = document.createElement('option');
      opt.value = id;
      opt.textContent = tx(lang, meta.ru, meta.en);
      ch.append(opt);
    }
    ch.dataset.mvpAdvanced = advanced ? '1' : '0';
  }
  if (document.activeElement !== ch) {
    ch.value = ids.includes(selected) ? selected : PLANNING_DEFAULT_ARCHITECT_CHANNEL;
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
  ensureLlmAutoModeUi(root, lang);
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
  if (primary && !primary.dataset.busy) primary.checked = mcpCfg.primaryConnector !== false;

  const mode = root.querySelector('#settingLlmMode');
  const advMode = root.querySelector('#settingLlmModeAdvanced');
  if (mode && document.activeElement !== mode) {
    const r = owl.reasoning || {};
    const pick =
      r.mode === 'gemini'
        ? 'gemini'
        : r.mode === 'local'
          ? 'local'
          : r.mode === 'subscription'
            ? 'subscription'
            : r.mode === 'mcp-connector'
              ? 'auto'
              : 'auto';
    mode.value = pick;
    if (advMode && document.activeElement !== advMode) {
      advMode.value = r.mode === 'mcp-connector' ? 'mcp-connector' : 'mcp-connector';
    }
  }
  const channelsAdvanced =
    reasoningMode === 'gemini' ||
    reasoningMode === 'mcp-connector' ||
    ADVANCED_ARCHITECT_CHANNEL_IDS.includes(String(owl.planning?.architectChannel || ''));
  syncMvpArchitectChannelSelect(root, lang, owl, channelsAdvanced);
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
    const primaryOn = mcpCfg.primaryConnector !== false && mcpCfg.enabled !== false;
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
      } else if (id === 'settingLlmModeAdvanced') {
        await owlSave({ reasoning: { mode: box.value } }, lang());
        feedback('settingLlmFeedback', 'Расширенный режим сохранён.', 'Advanced mode saved.');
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
