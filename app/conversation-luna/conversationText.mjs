import { CITATIONS_LABEL, INCOMPLETE_MARK, OWNER_LABEL } from './labels.mjs';
export function conversationToText(lines, assistantName) {
    return lines.map((line) => entryToText(line, assistantName)).join('\n\n');
}
function entryToText(line, assistantName) {
    const who = line.role === 'assistant' ? assistantName : OWNER_LABEL;
    const parts = [`${who}: ${line.text}`];
    if (line.incomplete) {
        parts.push(INCOMPLETE_MARK);
    }
    if (line.final && line.citations && line.citations.length > 0) {
        parts.push(CITATIONS_LABEL, ...line.citations.map((citation) => `— ${citation}`));
    }
    return parts.join('\n');
}
