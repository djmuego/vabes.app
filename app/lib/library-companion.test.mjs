import assert from 'node:assert/strict';
import test from 'node:test';
import {
  LIBRARY_GUIDE_HERO_ID,
  LIBRARY_COMPANION_COPY,
  renderLibraryCompanionHTML,
  focusLibraryProposalForm,
  STACK_LIBRARY_SUGGEST_SECTION_ID,
} from './library-companion.mjs';

const esc = (s) => String(s).replace(/&/g, '&amp;');

test('library guide is Ori', () => {
  assert.equal(LIBRARY_GUIDE_HERO_ID, '04-ori');
});

test('companion HTML encourages propose link CTA', () => {
  const html = renderLibraryCompanionHTML('ru', esc);
  assert.match(html, /data-library-propose-link/);
  assert.match(html, /04-ori\.svg/);
  assert.match(html, /Предложить ссылку/);
  assert.match(html, /На проверке команды/);
  assert.ok(LIBRARY_COMPANION_COPY.encourage[0].includes('сообщества'));
});

test('focusLibraryProposalForm targets suggest section', () => {
  const scrolled = { n: 0 };
  const focused = { n: 0 };
  const kind = { value: 'stack', dispatchEvent: () => {} };
  const doc = {
    getElementById(id) {
      if (id === STACK_LIBRARY_SUGGEST_SECTION_ID) {
        return { scrollIntoView: () => scrolled.n++ };
      }
      if (id === 'stackSuggestKind') {
        return kind;
      }
      if (id === 'stackSuggestRepo') {
        return { focus: () => focused.n++ };
      }
      return null;
    },
  };
  assert.equal(focusLibraryProposalForm(doc), true);
  assert.equal(scrolled.n, 1);
  assert.equal(focused.n, 1);
  assert.equal(kind.value, 'repo');
});
