(() => {
  const paths = {
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    upload: '<path d="M12 16V3m-5 5 5-5 5 5M4 16v4h16v-4"/>',
    collapse: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 4H6a2 2 0 0 0-2 2v10m7-2h6"/>',
    root: '<path d="M3 7h7l2 2h9v11H3zM3 7V4h7l2 3"/>',
    chevron: '<path d="m9 5 7 7-7 7"/>',
    file: '<path d="M6 3h8l4 4v14H6zM14 3v5h4"/>',
    markdown: '<path d="M3 18V6l5 6 5-6v12m3-4 3 4 3-4m-3 4V6"/>',
    code: '<path d="m8 5-5 7 5 7m8-14 5 7-5 7M14 3l-4 18"/>',
    json: '<path d="M9 3H7v6l-3 3 3 3v6h2m6-18h2v6l3 3-3 3v6h-2"/>',
    git: '<path d="m12 2 10 10-10 10L2 12zM8 6l8 8m-4-4v7"/><circle cx="8" cy="6" r="1"/><circle cx="16" cy="14" r="1"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="8" r="1.5"/><path d="m3 17 6-6 4 4 3-3 5 5"/>',
    lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
  };
  function icon(kind) {
    const span = document.createElement('span');
    span.className = 'chats-file-icon chats-file-icon--' + kind;
    span.setAttribute('aria-hidden', 'true');
    span.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + (paths[kind] || paths.file) + '</svg>';
    return span;
  }
  function fileKind(name) {
    if (/^\.git/i.test(name)) return 'git';
    if (/\.(md|mdx|markdown)$/i.test(name)) return 'markdown';
    if (/\.lock$|^package-lock\.json$/i.test(name)) return 'lock';
    if (/\.(json|jsonc|ya?ml|toml)$/i.test(name)) return 'json';
    if (/\.(png|jpe?g|gif|webp|svg|ico)$/i.test(name)) return 'image';
    if (/\.(m?[jt]sx?|cjs|css|html?|py|sh|ps1|rs|go)$/i.test(name)) return 'code';
    return 'file';
  }
  function installStyles() {
    if (document.getElementById('chats-files-explorer-style')) return;
    const style = document.createElement('style');
    style.id = 'chats-files-explorer-style';
    style.textContent = `
.chats-files-explorer{background:var(--bg,#181818);font-size:13px}
.chats-files-explorer [hidden]{display:none!important}
.chats-files-explorer .chats-files-bar{gap:4px;padding:8px;border:0;flex:none}
.chats-files-explorer .chats-files-filter{display:flex;align-items:center;gap:6px;flex:1;min-width:0;height:28px;padding:0 7px;border:1px solid var(--line,#353535);border-radius:5px;color:var(--mut,#a7a59f)}
.chats-files-explorer .chats-files-filter:focus-within{border-color:var(--mut,#a7a59f)}
.chats-files-explorer .chats-files-filter input{width:100%;min-width:0;padding:0;border:0;outline:0;box-shadow:none;border-radius:0;background:transparent;color:var(--ink,#f1efea);font:inherit}
.chats-files-explorer .chats-files-filter input::placeholder{color:var(--mut,#a7a59f);opacity:1}
.chats-files-explorer .chats-file-icon{display:inline-flex;align-items:center;justify-content:center;flex:0 0 16px;width:16px;height:16px;overflow:visible}
.chats-files-explorer .chats-file-icon svg{display:block;width:100%;height:100%}
.chats-files-explorer button.chats-files-tool{display:inline-flex;align-items:center;justify-content:center;flex:0 0 28px;width:28px;height:28px;padding:5px;border-radius:4px}
.chats-files-explorer .chats-files-filter .chats-files-tool{flex-basis:20px;width:20px;height:22px;padding:3px}
.chats-files-explorer :is(button,summary):focus-visible{outline:1px solid var(--mut,#a7a59f);outline-offset:-2px}
.chats-files-explorer .chats-files-body{display:flex;flex-direction:column;min-width:0;overflow:hidden}
.chats-files-explorer .chats-files-tree{flex:1;min-height:0;padding:0 0 8px;border:0;overflow:auto;overflow-wrap:normal;scrollbar-width:thin}
.chats-files-explorer .chats-files-tree details>div{padding:0;border:0}
.chats-files-explorer .chats-files-tree .chats-file-row{display:flex;align-items:center;gap:6px;width:100%;height:28px;min-height:28px;box-sizing:border-box;margin:0;padding:0 10px 0 calc(8px + var(--file-depth,0)*16px);border:0;border-radius:0;background:transparent;color:var(--ink,#f1efea);font:inherit;line-height:28px;text-align:start;cursor:pointer;list-style:none}
.chats-files-explorer .chats-files-tree summary::-webkit-details-marker{display:none}
.chats-files-explorer .chats-file-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.chats-files-explorer .chats-file-icon--chevron{flex-basis:12px;width:12px;height:12px;margin-right:4px;color:var(--mut,#a7a59f)}
.chats-files-explorer details[open]>summary>.chats-file-icon--chevron{transform:rotate(90deg)}
.chats-files-explorer .chats-file-icon--file{color:var(--mut,#a7a59f)}
.chats-files-explorer .chats-file-icon--markdown{color:var(--vabes-success,#49b588)}
.chats-files-explorer .chats-file-icon--json{color:var(--vabes-warning,#dcae45)}
.chats-files-explorer .chats-file-icon--git{color:var(--vabes-danger,#e3645e)}
.chats-files-explorer .chats-file-icon--code{color:#82b4da}
.chats-files-explorer .chats-file-icon--image,.chats-files-explorer .chats-file-icon--lock{color:var(--vabes-limit,#a893dc)}
.chats-files-explorer .chats-files-tree .chats-file-row:hover{background:var(--card2,#292929)}
.chats-files-explorer .chats-files-tree .chats-file-row[aria-current=true]{background:var(--card2,#292929);box-shadow:inset 2px 0 var(--mut,#a7a59f)}
.chats-files-explorer .chats-files-note{display:block;margin:0;padding:8px 12px;color:var(--mut,#a7a59f);font-size:12px;line-height:1.5}
.chats-files-explorer .chats-files-preview{flex:0 1 45%;min-height:80px;max-height:60%;padding:0;border-top:1px solid var(--line,#353535);overflow:auto;background:var(--card,#202020)}
.chats-files-explorer .chats-files-preview header{position:sticky;top:0;display:flex;align-items:center;gap:6px;margin:0;padding:6px 8px;background:var(--card,#202020);border-bottom:1px solid var(--line,#353535)}
.chats-files-explorer .chats-files-preview header strong{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;font-weight:500}
.chats-files-explorer .chats-files-preview header button{flex:none;font:inherit;font-size:12px}
.chats-files-explorer .chats-files-preview pre{padding:12px;white-space:pre;overflow:auto;font:12px/1.6 var(--mono,Consolas,monospace)}
.chats-files-explorer .chats-files-preview img{padding:12px;box-sizing:border-box}
.chats-files-explorer .chats-files-preview p{padding:0 12px;color:var(--mut,#a7a59f)}
.chats-files-explorer .chats-files-location{display:flex;align-items:center;gap:4px;flex:none;min-width:0;padding:2px 8px;border-top:1px solid var(--line,#353535);color:var(--mut,#a7a59f);font-size:11px}
.chats-files-explorer .chats-files-location>span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.chats-files-explorer .chats-files-status:not(:empty){font-size:12px}
`;
    document.head.append(style);
  }

  function mount(host, { token: _legacyToken, language }) {
    if (host.dataset.filesMounted) return;
    host.dataset.filesMounted = '1';
    host.classList.add('chats-files-explorer');
    installStyles();
    const label = (ru, english) => language === 'en' ? english : ru;
    const project = host.dataset.project;
    const tree = host.querySelector('[data-files-tree]');
    const preview = host.querySelector('[data-files-preview]');
    const status = host.querySelector('[data-files-status]');
    const upload = host.querySelector('[data-files-upload]');
    const directoryLabel = host.querySelector('[data-files-directory]');
    const select = host.querySelector('[data-files-select]');
    const rootButton = host.querySelector('[data-files-root]');
    let directory = '', selectedFile = '', previewSequence = 0, savedOpen = null;
    let selectedButton = null;
    const folders = new Map([['', { contents: tree, entries: [], loaded: false }]]);
    const FILES_BACKOFF_MS = [1000, 2000, 5000, 10000];
    let listFailures = 0;
    let listRetryTimer = 0;
    const filesPollDelayMs = failures => {
      if (failures <= 0) return 260;
      const idx = Math.min(failures, FILES_BACKOFF_MS.length) - 1;
      return FILES_BACKOFF_MS[idx];
    };

    function tool(button, kind, text) {
      button.type = 'button';
      button.className = 'chats-files-tool';
      button.title = text;
      button.setAttribute('aria-label', text);
      button.replaceChildren(icon(kind));
      return button;
    }
    const filterBox = document.createElement('div');
    filterBox.className = 'chats-files-filter';
    const filter = document.createElement('input');
    filter.type = 'text';
    filter.placeholder = label('Фильтрация файлов…', 'Filter files…');
    filter.setAttribute('aria-label', label('Фильтрация файлов в открытых папках', 'Filter files in opened folders'));
    filter.title = label('Фильтр по именам и путям в открытых папках', 'Filter names and paths in opened folders');
    filter.autocomplete = 'off';
    filter.spellcheck = false;
    const clear = tool(document.createElement('button'), 'close', label('Очистить фильтр', 'Clear filter'));
    clear.hidden = true;
    filterBox.append(icon('search'), filter, clear);
    const collapse = tool(document.createElement('button'), 'collapse', label('Свернуть папки', 'Collapse folders'));
    tool(select, 'upload', label('Загрузить файлы', 'Upload files'));
    tool(rootButton, 'root', label('Корень проекта', 'Project root'));
    const locationBar = document.createElement('div');
    locationBar.className = 'chats-files-location';
    locationBar.append(rootButton, directoryLabel);
    host.querySelector('.chats-files-bar').replaceChildren(filterBox, collapse, select, upload);
    host.append(locationBar);
    tree.setAttribute('aria-label', label('Папки и файлы проекта', 'Project folders and files'));
    preview.hidden = true;
    const noMatches = document.createElement('p');
    noMatches.className = 'chats-files-note';
    noMatches.textContent = label('Совпадений нет в открытых папках.', 'No matches in opened folders.');
    noMatches.setAttribute('role', 'status');
    noMatches.hidden = true;
    tree.after(noMatches);

    async function api(relative, { view, file } = {}) {
      const url = new URL('/api/chat-files', location.origin);
      url.searchParams.set('project', project);
      url.searchParams.set('path', relative);
      if (view) url.searchParams.set('view', view);
      if (file) url.searchParams.set('name', file.name);
      const response = await fetch(url, { method: file ? 'PUT' : 'GET', body: file, cache: 'no-store' });
      if (response.ok && view === 'download') return response.blob();
      let data = {};
      try { data = await response.json(); } catch { /* non-json body */ }
      if (!response.ok) throw new Error(data.error || (response.status === 403 ? 'forbidden' : 'request-failed'));
      return data;
    }
    const messages = {
      forbidden: label('Нет доступа к файлам проекта. Подождите несколько секунд или обновите страницу.', 'No access to project files. Wait a few seconds or refresh the page.'),
      'invalid-path': label('Путь недоступен.', 'Path is unavailable.'),
      'not-found': label('Файл или папка больше недоступны.', 'The file or folder is no longer available.'),
      'too-large': label('Файл больше 25 МБ.', 'The file exceeds 25 MB.'),
      'file-exists': label('Файл с таким именем уже существует.', 'A file with that name already exists.'),
    };
    const errorText = error => messages[error.message] || label('Не удалось открыть файлы проекта.', 'Could not open project files.');
    function setDirectory(relative) {
      directory = relative;
      directoryLabel.textContent = relative || label('Корень проекта', 'Project root');
      directoryLabel.title = label('Папка для загрузки: ', 'Upload folder: ') + directoryLabel.textContent;
      select.title = label('Загрузить в: ', 'Upload to: ') + directoryLabel.textContent;
    }
    function applyFilter() {
      const query = filter.value.trim().toLocaleLowerCase();
      clear.hidden = !filter.value;
      if (query && !savedOpen) savedOpen = new Set([...folders].filter(([, f]) => f.element?.open).map(([key]) => key));
      function visit(folder) {
        let visible = 0;
        for (const entry of folder.entries) {
          const nested = entry.folder ? visit(entry.folder) : 0;
          const matches = !query || entry.path.toLocaleLowerCase().includes(query) || nested > 0;
          entry.element.hidden = !matches;
          if (matches) visible++;
          if (entry.folder && query && nested) entry.element.open = true;
        }
        return visible;
      }
      const visible = visit(folders.get(''));
      noMatches.hidden = !query || visible > 0 || !folders.get('').loaded;
      tree.hidden = !noMatches.hidden;
      if (!query && savedOpen) {
        for (const [key, folder] of folders) if (folder.element) folder.element.open = savedOpen.has(key);
        savedOpen = null;
      }
    }
    filter.addEventListener('input', applyFilter);
    clear.addEventListener('click', () => { filter.value = ''; applyFilter(); filter.focus(); });
    filter.addEventListener('keydown', event => {
      if (event.key === 'Escape') { event.stopPropagation(); clear.click(); }
    });
    collapse.addEventListener('click', () => {
      filter.value = '';
      applyFilter();
      for (const folder of folders.values()) if (folder.element) folder.element.open = false;
      setDirectory('');
    });

    async function download(relative) {
      try {
        const blob = await api(relative, { view: 'download' });
        const object = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = object;
        link.download = relative.split('/').at(-1);
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(object), 1000);
      } catch (error) { status.textContent = errorText(error); }
    }
    function previewHeader(relative) {
      const header = document.createElement('header');
      const name = document.createElement('strong');
      name.textContent = relative;
      name.title = relative;
      const save = document.createElement('button');
      save.type = 'button';
      save.textContent = label('Скачать', 'Download');
      save.addEventListener('click', () => void download(relative));
      const close = tool(document.createElement('button'), 'close', label('Закрыть просмотр', 'Close preview'));
      close.addEventListener('click', () => {
        previewSequence++;
        preview.hidden = true;
        preview.replaceChildren();
        selectedButton?.focus();
      });
      header.append(icon(fileKind(relative)), name, save, close);
      return header;
    }
    async function openFile(relative, button) {
      const sequence = ++previewSequence;
      selectedFile = relative;
      selectedButton = button;
      tree.querySelector('[aria-current="true"]')?.removeAttribute('aria-current');
      button.setAttribute('aria-current', 'true');
      preview.hidden = false;
      const header = previewHeader(relative);
      const loading = document.createElement('p');
      loading.textContent = label('Открываем файл…', 'Opening file…');
      loading.setAttribute('role', 'status');
      preview.replaceChildren(header, loading);
      button.scrollIntoView({ block: 'nearest' });
      try {
        const result = await api(relative, { view: 'preview' });
        if (sequence !== previewSequence) return;
        let content;
        if (result.kind === 'text') {
          content = document.createElement('pre');
          content.textContent = result.text;
        } else if (result.kind === 'image') {
          content = document.createElement('img');
          content.src = 'data:' + result.mime + ';base64,' + result.base64;
          content.alt = relative.split('/').at(-1);
        } else {
          content = document.createElement('p');
          content.textContent = label('Этот файл доступен для скачивания.', 'This file is available for download.');
        }
        preview.replaceChildren(header, content);
      } catch (error) { if (sequence === previewSequence) loading.textContent = errorText(error); }
    }

    function createEntry(relative, name, isDirectory) {
      const child = relative ? relative + '/' + name : name;
      const row = document.createElement(isDirectory ? 'summary' : 'button');
      row.className = 'chats-file-row';
      row.style.setProperty('--file-depth', String(child.split('/').length - 1));
      row.title = child;
      const text = document.createElement('span');
      text.className = 'chats-file-name';
      text.textContent = name;
      row.append(icon(isDirectory ? 'chevron' : fileKind(name)), text);
      if (!isDirectory) {
        row.type = 'button';
        if (selectedFile === child) row.setAttribute('aria-current', 'true');
        row.addEventListener('click', () => { setDirectory(relative); void openFile(child, row); });
        return { path: child, element: row, row };
      }
      const element = document.createElement('details');
      const contents = document.createElement('div');
      element.append(row, contents);
      const folder = { element, contents, entries: [], loaded: false, pending: null };
      folders.set(child, folder);
      row.addEventListener('click', () => { if (!element.open) setDirectory(child); });
      element.addEventListener('toggle', () => {
        if (element.open && !folder.loaded) void loadFolder(child, folder);
      });
      return { path: child, element, row, folder };
    }
    function forget(entry) {
      if (!entry.folder) return;
      for (const child of entry.folder.entries) forget(child);
      folders.delete(entry.path);
    }
    async function loadFolder(relative, folder) {
      if (folder.pending) return folder.pending;
      folder.pending = (async () => {
        folder.contents.setAttribute('aria-busy', 'true');
        if (!folder.loaded) {
          const loading = document.createElement('small');
          loading.className = 'chats-files-note';
          loading.textContent = label('Загрузка…', 'Loading…');
          folder.contents.replaceChildren(loading);
        }
        try {
          const data = await api(relative);
          if (!host.isConnected || folders.get(relative) !== folder) return false;
          const old = new Map(folder.entries.map(entry => [entry.path, entry]));
          folder.entries = data.entries.map(({ name, directory: isDirectory }) => {
            const child = relative ? relative + '/' + name : name;
            let entry = old.get(child);
            old.delete(child);
            if (entry && !!entry.folder !== isDirectory) { forget(entry); entry = null; }
            return entry || createEntry(relative, name, isDirectory);
          });
          for (const entry of old.values()) forget(entry);
          const rows = folder.entries.map(entry => entry.element);
          if (!rows.length || data.truncated) {
            const note = document.createElement('small');
            note.className = 'chats-files-note';
            note.textContent = data.truncated ? label('Показаны первые 2 000 элементов.', 'Showing the first 2,000 items.') : label('Папка пуста.', 'The folder is empty.');
            rows.push(note);
          }
          folder.contents.replaceChildren(...rows);
          folder.loaded = true;
          if (!relative) {
            listFailures = 0;
            if (status.textContent) status.textContent = '';
          }
          applyFilter();
          return true;
        } catch (error) {
          const note = document.createElement('small');
          note.className = 'chats-files-note';
          note.textContent = errorText(error);
          const retry = document.createElement('button');
          retry.type = 'button';
          retry.textContent = label('Повторить', 'Retry');
          retry.addEventListener('click', () => void loadFolder(relative, folder));
          folder.contents.replaceChildren(note, retry);
          if (!relative) {
            listFailures = Math.min(listFailures + 1, FILES_BACKOFF_MS.length);
            const delay = filesPollDelayMs(listFailures);
            status.textContent = label(
              'Табло временно недоступно. Повтор через несколько секунд.',
              'Board unreachable. Retrying shortly.',
            );
            clearTimeout(listRetryTimer);
            listRetryTimer = setTimeout(() => void loadFolder(relative, folder), delay);
          }
          return false;
        } finally { folder.pending = null; folder.contents.removeAttribute('aria-busy'); }
      })();
      return folder.pending;
    }
    tree.addEventListener('keydown', event => {
      const row = event.target.closest('.chats-file-row');
      if (!row) return;
      const rows = [...tree.querySelectorAll('.chats-file-row')].filter(item => item.getClientRects().length);
      const index = rows.indexOf(row);
      let next;
      if (event.key === 'ArrowDown') next = rows[Math.min(index + 1, rows.length - 1)];
      if (event.key === 'ArrowUp') next = rows[Math.max(index - 1, 0)];
      if (event.key === 'Home') next = rows[0];
      if (event.key === 'End') next = rows.at(-1);
      if (event.key === 'ArrowRight' && row.tagName === 'SUMMARY') {
        if (!row.parentElement.open) row.click();
        else next = rows[index + 1];
        event.preventDefault();
      }
      if (event.key === 'ArrowLeft') {
        if (row.tagName === 'SUMMARY' && row.parentElement.open) row.click();
        else next = row.parentElement.parentElement.closest('details')?.querySelector('summary');
        event.preventDefault();
      }
      if (next) { event.preventDefault(); next.focus(); }
    });
    rootButton.addEventListener('click', () => { setDirectory(''); tree.scrollTop = 0; });
    select.addEventListener('click', () => upload.click());
    upload.addEventListener('change', async () => {
      const files = [...upload.files];
      if (!files.length) return;
      const target = directory;
      select.disabled = true;
      const errors = [];
      let count = 0;
      try {
        for (const file of files) {
          try { await api(target, { file }); count++; }
          catch (error) { errors.push(file.name + ' — ' + errorText(error)); }
        }
        if (count && folders.has(target)) await loadFolder(target, folders.get(target));
        status.textContent = [count ? label('Загружено файлов: ', 'Files uploaded: ') + count : '', ...errors].filter(Boolean).join('\n');
      } finally { upload.value = ''; select.disabled = false; }
    });
    setDirectory('');
    void loadFolder('', folders.get(''));
  }

  globalThis.VabesChatsFiles = { mount };
  document.addEventListener('DOMContentLoaded', () => globalThis.syncChatsFiles?.(), { once: true });
})();