/** Planning chat threads rail: heroes, nicknames, active architect highlight. */

import {
  PLANNING_ARCHITECT_CHANNELS,
  PLANNING_DEFAULT_ARCHITECT_CHANNEL,
  PLANNING_DEFAULT_HERO_ID,
  PLANNING_SUPERHEROES,
  PROJECT_ARCHITECT_THREAD_ID,
  resolveProjectPlanningHeroId,
  projectPlanningArchitectNickname,
  isKnownPlanningHeroId,
} from './planning-compose-options.mjs';
import {
  customAgentDefaultNickname,
  customAgentThreadShortId,
  isCustomAgentThreadId,
} from './planning-agent-networks.mjs';

export const ORCHESTRATOR_THREAD_ID = 'architect';
/** Portfolio-wide storage for the meta-architect thread (messages + active id). */
export const META_ARCHITECT_STORAGE_KEY = 'meta-architect';

export function orchestratorDisplayName(language) {
  return language === 'en' ? 'Orchestrator' : 'Оркестратор';
}

export function metaArchitectDisplayName(language) {
  return 'Vabes';
}

export function metaArchitectOrchestratorSubtitle(language) {
  return language === 'en' ? 'Multi-orchestrator' : 'Мультиорхестратор';
}

/**
 * Drop legacy pre-seeds (hero ids as thread ids, auto lane ghosts, duplicate meta in project store).
 * @param {Array<Record<string, unknown>>} saved
 */
export function filterPlanningSavedThreads(saved) {
  return (Array.isArray(saved) ? saved : []).filter((row) => {
    if (!row || typeof row !== 'object') return false;
    const id = String(row.id || '');
    if (!id || row.archived) return false;
    if (id === ORCHESTRATOR_THREAD_ID || row.orchestrator) return false;
    if (isKnownPlanningHeroId(id)) return false;
    if (/^lane-\d+$/.test(id)) return false;
    if (id === PROJECT_ARCHITECT_THREAD_ID) return true;
    return isCustomAgentThreadId(id) && !!row.userCreated;
  });
}

/** Threads safe to persist under project.planning.threads.* (excludes portfolio meta-architect). */
export function planningThreadsMetaForStorage(threads) {
  return (Array.isArray(threads) ? threads : [])
  .filter(
    (t) =>
      t &&
      (String(t.id) === PROJECT_ARCHITECT_THREAD_ID || isCustomAgentThreadId(String(t.id))),
  )
    .map(({ active, live, ...t }) => t);
}

/** Sidebar / chip label with session number and short agent id when present. */
export function planningThreadListLabel(thread, language = 'ru') {
  if (!thread || typeof thread !== 'object') return '';
  const nick = String(thread.nickname || '').trim();
  const id = String(thread.id || '');
  const short = customAgentThreadShortId(id);
  if (nick) {
    return short ? `${nick} · ${short}` : nick;
  }
  if (isCustomAgentThreadId(id)) {
    return customAgentDefaultNickname(
      {
        role: thread.role,
        heroId: thread.heroId,
        sessionNo: thread.sessionNo,
        language,
      },
      PLANNING_SUPERHEROES,
    );
  }
  return nick || id;
}

/** Same heroId keeps one skin; duplicate threads get "Vabes 1", "Vabes 2", … */
export function applyAgentInstanceLabels(threads, language = 'ru') {
  const lang = language === 'en' ? 'en' : 'ru';
  const counts = new Map();
  const byHero = new Map();
  for (const t of Array.isArray(threads) ? threads : []) {
    const hid = String(t?.heroId || '');
    if (!hid) continue;
    byHero.set(hid, (byHero.get(hid) || 0) + 1);
  }
  return (Array.isArray(threads) ? threads : []).map((t) => {
    if (!t || typeof t !== 'object') return t;
    if (String(t.id) === ORCHESTRATOR_THREAD_ID) {
      return {
        ...t,
        nickname: metaArchitectDisplayName(lang),
        pinned: true,
        orchestrator: true,
        archived: false,
      };
    }
    if (String(t.id) === PROJECT_ARCHITECT_THREAD_ID) {
      const heroId = String(t.heroId || PLANNING_DEFAULT_HERO_ID);
      const base = projectPlanningArchitectNickname(t.projectKey, heroId, lang);
      return { ...t, nickname: base };
    }
    if (isCustomAgentThreadId(String(t.id))) {
      const nick = String(t.nickname || '').trim();
      const no = Number(t.sessionNo);
      const badge = Number.isFinite(no) && no > 0 && !/^\#\d+\b/.test(nick) ? `#${no} ` : '';
      if (nick) return { ...t, nickname: `${badge}${nick}`.trim().slice(0, 48) };
      return {
        ...t,
        nickname: customAgentDefaultNickname(
          { role: t.role, heroId: t.heroId, sessionNo: t.sessionNo, language: lang },
          PLANNING_SUPERHEROES,
        ),
      };
    }
    const heroId = String(t.heroId || PLANNING_DEFAULT_HERO_ID);
    const hero = PLANNING_SUPERHEROES.find((h) => h.id === heroId);
    const base = hero ? (lang === 'en' ? hero.nameEn : hero.nameRu) : 'Agent';
    const nick = String(t.nickname || '').trim();
    const looksNumbered = new RegExp(`^${base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s+\\d+$`).test(nick);
    if (nick && nick !== base && !looksNumbered) return t;
    if ((byHero.get(heroId) || 0) <= 1 && !nick) return { ...t, nickname: base };
    const n = (counts.get(heroId) || 0) + 1;
    counts.set(heroId, n);
    return { ...t, nickname: `${base} ${n}` };
  });
}

