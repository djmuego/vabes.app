const USEFUL_TYPES = new Set(['RELEASE', 'REVIEW', 'IMPLEMENT', 'FIX', 'REBASE', 'PLAN', 'DECIDE', 'POSTREVIEW', 'LANES', 'MAP', 'STATUS']);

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
      if (event.type === 'RELEASE') row.releases++;
      if (event.type === 'BLOCKED') row.blocks++;
    }
    return { key: project.key, name: project.name || project.key, lanes: [...lanes.values()].sort((a, b) => Number(a.n) - Number(b.n) || String(a.lane).localeCompare(String(b.lane), 'ru')) };
  });
}

const cell = value => String(value ?? '').replace(/[|\r\n]+/g, ' ').trim();
export function compactReportMarkdown(report) {
  const day = value => String(value || '').split('-').reverse().join('.');
  const span = report.start && report.end
    ? Math.round((Date.parse(`${report.end}T12:00:00Z`) - Date.parse(`${report.start}T12:00:00Z`)) / 86400000) + 1
    : 7;
  const title = report.start === report.end
    ? `Отчёт за день — ${day(report.start)}`
    : span === 7
      ? `Отчёт за 7 дней — ${day(report.start)} — ${day(report.end)}`
      : `Отчёт за период — ${day(report.start)} — ${day(report.end)}`;
  const lines = [`# ${title}`, ''];
  for (const project of compactReportGroups(report)) {
    lines.push(`## ${cell(project.name)}`, '', '| Цикл | Итераций | Полезных | Выпусков | Блоков |', '|---|---:|---:|---:|---:|');
    if (project.lanes.length) for (const lane of project.lanes) lines.push(`| ${cell(lane.n)} · ${cell(lane.lane)} | ${lane.iterations} | ${lane.useful} | ${lane.releases} | ${lane.blocks} |`);
    else lines.push('| Нет записанных циклов за период | 0 | 0 | 0 | 0 |');
    lines.push('');
  }
  return lines.join('\n');
}
