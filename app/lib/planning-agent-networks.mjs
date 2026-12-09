/** Custom planning agents: multi-network attach + chip UI (single chat, route badge on replies). */

import { PLANNING_ARCHITECT_CHANNELS, CLI_ARCHITECT_CHANNELS } from './planning-compose-options.mjs';

/** Networks the owner can attach together (CLI + API backends). */
export const PLANNING_ATTACHABLE_NETWORKS = Object.freeze(
  PLANNING_ARCHITECT_CHANNELS.map((c) => ({
    id: c.id,
    labelRu: c.labelRu,
    labelEn: c.labelEn,
    cli: CLI_ARCHITECT_CHANNELS.includes(c.id),
  })),
);

export const PLANNING_MESSAGES_UI_CAP = 200;
export const PLANNING_MESSAGES_STORE_MAX = 8000;

const NETWORK_ID_SET = new Set(PLANNING_ATTACHABLE_NETWORKS.map((n) => n.id));

export function isAttachableNetworkId(id) {
  return NETWORK_ID_SET.has(String(id || '').toLowerCase());
}

/**
 * @param {unknown} raw
 * @param {string} [fallbackSingle]
 */
export function normalizeThreadChannels(raw, fallbackSingle = 'codex') {
  const fb = String(fallbackSingle || 'codex').toLowerCase();
  let list = [];
  if (Array.isArray(raw)) list = raw.map((x) => String(x || '').toLowerCase()).filter(isAttachableNetworkId);
  else if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) list = parsed.map((x) => String(x || '').toLowerCase()).filter(isAttachableNetworkId);
      else list = [String(raw).toLowerCase()].filter(isAttachableNetworkId);
    } catch {
      list = String(raw)
        .split(/[,;\s]+/)
        .map((x) => x.trim().toLowerCase())
        .filter(isAttachableNetworkId);
    }
  }
  if (!list.length && isAttachableNetworkId(fb)) list = [fb];
  return [...new Set(list)];
}

export function threadChannelsFromMeta(thread, fallbackSingle) {
  if (!thread || typeof thread !== 'object') return normalizeThreadChannels(null, fallbackSingle);
  const fromArr = normalizeThreadChannels(thread.channels, fallbackSingle);
  if (fromArr.length) return fromArr;
  return normalizeThreadChannels(thread.channel, fallbackSingle);
}

export function networkLabel(id, language = 'ru') {
  const lang = language === 'en' ? 'en' : 'ru';
  const row = PLANNING_ATTACHABLE_NETWORKS.find((n) => n.id === String(id || '').toLowerCase());
  if (!row) return String(id || '');
  return lang === 'en' ? row.labelEn : row.labelRu;
}

export function newCustomAgentThreadId() {
  const tail = Math.random().toString(36).slice(2, 8);
  return `agent-${Date.now().toString(36)}-${tail}`;
}

export function isCustomAgentThreadId(id) {
  const s = String(id || '');
  return /^agent-[a-z0-9][a-z0-9-]{3,64}$/.test(s);
}

/** Monotonic session number for a new MCP/custom agent chat in one project. */
export function nextAgentSessionNumber(threads) {
  const nums = (Array.isArray(threads) ? threads : [])
    .filter((t) => t && isCustomAgentThreadId(t.id))
    .map((t) => Number(t.sessionNo))
    .filter((n) => Number.isFinite(n) && n > 0);
  return (nums.length ? Math.max(...nums) : 0) + 1;
}

/**
 * Default sidebar label: role or hero name + session number.
 * @param {{ role?: string, heroId?: string, sessionNo?: number, language?: 'ru' | 'en' }} input
 * @param {Array<{ id: string, nameRu?: string, nameEn?: string }>} [heroes]
 */
export function customAgentDefaultNickname(input, heroes = []) {
  const lang = input?.language === 'en' ? 'en' : 'ru';
  const no = Number(input?.sessionNo);
  const badge = Number.isFinite(no) && no > 0 ? `#${no} ` : '';
  const role = String(input?.role || '').trim();
  if (role) return `${badge}${role}`.slice(0, 48);
  const heroId = String(input?.heroId || '');
  const hero = heroes.find((h) => h.id === heroId);
  const base = hero ? (lang === 'en' ? hero.nameEn : hero.nameRu) : lang === 'en' ? 'Agent' : 'Агент';
  return `${badge}${base}`.slice(0, 48);
}

/** Short tail of agent-* id for tooltips (which MCP thread is waiting). */
export function customAgentThreadShortId(threadId) {
  const id = String(threadId || '');
  if (!isCustomAgentThreadId(id)) return '';
  const tail = id.split('-').pop() || '';
  return tail.slice(0, 8);
}

/**
 * @param {unknown[]} messages
 * @param {{ compact?: boolean }} [opts]
 */
export function trimPlanningMessagesForStore(messages, opts = {}) {
  const list = Array.isArray(messages) ? messages : [];
  if (opts.compact) return list.slice(-PLANNING_MESSAGES_UI_CAP);
  if (list.length <= PLANNING_MESSAGES_STORE_MAX) return list;
  return list.slice(-PLANNING_MESSAGES_STORE_MAX);
}

/**
 * @param {(s: string) => string} esc
 * @param {'ru' | 'en'} language
 * @param {string[]} channels
 * @param {{ busy?: boolean, formName?: string, legend?: string }} [opts]
 */