function tr(language, ru, en) {
  return language === 'en' ? en : ru;
}

/** @param {Record<string, unknown> | null | undefined} lane */
export function planningHeroForLane(lane) {
  const letter = String(lane?.letter || lane?.lane || '').toUpperCase();
  if (letter === 'O' || /architect|архитектор/i.test(String(lane?.role || ''))) return '01-vabes';
  const n = Number(lane?.n);
  if (Number.isFinite(n) && n > 0) {
    const idx = (n - 1) % PLANNING_SUPERHEROES.length;
    return PLANNING_SUPERHEROES[idx]?.id || PLANNING_DEFAULT_HERO_ID;
  }
  return PLANNING_DEFAULT_HERO_ID;
}

/** @param {Record<string, unknown> | null | undefined} lane */
export function isPlanningLaneSessionActive(lane) {
  const power = String(lane?.power || '');
  const state = String(lane?.state || '');
  return state === 'working' || ['on', 'stopping'].includes(power);
}

/**
 * @param {Array<{ id: string, pinned?: boolean, live?: boolean, updatedAt?: number, archived?: boolean }>} threads
 */
export function sortPlanningChatThreads(threads) {
  return [...(Array.isArray(threads) ? threads : [])].sort((a, b) => {
    if (a?.id === ORCHESTRATOR_THREAD_ID) return -1;
    if (b?.id === ORCHESTRATOR_THREAD_ID) return 1;
    if (Number(!!b.pinned) !== Number(!!a.pinned)) return b.pinned ? 1 : -1;
    if (Number(!!b.live) !== Number(!!a.live)) return b.live ? 1 : -1;
    if (a.id === 'architect') return -1;
    if (b.id === 'architect') return 1;
    return (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0);
  });
}

/**
 * @param {{
 *   language?: 'ru' | 'en',
 *   lanes?: unknown[],
 *   channelId?: string,
 *   companionHeroId?: string,
 *   projectKey?: string,
 *   projectHeroId?: string,
 *   modulesDoc?: Record<string, unknown> | null,
 *   statusDoc?: Record<string, unknown> | null,
 *   includeOrchestrator?: boolean,
 *   includeLiveLanes?: boolean,
 *   saved?: Array<Record<string, unknown>>,
 *   planningBusy?: boolean,
 *   activeThreadId?: string,
 * }} input
 */
