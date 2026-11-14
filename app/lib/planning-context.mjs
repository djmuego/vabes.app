import { clipPlanningHistoryRows } from './owl-api-transport.mjs';

/** Context assembled by the chat UI. Provider-side instructions and tool reads are opaque. */
const PLANNING_CONTEXT_REFERENCE = 128_000;
const PLANNING_COMPACT_TAIL = 6;

function planningPromptRows(messages) {
  return messages.filter(row => typeof row?.text === 'string' && row.text.trim() && ['user', 'assistant'].includes(row.role));
}

export function planningContextRows(messages, limit, compact) {
  const boundary = compact ? messages.findIndex(row => row.id === compact.through) : -1;
  const recentLimit = boundary >= 0 ? Math.min(9, Math.max(PLANNING_COMPACT_TAIL, limit - 1)) : limit;
  const recent = planningPromptRows(messages.slice(boundary + 1)).slice(-recentLimit);
  const rows = boundary >= 0 ? [{ role: 'user', text: compact.summary, contextSummary: true }, ...recent] : recent;
  return clipPlanningHistoryRows(rows);
}

export function summarizePlanningContext(messages, previous) {
  const eligible = planningPromptRows(messages).filter(row => row.id !== 'meta-architect-seed');
  const older = eligible.slice(0, -PLANNING_COMPACT_TAIL);
  const last = older.at(-1);
  if (!last?.id || last.id === previous?.through) return null;

  const boundary = older.findIndex(row => row.id === previous?.through);
  const excerpts = older.slice(boundary + 1).slice(-10).map(row => {
    const text = row.text.replace(/\s+/g, ' ').trim();
    const clipped = text.length > 90 ? text.slice(0, 89) + '…' : text;
    return (row.role === 'user' ? 'Owner: ' : 'Assistant: ') + clipped;
  });
  const earlier = boundary >= 0 ? previous.summary.split('\n').slice(1) : [];
  const summary = ['Сводка прежней переписки / Earlier chat excerpts', ...[...earlier, ...excerpts].slice(-10)].join('\n');
  return { through: last.id, summary };
}

export function planningContextBreakdown(rows, draft, route) {
  const totals = { conversation: 0, code: 0, files: 0, summary: 0, draft: 0 };
  const files = new Map();
  const gemini = route === 'gemini';
  const history = gemini ? rows.slice(-10) : rows;
  while (gemini && history.length && history[0].role !== 'user') history.shift();
  const historyCap = gemini ? 1200 : 4000;
  for (const row of [...history, ...(draft ? [draft] : [])]) {
    const draftRow = row === draft;
    const source = row.role === 'user' && row.payload ? row.payload : row.text;
    const body = (gemini ? source.replace(/\s+/g, ' ').trim() : source)
      .slice(0, draftRow ? 24000 : historyCap);
    const chars = body.length;
    if (row.contextSummary) {
      totals.summary += chars;
      continue;
    }
    const delimiter = row.attachName ? '--- ' + row.attachName + ' ---' : '';
    const fileStart = delimiter ? body.indexOf(delimiter) : -1;
    const conversation = fileStart < 0 ? body : body.slice(0, fileStart);
    const fencedChars = [...conversation.matchAll(/(?:^|\n)(```|~~~)[^\n]*\n[\s\S]*?(?:\n\1[^\n]*|$)/g)]
      .reduce((sum, match) => sum + match[0].length, 0);
    totals.code += fencedChars;
    totals[draftRow ? 'draft' : 'conversation'] += conversation.length - fencedChars;
    if (fileStart >= 0) {
      const size = chars - fileStart;
      files.set(row.attachName, (files.get(row.attachName) || 0) + size);
      totals.files += size;
    }
  }
  const tokens = chars => Math.round(chars / 4);
  const groups = Object.entries(totals).filter(([, chars]) => chars > 0)
    .map(([id, chars]) => ({ id, tokens: Math.max(1, tokens(chars)) }));
  const used = groups.reduce((sum, group) => sum + group.tokens, 0);
  return {
    groups, used, limit: PLANNING_CONTEXT_REFERENCE,
    percent: Math.min(100, 100 * used / PLANNING_CONTEXT_REFERENCE),
    files: [...files].sort((a, b) => b[1] - a[1])
      .map(([name, chars]) => ({ name, tokens: Math.max(1, tokens(chars)) })),
  };
}

export function renderPlanningContextHTML(esc, language, breakdown) {
  const en = language === 'en';
  const labels = {
    conversation: en ? 'Conversation' : 'Переписка',
    code: en ? 'Code snippets' : 'Фрагменты кода',
    files: en ? 'Files' : 'Файлы',
    summary: en ? 'Session summary' : 'Сводка сессии',
    draft: en ? 'Draft' : 'Черновик',
  };
  const number = new Intl.NumberFormat(en ? 'en-US' : 'ru-RU');
  const percent = breakdown.percent > 0 && breakdown.percent < 0.1 ? '<0.1' : breakdown.percent.toFixed(1);
  const segments = breakdown.groups.map(({ id, tokens }) =>
    '<span data-context-kind="' + id + '" style="flex-basis:' + (100 * tokens / Math.max(breakdown.limit, breakdown.used)) + '%"></span>').join('');
  const legend = breakdown.groups.map(({ id, tokens }) =>
    '<li data-context-kind="' + id + '"><span>' + labels[id] + '</span><strong>' + number.format(tokens) + '</strong></li>').join('');
  const files = breakdown.files.map(({ name, tokens }) =>
    '<li data-context-kind="files"><span title="' + esc(name) + '">' + esc(name) + '</span><strong>' + number.format(tokens) + '</strong></li>').join('');
  const title = en ? 'Context (estimate)' : 'Контекст (оценка)';
  const details = files ? '<details class="chats-context-files"><summary>' + labels.files + ' · ' + breakdown.files.length + '</summary><ul>' + files + '</ul></details>' : '';
  return '<div class="chats-context-head"><strong>' + title + '</strong><span>≈ ' + number.format(breakdown.used) + ' / ' +
    number.format(breakdown.limit) + ' ' + (en ? 'tokens' : 'токенов') + ' · ' + esc(percent.replace('.', en ? '.' : ',')) + '%</span></div>' +
    '<div class="chats-vsc-compose-context-track" aria-hidden="true">' + segments + '</div>' +
    (legend ? '<ul class="chats-context-legend">' + legend + '</ul>' : '') + details +
    '<small>' + (en ? 'Vabes estimate against a reference budget. Provider instructions and files opened by the agent are outside this estimate.' :
      'Оценка Vabes по справочному лимиту. Системные инструкции и файлы, открытые агентом, в оценку не входят.') + '</small>';
}
