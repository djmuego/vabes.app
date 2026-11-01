import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import type { AssistantState } from '@luna/contracts';
import { MessageActions } from '../components/MessageActions';
import type { TranscriptLine } from '../core/voiceController';
import type { ThemeColors } from '../theme/tokens';
import { emptyTranscriptMessage } from './conversation-empty';
import { conversationToText } from './conversationText';
import { CONVERSATION_LABELS as L, OWNER_LABEL } from './labels';
import { isNearBottom } from './transcript-scroll';
import { markCitations } from './citation-marks';
import { looksLikeForeignTranscript } from './voice-transcript-mask';

/**
 * The conversation itself, as the main column of the Разговор screen (S2-07; restyled to
 * Conversation.dc.html v2 in feat/ui-conversation): the owner's lines are bubbles on the right,
 * Luna's are plain text under a mono meta line, a source she names is marked inline, a cut reply
 * wears a red chip. The meta line says only who spoke — TranscriptLine carries neither a time nor
 * a channel, and the screen does not invent them (CLAUDE.md rule 7).
 *
 * Every reply is explicitly `select-text` (Ч1-004): «Покой» makes its whole page `select-none` so
 * the sphere and buttons never highlight, and the panel sitting on it would inherit that — Ctrl+C
 * over a selected reply has to work on both screens.
 */
export function ConversationTranscript({
  transcript,
  state = 'idle',
  name,
  colors,
  showHeader = true,
}: {
  transcript: TranscriptLine[];
  /** Which state the empty transcript should own up to. */
  state?: AssistantState;
  /** From assistantName(); never a literal (CLAUDE.md rule 9). */
  name: string;
  colors: ThemeColors;
  /** The title + copy button above the history. Off when the screen's own header carries the copy button. */
  showHeader?: boolean;
}) {
  const empty = transcript.length === 0 ? emptyTranscriptMessage(state) : null;

  // Follow the newest line down, unless the owner scrolled up to reread (transcript-scroll.ts).
  // `wasAtBottom` is read before the new line is painted, so the decision is about where he WAS.
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const wasAtBottom = useRef(true);
  const last = transcript[transcript.length - 1];
  // The newest of Luna's replies keeps its icon row on screen without a hover (Ч1-004).
  let lastReplyIndex = -1;
  for (let i = transcript.length - 1; i >= 0; i -= 1) {
    if (transcript[i]?.role === 'assistant') {
      lastReplyIndex = i;
      break;
    }
  }
  useLayoutEffect(() => {
    const box = scrollRef.current;
    if (box && wasAtBottom.current) {
      box.scrollTop = box.scrollHeight;
    }
  }, [transcript.length, last?.text, last?.final]);

  return (
    <>
      {showHeader && (
        <div className="flex items-baseline justify-between gap-3 px-5 py-4">
          <h2
            className="text-[13px] tracking-[0.2em] uppercase"
            style={{ color: colors.muted, fontFamily: 'var(--font-unbounded)', fontWeight: 400 }}
          >
            {L.transcriptTitle}
          </h2>
          <CopyConversationButton transcript={transcript} name={name} colors={colors} />
        </div>
      )}

      {/* The history scrolls inside itself at EVERY width (P0-1, 23.09): the moon, the state,
          the input and an offline notice must stay on screen however long the conversation
          gets. `min-w-0` so a long line wraps instead of widening the column. */}
      <div
        ref={scrollRef}
        data-transcript-scroll
        onScroll={(event) => {
          wasAtBottom.current = isNearBottom(event.currentTarget);
        }}
        className="flex-1 min-w-0 min-h-0 flex flex-col gap-5 py-2 pr-2 pb-4 overflow-y-auto"
      >
        {transcript.length === 0 ? (
          empty && (
            <div className="min-w-0">
              <p className="text-[14px] break-words" style={{ color: colors.muted }}>
                {empty.title}
              </p>
              <p className="text-[13px] mt-1 break-words" style={{ color: colors.dim }}>
                {empty.hint}
              </p>
            </div>
          )
        ) : (
          transcript.map((line, index) => (
            <TranscriptEntry
              key={`${line.turnId}-${line.role}-${index}`}
              line={line}
              name={name}
              colors={colors}
              lastReply={index === lastReplyIndex}
            />
          ))
        )}
      </div>
    </>
  );
}

/**
 * «Копировать разговор» — the whole conversation as plain text (conversationText.ts). Drawn only when
 * there is something to copy. Exported so the screen can put it in its own header (v2 reference).
 */
export function CopyConversationButton({
  transcript,
  name,
  colors,
  className = 'text-[12px] cursor-pointer',
  style,
}: {
  transcript: TranscriptLine[];
  name: string;
  colors: ThemeColors;
  className?: string;
  style?: CSSProperties;
}) {
  const [copied, setCopied] = useState(false);
  if (transcript.length === 0) {
    return null;
  }
  const copyAll = () => {
    if (!navigator.clipboard) {
      return; // no clipboard in this context: the selection and Cmd+C are still there
    }
    void navigator.clipboard.writeText(conversationToText(transcript, name)).then(
      () => setCopied(true),
      () => setCopied(false),
    );
  };
  return (
    <button type="button" onClick={copyAll} className={className} style={{ color: copied ? colors.primaryAccent : colors.dim, ...style }}>
      {copied ? L.copied : L.copyAll}
    </button>
  );
}