export function buildPlanningChatThreads(input = {}) {
  const language = input.language === 'en' ? 'en' : 'ru';
  const channelId = String(input.channelId || PLANNING_DEFAULT_ARCHITECT_CHANNEL).toLowerCase();
  const projectKey = String(input.projectKey || '').trim();
  const projectHeroId = resolveProjectPlanningHeroId({
    projectKey,
    modules: input.modulesDoc,
    status: input.statusDoc,
    preferredHeroId: input.projectHeroId || input.companionHeroId,
  });
  const saved = filterPlanningSavedThreads(input.saved);
  const byId = new Map();
  for (const row of saved) {
    if (!row || typeof row !== 'object' || !row.id) continue;
    const sid = String(row.id);
    if (sid === PROJECT_ARCHITECT_THREAD_ID) {
      byId.set(PROJECT_ARCHITECT_THREAD_ID, { ...row, id: PROJECT_ARCHITECT_THREAD_ID, projectKey });
    } else if (isCustomAgentThreadId(sid)) {
      byId.set(sid, {
        ...row,
        id: sid,
        projectKey,
        userCreated: true,
        updatedAt: Number(row.updatedAt) || Date.now(),
      });
    }
  }

  let nextCustomSessionNo = 0;
  for (const t of byId.values()) {
    if (!isCustomAgentThreadId(String(t.id))) continue;
    const n = Number(t.sessionNo);
    if (Number.isFinite(n) && n > nextCustomSessionNo) nextCustomSessionNo = n;
  }
  for (const key of [...byId.keys()].filter((k) => isCustomAgentThreadId(k)).sort()) {
    const row = byId.get(key);
    if (!row || Number(row.sessionNo) > 0) continue;
    nextCustomSessionNo += 1;
    byId.set(key, { ...row, sessionNo: nextCustomSessionNo });
  }

  const architectNick = metaArchitectDisplayName(language);
  const lanes = Array.isArray(input.lanes) ? input.lanes : [];
  const architectLane = lanes.find(
    (l) =>
      l &&
      typeof l === 'object' &&
      (String(l.letter || '').toUpperCase() === 'O' || /architect|архитектор/i.test(String(l.role || ''))),
  );
  const includeOrchestrator = input.includeOrchestrator !== false;
  if (includeOrchestrator) {
    const architectBase = byId.get('architect') || { id: 'architect', nickname: architectNick };
    const architect = {
      ...architectBase,
      id: 'architect',
      heroId: String(architectBase.heroId || PLANNING_DEFAULT_HERO_ID),
      nickname: String(architectBase.nickname || architectNick).slice(0, 48),
      channel: String(architectBase.channel || channelId || 'codex').toLowerCase(),
      live: !!input.planningBusy || isPlanningLaneSessionActive(architectLane),
      updatedAt: Number(architectBase.updatedAt) || Date.now(),
      pinned: true,
      orchestrator: true,
      archived: false,
    };
    byId.set('architect', architect);
  } else {
    byId.delete('architect');
  }

  const paBase = byId.get(PROJECT_ARCHITECT_THREAD_ID) || {};
  if (!paBase.archived) {
    const defaultNick = projectPlanningArchitectNickname(projectKey, projectHeroId, language);
    byId.set(PROJECT_ARCHITECT_THREAD_ID, {
      ...paBase,
      id: PROJECT_ARCHITECT_THREAD_ID,
      projectKey,
      heroId: projectHeroId,
      nickname: defaultNick.slice(0, 48),
      channel: String(paBase.channel || channelId).toLowerCase(),
      live: false,
      pinned: !!paBase.pinned,
      archived: false,
      seeded: !paBase.userCreated,
      updatedAt: Number(paBase.updatedAt) || Date.now(),
    });
  }

  if (input.includeLiveLanes === true) {
    for (const lane of lanes) {
      if (!lane || typeof lane !== 'object') continue;
      if (!isPlanningLaneSessionActive(lane)) continue;
      const letter = String(lane.letter || '').toUpperCase();
      if (letter === 'O' || /architect|архитектор/i.test(String(lane.role || ''))) continue;
      const id = `lane-${lane.n}`;
      const prev = byId.get(id) || {};
      if (prev.archived) continue;
      const laneName = String(lane.lane || lane.label || `Lane ${lane.n}`).trim();
      const heroId = planningHeroForLane(lane);
      const hero = PLANNING_SUPERHEROES.find((h) => h.id === heroId);
      const defaultNick = hero ? (language === 'en' ? hero.nameEn : hero.nameRu) : laneName;
      byId.set(id, {
        ...prev,
        id,
        heroId,
        nickname: String(prev.nickname || defaultNick).slice(0, 48),
        laneN: lane.n,
        live: String(lane.state || '') === 'working',
        pinned: !!prev.pinned,
        archived: !!prev.archived,
        updatedAt: Number(prev.updatedAt) || Date.now(),
      });
    }
  }

  for (const key of [...byId.keys()]) {
    if (key === ORCHESTRATOR_THREAD_ID || key === PROJECT_ARCHITECT_THREAD_ID) continue;
    if (isCustomAgentThreadId(key)) continue;
    byId.delete(key);
  }

  let list = [...byId.values()].filter((t) => !t.archived);
  const active = String(input.activeThreadId || 'architect');
  if (!list.some((t) => t.id === active) && byId.has(active) && !byId.get(active)?.archived) {
    list.push(byId.get(active));
  }
  list = applyAgentInstanceLabels(sortPlanningChatThreads(list), language);
  return list.map((t) => ({
    ...t,
    active: t.id === active,
  }));
}

