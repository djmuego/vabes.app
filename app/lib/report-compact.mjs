export const USEFUL_TYPES = new Set(['RELEASE', 'REVIEW', 'IMPLEMENT', 'FIX', 'REBASE', 'PLAN', 'DECIDE', 'POSTREVIEW', 'LANES', 'MAP', 'STATUS', 'AUDIT', 'INTEGRATE', 'APPLY', 'READY']);

// GO is a verdict, not a landing: only RELEASE (lane result or synthetic main row) counts.
export const isReportRelease = event => event?.type === 'RELEASE';

// NO-GO is tested first because GO is a substring of it; a review that says NO-GO is a block.
export function isReportBlock(event) {
  if (!event) return false;
  if (event.type === 'REVIEW') return /\bNO-?GO\b/i.test(`${event.raw || ''} ${event.text || ''}`);
  return event.type === 'BLOCKED';
}

export function compactReportGroups(report) {
  return (report.projects || []).map(project => {
    const lanes = new Map();
    for (const event of report.events || []) {
      if (event.key !== project.key || event.n == null) continue;
      const key = `${event.n}\u0000${event.lane || ''}`;
      if (!lanes.has(key)) lanes.set(key, { n: event.n, lane: event.lane || '', iterations: 0, useful: 0, releases: 0, blocks: 0 });
      const row = lanes.get(key);
      row.iterations++;
      if (USEFUL_TYPES.has(event.type)) row.useful++;
      if (isReportRelease(event)) row.releases++;
      if (isReportBlock(event)) row.blocks++;
    }
    return { key: project.key, name: project.name || project.key, lanes: [...lanes.values()].sort((a, b) => Number(a.n) - Number(b.n) || String(a.lane).localeCompare(String(b.lane), 'ru')) };
  });
}

const cell = value => String(value ?? '').replace(/[|\r\n]+/g, ' ').trim();
export function compactReportMarkdown(report) {
  const day = value => String(value || '').split('-').reverse().join('.');
  const lines = [`# Отчёт за 7 дней — ${day(report.start)} — ${day(report.end)}`, ''];
  for (const project of compactReportGroups(report)) {
    lines.push(`## ${cell(project.name)}`, '', '| Цикл | Итераций | Полезных | Выпусков | Блоков |', '|---|---:|---:|---:|---:|');
    if (project.lanes.length) for (const lane of project.lanes) lines.push(`| ${cell(lane.n)} · ${cell(lane.lane)} | ${lane.iterations} | ${lane.useful} | ${lane.releases} | ${lane.blocks} |`);
    else lines.push('| Нет записанных циклов за период | 0 | 0 | 0 | 0 |');
    lines.push('');
  }
  return lines.join('\n');
}
