import PDFDocument from 'pdfkit';
import { openSync } from 'fontkit';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compactReportGroups } from './lib/report-compact.mjs';

const FONT_ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'vendor', 'fonts', 'notosans');
const REGULAR = path.join(FONT_ROOT, 'NotoSans-Regular.ttf');
const BOLD = path.join(FONT_ROOT, 'NotoSans-Bold.ttf');
const FONT = openSync(REGULAR);
const USEFUL = new Set(['RELEASE', 'REVIEW', 'IMPLEMENT', 'FIX', 'REBASE', 'PLAN', 'DECIDE', 'POSTREVIEW', 'LANES', 'MAP', 'STATUS', 'OWNER']);
const COLORS = { ink: '#242A29', muted: '#6F7874', gold: '#89724D', line: '#DCE1DC', wash: '#F5F6F2', white: '#FFFFFF' };
const COPY = {
  ru: {
    title: 'Отчёт по проектам', running: 'ОТЧЁТ ПО ПРОЕКТАМ', period: 'Период', zone: 'Часовой пояс', generated: 'Сформирован',
    selection: 'Выбрано проектов', all: 'Все проекты', useful: 'Полезных действий', releases: 'Выпусков', code: 'Код и исправления', blocks: 'Блокировок',
    events: 'Событий', reviews: 'Ревью', idle: 'Ожиданий', missing: 'Без отчёта', empty: 'За выбранный период нет записанных событий.',
    owner: 'Журнал владельца', ownerNote: 'Общие записи владельца включены, как в окне отчётности.',
    noTask: 'Без отдельной задачи', page: 'Страница', confidential: 'Содержимое выбранных проектов. Передавайте только нужным получателям.',
    technical: 'Итерации и события - технические метрики. Выпуск считается по записанному результату RELEASE.',
    types: { RELEASE: 'Выпуск', REVIEW: 'Ревью', IMPLEMENT: 'Код', FIX: 'Исправление', REBASE: 'Обновление', PLAN: 'План', DECIDE: 'Решение', POSTREVIEW: 'Проверка выпуска', LANES: 'Очереди', MAP: 'Карта', STATUS: 'Статус', BLOCKED: 'Блокировка', IDLE: 'Ожидание', NONE: 'Без отчёта', OWNER: 'Запись владельца' },
  },
  en: {
    title: 'Project report', running: 'PROJECT REPORT', period: 'Period', zone: 'Time zone', generated: 'Generated',
    selection: 'Selected projects', all: 'All projects', useful: 'Useful actions', releases: 'Releases', code: 'Code and fixes', blocks: 'Blocks',
    events: 'Events', reviews: 'Reviews', idle: 'Idle events', missing: 'No report', empty: 'No recorded events for the selected period.',
    owner: 'Owner journal', ownerNote: 'Shared owner notes are included, as in the reporting window.',
    noTask: 'No separate task', page: 'Page', confidential: 'Selected project content. Share only with the intended recipients.',
    technical: 'Iterations and events are technical metrics. Releases are counted from recorded RELEASE results.',
    types: { RELEASE: 'Release', REVIEW: 'Review', IMPLEMENT: 'Code', FIX: 'Fix', REBASE: 'Rebase', PLAN: 'Plan', DECIDE: 'Decision', POSTREVIEW: 'Release check', LANES: 'Queues', MAP: 'Map', STATUS: 'Status', BLOCKED: 'Blocked', IDLE: 'Idle', NONE: 'No report', OWNER: 'Owner note' },
  },
};

export function safeReportText(value) {
  const masked = String(value ?? '').replace(/\b\d{5,20}:[A-Za-z0-9_-]{20,}\b|\bsk-[A-Za-z0-9_-]{20,}\b|\bgh[pousr]_[A-Za-z0-9]{30,}\b|\bAKIA[A-Z0-9]{16}\b|\bxox[baprs]-[A-Za-z0-9-]{20,}\b/g, '[SECRET]')
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').replace(/[\u2010-\u2015\u2212]/g, '-').replace(/[\u00a0\u202f]/g, ' ').normalize('NFC');
  return [...masked].filter(char => char === '\n' || char === '\t' || FONT.hasGlyphForCodePoint(char.codePointAt(0))).join('');
}

