/** Presentation adapter for the existing Knowledge Library; it does not load or change catalog data. */
export function matchesLibraryQuery(card, query) {
  const q = String(query || '').trim().toLocaleLowerCase();
  return !q || [card.id, card.title, card.purpose].some(value => String(value || '').toLocaleLowerCase().includes(q));
}

export function mountLibraryPresentation({ root, lang, onQuery }) {
  if (!root || root.querySelector('[data-library-search]')) return null;
  const english = () => lang() === 'en';
  const section = document.createElement('div');
  section.className = 'library-discovery';
  const label = document.createElement('label');
  label.className = 'library-discovery__label';
  const caption = document.createElement('span');
  caption.textContent = english() ? 'Search materials' : 'Поиск по материалам';
  const input = document.createElement('input');
  input.type = 'search'; input.dataset.librarySearch = ''; input.autocomplete = 'off';
  input.placeholder = english() ? 'Title, purpose or ID' : 'Название, назначение или ID';
  label.append(caption, input);
  const secondary = document.createElement('div');
  secondary.className = 'library-discovery__secondary';
  section.append(label, secondary);
  // The existing chrome recreates the profession entry during activation.
  secondary.addEventListener('click', event => {
    if (!event.target.closest('[data-library-tab="professions"]')) return;
    const activated = event.target.closest('[data-library-tab="professions"]');
    setTimeout(() => {
      if (document.activeElement === document.body || document.activeElement === activated) {
        secondary.querySelector('[data-library-tab="professions"]')?.focus();
      }
    }, 0);
  });
  root.querySelector('#libraryTabList').before(section);
  input.addEventListener('input', () => onQuery(input.value));
  root.querySelector('#libraryTabList').addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    const buttons = [...root.querySelectorAll('#libraryTabList [data-library-tab]')];
    const current = buttons.indexOf(document.activeElement);
    if (current < 0 || !buttons.length) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 :
      (current + (event.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length;
    const id = buttons[next].dataset.libraryTab;
    buttons[next].click();
    root.querySelector(`#libraryTabList [data-library-tab="${id}"]`)?.focus();
  });
  const sync = () => {
    caption.textContent = english() ? 'Search materials' : 'Поиск по материалам';
    input.placeholder = english() ? 'Title, purpose or ID' : 'Название, назначение или ID';
    const tab = root.querySelector('#libraryTabList [data-library-tab="professions"]');
    if (tab) { tab.removeAttribute('role'); tab.removeAttribute('aria-selected'); tab.tabIndex = 0; secondary.replaceChildren(tab); }
    const selected = root.querySelector('#libraryPanelProfessions')?.hidden === false;
    // The secondary view is not a tab: keep a primary tab reachable from Tab.
    const primary = [...root.querySelectorAll('#libraryTabList [data-library-tab]')];
    if (selected && primary.length && !primary.some(button => button.tabIndex === 0)) primary[0].tabIndex = 0;
    secondary.querySelector('button')?.setAttribute('aria-current', selected ? 'page' : 'false');
    section.hidden = selected || root.querySelector('#libraryPanelStacks')?.hidden === false;
    // Professions remains reachable while its panel is open.
    secondary.hidden = false;
    if (section.hidden) { section.hidden = false; label.hidden = true; } else label.hidden = false;
  };
  return { sync, get query() { return input.value; } };
}

export const libraryPresentationCss = `
#s-stack-library {--lib-bg:#181818;--lib-surface:#202020;--lib-line:#353535;--lib-text:#f1efea;--lib-muted:#bdb9b1;--lib-accent:#d6c4a5;color:var(--lib-text)}
#s-stack-library .sh{gap:8px 16px;margin-bottom:24px}
#s-stack-library .sh h1{font-size:24px;letter-spacing:-.02em}
#s-stack-library .sh .sub{color:var(--lib-muted);font-size:13px;line-height:1.5}
#s-stack-library .library-discovery{display:flex;align-items:end;gap:20px;margin:0 0 22px}
#s-stack-library .library-discovery__label{display:grid;gap:8px;flex:1;max-width:680px;color:var(--lib-muted);font-size:12px}
#s-stack-library .library-discovery input{box-sizing:border-box;width:100%;min-height:46px;border:1px solid #55504a;border-radius:10px;padding:10px 14px;background:var(--lib-surface);color:var(--lib-text);font:14px/1.4 var(--sans)}
#s-stack-library .library-discovery input::placeholder{color:#aaa69e}
#s-stack-library .library-discovery__secondary{margin-left:auto}
#s-stack-library .library-discovery__secondary button{border:0;background:transparent;color:var(--lib-muted);padding:12px 2px;font:12px/1.4 var(--sans);cursor:pointer}
#s-stack-library .library-discovery__secondary button:hover,#s-stack-library .library-discovery__secondary button[aria-current=page]{color:var(--lib-accent)}
#s-stack-library :is(button,input,summary):focus-visible{outline:2px solid var(--lib-accent);outline-offset:3px}
#s-stack-library .library-nav-row{gap:6px;margin-bottom:14px;border-bottom:1px solid var(--lib-line);padding-bottom:10px}
#s-stack-library .library-nav-row [data-library-tab]{font-size:13px}
#s-stack-library .library-chips{margin-bottom:22px}
#s-stack-library .library-chips [data-library-chip]{font-size:12px}
#s-stack-library .library-catalog-grid{gap:14px;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr))}
#s-stack-library .library-card{background:var(--lib-surface);border:1px solid var(--lib-line);border-radius:12px;padding:18px;color:var(--lib-text)}
#s-stack-library .library-card .settings-note,#s-stack-library #libraryCatalogStatus{color:var(--lib-muted);font-size:13px;line-height:1.5}
#s-stack-library #libraryCatalogStatus:not(:empty){padding:18px;border:1px solid var(--lib-line);border-radius:12px;background:var(--lib-surface)}
#s-stack-library .library-card h2{font-size:15px}
#s-stack-library .library-card dl{font-size:12px;line-height:1.5}
@media(max-width:600px){#s-stack-library .library-discovery{align-items:stretch;flex-direction:column;gap:8px}#s-stack-library .library-discovery__secondary{margin-left:0}}
`;
