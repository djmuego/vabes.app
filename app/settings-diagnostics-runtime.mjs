/** Settings → Диагностика: health snapshot and copyable report. */
function tx(lang, ru, en) {
  return lang === 'en' ? en : ru;
}

function tokenHeader() {
  const t = typeof globalThis.TOKEN !== 'undefined' ? globalThis.TOKEN : '';
  return { 'content-type': 'application/json', 'x-loops-token': t };
}

function statusLabel(state, lang) {
  if (state === 'ok') return tx(lang, 'в норме', 'healthy');
  if (state === 'warn') return tx(lang, 'есть замечания', 'remarks');
  return tx(lang, 'есть сбои', 'failures');
}

export async function fetchDiagnostics() {
  const r = await fetch('/api/diagnostics', { headers: tokenHeader(), cache: 'no-store' });
  if (!r.ok) throw new Error(`http-${r.status}`);
  const j = await r.json();
  if (!j?.ok) throw new Error(j?.error || 'diagnostics-failed');
  return j.diagnostics;
}

export function renderDiagnosticsSettings(lang = 'ru', diagnostics) {
  const host = document.getElementById('settingsDiagnosticsHost');
  if (!host) return;
  host.replaceChildren();
  if (!diagnostics) {
    host.textContent = tx(lang, 'Нет данных. Нажми «Обновить».', 'No data. Press Refresh.');
    return;
  }
  const head = document.createElement('p');
  head.className = 'settings-state';
  head.textContent = `${statusLabel(diagnostics.status?.state, lang)}: ${(diagnostics.status?.reasons || []).join('; ')}`;
  host.append(head);
  const providers = document.createElement('section');
  providers.className = 'connections-status-schema';
  providers.innerHTML = `<h4 class="connections-status-schema__title">${tx(lang, 'Провайдеры', 'Providers')}</h4>`;
  const list = document.createElement('ol');
  list.className = 'connections-status-schema__list';
  const rows = Object.entries(diagnostics.providers || {});
  if (!rows.length) {
    const li = document.createElement('li');
    li.className = 'settings-note';
    li.textContent = tx(lang, 'нет данных', 'no data');
    list.append(li);
  } else for (const [id, row] of rows) {
    const li = document.createElement('li');
    li.className = 'connections-status-schema__row';
    li.dataset.status = row.available ? 'ok' : 'warn';
    const dot = document.createElement('span');
    dot.className = 'connections-status-schema__dot';
    const label = document.createElement('span');
    label.className = 'connections-status-schema__label';
    label.textContent = id;
    const detailEl = document.createElement('span');
    detailEl.className = 'connections-status-schema__detail';
    detailEl.textContent = row.blockedUntil
      ? `лимит до ${row.blockedUntil}`
      : row.lastFailure?.class || '—';
    li.append(dot, label, detailEl);
    list.append(li);
  }
  providers.append(list);
  host.append(providers);
  const lag = document.createElement('p');
  lag.className = 'settings-note';
  lag.textContent = tx(
    lang,
    `Задержка цикла: max ${diagnostics.loopLag?.maxMs ?? '—'} ms, худшая за час ${diagnostics.loopLag?.worstHourMs ?? '—'} ms`,
    `Event-loop lag: max ${diagnostics.loopLag?.maxMs ?? '—'} ms, worst hour ${diagnostics.loopLag?.worstHourMs ?? '—'} ms`,
  );
  host.append(lag);
  const disk = document.createElement('p');
  disk.className = 'settings-note';
  const d = diagnostics.disk || {};
  disk.textContent = d.label === 'нет данных'
    ? tx(lang, 'Диск: нет данных', 'Disk: no data')
  : tx(lang, `Диск ${d.drive}: свободно ${d.freeGb} ГБ (${d.usedPercent}% занято)`, `Disk ${d.drive}: ${d.freeGb} GB free (${d.usedPercent}% used)`);
  host.append(disk);
}

export function bindDiagnosticsSettings(opts = {}) {
  const lang = () => (opts.lang === 'en' ? 'en' : globalThis.LANG === 'en' ? 'en' : 'ru');
  document.addEventListener('click', async (event) => {
    if (event.target?.id !== 'settingDiagnosticsRefresh' && event.target?.id !== 'settingDiagnosticsCopy') return;
    const host = document.getElementById('settingsDiagnosticsHost');
    const feedback = document.getElementById('settingDiagnosticsFeedback');
    if (event.target.id === 'settingDiagnosticsRefresh') {
      try {
        const data = await fetchDiagnostics();
        renderDiagnosticsSettings(lang(), data);
        host.dataset.last = JSON.stringify(data);
        if (feedback) feedback.textContent = tx(lang(), 'Обновлено.', 'Updated.');
      } catch {
        if (feedback) feedback.textContent = tx(lang(), 'Не удалось прочитать диагностику.', 'Could not load diagnostics.');
      }
      return;
    }
    try {
      const data = host?.dataset?.last ? JSON.parse(host.dataset.last) : await fetchDiagnostics();
      const { buildDiagnosticsReportText } = await import('./lib/monitor-diagnostics.mjs');
      const text = buildDiagnosticsReportText(data);
      await navigator.clipboard.writeText(text);
      if (feedback) feedback.textContent = tx(lang(), 'Отчёт скопирован.', 'Report copied.');
    } catch {
      if (feedback) feedback.textContent = tx(lang(), 'Не удалось скопировать отчёт.', 'Could not copy report.');
    }
  });
}

if (typeof document !== 'undefined') bindDiagnosticsSettings();

globalThis.VabesSettingsDiagnostics = { render: renderDiagnosticsSettings, fetch: fetchDiagnostics, bind: bindDiagnosticsSettings };