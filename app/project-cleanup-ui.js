(() => {
  const OWNER_HEADER = 'project-cleanup';
  let openJob = null;
  let pollTimer = null;

  function token() {
    return globalThis.TOKEN || '';
  }

  function text(ru, en) {
    const lang = globalThis.LANG === 'en' ? 'en' : 'ru';
    return lang === 'en' ? en : ru;
  }

  function projectKey() {
    return globalThis.PROJECT_FOCUS_KEY || '';
  }

  async function api(method, url, body) {
    const res = await fetch(url, {
      method,
      headers: {
        'content-type': 'application/json',
        'x-loops-token': token(),
        ...(body?.owner ? { 'x-vabes-owner-action': OWNER_HEADER } : {}),
      },
      body: body ? JSON.stringify(body.payload) : undefined,
    });
    return res.json();
  }

  function ensureDialog() {
    let dlg = document.getElementById('projectCleanupDialog');
    if (dlg) return dlg;
    dlg = document.createElement('dialog');
    dlg.id = 'projectCleanupDialog';
    dlg.className = 'project-cleanup-dialog';
    dlg.innerHTML = '<form method="dialog"><p id="projectCleanupStatus"></p><div id="projectCleanupBody"></div><div class="project-cleanup-actions"><button type="button" id="projectCleanupApply" hidden></button><button type="submit" value="cancel"></button></div></form>';
  dlg.querySelector('button[type=submit]').textContent = text('Отмена', 'Cancel');
    document.body.appendChild(dlg);
    dlg.querySelector('#projectCleanupApply').addEventListener('click', () => void applyCurrent());
    return dlg;
  }

  function renderJob(job) {
    const dlg = ensureDialog();
    const status = dlg.querySelector('#projectCleanupStatus');
    const body = dlg.querySelector('#projectCleanupBody');
    const applyBtn = dlg.querySelector('#projectCleanupApply');
    if (!job) {
      status.textContent = text('Нет задания', 'No job');
      return;
    }
    if (job.state === 'scanning') {
      status.textContent = text('Смотрю, что можно убрать…', 'Scanning removable worktrees…');
      body.textContent = '';
      applyBtn.hidden = true;
      return;
    }
    const plan = job.plan || {};
    if (plan.disabled) {
      status.textContent = text('Уборка для этого проекта выключена', 'Cleanup is disabled for this project');
      applyBtn.hidden = true;
      return;
    }
    const safe = plan.safe?.length || 0;
    const kept = plan.kept?.length || 0;
    if (job.state === 'done') {
      status.textContent = text('Готово', 'Done');
      body.textContent = JSON.stringify(job.result || {}, null, 0);
      applyBtn.hidden = true;
      return;
    }
    status.textContent = text(
      `Можно убрать: ${safe} рабочих копий агентов. Ветки и коммиты остаются.`,
      `${safe} agent worktrees can be removed. Branches and commits stay.`,
    );
    body.textContent = text(`Не трогаю: ${kept}`, `Keeping: ${kept}`);
    if (!safe) {
      applyBtn.hidden = true;
      status.textContent = text('Мусора нет', 'Nothing to remove');
      return;
    }
    applyBtn.hidden = false;
    applyBtn.textContent = text(`Удалить ${safe} копий`, `Remove ${safe} copies`);
    applyBtn.dataset.confirm = String(safe);
  }

  async function pollJob(id) {
    const data = await api('GET', `/api/project-cleanup/job?id=${encodeURIComponent(id)}`);
    if (!data.ok) return;
    openJob = data;
    renderJob(data);
    if (data.state === 'scanning') pollTimer = setTimeout(() => void pollJob(id), 600);
    else if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; }
  }

  async function startScan() {
    const key = projectKey();
    if (!key) return;
    const dlg = ensureDialog();
    dlg.showModal();
    renderJob({ state: 'scanning' });
    const data = await api('POST', '/api/project-cleanup/scan', { payload: { project: key } });
    if (!data.ok) {
      renderJob({ state: 'failed', plan: {} });
      return;
    }
    void pollJob(data.jobId);
  }

  async function applyCurrent() {
    if (!openJob?.id) return;
    const confirmCount = Number(document.getElementById('projectCleanupApply')?.dataset.confirm || 0);
    const data = await api('POST', '/api/project-cleanup/apply', { owner: true, payload: { jobId: openJob.id, confirmCount } });
    if (data.ok) void pollJob(openJob.id);
  }

  function wireButton() {
    const btn = document.getElementById('projectCleanupBtn');
    if (!btn || btn.dataset.wired) return;
    btn.dataset.wired = '1';
    btn.addEventListener('click', () => void startScan());
  }

  globalThis.VabesProjectCleanup = { wireButton, startScan };
  if (document.readyState !== 'loading') wireButton();
  else document.addEventListener('DOMContentLoaded', wireButton);
})();