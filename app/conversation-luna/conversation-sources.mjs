import { namedCitations, parseCitation } from './citation-marks.mjs';
export function conversationSources(transcript) {
    const seen = new Set();
    const sources = [];
    for (const line of transcript) {
        if (line.role !== 'assistant' || !line.final) {
            continue;
        }
        for (const citation of namedCitations(line.text, line.citations ?? [])) {
            const { source, place } = parseCitation(citation);
            const key = `${source}\u0000${place ?? ''}`;
            if (source.length === 0 || seen.has(key)) {
                continue;
            }
            seen.add(key);
            sources.push({ file: source, place });
        }
    }
    return sources;
}
