import type { TranscriptLine } from '../core/voiceController';
import { namedCitations, parseCitation } from './citation-marks';

/** One row of «Источники в этом разговоре»: the file and, when the citation names it, the place in it. */
export interface ConversationSource {
  file: string;
  place: string | null;
}

/**
 * Every source the conversation's answers actually stood on (feat/ui-conversation, Conversation.dc.html
 * v2): the citations of FINAL assistant lines only, and only the ones an answer actually names
 * (`namedCitations`) — the tool hands back its top-k fragments whether or not any turned out
 * relevant (live run 26.09: an honest "not in the documents" answer still carried five, none of
 * them used). A streamed line has nothing to stand on yet, the same rule as the transcript's marks.
 * In order of first appearance, one row per file + place. Nothing is added that no answer cited
 * (CLAUDE.md rule 7): an empty result means the card is not drawn.
 */
export function conversationSources(transcript: TranscriptLine[]): ConversationSource[] {
  const seen = new Set<string>();
  const sources: ConversationSource[] = [];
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