export function renderAgentNetworkStripHTML(esc, language, channels, opts = {}) {
  const list = normalizeThreadChannels(channels);
  const legend =
    opts.legend ||
    (language === 'en' ? 'Attached networks' : 'Подключённые нейросети');
  const hint =
    language === 'en'
      ? list.length > 1
        ? 'Replies show which backend answered.'
        : 'Add more networks with + to run several CLIs together.'
      : list.length > 1
        ? 'В ответе видно, какая сеть ответила.'
        : 'Кнопка + — несколько CLI одновременно.';
  const disabled = opts.busy ? ' disabled' : '';
  const name = esc(opts.formName || 'agentNetworks');
  const chips = PLANNING_ATTACHABLE_NETWORKS.map((n) => {
    const on = list.includes(n.id);
    const label = esc(language === 'en' ? n.labelEn : n.labelRu);
    return `<label class="ppl-architect-scope-chip ppl-agent-network-chip${on ? ' ppl-architect-scope-chip--on' : ''}">
      <input type="checkbox" name="${name}" value="${esc(n.id)}" data-planning-network-id="${esc(n.id)}"${on ? ' checked' : ''}${disabled} />
      <span>${label}</span>
    </label>`;
  }).join('');
  const multi = list.length > 1 ? ' ppl-agent-network-strip--multi' : '';
  return `<fieldset class="ppl-architect-scope ppl-agent-network-strip${multi}" data-planning-network-strip>
    <legend class="ppl-architect-scope-legend">${esc(legend)}</legend>
    <p class="ppl-architect-scope-hint mut">${esc(hint)}</p>
    <div class="ppl-architect-scope-row" role="group" aria-label="${esc(legend)}">${chips}</div>
  </fieldset>`;
}

/**
 * @param {(s: string) => string} esc
 * @param {'ru' | 'en'} language
 * @param {string} viaChannel
 */
export function renderViaNetworkBadgeHTML(esc, language, viaChannel) {
  const id = String(viaChannel || '').toLowerCase();
  if (!id || !isAttachableNetworkId(id)) return '';
  const label = esc(networkLabel(id, language));
  return `<span class="ppl-planning-via-network" data-via-network="${esc(id)}" title="${label}">${label}</span>`;
}

/**
 * @param {(s: string) => string} esc
 * @param {'ru' | 'en'} language
 * @param {string} projectKey
 */
export function renderPlanningAddAgentDialogHTML(esc, language, projectKey) {
  const pk = esc(String(projectKey || ''));
  const title = esc(language === 'en' ? 'Add agent to project' : 'Добавить агента в проект');
  const heroLabel = esc(language === 'en' ? 'Hero / mascot' : 'Герой');
  const roleLabel = esc(language === 'en' ? 'Role or specialty' : 'Роль или специальность');
  const rolePh = esc(
    language === 'en' ? 'e.g. reviewer, integrations…' : 'например: ревью, интеграции…',
  );
  const cancel = esc(language === 'en' ? 'Cancel' : 'Отмена');
  const save = esc(language === 'en' ? 'Add agent' : 'Добавить');
  const heroes = [
    ['01-vabes', 'Vabes'],
    ['03-ada', 'Ada'],
    ['05-evi', 'Evi'],
    ['04-ori', 'Ori'],
    ['06-sofa', 'Sofa'],
    ['07-pip', 'Pip'],
    ['08-patch', 'Patch'],
  ]
    .map(([id, name]) => `<option value="${esc(id)}">${esc(name)}</option>`)
    .join('');
  const networks = renderAgentNetworkStripHTML(esc, language, ['codex'], {
    formName: 'newAgentNetworks',
    legend: language === 'en' ? 'Networks for this agent' : 'Нейросети для агента',
  });
  return `<dialog class="ppl-add-agent-dialog" id="planningAddAgentDialog" data-planning-add-agent-dialog>
    <form method="dialog" class="ppl-add-agent-form" data-planning-add-agent-form data-planning-key="${pk}">
      <h3 class="ppl-add-agent-title">${title}</h3>
      <label class="settings-row"><span>${heroLabel}</span><select name="heroId" data-planning-new-hero required>${heroes}</select></label>
      <label class="settings-row"><span>${roleLabel}</span><input name="role" data-planning-new-role type="text" maxlength="80" placeholder="${rolePh}" required /></label>
      ${networks}
      <div class="ppl-add-agent-actions" style="display:flex;gap:8px;margin-top:12px">
        <button type="button" class="btn" data-planning-add-agent-cancel>${cancel}</button>
        <button type="submit" class="btn pri" data-planning-add-agent-submit>${save}</button>
      </div>
    </form>
  </dialog>`;
}

/**
 * @param {(s: string) => string} esc
 * @param {'ru' | 'en'} language
 * @param {string} projectKey
 */
export function renderPlanningAddAgentButtonHTML(esc, language, projectKey) {
  const label = esc(language === 'en' ? 'Add agent' : 'Добавить агента');
  const pk = esc(String(projectKey || ''));
  return `<button type="button" class="chats-vsc-agent-add-btn ppl-planning-chat-add" data-planning-add-agent data-planning-key="${pk}" title="${label}" aria-label="${label}"><span aria-hidden="true">+</span></button>`;
}
