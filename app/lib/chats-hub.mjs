/** Global chats hub (W171/W156): CLI agent sphere + chat; terminal dock shell (backend elsewhere). */
import {
  CHATS_CHANNEL_SKINS,
  chatsChannelSkinLabel,
  normalizeChatsChannelId,
} from './chats-channel-skin.mjs';
import {
  META_ARCHITECT_STORAGE_KEY,
  ORCHESTRATOR_THREAD_ID,
  metaArchitectDisplayName,
  metaArchitectOrchestratorSubtitle,
  orchestratorDisplayName,
  planningThreadListLabel,
  projectAgentChatThreads,
  sortPlanningChatThreads,
} from './planning-chat-threads.mjs';
import { customAgentThreadShortId } from './planning-agent-networks.mjs';
import { PLANNING_DEFAULT_HERO_ID } from './planning-compose-options.mjs';
import { renderPlanningAddAgentButtonHTML } from './planning-agent-networks.mjs';
import { callLobbyStatusText, formatCallLobbyTimer } from './chats-call-lobby.mjs';
import { renderChatsMessageBlockHTML } from './chats-message-template.mjs';
import {
  CHATS_CONV_VISIBLE_LIMIT,
  tailMessageWindow,
  prependOlderMessages,
  captureScrollAnchor,
  restoreScrollAfterPrepend,
  shouldStickToBottom,
} from './chats-incremental-render.mjs';
import { createStreamUiThrottle, renderConvPendingAssistantRowHTML } from './chats-streaming-ui.mjs';
import { renderConvFailureRowHTML } from './chats-conv-error-row.mjs';

/** @type {ReadonlyArray<{ id: string, labelRu: string, labelEn: string, glyph: string }>} */
export const CHATS_CLI_AGENTS = Object.freeze(
  Object.values(CHATS_CHANNEL_SKINS).map((s) => ({
    id: s.id,
    labelRu: s.labelRu,
    labelEn: s.labelEn,
    glyph: s.glyph,
  })),
);

function tr(language, ru, en) {
  return language === 'en' ? en : ru;
}

/** W156 placeholder — coarse fill estimate from history size (not token-accurate yet). */
export function chatsContextWindowPercent(messages, messageCap = 200, charBudget = 120_000) {
  const list = Array.isArray(messages) ? messages : [];
  const chars = list.reduce((n, m) => n + String(m?.text || m?.payload || '').length, 0);
  const byCount = Math.round((list.length / Math.max(1, messageCap)) * 100);
  const byChars = Math.round((chars / Math.max(1, charBudget)) * 100);
  return Math.max(0, Math.min(100, Math.max(byCount, byChars)));
}

/**
 * @param {(s: string) => string} esc
 * @param {'ru' | 'en'} language
 * @param {Array<{ key: string, name: string }>} projects
 * @param {string | null | undefined} selectedKey
 */
export function renderChatsProjectPickerHTML(esc, language, projects, selectedKey) {
  const label = tr(language, 'Проект', 'Project');
  const rows = (Array.isArray(projects) ? projects : []).filter((p) => p && p.key && p.key !== 'all');
  const selected = String(selectedKey || '').trim();
  const options = rows.length
    ? rows
        .map(
          (p) =>
            `<option value="${esc(String(p.key))}"${String(p.key) === selected ? ' selected' : ''}>${esc(String(p.name || p.key))}</option>`,
        )
        .join('')
    : `<option value="" disabled selected>${esc(tr(language, 'Нет проектов', 'No projects'))}</option>`;
  return `<label class="chats-hub-picker">
    <span class="chats-hub-picker-label">${esc(label)}</span>
    <select id="chatsHubProject" name="chatsProject" data-chats-project-select${rows.length ? '' : ' disabled'} aria-label="${esc(label)}">${options}</select>
  </label>`;
}

/**
 * @param {(s: string) => string} esc
 * @param {'ru' | 'en'} language
 * @param {number} percent
 */
export function renderChatsContextMeterHTML(esc, language, percent) {
  const pct = Math.max(0, Math.min(100, Number(percent) || 0));
  const cap = esc(tr(language, 'Окно контекста', 'Context window'));
  const hint = esc(
    tr(
      language,
      'Оценка по объёму контекста Vabes.',
      'Estimate based on the Vabes chat context.',
    ),
  );
  const tone = pct >= 85 ? 'warn' : pct >= 60 ? 'mid' : 'ok';
  return `<div class="chats-hub-context-meter" data-chats-context-meter data-tone="${tone}">
    <p class="chats-hub-context-meter-cap">${cap} · <span data-chats-context-pct>${pct}</span>%</p>
    <div class="chats-hub-context-track" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="${cap}">
      <span class="chats-hub-context-fill" style="width:${pct}%"></span>
    </div>
    <p class="chats-hub-context-note mut">${hint}</p>
  </div>`;
}

/**
 * CLI communication sphere — pick Cursor / Codex / Claude Code for the chat route.
 * @param {(s: string) => string} esc
 * @param {'ru' | 'en'} language
 * @param {string} [activeChannel]
 */
/** Compact CLI route control (IDE toolbar strip). */
export function renderChatsCliRouteStripHTML(esc, language, activeChannel) {
  const active = String(activeChannel || 'cursor').toLowerCase();
  const label = esc(tr(language, 'CLI', 'CLI'));
  const hint = esc(
    tr(language, 'Сообщения в выбранный CLI · вывод — в терминале', 'Messages to selected CLI · output in terminal'),
  );
  const btns = CHATS_CLI_AGENTS.map((a) => {
    const on = a.id === active;
    const short = esc(language === 'en' ? a.labelEn : a.labelRu);
    return `<button type="button" class="chats-vsc-cli-btn chats-vsc-cli-btn--${esc(a.id)}${on ? ' chats-vsc-cli-btn--on' : ''}" data-chats-cli-channel="${esc(a.id)}" aria-pressed="${on ? 'true' : 'false'}" title="${short}"><span class="chats-vsc-cli-glyph" aria-hidden="true">${esc(a.glyph)}</span><span class="chats-vsc-cli-name">${short}</span></button>`;
  }).join('');
  return `<div class="chats-vsc-cli-strip" data-chats-cli-strip role="group" aria-label="${label}">
    <span class="chats-vsc-cli-label">${label}</span>
    <div class="chats-vsc-cli-btns">${btns}</div>
    <span class="chats-vsc-cli-hint" title="${hint}">↓</span>
  </div>`;
}

export function renderChatsCliSphereHTML(esc, language, activeChannel) {
  const active = String(activeChannel || 'cursor').toLowerCase();
  const isCli = CHATS_CLI_AGENTS.some((a) => a.id === active);
  const effective = isCli ? active : 'cursor';
  const cap = esc(tr(language, 'Сфера CLI-агентов', 'CLI agent sphere'));
  const sub = esc(
    tr(
      language,
      'Сообщения идут в выбранный CLI. Поток вывода — в терминале агента внизу.',
      'Messages route to the selected CLI. Stream output lives in that agent’s terminal below.',
    ),
  );
  const pills = CHATS_CLI_AGENTS.map((a) => {
    const on = a.id === effective;
    const name = esc(language === 'en' ? a.labelEn : a.labelRu);
    return `<button type="button" class="chats-hub-sphere-pill${on ? ' chats-hub-sphere-pill--on' : ''}" data-chats-cli-channel="${esc(a.id)}" aria-pressed="${on ? 'true' : 'false'}" title="${name}">
      <span class="chats-hub-sphere-glyph" aria-hidden="true">${esc(a.glyph)}</span>
      <span class="chats-hub-sphere-name">${name}</span>
    </button>`;
  }).join('');
  return `<section class="chats-hub-sphere" data-chats-sphere aria-label="${cap}">
    <div class="chats-hub-sphere-head">
      <h2 class="chats-hub-sphere-title">${cap}</h2>
      <p class="chats-hub-sphere-sub mut">${sub}</p>
    </div>
    <div class="chats-hub-sphere-orbit" role="group" aria-label="${cap}">${pills}</div>
  </section>`;
}

