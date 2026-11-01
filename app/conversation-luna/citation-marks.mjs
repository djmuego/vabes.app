export function parseCitation(citation) {
    const inner = citation.replace(/^«/, '').replace(/»$/, '');
    const split = inner.lastIndexOf(' · ');
    if (split < 0) {
        return { source: inner, place: null };
    }
    return { source: inner.slice(0, split), place: inner.slice(split + 3) };
}
const escape = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const sourceName = (source) => source.split(/[-_\s]+/).map(escape).join(String.raw `[-_\s]+`);
const PAGE_WORD = String.raw `(?:,|\s·)?\s*(?:с\.|стр\.|страница)\s*`;
function mentionPattern(source) {
    const page = String.raw `(?:${PAGE_WORD}\d+)?`;
    return new RegExp(String.raw `«?${sourceName(source)}${page}»?${page}`, 'iu');
}
function namesItsPage(text, citation) {
    const { source, place } = parseCitation(citation);
    const n = place?.match(/\d+/)?.[0];
    return n !== undefined && new RegExp(String.raw `«?${sourceName(source)}»?${PAGE_WORD}${n}(?!\d)`, 'iu').test(text);
}
export function namedCitations(text, citations) {
    const unique = [...new Set(citations)];
    const { unmentioned } = markCitations(text, unique);
    return unique.filter((citation) => !unmentioned.includes(citation));
}
export function markCitations(text, citations) {
    let segments = [{ kind: 'text', text }];
    const unmentioned = [];
    const unique = [...new Set(citations)];
    const ordered = [...unique.filter((c) => namesItsPage(text, c)), ...unique.filter((c) => !namesItsPage(text, c))];
    for (const citation of ordered) {
        const pattern = mentionPattern(parseCitation(citation).source);
        let found = false;
        segments = segments.flatMap((segment) => {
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
                ...(before ? [{ kind: 'text', text: before }] : []),
                { kind: 'citation', text: match[0], citation },
                ...(after ? [{ kind: 'text', text: after }] : []),
            ];
        });
        if (!found) {
            unmentioned.push(citation);
        }
    }
    return { segments, unmentioned };
}
