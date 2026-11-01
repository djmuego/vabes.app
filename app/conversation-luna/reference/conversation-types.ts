import type { AssistantState, Lang, MicInputClass } from '@luna/contracts';
import type { ConnectionStatus } from '../core/client';
import type { ProviderKeysState } from '../core/useProviderKeys';
import type { MicInputState } from './conversation-availability';
import type { TranscriptLine, VoiceError } from '../core/voiceController';
import type { PingReading } from './settings-view-model';

/** Props of the Разговор screen (S2-07), in one place: Conversation.tsx and the two panels beside it share them. */

/** One always-visible sensor indicator (microphone and such). `active` is the sensor's real state. */
export interface SensorIndicator {
  id: string;
  label: string;
  active: boolean;
}

/** What the day has cost so far; `limitUsd` only when a limit is actually configured. */
export interface UsageSummary {
  spentUsd: number;
  limitUsd?: number;
}

/** Broker slots (contracts/broker.ts: TaskBroker.maxSlots). */
export interface AgentSlotsSummary {
  busy: number;
  total: number;
}

export interface HotkeyHint {
  keys: string;
  label: string;
}

/** A dangerous action waiting for the owner (contracts/broker.ts: PermissionRequest). Длинный
 * блок-2 п.1: `question`/`technical`, not the raw `action`/`detail` — humanizePermissionPrompt()
 * (permission-prompt.ts) already decided what is shown prominently and what hides behind «Подробнее». */
export interface PermissionPrompt {
  question: string;
  technical: string;
  /** Counted down by whoever owns the request; the screen only renders the number it is given. */
  secondsLeft: number;
}

/**
 * A broker task on screen (н7, contracts/broker.ts: Task). Every field comes from the Task the core
 * sent — nothing here is guessed by the screen (CLAUDE.md rule 7).
 */
export interface TaskCardInfo {
  title: string;
  /** The status in words (labels.ts TASK_STATUS). */
  statusText: string;
  finished: boolean;
  /** The last line of Task.log, when there is one. */
  lastLog?: string;
  /** Task.result.summary — only for a finished task. */
  summary?: string;
  /** Task.costUsd — only for a finished task, only when the core reported it. */
  costUsd?: number;
  /** Task.progress, 0..1 — only when the core sent it; absent means unknown, and no bar is drawn. */
  progress?: number;
  /**
   * The task waits for a decision, but this page never saw the request (it opened afterwards, and
   * there is no permission.list to fetch it). Said in words — no buttons, no countdown invented.
   */
  waitingUnseen?: boolean;
}

export interface ConversationProps {
  state: AssistantState;
  transcript: TranscriptLine[];
  /** May resolve whether the turn was accepted; the input empties only on true (P0-4). */
  onSend: (text: string) => void | Promise<boolean>;
  onInterrupt: () => void;
  /** Which name the assistant is called by here. RU until @luna/i18n carries UI strings (S1-07). */
  lang?: Lang;
  permission?: PermissionPrompt;
  onAllowPermission?: () => void;
  onRejectPermission?: () => void;
  /** The broker task being worked on, or the one that just finished (н7). Absent — no card. */
  task?: TaskCardInfo;
  /**
   * Everything below is optional on purpose (CLAUDE.md rule 7): a block whose data nobody
   * sent is not drawn at all — no placeholders, no dashes, no zeroes invented by the screen.
   */
  sensors?: SensorIndicator[];
  usage?: UsageSummary;
  slots?: AgentSlotsSummary;
  hotkeys?: HotkeyHint[];
  /** Mic/playback levels for the orb; absent means nothing is sounding, so the orb rests. */
  inputLevel?: number;
  outputLevel?: number;
  /**
   * `useVoice({ levels: 'ref' }).subscribeLevels` (feat/ui-rest-full v2.3): the mini-moon's
   * listening/speaking animation reads a level every frame through this, never through React state
   * — a sample must not re-render the whole screen. Absent — the moon fakes a level itself (dev
   * previews, `ConversationDev`).
   */
  subscribeLevels?: (listener: (levels: { inputLevel: number; outputLevel: number }) => void) => () => void;
  /**
   * Availability of the core, of the voice session and of the knowledge worker. All optional,
   * and absent means "nobody told us", which is rendered as silence — never as a red banner
   * the screen invented. See conversation-availability.ts for what each one turns into.
   */
  status?: ConnectionStatus;
  voiceError?: VoiceError | null;
  /** Отказ последнего вызова knowledge.* — код из RpcErrorCode (core/dispatcher.ts). */
  knowledgeError?: { code: number; message: string } | null;
  /** Ч1-028: `settings.keys.list` / `ping` as ConversationLive read them — a missing or refused key and
   * a silent worker become plain-Russian notices before the first failed turn. Absent → silence. */
  keys?: ProviderKeysState;
  ping?: PingReading | null;
  /** False when onSend goes nowhere: contracts/rpc.ts has no method for a text turn yet. */
  canSend?: boolean;
  /**
   * Состояние входа микрофона. Отсутствует — «никто не сказал», и экран молчит, а не
   * придумывает предупреждение (CLAUDE.md правило 7).
   */
  mic?: MicInputState | null;
  /** Входы для «Сменить микрофон». Пусто — кнопка не рисуется: предлагать нечего. */
  micInputs?: readonly { deviceId: string; label: string; inputClass: MicInputClass; active: boolean }[];
  /** Выбор входа владельцем. Отсутствует — список только показывается, без выбора. */
  onChangeMic?: (deviceId: string) => void;
  /**
   * A refusal or failure of the last onSend — a full sentence, ready to show, never a raw code.
   * Rendered next to the input so a refusal (-32007: the voice is busy) is a visible state, not
   * silence (owner's decision 23.09). Cleared by whoever owns it once the next attempt starts.
   */
  sendNotice?: string | null;
  /**
   * One text turn at a time (owner's rule 23.09): true for the WHOLE turn, from the accepted
   * send to the assistant's final event — the input and the send button are disabled and the
   * screen says a turn is running, instead of silently swallowing the second click.
   */
  sendBusy?: boolean;
  /** Handed in by whoever owns the voice session (TODO: conversation-live). Absent — no button at all. */
  session?: {
    active: boolean;
    starting: boolean;
    onStart?: () => void;
    onStop?: () => void;
  };
  /** Rail sensors (Ч1-014) — read by ConversationLive.tsx, not here (see ScreenShell.tsx). */
  micOn?: boolean;
  privacyOn?: boolean;
}