/**
 * Per-agent terminal dock shell — Agent 2 wires xterm/node-pty into each slot.
 * @param {(s: string) => string} esc
 * @param {'ru' | 'en'} language
 * @param {string} [activeTerminalChannel]
 */
export function renderChatsAgentTerminalDockHTML(esc, language, activeTerminalChannel) {
  const active = String(activeTerminalChannel || 'cursor').toLowerCase();
  const dockLabel = esc(tr(language, 'Терминалы агентов', 'Agent terminals'));
  const stub = esc(tr(language, 'Вывод CLI появится здесь после подключения бэкенда.', 'CLI output will appear here once the backend is connected.'));
  const tabs = CHATS_CLI_AGENTS.map((a) => {
    const on = a.id === active;
    const name = esc(language === 'en' ? a.labelEn : a.labelRu);
    return `<button type="button" class="chats-hub-term-tab${on ? ' chats-hub-term-tab--on' : ''}" role="tab" id="chats-term-tab-${esc(a.id)}" data-chats-terminal-tab="${esc(a.id)}" aria-selected="${on ? 'true' : 'false'}" aria-controls="chats-term-panel-${esc(a.id)}" tabindex="${on ? '0' : '-1'}">${name}</button>`;
  }).join('');
  const panels = CHATS_CLI_AGENTS.map((a) => {
    const on = a.id === active;
    const name = esc(language === 'en' ? a.labelEn : a.labelRu);
    return `<div class="chats-hub-term-panel" role="tabpanel" id="chats-term-panel-${esc(a.id)}" data-chats-terminal-panel="${esc(a.id)}" data-chats-terminal-slot="${esc(a.id)}" aria-labelledby="chats-term-tab-${esc(a.id)}"${on ? '' : ' hidden'}>
      <p class="chats-hub-term-stub mut" data-chats-terminal-stub>${stub}</p>
      <p class="chats-hub-term-agent mut" data-chats-terminal-agent="${esc(a.id)}">${name}</p>
    </div>`;
  }).join('');
  return `<section class="chats-hub-terminal-dock" data-chats-terminal-dock aria-label="${dockLabel}">
    <header class="chats-hub-terminal-head">
      <h2 class="chats-hub-terminal-title">${dockLabel}</h2>
      <p class="chats-hub-terminal-hint mut">${esc(tr(language, 'Свой терминал у каждого агента — внутри чата.', 'Each agent has its own terminal inside the chat.'))}</p>
    </header>
    <div class="chats-hub-terminal-tabs" role="tablist" aria-label="${dockLabel}">${tabs}</div>
    <div class="chats-hub-terminal-panels">${panels}</div>
  </section>`;
}

function resolveGlobalOrchestratorMeta(threadsByProject, language) {
  const map =
    threadsByProject && typeof threadsByProject === 'object' && !Array.isArray(threadsByProject)
      ? threadsByProject
      : {};
  for (const list of Object.values(map)) {
    const rows = Array.isArray(list) ? list : [];
    const found =
      rows.find((t) => String(t?.id) === ORCHESTRATOR_THREAD_ID) || rows.find((t) => t?.orchestrator);
    if (found) return found;
  }
  return {
    id: ORCHESTRATOR_THREAD_ID,
    heroId: PLANNING_DEFAULT_HERO_ID,
    nickname: metaArchitectDisplayName(language),
    channel: 'codex',
    pinned: true,
    orchestrator: true,
  };
}

function chatBusyAttrs(busyChats, projectKey, threadId) {
  const busy = busyChats?.has(`${projectKey}|${threadId}`) === true;
  return ` data-chat-busy="${busy}" aria-busy="${busy}"`;
}

function renderChatLastMessageTime(esc, language, value) {
  const stamp = Number(value);
  if (!Number.isFinite(stamp) || stamp <= 0) return '';
  const date = new Date(stamp);
  if (Number.isNaN(date.getTime())) return '';
  const locale = language === 'en' ? 'en-US' : 'ru-RU';
  const label = date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
  return `<time class="chats-vsc-agent-last" data-chats-last-message datetime="${esc(date.toISOString())}" title="${esc(date.toLocaleString(locale))}">${esc(label)}</time>`;
}

function renderChatMoreButton(esc, language, projectKey, threadId, forVabes = false) {
  const label = esc(tr(language, 'Действия с чатом', 'Chat actions'));
  return `<button type="button" class="chats-vsc-agent-more" data-chats-agent-more data-chats-project-key="${esc(String(projectKey))}" data-planning-chat-id="${esc(String(threadId))}" data-chats-vabes="${forVabes}" aria-label="${label}" title="${label}">⋯</button>`;
}

export const CHATS_PROJECT_COLORS = Object.freeze([
  { id: 'default', value: '', ru: 'Обычный', en: 'Default' },
  { id: 'blue', value: '#60a5fa', ru: 'Синий', en: 'Blue' },
  { id: 'violet', value: '#a78bfa', ru: 'Фиолетовый', en: 'Violet' },
  { id: 'green', value: '#34d399', ru: 'Зелёный', en: 'Green' },
  { id: 'amber', value: '#fbbf24', ru: 'Янтарный', en: 'Amber' },
  { id: 'coral', value: '#fb7185', ru: 'Коралловый', en: 'Coral' },
]);

function chatsProjectAppearanceKey(projectKey) {
  return `tb6.chats.project.appearance.v1.${encodeURIComponent(String(projectKey || ''))}`;
}

export function loadChatsProjectAppearance(storage, projectKey, fallbackIcon = '') {
  const icons = globalThis.VabesProjectIcons;
  const fallback = icons?.valid?.(fallbackIcon) ? fallbackIcon : '';
  if (!projectKey) return { icon: fallback, color: 'default' };
  try {
    const stored = JSON.parse(storage?.getItem(chatsProjectAppearanceKey(projectKey)) || 'null');
    return {
      icon: icons?.valid?.(stored?.icon) ? stored.icon : fallback,
      color: CHATS_PROJECT_COLORS.some((item) => item.id === stored?.color) ? stored.color : 'default',
    };
  } catch {
    return { icon: fallback, color: 'default' };
  }
}

export function saveChatsProjectAppearance(storage, projectKey, icon, color) {
  if (!storage?.setItem || !projectKey || !globalThis.VabesProjectIcons?.valid?.(icon) ||
      !CHATS_PROJECT_COLORS.some((item) => item.id === color)) return false;
  try {
    storage?.setItem(chatsProjectAppearanceKey(projectKey), JSON.stringify({ icon, color }));
    return true;
  } catch {
    return false;
  }
}

function renderChatsVscOrchestratorHTML(esc, language, threadsByProject, activeThreadId, navFocus, busyChats, lastMessageAt) {
  const orch = resolveGlobalOrchestratorMeta(threadsByProject, language);
  const heroId = esc(String(orch?.heroId || PLANNING_DEFAULT_HERO_ID));
  const name = 'Vabes';
  const on = navFocus !== 'project' && String(activeThreadId || ORCHESTRATOR_THREAD_ID) === ORCHESTRATOR_THREAD_ID;
  const heading = esc(tr(language, 'Мультиоркестратор', 'Multi-orchestrator'));
  const newChatLabel = esc(tr(language, 'Новый чат с архитектором', 'New chat with the architect'));
  return `<section class="chats-vsc-orchestrator" data-chats-orchestrator data-chats-project-key="${esc(META_ARCHITECT_STORAGE_KEY)}" aria-labelledby="chats-vsc-orchestrator-heading">
    <div class="chats-vsc-sidebar-cap-row"><p class="chats-vsc-sidebar-cap" id="chats-vsc-orchestrator-heading">${heading}</p><button type="button" class="chats-vsc-cap-add" data-chats-orchestrator-new title="${newChatLabel}" aria-label="${newChatLabel}">+</button></div>
    <div class="chats-vsc-orchestrator-row${on ? ' chats-vsc-orchestrator-row--on' : ''}">
    <button type="button" class="ppl-planning-chat-item ppl-planning-chat-item--orchestrator chats-vsc-orchestrator-card${on ? ' ppl-planning-chat-item--on' : ''}" data-orchestrator-rail data-planning-chat-id="${esc(ORCHESTRATOR_THREAD_ID)}" data-chats-project-key="${esc(META_ARCHITECT_STORAGE_KEY)}" data-hero-id="${heroId}" aria-current="${on ? 'true' : 'false'}"${chatBusyAttrs(busyChats, META_ARCHITECT_STORAGE_KEY, ORCHESTRATOR_THREAD_ID)} title="${name}">
      <span class="ppl-session-avatar chats-vsc-orchestrator-avatar" data-hero-id="${heroId}"></span>
      <span class="chats-vsc-orchestrator-copy">
        <span class="chats-vsc-orchestrator-name">${name}</span>
      </span>
    </button>
    ${renderChatLastMessageTime(esc, language, lastMessageAt)}
    </div>
  </section>`;
}

