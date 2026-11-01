import type { TranscriptLine } from '../core/voiceController';
import { CITATIONS_LABEL, INCOMPLETE_MARK, OWNER_LABEL } from './labels';

/**
 * The whole conversation as plain text, for the one-button copy on the Разговор screen
 * (S2-07). Pure on purpose: the button is `navigator.clipboard.writeText(conversationToText(…))`
 * and everything worth testing lives here, not in the React tree.
 *
 * The still-open (non-final) line is included — it is what the owner sees on screen at
 * that moment, and the controller replaces it with the final text of the same turn, so a
 * copy never carries the same words twice (core/voiceController.ts, onTranscript).
 */
export function conversationToText(lines: TranscriptLine[], assistantName: string): string {
  return lines.map((line) => entryToText(line, assistantName)).join('\n\n');
}

function entryToText(line: TranscriptLine, assistantName: string): string {
  const who = line.role === 'assistant' ? assistantName : OWNER_LABEL;
  const parts = [`${who}: ${line.text}`];
  if (line.incomplete) {
    parts.push(INCOMPLETE_MARK);
  }
  // Only a final line carries citations: a delta has nothing to be grounded on yet.
  if (line.final && line.citations && line.citations.length > 0) {
    parts.push(CITATIONS_LABEL, ...line.citations.map((citation) => `— ${citation}`));
  }
  return parts.join('\n');
}