const DAY_FORMATTERS = new Map();
function dateKey(instant, timeZone) {
  if (!DAY_FORMATTERS.has(timeZone)) { if (DAY_FORMATTERS.size >= 64) DAY_FORMATTERS.clear(); DAY_FORMATTERS.set(timeZone, new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })); }
  const parts = DAY_FORMATTERS.get(timeZone).formatToParts(new Date(instant));
  const p = Object.fromEntries(parts.map(item => [item.type, item.value]));
  return `${p.year}-${p.month}-${p.day}`;
}
function shiftDate(day, count) { return new Date(Date.parse(day + 'T12:00:00Z') + count * 86400_000).toISOString().slice(0, 10); }
const rangeError = () => Object.assign(new Error('Use two valid inclusive ISO dates, in order, spanning at most 366 days.'), { code: 'invalid-report-range' });
function checkedDay(day) { if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(Date.parse(day + 'T12:00:00Z')) || shiftDate(day, 0) !== day) throw rangeError(); return day; }
export function normalizeReportPeriod({ from, to, day = null, days = 1, timeZone = 'Asia/Bangkok', now = Date.now() } = {}) {
  let today; try { today = dateKey(now, timeZone); } catch { throw Object.assign(new Error('Invalid report time zone'), { code: 'invalid-timezone' }); }
  const explicit = from !== undefined || to !== undefined;
  const end = explicit ? checkedDay(to) : day ? checkedDay(String(day)) : today;
  const start = explicit ? checkedDay(from) : day ? end : shiftDate(end, -(Math.max(1, Math.min(90, Math.round(Number(days) || 1))) - 1));
  const span = Math.round((Date.parse(end + 'T12:00:00Z') - Date.parse(start + 'T12:00:00Z')) / 86400_000) + 1;
  if (span < 1 || span > 366) throw rangeError();
  return { start, end, span, explicit, timeZone };
}
function numbers(events) {
  const count = types => events.filter(item => types.includes(item.type)).length;
  return { events: events.length, useful: events.filter(item => USEFUL.has(item.type)).length, releases: count(['RELEASE']), code: count(['IMPLEMENT', 'FIX', 'REBASE']), reviews: count(['REVIEW']), blocks: count(['BLOCKED']), idle: count(['IDLE']), missing: count(['NONE']) };
}

const OPAQUE_TASK_REF = /\bW\d{3,4}\b\s*/g;
const OPAQUE_READY_TAIL = /\s+when\s+READY\b/i;

function insightHighlight(event) {
  const raw = String(event?.ru || event?.en || '').trim();
  const cleaned = raw.replace(OPAQUE_TASK_REF, '').replace(OPAQUE_READY_TAIL, '').trim();
  if (!cleaned || /\bW\d{3}\b/.test(cleaned) || /\bREADY\b/i.test(cleaned)) return null;
  return cleaned;
}

export function reportInsights(report) {
  const events = report?.events || [];
  let known = 0;
  let totalTokens = 0;
  const days = new Set();
  const highlights = [];
  for (const item of events) {
    if (item?.tokens != null) known++;
    const tokens = Number(item?.tokens);
    if (Number.isFinite(tokens) && tokens > 0) totalTokens += tokens;
    if (Number.isFinite(Number(item?.t))) {
      try { days.add(dateKey(Number(item.t), report.timeZone)); } catch {}
    }
    if (item?.tokens != null) {
      const line = insightHighlight(item);
      if (line) highlights.push(line);
    }
  }
  return { known, totalTokens, days, highlights };
}