function renderChatsVscProjectAgentsHTML(
  esc,
  language,
  agentThreads,
  activeThreadId,
  projectKey,
  selectedProjectKey,
  busyChats,
) {
  const agents = projectAgentChatThreads(agentThreads).concat(
    (Array.isArray(agentThreads) ? agentThreads : []).filter((thread) =>
      thread && !thread.archived && /^lane-\d+$/.test(String(thread.id || '')),
    ),
  );
  const highlight = String(projectKey) === String(selectedProjectKey);
  const items = agents
    .map((t) => {
      const id = esc(String(t.id || ''));
      const on = highlight && String(t.id) === String(activeThreadId || '');
      const nick = esc(planningThreadListLabel(t, language) || String(t.id || ''));
      const short = customAgentThreadShortId(String(t.id || ''));
      const nets = Array.isArray(t.channels) ? t.channels.length : t.channel ? 1 : 0;
      const netBadge =
        nets > 1
          ? ` · ${esc(tr(language, `${nets} сети`, `${nets} nets`))}`
          : '';
      const heroId = esc(String(t.heroId || PLANNING_DEFAULT_HERO_ID));
      const isOrch = String(t.id) === ORCHESTRATOR_THREAD_ID || t.orchestrator;
      const cls = [
        'ppl-planning-chat-item',
        'chats-vsc-agent-btn',
        isOrch ? 'ppl-planning-chat-item--orchestrator' : '',
        on ? 'ppl-planning-chat-item--on' : '',
        t.live ? 'ppl-planning-chat-item--live' : '',
      ]
        .filter(Boolean)
        .join(' ');
      const plainNick = planningThreadListLabel(t, language) || String(t.id || '');
      const title = esc(short ? `${plainNick} · ${short}${netBadge}` : `${plainNick}${netBadge}`);
      return `<li role="none"><button type="button" class="${cls}" data-planning-chat-id="${id}" data-planning-session-no="${esc(String(t.sessionNo || ''))}" data-chats-project-key="${esc(String(projectKey))}" data-hero-id="${heroId}"${chatBusyAttrs(busyChats, projectKey, t.id)} title="${title}" aria-current="${on ? 'true' : 'false'}"><span class="ppl-session-avatar" data-hero-id="${heroId}"></span><span class="chats-vsc-agent-label">${nick}${netBadge}</span></button>${renderChatLastMessageTime(esc, language, t.lastMessageAt)}</li>`;
    })
    .join('');
  // The «+ agent» button now sits on the project row itself (owner 11.11).
  return `<div class="chats-vsc-project-agents" data-chats-project-agents data-chats-project-key="${esc(String(projectKey))}">
    <ul class="chats-vsc-agent-list" role="group" aria-label="${esc(String(projectKey))}">${items}</ul>
  </div>`;
}

function renderChatsVscSidebar(esc, language, projects, projectKey, threadsByProject, activeThreadId, navFocus, busyChats, metaLastMessageAt) {
  const seen = new Set();
  const rows = (Array.isArray(projects) ? projects : []).filter((p) => {
    if (!p || !p.key || p.key === 'all') return false;
    if (seen.has(p.key)) return false;
    seen.add(p.key);
    return true;
  });
  const selected = String(projectKey || '').trim();
  const projectsCap = esc(tr(language, 'Проекты', 'Projects'));
  const addProjectLabel = esc(tr(language, 'Добавить проект', 'Add project'));
  const collapseLabel = esc(tr(language, 'Свернуть меню чатов', 'Collapse chat menu'));
  const searchLabel = esc(tr(language, 'Поиск', 'Search'));
  const archiveLabel = esc(tr(language, 'Архив', 'Archive'));
  const archiveTitle = esc(tr(language, 'Архив текущего диалога', 'Archive for this chat'));
  const noMatches = esc(tr(language, 'Ничего не найдено', 'No results'));
  const map =
    threadsByProject && typeof threadsByProject === 'object' && !Array.isArray(threadsByProject)
      ? threadsByProject
      : {};
  const tree = rows.length
    ? rows
        .map((p) => {
          const pk = String(p.key);
          const on = navFocus === 'project' && pk === selected;
          const projectThreads = Array.isArray(map[pk]) ? map[pk] : [];
          const nested = renderChatsVscProjectAgentsHTML(
            esc,
            language,
            projectThreads,
            activeThreadId,
            pk,
            navFocus === 'project' ? selected : '',
            busyChats,
          );
          const branch = !!nested;
          const expanded = (() => {
            try { return globalThis.localStorage?.getItem(`tb6.chats.project.collapsed.${pk}`) !== '1'; }
            catch { return true; }
          })();
          const busyChild = [...(busyChats || [])].some((chatKey) => String(chatKey).startsWith(`${pk}|`));
          const appearance = loadChatsProjectAppearance(globalThis.localStorage, pk, p.icon);
          const iconSvg = globalThis.VabesProjectIcons?.valid?.(appearance.icon)
            ? globalThis.VabesProjectIcons.svg(appearance.icon)
            : '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M2.5 5.5h5l1.7 2h8.3v8.8H2.5z"/></svg>';
          const color = CHATS_PROJECT_COLORS.find((item) => item.id === appearance.color)?.value || '';
          const menuLabel = esc(tr(language, `Изменить иконку и цвет ${String(p.name || pk)}`, `Change icon and color for ${String(p.name || pk)}`));
          return `<li class="chats-vsc-tree-item${on ? ' chats-vsc-tree-item--on' : ''}${branch ? ' chats-vsc-tree-item--branch' : ''}" data-chat-busy-child="${busyChild}">
            <div class="chats-vsc-tree-row" data-chats-project-row="${esc(pk)}">
            <button type="button" class="chats-vsc-tree-toggle" data-chats-project-toggle="${esc(pk)}" aria-expanded="${expanded ? 'true' : 'false'}" aria-label="${esc(tr(language, `Свернуть или раскрыть ${String(p.name || pk)}`, `Collapse or expand ${String(p.name || pk)}`))}" title="${esc(tr(language, 'Нажми — свернуть или раскрыть. Удерживай и тяни — поменять порядок', 'Click to collapse or expand. Hold and drag to reorder'))}"><svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 3 5 5-5 5"/></svg></button>
            <button type="button" class="chats-vsc-tree-btn" data-chats-project-pick="${esc(pk)}" aria-current="${on ? 'true' : 'false'}">
              <span class="chats-vsc-tree-icon" aria-hidden="true" data-chats-project-icon="${esc(appearance.icon || 'folder')}"${color ? ` style="color:${color}"` : ''}>${iconSvg}</span>
              <span class="chats-vsc-tree-label">${esc(String(p.name || p.key))}</span>
            </button>
            <button type="button" class="chats-vsc-project-more" data-chats-project-more="${esc(pk)}" aria-label="${menuLabel}" title="${menuLabel}">⋯</button>
            </div>
            <div data-chats-search-branch${expanded ? '' : ' hidden'}>${nested}</div>
          </li>`;
        })
        .join('')
    : `<li class="chats-vsc-tree-empty mut">${esc(tr(language, 'Нет проектов', 'No projects'))}</li>`;
  const sensorsLabel = esc(tr(language, 'Нагрузка системы', 'System load'));
  const sensorRows = [['cpu', 'CPU'], ['ram', 'RAM'], ['disk', 'D:']]
    .map(([key, label]) => `<span class="system-usage-reading" data-sidebar-sensor="${key}">${label} <span data-sidebar-sensor-value>—</span></span>`)
    .join('');
  return `<aside class="chats-vsc-sidebar" data-chats-vsc-sidebar>
    <div class="chats-vsc-sidebar-tools">
      <label class="chats-vsc-sidebar-search">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4 4"/></svg>
        <input type="search" placeholder="${searchLabel}" aria-label="${searchLabel}" data-chats-sidebar-search autocomplete="off" />
      </label>
      <button type="button" class="chats-vsc-sidebar-collapse" data-chats-sidebar-collapse title="${collapseLabel}" aria-label="${collapseLabel}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M5 9h14M5 15h14"/></svg></button>
      <button type="button" class="chats-vsc-sidebar-archive" data-planning-chat-history title="${archiveTitle}">
        <span class="chats-vsc-sidebar-archive-icon"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h16v11H4zM3 4h18v5H3zm9 7v6m-2-2 2 2 2-2"/></svg></span>
        <span>${archiveLabel}</span>
      </button>
    </div>
    ${renderChatsVscOrchestratorHTML(esc, language, map, activeThreadId, navFocus, busyChats, metaLastMessageAt)}
    <div class="chats-vsc-sidebar-section chats-vsc-sidebar-section--projects">
      <div class="chats-vsc-sidebar-cap-row"><p class="chats-vsc-sidebar-cap">${projectsCap}</p><button type="button" class="chats-vsc-cap-add" data-chats-project-add title="${addProjectLabel}" aria-label="${addProjectLabel}">+</button></div>
      <ul class="chats-vsc-tree">${tree}</ul><p class="chats-vsc-tree-empty mut" data-chats-sidebar-search-empty role="status" hidden>${noMatches}</p>
    </div>
    <div class="system-usage-line chats-vsc-sidebar-sensors" data-chats-sidebar-sensors role="group" aria-label="${sensorsLabel}">${sensorRows}</div>
  </aside>`;
}

