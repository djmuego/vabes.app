/**
 * Where a reply's citations go on screen (P1-6, 23.09). The worker hands the screen citations as
 * «<source> · <place>» (worker/luna_worker/index/citation.py); the model, told to name its source,
 * often writes the same thing into the answer in its own words — «brigade-report.pdf», с. 1 — and
 * the screen used to print it a second time underneath as a grey footnote.
 *
 * Now: a source the answer already names is marked IN the text, as the citation it is; only a
 * source the answer never names is listed below. Matching is by the source's file name, plus the
 * page right after it when the model wrote one — the forms seen in the live runs of 23.09, pinned
 * in citation-marks.test.ts. A mention that fits none of them is left as plain text and the
 * citation is listed below instead: a duplicate is better than a lost source.
 */
export interface CitationParts {
  source: string;
  place: string | null;
}

export type Segment = { kind: 'text'; text: string } | { kind: 'citation'; text: string; citation: string };

export function parseCitation(citation: string): CitationParts {
  const inner = citation.replace(/^«/, '').replace(/»$/, '');
  const split = inner.lastIndexOf(' · ');
  if (split < 0) {
    return { source: inner, place: null };
  }
  return { source: inner.slice(0, split), place: inner.slice(split + 3) };
}

const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A file name as the voice transcript spells it (Ч1-007): «bitcoin-whitepaper-en.pdf» comes back as «bitcoin whitepaper en.pdf». */
const sourceName = (source: string) => source.split(/[-_\s]+/).map(escape).join(String.raw`[-_\s]+`);

/** «file», с. 1 · «file, с. 1» · file, с. 1 · «file», стр. 1 · «file · с. 1» — the quotes and the page optional. */
const PAGE_WORD = String.raw`(?:,|\s·)?\s*(?:с\.|стр\.|страница)\s*`;
function mentionPattern(source: string): RegExp {
  const page = String.raw`(?:${PAGE_WORD}\d+)?`;
  return new RegExp(String.raw`«?${sourceName(source)}${page}»?${page}`, 'iu');
}

/** Does the answer name this citation's own page next to its source? */
function namesItsPage(text: string, citation: string): boolean {
  const { source, place } = parseCitation(citation);
  const n = place?.match(/\d+/)?.[0];
  return n !== undefined && new RegExp(String.raw`«?${sourceName(source)}»?${PAGE_WORD}${n}(?!\d)`, 'iu').test(text);
}

/**
 * Only the sources an answer actually names in its own words — never the rest of what a search
 * merely retrieved (Ч1-007, live run 26.09: an honest "not in the documents" answer still showed
 * five source chips, because the tool always hands back its top-k fragments whether or not any of
 * them turned out relevant). Empty when the answer names none, even if citations is not empty —
 * an unclaimed retrieval result is not something the answer stood on, so it is not shown or copied.
 */
export function namedCitations(text: string, citations: string[]): string[] {
  const unique = [...new Set(citations)];
  const { unmentioned } = markCitations(text, unique);
  return unique.filter((citation) => !unmentioned.includes(citation));
}

export function markCitations(text: string, citations: string[]): { segments: Segment[]; unmentioned: string[] } {
  let segments: Segment[] = [{ kind: 'text', text }];
  const unmentioned: string[] = [];
  // Stage 18: the worker hands one citation per fragment, so a file's page can come twice — listed
  // once. And the fragment whose page the answer names goes first, so the mark in the text is that
  // page and not whichever fragment of the same file happened to rank above it.
  const unique = [...new Set(citations)];
  const ordered = [...unique.filter((c) => namesItsPage(text, c)), ...unique.filter((c) => !namesItsPage(text, c))];

  for (const citation of ordered) {
    const pattern = mentionPattern(parseCitation(citation).source);
    let found = false;
    segments = segments.flatMap((segment): Segment[] => {
      if (found || segment.kind !== 'text') {
        return [segment];
      }
      const match = pattern.exec(segment.text);
      if (!match || match[0].length === 0) {
        return [segment];
      }
      found = true;
      const before = segment.text.slice(0, match.index);
      const after = segment.text.slice(match.index + match[0].length);
      return [
        ...(before ? [{ kind: 'text' as const, text: before }] : []),
        { kind: 'citation' as const, text: match[0], citation },
        ...(after ? [{ kind: 'text' as const, text: after }] : []),
      ];
    });
    if (!found) {
      unmentioned.push(citation);
    }
  }
  return { segments, unmentioned };
}
