// TODO(S1-07): move through @luna/i18n once it carries UI strings; RU-only for now.
import type { AssistantState } from '@luna/contracts';

/** What the transcript column says while it has no lines of its own to show. */
export interface EmptyTranscriptMessage {
  title: string;
  hint: string;
}

/**
 * The honest state of an empty transcript, state by state — «реплик ещё нет» and what the
 * assistant is doing meanwhile. Real text about a real state, never grey skeleton bars
 * (CLAUDE.md rule 7): the bars would promise lines that are already on their way.
 *
 * `offline` and `limit_reached` are deliberately `null` and must stay that way. Why the core
 * is unreachable is said once, by the screen's own notification (conversation-availability);
 * a second text about the same thing on the same screen is how two wordings start to drift
 * apart. If a state needs an extra line, it belongs in that notification, not here.
 */
const MESSAGES: Record<AssistantState, EmptyTranscriptMessage | null> = {
  idle: {
    title: 'Разговор ещё не начинался',
    hint: 'Скажите или напишите — первая реплика появится здесь',
  },
  listening: {
    title: 'Слушаю',
    hint: 'Пока ни одной реплики — говорите, запись появится здесь',
  },
  thinking: {
    title: 'Реплик ещё нет',
    hint: 'Обдумываю запрос — ответ появится здесь целиком',
  },
  speaking: {
    title: 'Реплик ещё нет',
    hint: 'Отвечаю вслух — текст ответа появится здесь',
  },
  working: {
    title: 'Реплик ещё нет',
    hint: 'Занята фоновой задачей — о результате скажу здесь',
  },
  awaiting_confirmation: {
    title: 'Реплик ещё нет',
    hint: 'Жду вашего решения по запросу разрешения',
  },
  offline: null,
  limit_reached: null,
};

/**
 * The single place these strings live: the component holds no literal of its own
 * (CLAUDE.md rule 9 in spirit — nothing on screen is typed twice).
 */
export function emptyTranscriptMessage(state: AssistantState): EmptyTranscriptMessage | null {
  return MESSAGES[state];
}

/** Every text the placeholder can show — for tests that assert none of them leaked out. */
export const EMPTY_TRANSCRIPT_MESSAGES: EmptyTranscriptMessage[] = Object.values(MESSAGES).filter(
  (message): message is EmptyTranscriptMessage => message !== null,
);