export function renderChatsContextRingHTML(esc, language, percent, channelId) {
  const pct = Math.max(0, Math.min(100, Number(percent) || 0));
  const ch = normalizeChatsChannelId(channelId);
  const cap = esc(tr(language, 'Заполнение контекста', 'Context fill'));
  return `<span class="chats-vsc-ctx-ring" data-chats-context-ring data-chats-channel-ring="${esc(ch)}" style="--ctx-pct:${pct}" role="img" aria-label="${cap} ${pct}%"></span>`;
}

function renderChatsVscStatusBar(esc, language, { projectKey, channel, pct, activeThreadId, threads }) {
  const chId = normalizeChatsChannelId(channel);
  const chLabel = esc(chatsChannelSkinLabel(chId, language));
  const skin = CHATS_CHANNEL_SKINS[chId];
  const ctx = esc(tr(language, 'Контекст', 'Context'));
  const ring = renderChatsContextRingHTML(esc, language, pct, chId);
  const list = Array.isArray(threads) ? threads : [];
  const thread = list.find((t) => String(t?.id) === String(activeThreadId || ''));
  const sessionLine = thread
    ? esc(planningThreadListLabel(thread, language) || String(activeThreadId || ''))
    : esc(String(activeThreadId || ''));
  const short = thread ? customAgentThreadShortId(String(thread.id || activeThreadId)) : '';
  const sessionItem = activeThreadId
    ? `<span class="chats-vsc-status-item" data-chats-status-session title="${short ? esc(`id ${short}`) : sessionLine}">${sessionLine}</span>`
    : '';
  return `<footer class="chats-vsc-statusbar" role="contentinfo" data-chats-status-channel-id="${esc(chId)}">
    <span class="chats-vsc-status-item chats-vsc-status-item--channel" data-chats-status-channel><span class="chats-vsc-status-glyph" aria-hidden="true">${esc(skin.glyph)}</span>${chLabel}</span>
    <span class="chats-vsc-status-item" data-chats-status-project>${projectKey ? esc(projectKey) : esc(tr(language, 'проект не выбран', 'no project'))}</span>
    ${sessionItem}
    <span class="chats-vsc-status-item chats-vsc-status-item--grow chats-vsc-status-ctx" data-chats-context-meter-inline">${ring}<span class="chats-vsc-ctx-label">${ctx} <span data-chats-context-pct>${pct}</span>%</span></span>
    <span class="chats-vsc-status-item">UTF-8</span>
    <span class="chats-vsc-status-item">${esc(tr(language, 'Среда разработки', 'Dev workspace'))}</span>
  </footer>`;
}

/** Claude Code «open in terminal» menu (AUD-09A). */
export function renderChatsClaudeExternalOpenMenu(esc, language, channel, openOutside = false) {
  const ch = normalizeChatsChannelId(channel);
  const label = esc(tr(language, 'Открыть в…', 'Open in…'));
  const terminal = esc(tr(language, 'Claude Code в терминале', 'Claude Code in terminal'));
  const copy = esc(tr(language, 'Скопировать команду', 'Copy command'));
  const hint = esc(tr(
    language,
    'На телефоне: в открывшейся сессии наберите /remote-control — беседа появится в приложении Claude и на claude.ai/code',
    'On your phone: type /remote-control in the opened session — the chat appears in the Claude app and at claude.ai/code',
  ));
  const wrongRoute = esc(tr(language, 'Пока только для маршрута Claude', 'Claude route only for now'));
  if (ch !== 'claude') {
    return `<details class="chats-vsc-external-open" data-chats-external-open data-chats-external-state="wrong-route">
    <summary class="chats-vsc-chat-head-btn" title="${wrongRoute}">${label}</summary>
    <div class="chats-vsc-chat-head-menu" role="menu">
      <button type="button" role="menuitem" data-chats-external-open-terminal disabled>${terminal}</button>
      <button type="button" role="menuitem" data-chats-external-open-copy disabled>${copy}</button>
      <p class="mut chats-vsc-external-open-hint">${wrongRoute}</p>
    </div>
  </details>`;
  }
  return `<details class="chats-vsc-external-open" data-chats-external-open data-chats-external-state="${openOutside ? 'open' : 'ready'}">
    <summary class="chats-vsc-chat-head-btn" aria-label="${label}" title="${label}"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M12 3v12"/><path d="m7 8 5-5 5 5"/><path d="M5 21h14"/></svg></summary>
    <div class="chats-vsc-chat-head-menu" role="menu">
      <button type="button" role="menuitem" data-chats-external-open-terminal${openOutside ? ' disabled' : ''}>${terminal}</button>
      <button type="button" role="menuitem" data-chats-external-open-copy>${copy}</button>
      <p class="mut chats-vsc-external-open-hint">${hint}</p>
    </div>
  </details>`;
}

export function renderChatsClaudeExternalOpenBanner(esc, language, openOutside = false) {
  if (!openOutside) {
    return `<div class="chats-vsc-external-banner" data-chats-external-banner hidden></div>`;
  }
  const text = esc(tr(
    language,
    'Беседа открыта в Claude Code — пишите там. Закройте вкладку терминала или верните управление, чтобы снова писать в Vabes.',
    'This chat is open in Claude Code — continue there. Close the terminal tab or reclaim control to write in Vabes again.',
  ));
  const reclaim = esc(tr(language, 'Вернуть управление', 'Reclaim control'));
  return `<div class="chats-vsc-external-banner" data-chats-external-banner role="status" aria-live="polite">
    <p>${text}</p>
    <button type="button" class="btn btn--ghost" data-chats-external-reclaim>${reclaim}</button>
  </div>`;
}