/**
 * @param {(s: string) => string} esc
 * @param {'ru' | 'en'} language
 * @param {Array<Record<string, unknown>>} threads
 * @param {string} activeThreadId
 */
/** Agent/session threads for the current project (excludes meta orchestrator). */
export function projectAgentChatThreads(threads) {
  return sortPlanningChatThreads(
    (Array.isArray(threads) ? threads : []).filter((t) => {
      if (!t || t.archived) return false;
      const id = String(t.id);
      return id === PROJECT_ARCHITECT_THREAD_ID || isCustomAgentThreadId(id);
    }),
  );
}

/** All visible threads under a project in the chats sidebar tree (incl. architect). */
export function projectSidebarChatThreads(threads) {
  return sortPlanningChatThreads((Array.isArray(threads) ? threads : []).filter((t) => t && !t.archived));
}

export function renderPlanningChatRailHTML(esc, language, threads, activeThreadId) {
  const visible = sortPlanningChatThreads(
    (Array.isArray(threads) ? threads : []).filter((t) => t && !t.archived),
  );
  const cap = esc(tr(language, 'Чаты', 'Chats'));
  const empty = esc(tr(language, 'Нет активных', 'None active'));
  const items = visible
    .map((t) => {
      const id = esc(String(t.id || ''));
      const on = String(t.id) === String(activeThreadId || 'architect');
      const nick = esc(planningThreadListLabel(t, language) || String(t.id || ''));
      const short = customAgentThreadShortId(String(t.id || ''));
      const title = short ? `${nick} · id ${short}` : nick;
      const heroId = esc(String(t.heroId || PLANNING_DEFAULT_HERO_ID));
      const isOrch = String(t.id) === ORCHESTRATOR_THREAD_ID || t.orchestrator;
      const cls = [
        'ppl-planning-chat-item',
        on ? 'ppl-planning-chat-item--on' : '',
        t.pinned || isOrch ? 'ppl-planning-chat-item--pin' : '',
        isOrch ? 'ppl-planning-chat-item--orchestrator' : '',
        t.live ? 'ppl-planning-chat-item--live' : '',
      ]
        .filter(Boolean)
        .join(' ');
      return `<li role="none"${isOrch ? ' data-orchestrator-rail' : ''}><button type="button" class="${cls}" data-planning-chat-id="${id}" data-planning-session-no="${esc(String(t.sessionNo || ''))}" data-hero-id="${heroId}" title="${esc(title)}" aria-current="${on ? 'true' : 'false'}"><span class="ppl-session-avatar" data-hero-id="${heroId}"></span><span class="ppl-planning-chat-nick">${nick}</span></button></li>`;
    })
    .join('');
  return `<aside class="ppl-planning-chats" data-planning-chats aria-label="${cap}">
    <p class="ppl-planning-chats-cap">${cap}</p>
    <ul class="ppl-planning-chat-list" role="list">${items || `<li class="ppl-planning-chats-empty mut" role="none">${empty}</li>`}</ul>
  </aside>`;
}

/** @param {(s: string) => string} esc @param {'ru' | 'en'} language */
export function renderPlanningChatContextMenuHTML(esc, language) {
  const L = (ru, en) => esc(tr(language, ru, en));
  return `<div class="ppl-planning-chat-menu" data-planning-chat-menu hidden role="menu" aria-label="${L('Действия с чатом', 'Chat actions')}">
    <button type="button" class="ppl-planning-chat-menu-item" role="menuitem" data-chat-menu-act="pin">${L('Закрепить', 'Pin')}</button>
    <button type="button" class="ppl-planning-chat-menu-item" role="menuitem" data-chat-menu-act="new">${L('Новый чат', 'New chat')}</button>
    <button type="button" class="ppl-planning-chat-menu-item" role="menuitem" data-chat-menu-act="history">${L('История диалогов', 'Chat history')}</button>
    <button type="button" class="ppl-planning-chat-menu-item" role="menuitem" data-chat-menu-act="rename">${L('Переименовать', 'Rename')}</button>
    <button type="button" class="ppl-planning-chat-menu-item" role="menuitem" data-chat-menu-act="archive">${L('Архивировать', 'Archive')}</button>
    <button type="button" class="ppl-planning-chat-menu-item ppl-planning-chat-menu-item--danger" role="menuitem" data-chat-menu-act="delete">${L('Удалить', 'Delete')}</button>
  </div>`;
}