const MONO_META = { fontFamily: 'var(--font-mono)', letterSpacing: '.12em' } as const;

/** One turn: who said it, what was said, and — once the turn is final — what it stood on. */
function TranscriptEntry({
  line,
  name,
  colors,
  lastReply,
}: {
  line: TranscriptLine;
  name: string;
  colors: ThemeColors;
  lastReply: boolean;
}) {
  // A line still being streamed has nothing to be grounded on yet, whatever the field says.
  const citations = line.final ? (line.citations ?? []) : [];
  // P1-6 / Ч1-007: a source the answer names is marked inline; a citation it never names is not
  // shown at all — the tool always hands back its top-k fragments whether or not any turned out
  // relevant (live run 26.09: an honest "not in the documents" answer still carried five chips).
  const { segments } = markCitations(line.text, citations);
  const mine = line.role === 'user';
  // Ч1-013: a line the owner actually spoke (never one he typed — see conversation-view-model.ts)
  // that reads as a script or letters his Russian/English never produces is a recognizer error, not
  // a reply he gave; showing the wrong words would be its own small dishonesty (CLAUDE.md rule 7).
  // Ч2-036: the core's own flag counts on every screen («Покой» never had viaVoice — M-018 finding 9).
  const misheard = mine && (line.misheard === true || (line.viaVoice === true && looksLikeForeignTranscript(line.text)));
  return (
    <article
      className={
        mine
          ? 'group select-text self-end min-w-0 max-w-[85%] px-4 py-3 rounded-[18px_18px_4px_18px]'
          // pl-4 (16px): the same left inset the «Вы» bubble gets from its own px-4 — a reply with
          // no bubble of its own used to sit flush against the column edge instead (chat-polish).
          : 'group select-text self-start min-w-0 max-w-[44rem] pl-4'
      }
      style={mine ? { background: 'rgba(158,220,242,.06)', border: '1px solid rgba(158,220,242,.16)' } : undefined}
    >
      <span
        className="block text-[11px] uppercase mb-1.5"
        style={{ ...MONO_META, color: mine ? colors.dim : colors.primaryAccent }}
      >
        {mine ? OWNER_LABEL : name}
      </span>
      {/* A word with no spaces in it — a pasted link, a hash — breaks mid-word rather than
          pushing the page into a horizontal scroll, which RESPONSIVE.md forbids outright. */}
      <p
        className="text-[16px] leading-[1.6] whitespace-pre-line break-words [overflow-wrap:anywhere]"
        style={{ color: line.final ? colors.text : colors.muted }}
      >
        {misheard
          ? L.voiceMisheard
          : segments.map((segment, index) =>
              segment.kind === 'text' ? (
                segment.text
              ) : (
                <CitationMark key={index} citation={segment.citation} colors={colors}>
                  {segment.text}
                </CitationMark>
              ),
            )}
        {!line.final && (
          <span
            className="inline-block w-[7px] h-[14px] align-[-2px] ml-1 animate-pulse motion-reduce:animate-none"
            style={{ backgroundColor: colors.primaryAccent }}
          />
        )}
        {line.incomplete && (
          <span
            data-incomplete=""
            className="inline-block ml-2 px-2 py-[2px] rounded-full text-[11px] align-[1px]"
            style={{ color: colors.attentionAccent, border: `1px solid ${colors.attentionAccent}66` }}
          >
            {L.incompleteChip}
          </span>
        )}
        {line.unconfirmedAction && (
          <span
            data-unconfirmed-action=""
            className="inline-block ml-2 px-2 py-[2px] rounded-full text-[11px] align-[1px]"
            style={{ color: colors.attentionAccent, border: `1px solid ${colors.attentionAccent}66` }}
          >
            {L.unconfirmedActionChip}
          </span>
        )}
      </p>
      {/* Only under Luna's finished replies: a streaming line has nothing final to copy or rate. */}
      {!mine && line.final && <MessageActions line={line} alwaysVisible={lastReply} />}
    </article>
  );
}

/**
 * A source, drawn so the eye finds it (P1-6): the accent colour, a thin frame, a document glyph —
 * inline inside the answer, or a chip under it (`chip`). Deliberately not an <a>: there is nothing on
 * this screen to open a document in yet, and a link that goes nowhere would be a decoration
 * (CLAUDE.md rule 7). The full citation rides in `title`.
 */
function CitationMark({
  citation,
  colors,
  chip = false,
  children,
}: {
  citation: string;
  colors: ThemeColors;
  chip?: boolean;
  children: string;
}) {
  return (
    <span
      data-citation=""
      title={citation}
      className={
        chip
          ? 'inline-flex items-center gap-1.5 rounded-full px-[11px] py-[5px] text-[12px] break-words [overflow-wrap:anywhere]'
          : 'inline rounded-md px-1.5 py-[1px] mx-[1px] text-[14px] [box-decoration-break:clone] break-words [overflow-wrap:anywhere]'
      }
      style={{ color: colors.primaryAccent, backgroundColor: `${colors.primaryAccent}12`, border: `1px solid ${colors.primaryAccent}59` }}
    >
      <span aria-hidden="true">▤ </span>
      {children}
    </span>
  );
}