/** Slim chat title row (replaces removed titlebar + VS Code tab). */
function renderChatsVscChatHead(esc, language, projectKey, projectName, threads, activeThreadId, activeChatName, workspaceOpen = true, orchestratorScope = false, channel = 'cursor', externalOpenOutside = false) {
  if (!projectKey) return '';
  const list = Array.isArray(threads) ? threads : [];
  const thread = list.find((t) => String(t?.id) === String(activeThreadId || ORCHESTRATOR_THREAD_ID));
  const threadLabel =
    activeThreadId === ORCHESTRATOR_THREAD_ID
      ? esc(orchestratorScope ? tr(language, 'Мультиоркестратор', 'Multi-orchestrator') : tr(language, 'Метаархитектор', 'Meta-architect'))
      : esc(planningThreadListLabel(thread, language) || String(thread?.nickname || orchestratorDisplayName(language)));
  const proj = orchestratorScope || projectKey === 'vabes' ? 'Vabes' : esc(String(projectName || projectKey));
  const chatName = esc(String(activeChatName || tr(language, 'Основной диалог', 'Main chat')));
  const callLabel = esc(tr(language, 'Позвонить Vabes', 'Call Vabes'));
  const expandLabel = esc(tr(language, 'Показать меню чатов', 'Show chat menu'));
  return `<header class="chats-vsc-chat-head" data-chats-chat-head aria-label="${proj}">
    <button type="button" class="chats-vsc-sidebar-expand" data-chats-sidebar-expand title="${expandLabel}" aria-label="${expandLabel}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M5 9h14M5 15h14"/></svg></button>
    <div class="chats-vsc-chat-head-copy">
    <span class="chats-vsc-chat-head-title">
    <span class="chats-vsc-chat-head-project">${proj}</span>
    <span class="chats-vsc-chat-head-sep" aria-hidden="true">·</span>
    <span class="chats-vsc-chat-head-thread">${threadLabel}</span>
    </span>
    <span class="chats-vsc-chat-head-name" title="${chatName}">${chatName}</span>
    </div>
    <button type="button" class="chats-vsc-architect-mode" data-architect-mode-chip data-mode="advice" aria-pressed="false">${esc(tr(language, 'Совет', 'Advice'))}</button>
    <div class="chats-vsc-chat-head-actions" data-chats-chat-head-actions>
      <span class="chats-vsc-voice-status" data-chats-voice-status role="status" aria-live="polite" hidden></span>
      ${renderChatsClaudeExternalOpenMenu(esc, language, channel, externalOpenOutside)}
      <button type="button" class="chats-vsc-chat-head-btn chats-vsc-chat-head-btn--call chats-vsc-chat-head-call" data-planning-voice-call aria-pressed="false" aria-label="${callLabel}" title="${callLabel}"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h3l1.4 4-1.8 1.8a15 15 0 0 0 6.6 6.6L17 13.6l4 1.4v3a3 3 0 0 1-3.3 3A18 18 0 0 1 3 6.3 3 3 0 0 1 6 3Z"/></svg></button>
      <button type="button" class="chats-vsc-workspace-toggle" data-chats-workspace-toggle aria-label="${esc(workspaceOpen ? tr(language, 'Развернуть чат', 'Expand chat') : tr(language, 'Показать рабочую область', 'Show workspace'))}" title="${esc(workspaceOpen ? tr(language, 'Развернуть чат', 'Expand chat') : tr(language, 'Показать рабочую область', 'Show workspace'))}" aria-expanded="${workspaceOpen}"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M14 4v16"/></svg></button>
    </div>
  </header>`;
}

function renderChatsVscThreadDockRowHTML(esc, language, threads, activeThreadId, projectKey, busyChats) {
  const cap = esc(tr(language, 'Диалоги проекта', 'Project chats'));
  const list = sortPlanningChatThreads((Array.isArray(threads) ? threads : []).filter((t) => t && !t.archived));
  const meta = {
    id: ORCHESTRATOR_THREAD_ID,
    nickname: metaArchitectDisplayName(language),
    heroId: PLANNING_DEFAULT_HERO_ID,
  };
  const rows = list.some((t) => String(t.id) === ORCHESTRATOR_THREAD_ID)
    ? list
    : [meta, ...list];
  const chips = rows
    .map((t) => {
      const id = String(t.id || '');
      const on = String(activeThreadId || ORCHESTRATOR_THREAD_ID) === id;
      const nick = esc(planningThreadListLabel(t, language) || id);
      const heroId = esc(String(t.heroId || PLANNING_DEFAULT_HERO_ID));
      return `<button type="button" class="chats-vsc-thread-chip ppl-planning-chat-item${on ? ' ppl-planning-chat-item--on' : ''}" data-planning-chat-id="${esc(id)}" data-chats-project-key="${esc(String(projectKey || ''))}" data-hero-id="${heroId}" aria-current="${on ? 'true' : 'false'}"${chatBusyAttrs(busyChats, projectKey, id)} title="${nick}"><span class="ppl-session-avatar chats-vsc-thread-chip-avatar" data-hero-id="${heroId}"></span><span class="chats-vsc-thread-chip-label">${nick}</span></button>`;
    })
    .join('');
  return `<nav class="chats-vsc-thread-dock" data-chats-thread-dock aria-label="${cap}">${chips}</nav>`;
}

function renderChatsVscBottomDock(esc, language, ctx) {
  const compose = String(ctx.planningComposeHtml || '').trim();
  return `<div class="chats-vsc-bottom-stack" data-chats-bottom-stack>
    <div class="chats-vsc-bottom-dock" data-chats-bottom-dock>
      ${compose ? `<div class="chats-vsc-bottom-dock__compose">${compose}</div>` : ''}
    </div>
  </div>`;
}

/** Floating in-call bar (Codex-like collapsed lobby, Vabes styling). */
export function renderChatsCallLobbyHTML(esc, language) {
  const onCall = esc(tr(language, 'Звонок с агентом', 'Agent call'));
  const expand = esc(tr(language, 'Развернуть панель', 'Expand panel'));
  const collapse = esc(tr(language, 'Свернуть панель', 'Collapse panel'));
  const mute = esc(tr(language, 'Выключить микрофон', 'Mute microphone'));
  const unmute = esc(tr(language, 'Включить микрофон', 'Unmute microphone'));
  const chat = esc(tr(language, 'Перейти в чат', 'Open chat'));
  const end = esc(tr(language, 'Завершить звонок', 'End call'));
  const hint = esc(
    tr(
      language,
      'Голос идёт здесь; текст можно писать в поле ниже — диалог один.',
      'Voice runs here; you can still type below — one conversation.',
    ),
  );
  return `<div class="chats-call-lobby chats-call-lobby--collapsed" data-chats-call-lobby hidden>
    <div class="chats-call-lobby__sphere" aria-hidden="true">
      <span class="chats-call-lobby__sphere-ring"></span>
      <span class="chats-call-lobby__sphere-core"></span>
    </div>
    <div class="chats-call-lobby__bar" role="region" aria-label="${onCall}">
      <button type="button" class="chats-call-lobby__toggle btn btn--ghost btn--icon" data-call-lobby-toggle aria-expanded="false" title="${expand}" aria-label="${expand}">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m7 15 5-5 5 5"/></svg>
      </button>
      <span class="chats-call-lobby__pulse" aria-hidden="true"></span>
      <span class="chats-call-lobby__peer" data-call-lobby-peer>Vabes</span>
      <span class="chats-call-lobby__status mut" data-call-lobby-status></span>
      <span class="chats-call-lobby__timer tabular" data-call-lobby-timer>00:00</span>
      <span class="chats-call-lobby__spacer" aria-hidden="true"></span>
      <button type="button" class="chats-call-lobby__btn btn btn--ghost btn--icon" data-call-lobby-mute aria-pressed="false" title="${mute}" aria-label="${mute}">
        <svg class="chats-call-lobby__ic-mic" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3Z"/><path d="M6 11a6 6 0 0 0 12 0"/><path d="M12 17v4"/></svg>
        <svg class="chats-call-lobby__ic-mic-off" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true" hidden><path d="M12 3a3 3 0 0 1 3 3v3"/><path d="M5 5l14 14"/><path d="M10 10H6a6 6 0 0 0 9.2 5.2"/></svg>
      </button>
      <button type="button" class="chats-call-lobby__btn btn btn--ghost btn--icon" data-call-lobby-chat title="${chat}" aria-label="${chat}">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M7 9h10M7 13h6"/><path d="M5 5h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-4 3V7a2 2 0 0 1 2-2Z"/></svg>
      </button>
      <button type="button" class="chats-call-lobby__end btn btn--ghost btn--icon" data-call-lobby-end title="${end}" aria-label="${end}">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 4 9 9m11-5-5 5M4 20l5-5m11 5-5-5"/></svg>
      </button>
    </div>
    <p class="chats-call-lobby__hint mut" data-call-lobby-hint hidden>${hint}</p>
  </div>`;
}

