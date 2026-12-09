/** Ori — library guide: encourage community link proposals (team review before publish). */

export const LIBRARY_GUIDE_HERO_ID = '04-ori';
export const STACK_LIBRARY_SUGGEST_SECTION_ID = 'stackLibrarySuggestSection';

export const LIBRARY_COMPANION_COPY = Object.freeze({
  role: ['Гид библиотеки', 'Library guide'],
  greeting: [
    'Я Ори. Знаю порядок в каталоге: сначала проверка команды, потом запись в библиотеке.',
    "I'm Ori. I keep the catalog orderly: team review first, then a library entry.",
  ],
  encourage: [
    'Участники сообщества могут предложить HTTPS-ссылку на репозиторий или полезный ресурс — мы сохраним заявку и рассмотрим её до публикации.',
    'Community members can propose an HTTPS link to a repo or resource — we store the request and review it before anything goes live.',
  ],
  proposeCta: ['Предложить ссылку', 'Propose a link'],
  reviewBadge: ['На проверке команды', 'Team review'],
});

/**
 * @param {string} lang 'ru' | 'en'
 * @param {(s: string) => string} esc
 */
export function renderLibraryCompanionHTML(lang = 'ru', esc = (s) => s) {
  const en = lang === 'en';
  const pick = (pair) => (en ? pair[1] : pair[0]);
  const name = en ? 'Ori' : 'Ори';
  return `<section class="stack-library-companion settings-card" aria-labelledby="stackLibraryCompanionTitle">
  <div class="stack-library-companion__head">
    <img class="stack-library-companion__avatar" src="/mascot/art/04-ori.svg" width="48" height="48" alt="" decoding="async" />
    <div class="stack-library-companion__meta">
      <h2 id="stackLibraryCompanionTitle" class="stack-library-companion__name">${esc(name)}</h2>
      <span class="stack-library-companion__role">${esc(pick(LIBRARY_COMPANION_COPY.role))}</span>
    </div>
    <span class="settings-badge stack-library-companion__badge">${esc(pick(LIBRARY_COMPANION_COPY.reviewBadge))}</span>
  </div>
  <p class="settings-note stack-library-companion__greeting">${esc(pick(LIBRARY_COMPANION_COPY.greeting))}</p>
  <p class="settings-note">${esc(pick(LIBRARY_COMPANION_COPY.encourage))}</p>
  <div class="stack-library-companion__actions">
    <button type="button" class="btn pri" data-library-propose-link>${esc(pick(LIBRARY_COMPANION_COPY.proposeCta))}</button>
  </div>
</section>`;
}

/** @param {typeof document | undefined} doc */
export function focusLibraryProposalForm(doc = globalThis.document) {
  if (!doc) return false;
  const section = doc.getElementById(STACK_LIBRARY_SUGGEST_SECTION_ID);
  section?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  const kind = doc.getElementById('stackSuggestKind');
  if (kind) {
    kind.value = 'repo';
    kind.dispatchEvent(new Event('change', { bubbles: true }));
  }
  const urlInput = doc.getElementById('stackSuggestRepo');
  urlInput?.focus?.();
  return !!section;
}