export function selectReportData({ events = [], projects = [], days = 1, project = 'all', day = null, from, to, timeZone = 'Asia/Bangkok', language = 'ru', includeOwner = true, now = Date.now() }) {
  if (!Array.isArray(events) || !Array.isArray(projects)) throw new Error('Invalid report data');
  const locale = language === 'en' ? 'en' : 'ru', { start, end } = normalizeReportPeriod({ from, to, day, days, timeZone, now });
  const selected = projects.filter(item => item && typeof item.key === 'string' && (project === 'all' || !project || item.key === project));
  if (project && project !== 'all' && !selected.length) throw new Error('Unknown report project');
  const allowed = new Set(selected.map(item => item.key));
  const filtered = events.filter(item => item && Number.isFinite(Number(item.t)) && (allowed.has(item.key) || includeOwner && item.key === 'owner')).filter(item => { const key = dateKey(Number(item.t), timeZone); return key >= start && key <= end; }).sort((a, b) => Number(a.t) - Number(b.t));
  return { events: filtered, projects: selected, start, end, timeZone, language: locale, includeOwner, now: Number(now), counts: numbers(filtered) };
}

export async function createPdfReport(options = {}) {
  const report = selectReportData(options), copy = COPY[report.language], locale = report.language === 'en' ? 'en-GB' : 'ru-RU';
  const shortDay = key => key.split('-').reverse().join('.');
  const period = report.start === report.end ? shortDay(report.start) : `${shortDay(report.start)} - ${shortDay(report.end)}`;
  const doc = new PDFDocument({ size: 'A4', margins: { top: 87, bottom: 52, left: 46, right: 46 }, bufferPages: true, autoFirstPage: false, compress: true,
    info: { Title: `Vabes - ${copy.title} - ${period}`, Author: 'Vabes / WebMoon Pro', Subject: copy.title, Creator: 'Vabes', CreationDate: new Date(report.now), ModDate: new Date(report.now) } });
  doc.registerFont('Body', REGULAR); doc.registerFont('Strong', BOLD);
  const chunks = [], completed = new Promise((resolve, reject) => { doc.on('data', chunk => chunks.push(chunk)); doc.on('end', () => resolve(Buffer.concat(chunks))); doc.on('error', reject); });
  const margin = 46, pageWidth = 595.28, bodyWidth = pageWidth - margin * 2;
  let flowStyle = { font: 'Body', size: 10.2, color: COLORS.ink };
  const bodyBottom = () => doc.page.height - 62;
  const drawHeader = () => {
    doc.save().translate(margin, 23).scale(.31).fillColor(COLORS.gold).path('M8 8 L19 13 Q32 8 45 13 L56 8 L52 25 C58 41 49 56 32 60 C15 56 6 41 12 25 Z').fill();
    for (const x of [22, 42]) { doc.fillColor(COLORS.white).circle(x, 29, 8.5).fill(); doc.fillColor(COLORS.gold).circle(x, 29, 3.6).fill(); }
    doc.fillColor(COLORS.white).path('M28.5 40 L35.5 40 L32 46 Z').fill().restore();
    doc.font('Strong').fontSize(16).fillColor(COLORS.ink).text('Vabes', margin + 28, 24, { lineBreak: false });
    doc.font('Body').fontSize(7.8).fillColor(COLORS.muted).text(copy.running, 300, 28, { width: pageWidth - margin - 300, align: 'right', lineBreak: false });
    doc.moveTo(margin, 61).lineTo(pageWidth-margin, 61).lineWidth(.65).strokeColor(COLORS.line).stroke();
    doc.font(flowStyle.font).fontSize(flowStyle.size).fillColor(flowStyle.color);
    doc.x = margin; doc.y = 87;
  };
  doc.on('pageAdded', drawHeader);
  const ensure = height => { if (doc.y + height > bodyBottom()) doc.addPage(); };
  const paragraph = (text, { size = 10.2, strong = false, color = COLORS.ink, gap = 8 } = {}) => {
    flowStyle = { font: strong ? 'Strong' : 'Body', size, color };
    doc.font(strong ? 'Strong' : 'Body').fontSize(size).fillColor(color).text(safeReportText(text), margin, doc.y, { width: bodyWidth, lineGap: 3, paragraphGap: 4 });
    doc.y += gap;
  };
  doc.addPage();
  paragraph(copy.title, { size: 26, strong: true, gap: 7 });
  if (options.sample === true) paragraph(report.language === 'en' ? 'Demonstration data. Not a record of real work.' : 'Демонстрационные данные. Не отчёт о реальной работе.', { size: 9, color: COLORS.gold, gap: 6 });
  paragraph(`${copy.period}: ${period}`, { size: 13, color: COLORS.gold, gap: 3 });
  const generated = new Intl.DateTimeFormat(locale, { timeZone: report.timeZone, dateStyle: 'medium', timeStyle: 'medium' }).format(new Date(report.now));
  paragraph(`${copy.zone}: ${report.timeZone}  |  ${copy.generated}: ${generated}`, { size: 8.5, color: COLORS.muted, gap: 6 });
  const selection = report.projects.length <= 4 ? report.projects.map(p => safeReportText(p.name || p.key)).join(', ') : `${copy.selection}: ${report.projects.length}`;
  paragraph(selection || copy.all, { size: 10, gap: 15 });
  if (options.compact === true) {
    for (const project of compactReportGroups(report)) {
      ensure(70);
      paragraph(project.name, { size: 16, strong: true, gap: 5 });
      paragraph(report.language === 'en' ? 'Cycle | Iterations | Useful | Releases | Blocks' : 'Цикл | Итераций | Полезных | Выпусков | Блоков', { size: 8.5, color: COLORS.gold, gap: 5 });
      if (!project.lanes.length) paragraph(report.language === 'en' ? 'No recorded cycles in this period.' : 'Нет записанных циклов за период.', { color: COLORS.muted, gap: 12 });
      for (const lane of project.lanes) {
        ensure(32);
        paragraph(`${lane.n} · ${lane.lane}   |   ${lane.iterations}   |   ${lane.useful}   |   ${lane.releases}   |   ${lane.blocks}`, { size: 9.5, gap: 7 });
      }
      doc.moveTo(margin, doc.y).lineTo(pageWidth-margin, doc.y).lineWidth(.45).strokeColor(COLORS.line).stroke();
      doc.y += 15;
    }
  } else {
  ensure(85);
  const cardY = doc.y, gap = 10, cardWidth = (bodyWidth - 3 * gap)/4;
  for (const [index, key] of ['useful', 'releases', 'code', 'blocks'].entries()) {
    const x = margin + index * (cardWidth + gap);
    doc.roundedRect(x, cardY, cardWidth, 73, 6).fill(COLORS.wash);
    doc.font('Strong').fontSize(26).fillColor(COLORS.ink).text(String(report.counts[key]), x + 12, cardY + 10, { width: cardWidth-24, lineBreak: false });
    doc.font('Body').fontSize(8).fillColor(COLORS.muted).text(copy[key], x + 12, cardY + 48, { width: cardWidth-24, lineGap: 1 });
  }
  doc.x = margin; doc.y = cardY + 88;
  paragraph(`${copy.events}: ${report.counts.events}  |  ${copy.reviews}: ${report.counts.reviews}  |  ${copy.idle}: ${report.counts.idle}  |  ${copy.missing}: ${report.counts.missing}`, { size: 8.7, color: COLORS.muted, gap: 8 });
  paragraph(copy.technical, { size: 8.5, color: COLORS.muted, gap: 18 });

  const section = async (title, events) => {
    ensure(170);
    paragraph(title, { size: 16, strong: true, gap: 3 });
    const total = numbers(events);
    paragraph(`${copy.events}: ${total.events}  /  ${copy.releases}: ${total.releases}  /  ${copy.reviews}: ${total.reviews}  /  ${copy.code}: ${total.code}  /  ${copy.blocks}: ${total.blocks}`, { size: 8.7, color: COLORS.gold, gap: 13 });
    if (!events.length) { paragraph(copy.empty, { color: COLORS.muted, gap: 20 }); return; }
    let recordsDrawn = 0;
    for (const event of events) {
      if (recordsDrawn++ % 10 === 0) await new Promise(resolve => setImmediate(resolve));
      const stamp = new Intl.DateTimeFormat(locale, { timeZone: report.timeZone, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(Number(event.t)));
      const type = copy.types[event.type] || safeReportText(event.type || '');
      const metadata = [stamp, type, event.lane, [event.vendor, event.model].filter(Boolean).join(' ')].filter(Boolean).join('  |  ');
      const title = event.ru || event.title || event.item || event.text || copy.noTask;
      const heading = event.item && event.item !== title ? `${event.item} - ${title}` : title;
      const measure = (text, size, strong = false) => doc.font(strong ? 'Strong' : 'Body').fontSize(size).heightOfString(safeReportText(text), { width: bodyWidth, lineGap: 3, paragraphGap: 4 });
      const recordHeight = measure(metadata, 8) + measure(heading, 10.5, true) + (event.text && event.text !== title ? measure(event.text, 10.1) : 0) + 35;
      ensure(recordHeight < bodyBottom() - 87 ? recordHeight : 75);
      paragraph(metadata, { size: 8, color: COLORS.muted, gap: 2 });
      paragraph(heading, { size: 10.5, strong: true, gap: 2 });
      if (event.text && event.text !== title) paragraph(event.text, { size: 10.1, gap: 2 });
      doc.y += 8;
      ensure(12);
      doc.moveTo(margin, doc.y).lineTo(pageWidth-margin, doc.y).lineWidth(.45).strokeColor(COLORS.line).stroke();
      doc.y += 13;
    }
    doc.y += 9;
  };
  for (const project of report.projects) await section(safeReportText(project.name || project.key), report.events.filter(event => event.key === project.key));
  const owner = report.events.filter(event => event.key === 'owner');
  if (owner.length) { await section(copy.owner, owner); paragraph(copy.ownerNote, { size: 8.5, color: COLORS.muted }); }
  if (!report.projects.length && !owner.length) paragraph(copy.empty, { color: COLORS.muted });
  }

  const range = doc.bufferedPageRange();
  for (let index = range.start; index < range.start + range.count; index++) {
    doc.switchToPage(index);
    const y = doc.page.height - 35;
    const bottomMargin = doc.page.margins.bottom; doc.page.margins.bottom = 0;
    doc.moveTo(margin, y-12).lineTo(pageWidth-margin, y-12).lineWidth(.5).strokeColor(COLORS.line).stroke();
    doc.font('Body').fontSize(7.5).fillColor(COLORS.muted).text('vabes.app  |  WebMoon Pro', margin, y, { width: bodyWidth/2, lineBreak: false });
    doc.text(`${copy.page} ${index+1} / ${range.count}`, margin + bodyWidth/2, y, { width: bodyWidth/2, align: 'right', lineBreak: false });
    doc.page.margins.bottom = bottomMargin;
  }
  doc.end();
  const buffer = await completed;
  const projectSuffix = options.project && options.project !== 'all' ? '-' + String(options.project).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) : '';
  const exportDigits = new Date(report.now).toISOString().replace(/\D/g, '').slice(0, 14);
  const filename = `vabes-report-${report.start}${report.end !== report.start ? '--'+report.end : ''}${projectSuffix}-export-${exportDigits.slice(0, 8)}-${exportDigits.slice(8)}Z.pdf`;
  const caption = `Vabes | ${copy.title}\n${period} | ${report.timeZone}\n${copy.selection}: ${report.projects.length} | ${copy.events}: ${report.counts.events}`;
  return { buffer, filename, caption, mimeType: 'application/pdf', pageCount: range.count, report: { start: report.start, end: report.end, exportedAt: new Date(report.now).toISOString(), timeZone: report.timeZone, projectKeys: report.projects.map(p => p.key), ...report.counts } };
}