/**
 * @param {{
 *   esc: (s: string) => string,
 *   language?: 'ru' | 'en',
 *   projects?: Array<{ key: string, name: string }>,
 *   projectKey?: string | null,
 *   projectName?: string,
 *   messages?: unknown[],
 *   lanes?: unknown[],
 *   planningPanelHtml?: string,
 *   contextPercent?: number,
 *   activeChannel?: string,
 *   activeTerminalChannel?: string,
 *   planningChatThreads?: unknown[],
 *   projectChatThreadsByKey?: Record<string, unknown[]>,
 *   planningActiveThreadId?: string,
 *   navFocus?: 'orchestrator' | 'project',
 *   workspaceScope?: 'all' | 'project',
 *   workspaceProjectKey?: string,
 *   projectsRoot?: { name?: string, available?: boolean, projectsRoot?: string, suggested?: string } | null,
 *   projectsOverview?: Array<{ key: string, working?: number, idle?: number, stopped?: number }>,
 *   planningComposeHtml?: string,
 * }} ctx
 */
export function renderChatsHubPage(ctx) {
  const esc = ctx.esc;
  const language = ctx.language === 'en' ? 'en' : 'ru';
  const projectKey = String(ctx.projectKey || '').trim();
  const projectName = String(ctx.projectName || projectKey || '').trim();
  const messages = Array.isArray(ctx.messages) ? ctx.messages : [];
  const pct = Number.isFinite(ctx.contextPercent) ? ctx.contextPercent : chatsContextWindowPercent(messages);
  const channel = normalizeChatsChannelId(ctx.activeChannel);
  const terminalCh = String(ctx.activeTerminalChannel || channel).toLowerCase();
  const openBtn = projectKey
    ? `<button type="button" class="chats-vsc-toolbar-btn" data-chats-open-project data-project-key="${esc(projectKey)}">${esc(tr(language, 'Открыть проект', 'Open project'))}</button>`
    : '';
  const meterHidden = renderChatsContextMeterHTML(esc, language, pct).replace(
    'class="chats-hub-context-meter"',
    'class="chats-hub-context-meter sr-only"',
  );
  const editorBody = projectKey
    ? ctx.planningPanelHtml ||
      `<p class="chats-vsc-editor-empty mut">${esc(tr(language, 'Выбери проект в проводнике.', 'Pick a project in the explorer.'))}</p>`
    : `<p class="chats-vsc-editor-empty mut">${esc(
        tr(
          language,
          'Подключи проект на табло — здесь откроется рабочая область VS Code: чат, агенты и терминал.',
          'Connect a project on the board — VS Code workspace opens here: chat, agents, and terminal.',
        ),
      )}</p>`;
  const threads = Array.isArray(ctx.planningChatThreads) ? ctx.planningChatThreads : [];
  const threadsByProject =
    ctx.projectChatThreadsByKey && typeof ctx.projectChatThreadsByKey === 'object'
      ? ctx.projectChatThreadsByKey
      : projectKey
        ? { [projectKey]: threads }
        : {};
  const activeThreadId = String(ctx.planningActiveThreadId || ORCHESTRATOR_THREAD_ID);
  const workspaceTab = ['project', 'browser', 'files', 'terminal'].includes(ctx.workspaceTab) ? ctx.workspaceTab : 'project';
  // W194: the Orchestrator (Vabes) gets a global workspace; every project keeps its own.
  const orchestratorScope = ctx.workspaceScope === 'all';
  const projectList = Array.isArray(ctx.projects) ? ctx.projects.filter((p) => p && p.key) : [];
  const wsKeyRaw = String(ctx.workspaceProjectKey || '').trim();
  // W196: «Все проекты» = the owner's projects folder from Settings (key `all`).
  const projectsRoot = ctx.projectsRoot && typeof ctx.projectsRoot === 'object' ? ctx.projectsRoot : null;
  const rootReady = !!projectsRoot?.available;
  const allLabel = tr(language, 'Все проекты', 'All projects');
  const wsKey = orchestratorScope
    ? (wsKeyRaw === 'all' && rootReady ? 'all'
      : projectList.some((p) => p.key === wsKeyRaw) ? wsKeyRaw
        : rootReady ? 'all' : (projectList.find((p) => p.key === 'vabes')?.key || projectList[0]?.key || projectKey))
    : projectKey;
  const wsName = wsKey === 'all' ? allLabel : (projectList.find((p) => p.key === wsKey)?.name || wsKey);
  const rootSetup = orchestratorScope && projectsRoot && !rootReady
    ? `<form class="chats-vsc-root-setup" data-chats-root-setup>
        <strong>${esc(projectsRoot.projectsRoot ? tr(language, 'Папка проектов не найдена', 'Projects folder not found') : tr(language, 'Назначь папку проектов', 'Set your projects folder'))}</strong>
        <p>${esc(tr(language, 'Папка, где лежат все твои проекты. Vabes откроет её как «Все проекты» в файлах и терминале. Потом её можно поменять в «Настройки → Подключения».', 'The folder that holds all your projects. Vabes opens it as «All projects» in Files and Terminal. You can change it later in Settings → Connections.'))}</p>
        <div class="chats-vsc-root-setup-row"><input type="text" data-chats-root-input spellcheck="false" autocomplete="off" value="${esc(projectsRoot.projectsRoot || projectsRoot.suggested || '')}" placeholder="D:\\project" aria-label="${esc(tr(language, 'Папка проектов', 'Projects folder'))}"><button type="submit">${esc(tr(language, 'Сохранить', 'Save'))}</button></div>
        <p class="chats-vsc-root-setup-status" data-chats-root-status role="status"></p>
      </form>`
    : '';
  const overview = Array.isArray(ctx.projectsOverview) ? ctx.projectsOverview : [];
  const scopeRow = orchestratorScope
    ? `<div class="chats-vsc-ws-scope" data-chats-ws-scope role="group" aria-label="${esc(tr(language, 'Папка проекта', 'Project folder'))}" ${workspaceTab === 'project' ? 'hidden' : ''}>
      <span class="chats-vsc-ws-scope-label">${esc(tr(language, 'Папка', 'Folder'))}</span>
      ${rootReady ? `<button type="button" data-chats-ws-project="all" aria-pressed="${wsKey === 'all'}" title="${esc(String(projectsRoot.name || ''))}">${esc(allLabel)}</button>` : ''}
      ${projectList.map((p) => `<button type="button" data-chats-ws-project="${esc(p.key)}" aria-pressed="${p.key === wsKey}">${esc(p.key === 'vabes' ? 'Vabes' : String(p.name || p.key))}</button>`).join('')}
    </div>`
    : '';
  const stateLine = (o) => {
    const parts = [];
    if (o.working) parts.push(`<span class="chats-vsc-ws-state chats-vsc-ws-state--working">${esc(tr(language, 'работают', 'working'))} ${o.working}</span>`);
    if (o.idle) parts.push(`<span class="chats-vsc-ws-state">${esc(tr(language, 'ждут', 'idle'))} ${o.idle}</span>`);
    if (o.stopped) parts.push(`<span class="chats-vsc-ws-state chats-vsc-ws-state--stopped">${esc(tr(language, 'стоят', 'stopped'))} ${o.stopped}</span>`);
    return parts.length ? parts.join('') : `<span class="chats-vsc-ws-state">${esc(tr(language, 'циклов нет', 'no cycles'))}</span>`;
  };
  const projectView = orchestratorScope
    ? `<h3>${esc(tr(language, 'Все проекты', 'All projects'))}</h3>
      <p>${esc(tr(language, 'Vabes управляет всеми проектами. Файлы, терминал и браузер здесь общие: выбери папку проекта сверху вкладки.', 'Vabes runs every project. Files, terminal and browser here are shared: pick a project folder at the top of the tab.'))}</p>
      <ul class="chats-vsc-ws-projects">${projectList.map((p) => {
        const o = overview.find((row) => row && row.key === p.key) || {};
        const label = p.key === 'vabes' ? 'Vabes' : String(p.name || p.key);
        return `<li class="chats-vsc-ws-project"><div class="chats-vsc-ws-project-head"><strong>${esc(label)}</strong><span class="chats-vsc-ws-project-states">${stateLine(o)}</span></div>
          <div class="chats-vsc-ws-project-actions"><button type="button" data-chats-project-pick="${esc(p.key)}">${esc(tr(language, 'Чат проекта', 'Project chat'))}</button><button type="button" data-chats-open-project data-project-key="${esc(p.key)}">${esc(tr(language, 'Открыть проект', 'Open project'))}</button></div></li>`;
      }).join('')}</ul>`
    : `<h3>${esc(projectName)}</h3>
      <p>${esc(tr(language, 'Контекст выбранного проекта и его переписки. Документы открой в разделе проекта.', 'Context for this project and its conversation. Open documents in the project section.'))}</p>
      <button type="button" class="btn" data-chats-open-project data-project-key="${esc(projectKey)}">${esc(tr(language, 'Открыть проект', 'Open project'))}</button>`;
  const sharedLinks = [...new Set(messages.flatMap((message) => String(message?.text || '').match(/https?:\/\/[^\s<>"']+/g) || []))]
    .map((raw) => { try { const url = new URL(raw); return ['http:', 'https:'].includes(url.protocol) ? url.href : null; } catch { return null; } })
    .filter(Boolean).slice(-6).reverse();
  const workspace = `<aside class="chats-vsc-workspace" data-chats-workspace-scope="${orchestratorScope ? 'all' : esc(projectKey)}" aria-label="${esc(tr(language, 'Рабочая область', 'Workspace'))}">
    <div class="chats-vsc-workspace-tabs" role="tablist" aria-label="${esc(tr(language, 'Материалы чата', 'Chat materials'))}">
      ${[['project', 'Проект', 'Project'], ['browser', 'Браузер', 'Browser'], ['files', 'Файлы', 'Files'], ['terminal', 'Терминал', 'Terminal']].map(([id,ru,en]) => `<button type="button" role="tab" data-chats-workspace-tab="${id}" aria-selected="${workspaceTab === id}">${esc(tr(language,ru,en))}</button>`).join('')}
      <button type="button" class="chats-vsc-workspace-expand" data-chats-workspace-expand aria-pressed="false" title="${esc(tr(language, 'Развернуть рабочий отсек', 'Expand workspace'))}" aria-label="${esc(tr(language, 'Развернуть рабочий отсек', 'Expand workspace'))}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6m0-6-6 6M10 20H4v-6m0 6 6-6"/></svg></button>
    </div>
    ${scopeRow}
    <div class="chats-vsc-workspace-content" data-chats-workspace-view="project" ${workspaceTab !== 'project' ? 'hidden' : ''}>
      ${projectView}
    </div>
    <div class="chats-vsc-workspace-content chats-vsc-workspace-content--browser" data-chats-workspace-view="browser" ${workspaceTab !== 'browser' ? 'hidden' : ''}>
      <section class="chats-browser" data-chat-browser data-project="${esc(wsKey)}" data-ws-scope="${orchestratorScope ? 'all' : 'project'}">
        <div class="chats-browser-tabbar" role="tablist" aria-label="${esc(tr(language, 'Вкладки браузера', 'Browser tabs'))}"><div class="chats-browser-tabs" data-chats-browser-tabs></div><button type="button" data-chats-browser-new title="${esc(tr(language, 'Новая вкладка', 'New tab'))}" aria-label="${esc(tr(language, 'Новая вкладка', 'New tab'))}">+</button></div>
        <form class="chats-vsc-browser-bar" data-chats-browser-form>
          <div class="chats-browser-navigation" role="group" aria-label="${esc(tr(language, 'Навигация браузера', 'Browser navigation'))}"><button type="button" data-chats-browser-back aria-label="${esc(tr(language, 'Назад', 'Back'))}" title="${esc(tr(language, 'Назад', 'Back'))}">←</button><button type="button" data-chats-browser-forward aria-label="${esc(tr(language, 'Вперёд', 'Forward'))}" title="${esc(tr(language, 'Вперёд', 'Forward'))}">→</button><button type="button" data-chats-browser-reload aria-label="${esc(tr(language, 'Обновить', 'Reload'))}" title="${esc(tr(language, 'Обновить', 'Reload'))}">↻</button></div>
          <input data-chats-browser-url type="text" inputmode="url" autocomplete="off" spellcheck="false" aria-label="${esc(tr(language, 'Адрес страницы', 'Page address'))}">
          <button type="submit">${esc(tr(language, 'Открыть', 'Open'))}</button>
          <a data-chats-browser-external target="_blank" rel="noopener noreferrer">${esc(tr(language, 'Отдельно', 'Open separately'))}</a>
        </form>
        <div class="chats-vsc-browser-tools">
          <button type="button" data-chats-browser-pick aria-pressed="false" title="${esc(tr(language, 'Покажите на элемент и напишите, что исправить · Ctrl+Shift+D', 'Point at an element and describe the fix · Ctrl+Shift+D'))}" aria-label="${esc(tr(language, 'Аннотировать', 'Annotate'))}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5 4 4M4 20l1-5L16 4a2.8 2.8 0 0 1 4 4L9 19z"/></svg><span>${esc(tr(language, 'Аннотировать', 'Annotate'))}</span></button>
          <button type="button" data-chats-browser-capture title="${esc(tr(language, 'Снимок вкладки', 'Tab snapshot'))}" aria-label="${esc(tr(language, 'Снимок', 'Snapshot'))}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 7h2l1-2h8l1 2h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="4"/></svg><span>${esc(tr(language, 'Снимок', 'Snapshot'))}</span></button>
          <span data-chats-browser-status role="status"></span>
        </div>
        <p class="chats-browser-bridge-hint" data-browser-bridge-hint hidden>${esc(tr(language, 'Чтобы показывать элементы на этой странице, добавьте в проект одну строку:', 'To pick elements on this local page, add one line to the project:'))} <code>&lt;script src="http://127.0.0.1:7090/annotate-bridge.js"&gt;&lt;/script&gt;</code> <button type="button" data-browser-bridge-copy>${esc(tr(language, 'Копировать', 'Copy'))}</button></p>
        <form class="chats-browser-note" data-chats-browser-note-form hidden>
          <strong data-browser-note-target></strong>
          <label>${esc(tr(language, 'Кому', 'To'))}<select data-browser-note-destination aria-label="${esc(tr(language, 'Кому', 'To'))}"><option value="chat">${esc(tr(language, 'Архитектор этого чата', 'This chat architect'))}</option><option value="meta">${esc(tr(language, 'Главный архитектор Vabes', 'Vabes main architect'))}</option></select></label>
          <input type="text" data-browser-manual-selector maxlength="240" placeholder="${esc(tr(language, 'Селектор или путь, если известен', 'Selector or path, if known'))}" aria-label="${esc(tr(language, 'Селектор или путь', 'Selector or path'))}">
          <textarea required maxlength="1800" rows="2" aria-label="${esc(tr(language, 'Замечание', 'Annotation'))}" placeholder="${esc(tr(language, 'Что нужно поправить?', 'What should change?'))}"></textarea>
          <div><button type="button" data-browser-note-more hidden>${esc(tr(language, 'Ещё элемент', 'Another element'))}</button><button type="button" data-browser-note-cancel>${esc(tr(language, 'Отмена', 'Cancel'))}</button><button type="submit">${esc(tr(language, 'Отправить архитектору', 'Send to architect'))}</button></div>
        </form>
        <div class="chats-browser-frames" data-chats-browser-frames><iframe title="${esc(tr(language, 'Браузер Vabes', 'Vabes browser'))}" data-chats-browser-frame referrerpolicy="no-referrer"></iframe></div>
      </section>
      ${sharedLinks.length ? `<details class="chats-vsc-workspace-links"><summary>${esc(tr(language, 'Ссылки из диалога', 'Links from this chat'))}</summary><ul>${sharedLinks.map((url) => `<li><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(url)}</a></li>`).join('')}</ul></details>` : ''}
    </div>
    <div class="chats-vsc-workspace-content" data-chats-workspace-view="files" ${workspaceTab !== 'files' ? 'hidden' : ''}>
      ${rootSetup}
      <section class="chats-files" data-chat-files data-project="${esc(wsKey)}" data-ws-scope="${orchestratorScope ? 'all' : 'project'}" aria-label="${esc(orchestratorScope ? `${tr(language, 'Файлы', 'Files')} · ${wsName}` : tr(language, 'Файлы проекта', 'Project files'))}">
        <div class="chats-files-bar">
          <button type="button" data-files-root>${esc(tr(language, 'Корень', 'Root'))}</button>
          <span data-files-directory></span>
          <button type="button" data-files-select>${esc(tr(language, 'Загрузить', 'Upload'))}</button>
          <input type="file" data-files-upload multiple hidden>
        </div>
        <div class="chats-files-status" data-files-status role="status"></div>
        <div class="chats-files-body">
          <div class="chats-files-tree" data-files-tree></div>
          <div class="chats-files-preview" data-files-preview>${esc(tr(language, 'Выберите файл для просмотра.', 'Select a file to preview.'))}</div>
        </div>
      </section>
    </div>
    <div class="chats-vsc-workspace-content" data-chats-workspace-view="terminal" ${workspaceTab !== 'terminal' ? 'hidden' : ''}>
      ${rootSetup}
      <div class="chats-terminal" data-chat-terminal data-project="${esc(wsKey)}" data-ws-scope="${orchestratorScope ? 'all' : 'project'}">
        <div class="chats-terminal-bar">
          <span class="chats-terminal-caption">${esc(orchestratorScope ? `${tr(language,'Терминал','Terminal')} · ${wsKey === 'vabes' ? 'Vabes' : wsName}` : tr(language,'Терминал','Terminal'))}</span>
          <button type="button" class="chats-terminal-icon" data-terminal-create aria-label="${esc(tr(language,'Новая сессия','New terminal'))}" title="${esc(tr(language,'Новая сессия','New terminal'))}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10M3 8h10"/></svg></button>
          <details class="chats-terminal-menu">
            <summary class="chats-terminal-icon" aria-label="${esc(tr(language,'Действия терминала','Terminal actions'))}" title="${esc(tr(language,'Действия терминала','Terminal actions'))}"><svg class="chats-terminal-dots" viewBox="0 0 16 16" aria-hidden="true"><circle cx="3" cy="8" r="1"/><circle cx="8" cy="8" r="1"/><circle cx="13" cy="8" r="1"/></svg></summary>
            <div class="chats-terminal-menu-items">
              <button type="button" data-terminal-popout>${esc(tr(language,'Открыть в отдельном окне','Open in a separate window'))}</button>
              <button type="button" data-terminal-close disabled>${esc(tr(language,'Закрыть вкладку','Close terminal tab'))}</button>
            </div>
          </details>
          <button type="button" class="chats-terminal-icon chats-terminal-expand" data-chats-workspace-expand aria-pressed="false" aria-label="${esc(tr(language,'Развернуть рабочий отсек','Expand workspace'))}" title="${esc(tr(language,'Развернуть рабочий отсек','Expand workspace'))}"><svg viewBox="0 0 16 16" aria-hidden="true"><path class="chats-terminal-expand-out" d="M3 6V3h3m4 0h3v3m0 4v3h-3m-4 0H3v-3"/><path class="chats-terminal-expand-in" d="M3 6h3V3m4 0v3h3m0 4h-3v3m-4 0v-3H3"/></svg></button>
        </div>
        <div class="chats-terminal-cycle-bar">
          <select data-terminal-lane aria-label="${esc(tr(language,'Цикл проекта','Project cycle'))}"></select>
          <button type="button" data-terminal-run-once disabled>${esc(tr(language,'Одна итерация','One iteration'))}</button>
          <button type="button" data-terminal-run-cycle disabled>${esc(tr(language,'Запустить цикл','Start cycle'))}</button>
        </div>
        <div class="chats-terminal-body">
          <div data-terminal-status class="chats-terminal-status" role="status"></div>
          <div data-terminal-surface class="chats-terminal-surface"></div>
          <div data-terminal-tabs class="chats-terminal-tabs" role="group" aria-label="${esc(tr(language,'Сессии терминала','Terminal sessions'))}"></div>
        </div>
        <p data-terminal-detached-label hidden>${esc(tr(language,'Сессия открыта в отдельном окне.','This session is open in a separate window.'))}</p>
      </div>
    </div>
  </aside>`;
  const sidebar = renderChatsVscSidebar(
    esc,
    language,
    ctx.projects,
    projectKey,
    threadsByProject,
    activeThreadId,
    ctx.navFocus === 'project' ? 'project' : 'orchestrator',
    ctx.busyChats,
    ctx.metaLastMessageAt,
  );
  const workbench = projectKey
    ? `${sidebar}
    <div class="chats-vsc-workbench${ctx.workspaceOpen === false ? ' chats-vsc-workbench--chat-only' : ''}">
      ${renderChatsVscChatHead(esc, language, projectKey, projectName, threads, activeThreadId, ctx.activeChatName, ctx.workspaceOpen !== false, orchestratorScope, channel, ctx.externalOpenOutside === true)}
      ${renderChatsClaudeExternalOpenBanner(esc, language, ctx.externalOpenOutside === true)}
       <div class="chats-vsc-split"><div class="chats-vsc-dialogue"><div class="chats-vsc-editor" data-chats-hub-body>${editorBody}${meterHidden}</div>
      ${renderChatsVscBottomDock(esc, language, {
        activeChannel: channel,
        planningChatThreads: threads,
        planningActiveThreadId: activeThreadId,
        projectKey,
        planningComposeHtml: ctx.planningComposeHtml,
       })}</div><div class="chats-vsc-workspace-divider" data-chats-workspace-divider role="separator" tabindex="0" aria-orientation="vertical" aria-valuemin="28" aria-valuemax="72" aria-valuenow="45" aria-label="${esc(tr(language, 'Ширина рабочего отсека', 'Workspace width'))}"></div>${workspace}</div>
    </div>`
    : `${sidebar}
    <div class="chats-vsc-workbench chats-vsc-workbench--empty"><div class="chats-vsc-editor" data-chats-hub-body>${editorBody}</div></div>`;
  const skin = CHATS_CHANNEL_SKINS[channel];
  return `<div class="chats-vsc chats-hub" data-chats-hub data-chats-vsc${ctx.sidebarCollapsed ? ' data-sidebar-collapsed' : ''} data-chats-project-key="${esc(projectKey)}" data-chats-cli-channel="${esc(channel)}" data-chats-terminal-channel="${esc(terminalCh)}" style="--vsc-accent:${skin.accent};--vsc-compose-border:${skin.composeBorder};--vsc-channel-glow:${skin.railGlow}">
    <div class="chats-vsc-body">
      ${workbench}
      <div class="chats-vsc-toolbar-actions">${openBtn}</div>
    </div>
    ${renderChatsVscStatusBar(esc, language, {
      projectKey,
      channel,
      pct,
      activeThreadId,
      threads,
    })}
    ${renderChatsCallLobbyHTML(esc, language)}
  </div>`;
}
