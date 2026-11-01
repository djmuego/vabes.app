import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { AssistantState, MicInputClass } from '@luna/contracts';
import { assistantName } from '../assistant';
import { ScreenShell } from '../components/ScreenShell';
import { PermissionCard as DecisionButtons } from '../components/orb/PermissionCard';
import type { ThemeColors } from '../theme/tokens';
import { LunaSphere } from '../ui/luna/LunaSphere';
import { parseLunaMoodOverride, resolveLunaState, toAssistantState } from '../ui/luna/lunaState';
import { LUNA, LUNA_GOLD_GRADIENT, LUNA_THEME_COLORS } from '../ui/luna/palette';
import '../ui/luna/luna-minimoon.css';
import {
  conversationNotices,
  inputDisabledReason,
  SESSION_LABELS,
  type AvailabilityInput,
  type AvailabilityNotice,
} from './conversation-availability';
import { conversationSources, type ConversationSource } from './conversation-sources';
import { ConversationDensityRail } from './ConversationDensityRail';
import { ConversationTranscript, CopyConversationButton } from './ConversationTranscript';
import { NoticeExtras } from './NoticeExtras';
import { draftClearsAfter } from './send-draft';
import type { ConversationProps, PermissionPrompt, TaskCardInfo } from './conversation-types';
import { CONVERSATION_LABELS as L, STATE_CODES, STATE_LABELS } from './labels';

export type {
  AgentSlotsSummary,
  ConversationProps,
  HotkeyHint,
  PermissionPrompt,
  SensorIndicator,
  TaskCardInfo,
  UsageSummary,
} from './conversation-types';

/** The states in which there is a reply of ours to cut off. */
function canInterrupt(state: AssistantState): boolean {
  return state === 'thinking' || state === 'speaking' || state === 'working';
}

/** The states in which the core cannot take a new question at all. */
function inputLocked(state: AssistantState): boolean {
  return state === 'offline' || state === 'limit_reached';
}

/** `?lunaMood=` — dev preview only; the core has no mood signal yet, so the moon is otherwise calm. */
const MOOD_OVERRIDE = import.meta.env.DEV && typeof window !== 'undefined' ? parseLunaMoodOverride(window.location.search) : null;

const C = LUNA_THEME_COLORS;
const MONO: CSSProperties = { fontFamily: 'var(--font-mono)', letterSpacing: '.12em' };
const DISPLAY: CSSProperties = { fontFamily: 'var(--font-unbounded)', fontWeight: 300, letterSpacing: '-.005em' };
const GLASS: CSSProperties = {
  background: 'linear-gradient(180deg, rgba(255,255,255,.045), rgba(255,255,255,.015))',
  border: '1px solid rgba(237,232,220,.09)',
  borderRadius: 22,
};
const CHIP_CLASS = 'flex items-center gap-2 px-3.5 py-[7px] rounded-full text-[13px] whitespace-nowrap';
const CHIP: CSSProperties = { border: '1px solid rgba(158,220,242,.14)', background: 'rgba(158,220,242,.03)', color: '#C9D3D8' };
const CTL_CLASS = 'h-[46px] px-5 rounded-full text-[14px] cursor-pointer disabled:cursor-not-allowed disabled:opacity-50';
const CTL: CSSProperties = { border: '1px solid rgba(158,220,242,.3)', background: 'rgba(158,220,242,.04)', color: LUNA.text };
const CTL_GOLD: CSSProperties = { background: LUNA_GOLD_GRADIENT, color: LUNA.onGold, fontWeight: 600, boxShadow: '0 8px 30px rgba(216,183,122,.22)' };

/**
 * Экран «Разговор» (S2-07), on Luna UI v2 (design/luna-ui-v2/Conversation.dc.html, feat/ui-conversation):
 * the conversation is the main column; the right panel holds the 160 px mini moon with the state,
 * the session buttons, what is waiting for a decision, the task, and the sources the answers cited.
 * Dark only, like the reference. The reference's demo values without a source — times and channels
 * in the meta lines, «Новый разговор», «Как ответила», the sensors rail — are not carried over
 * (CLAUDE.md rule 7); the rail comes with feat/ui-rest-full.
 *
 * Deliberately stateless about the session: state, transcript, permission, sensors, spending
 * and slots all arrive as props, and every number on screen comes from one of them. It must
 * not call useCoreState()/useVoice() — a second subscriber of useCoreState closes the first
 * one's client (TODO(S1-08) in core/useCoreState.ts); `micOn`/`privacyOn` for the shell's own rail
 * sensors arrive the same way, from ConversationLive.tsx.
 *
 * Ч1-014: this was the one screen with no cross-screen navigation at all — now wrapped in
 * ScreenShell like every other screen, instead of growing a seventh copy of the old top tabs.
 */
export function Conversation(props: ConversationProps) {
  const { state, transcript, onSend, onInterrupt, permission, lang = 'ru' } = props;
  const name = assistantName(lang);
  // An open decision is «Жду вашего «да»» whatever the voice state says (lunaState.ts, н4).
  const decidable = props.onAllowPermission !== undefined || props.onRejectPermission !== undefined;
  const luna = resolveLunaState(state, decidable);
  const shown = toAssistantState(luna);
  const label = STATE_LABELS[shown];

  // Absent availability props mean "nobody told us", which behaves as a healthy core —
  // the screen must not invent a failure it was not informed about (CLAUDE.md rule 7).
  const availability: AvailabilityInput = {
    status: props.status ?? 'online',
    state,
    voiceError: props.voiceError ?? null,
    knowledgeError: props.knowledgeError ?? null,
    canSend: props.canSend ?? true,
    ...(props.keys ? { keys: props.keys } : {}),
    ...(props.ping !== undefined ? { ping: props.ping } : {}),
    mic: props.mic ?? null,
  };
  const notices = conversationNotices(availability);
  const blocked = notices.some((notice) => notice.tone === 'blocked');
  const disabledReason = inputDisabledReason(availability);
  // One text turn at a time (owner's rule 23.09): the field is busy for the WHOLE turn, and the
  // screen says so — a silently swallowed second click would read as a hang.
  const sendBusy = props.sendBusy === true;
  const locked = inputLocked(state) || disabledReason !== null || sendBusy;
  // No «Перебить» (nor Esc) during a TEXT turn (P0-3, 23.09): onInterrupt cuts the voice reply,
  // and a text turn has no pre-emption — a live-looking button that does nothing is worse than none.
  const interruptible = canInterrupt(state) && !blocked && !sendBusy;
  const session = props.session;
  const sources = conversationSources(transcript);

  const [draft, setDraft] = useState('');

  // The mini-moon's v2.3 listening/speaking animation reads a level every frame (getLevel) — a ref,
  // not React state: a level sample must not re-render this screen. `subscribeLevels` is optional
  // (ConversationDev's fake session has none) and, unlike useVoice() itself, is not owned by this
  // component — it is only a plain pub-sub function handed down by whoever owns the voice session.
  const lunaRef = useRef(luna);
  lunaRef.current = luna;
  const levelRef = useRef(0);
  const subscribeLevels = props.subscribeLevels;
  useEffect(() => {
    if (!subscribeLevels) {
      return undefined;
    }
    return subscribeLevels(({ inputLevel, outputLevel }) => {
      const current = lunaRef.current;
      levelRef.current = current === 'speaking' ? outputLevel : current === 'listening' ? inputLevel : 0;
    });
  }, [subscribeLevels]);

  // Esc cuts the reply off from anywhere on the screen — the hotkey the rail can name.
  useEffect(() => {
    if (!interruptible) {
      return undefined;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onInterrupt();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [interruptible, onInterrupt]);

  const submit = () => {
    const text = draft.trim();
    if (text.length === 0 || locked) {
      return;
    }
    // Emptied only once the turn is accepted (P0-4): a refusal keeps what the owner typed.
    void draftClearsAfter(onSend(text)).then((clear) => {
      if (clear) {
        setDraft('');
      }
    });
  };

  return (
    // Ч1-014: the rail (ScreenShell) owns cross-screen navigation now — this screen is exactly one
    // its own column tall at every width (P0-1, 23.09): the history scrolls inside its own column,
    // the screen never does. Rows are bounded explicitly — an implicit `auto` row grew with the
    // transcript (1791 px measured at 1440×900).
    <ScreenShell active="conversation" micOn={props.micOn} privacyOn={props.privacyOn}>
      <div className="relative h-full w-full overflow-hidden flex flex-col" data-conversation-content>
        <svg className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
        <defs>
          <pattern id="conversation-grid" width="48" height="48" patternUnits="userSpaceOnUse">
            <path d="M48 0H0V48" fill="none" stroke={LUNA.ice} strokeOpacity=".03" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#conversation-grid)" />
      </svg>

      <header className="relative shrink-0 min-h-[84px] flex flex-wrap items-center gap-x-3.5 gap-y-2 px-4 py-3 min-[768px]:px-8">
        <h1 className="text-[26px] leading-none" style={DISPLAY}>
          {L.transcriptTitle}
        </h1>
        <span className={CHIP_CLASS} style={CHIP}>
          <span className="w-[7px] h-[7px] rounded-full" style={{ background: LUNA.ice, boxShadow: `0 0 8px ${LUNA.ice}` }} />
          {label.title}
        </span>
        <span className="text-[10px]" style={{ ...MONO, color: LUNA.label }}>
          {STATE_CODES[shown]}
        </span>
        <div className="flex-grow" />
        <CopyConversationButton
          transcript={transcript}
          name={name}
          colors={C}
          className={`${CHIP_CLASS} cursor-pointer`}
          style={{ ...CHIP, fontFamily: 'inherit' }}
        />
      </header>

      {/* A div, not <main> — ScreenShell's own <main data-screen-content> is the page's one landmark. */}
      <div
        className="relative flex-1 min-h-0 grid grid-cols-1 grid-rows-[minmax(0,auto)_minmax(12rem,1fr)] gap-6 px-4 min-[768px]:pl-8 min-[768px]:pr-7 min-[1200px]:grid-cols-[minmax(0,1fr)_360px] min-[1200px]:grid-rows-[minmax(0,1fr)]"
        data-conversation-main
      >
        {/* First in document order on every width — what is impossible or waiting right now is read
            before the conversation; from 1200 px it is the right-hand panel of the reference. */}
        <aside
          className="min-w-0 min-h-0 overflow-y-auto flex flex-col gap-4 pb-4 min-[1200px]:pb-[26px] min-[1200px]:col-start-2 min-[1200px]:row-start-1"
          style={{ scrollbarWidth: 'thin', scrollbarColor: 'rgba(237,232,220,.14) transparent' }}
        >
          {/* P1-5 of the canvas pass: below 1200 px this card sits above the transcript, and the
              196 px moon in a column pushed «Начать разговор» half out of view at 1152×720. There
              the card is compact — the moon at half size on the left, words and the button beside
              it; from 1200 px it is the reference's column, unchanged. */}
          <div
            className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-1.5 p-4 min-[1200px]:flex min-[1200px]:flex-col min-[1200px]:items-center min-[1200px]:gap-3 min-[1200px]:p-[22px]"
            style={GLASS}
            data-voice-card
          >
            <span className="col-span-2 self-start text-[10px]" style={{ ...MONO, color: LUNA.label }}>
              {L.voiceCard}
            </span>
            <div className="row-span-3 shrink-0 w-[98px] h-[98px] min-[1200px]:w-[196px] min-[1200px]:h-[196px]">
              <div className="luna-moonbox relative w-[196px] h-[196px] shrink-0 origin-top-left scale-50 min-[1200px]:scale-100" data-luna-state={luna}>
                <div className="luna-moonbox-ring" />
                <div className="luna-moonbox-ring2" />
                <div className="absolute left-[18px] top-[18px]">
                  <LunaSphere state={luna} size={160} step={3.5} maxFps={30} mood={MOOD_OVERRIDE ?? 'calm'} getLevel={() => levelRef.current} />
                </div>
              </div>
            </div>
            <span className="text-[20px] min-[1200px]:text-[24px] min-[1200px]:text-center" style={DISPLAY}>
              {label.title}
            </span>
            <p className="text-[13px] min-[1200px]:text-center" style={{ color: C.muted }}>
              {label.hint}
            </p>
            {(session || interruptible) && (
              <div className="flex flex-wrap justify-start min-[1200px]:justify-center gap-2 mt-1.5">
                {/* The one button of the session, and only when somebody owns the session. */}
                {session && (
                  <button
                    type="button"
                    onClick={session.active ? session.onStop : session.onStart}
                    disabled={blocked || session.starting}
                    className={CTL_CLASS}
                    style={session.active || session.starting ? CTL : CTL_GOLD}
                  >
                    {session.starting ? SESSION_LABELS.starting : session.active ? SESSION_LABELS.stop : SESSION_LABELS.start}
                  </button>
                )}
                {interruptible && (
                  <button type="button" onClick={onInterrupt} className={CTL_CLASS} style={CTL}>
                    {L.interrupt}
                  </button>
                )}
              </div>
            )}
          </div>

          {notices.map((notice) => (
            <NoticeCard key={notice.title} notice={notice} colors={C}>
              {notice.offersMicChange && props.micInputs && props.micInputs.length > 0 && (
                <MicPicker inputs={props.micInputs} onChange={props.onChangeMic} colors={C} />
              )}
            </NoticeCard>
          ))}

          {permission && (
            <PermissionPromptCard prompt={permission} colors={C}>
              <DecisionButtons
                onConfirm={props.onAllowPermission}
                onReject={props.onRejectPermission}
                warmColor={LUNA.goldTop}
                className="mt-2 self-start"
              />
            </PermissionPromptCard>
          )}


          {sources.length > 0 && <SourcesCard sources={sources} />}

          <ConversationDensityRail colors={C} sensors={props.sensors} usage={props.usage} slots={props.slots} hotkeys={props.hotkeys} />
        </aside>

        <section className="min-w-0 min-h-0 flex flex-col min-[1200px]:col-start-1 min-[1200px]:row-start-1">
          <ConversationTranscript transcript={transcript} state={state} name={name} colors={C} showHeader={false} />

          <div
            className="shrink-0 flex flex-col gap-2 pt-3.5 pb-[26px]"
            style={{ borderTop: '1px solid rgba(237,232,220,.06)', paddingBottom: 'max(26px, env(safe-area-inset-bottom))' }}
          >
            <div className="flex gap-3 items-stretch">
              <input
                type="text"
                value={draft}
                disabled={locked}
                placeholder={L.inputPlaceholder}
                aria-label={L.inputPlaceholder}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    submit();
                  }
                }}
                className="flex-1 min-w-0 h-[54px] px-6 rounded-full text-[16px] outline-none disabled:cursor-not-allowed disabled:opacity-50"
                style={{ background: 'rgba(0,0,0,.3)', border: '1px solid rgba(158,220,242,.18)', color: LUNA.text, fontFamily: 'inherit' }}
              />
              <button
                type="button"
                onClick={submit}
                disabled={locked || draft.trim().length === 0}
                className="h-[54px] px-7 rounded-full text-[14px] cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
                style={CTL_GOLD}
              >
                {L.send}
              </button>
            </div>
            {/* Why the input is dead — in words on the screen, not in a title= attribute. A running
                text turn names itself first: it is the one lock that will lift on its own. */}
            {locked && (
              <p className="text-[12px] px-6" style={{ color: sendBusy ? C.muted : C.attentionAccent }}>
                {sendBusy ? L.sendBusy : disabledReason ?? STATE_LABELS[state].hint}
              </p>
            )}
            {/* A refusal of the last send (e.g. -32007, the voice is busy) — visible even when
                the field itself is live, so it never reads as the reply simply not arriving. */}
            {!locked && props.sendNotice && (
              <p className="text-[12px] px-6" style={{ color: C.attentionAccent }}>
                {props.sendNotice}
              </p>
            )}
          </div>
        </section>
      </div>
      </div>
    </ScreenShell>
  );
}

/**
 * One named impossibility. `blocked` wears the attention colour, `degraded` the muted one, so a
 * screen where nothing can be done never looks like a screen where only the citations are missing.
 */
function NoticeCard({ notice, colors, children }: { notice: AvailabilityNotice; colors: ThemeColors; children?: ReactNode }) {
  const accent = notice.tone === 'blocked' ? colors.attentionAccent : colors.muted;
  return (
    <div data-notice={notice.tone} className="w-full px-[22px] py-4 flex flex-col gap-1" style={{ ...GLASS, border: `1px solid ${accent}55` }}>
      <span className="text-[14px] font-medium" style={{ color: accent }}>
        {notice.title}
      </span>
      <p className="text-[13px] break-words" style={{ color: colors.muted }}>
        {notice.detail}
      </p>
      <NoticeExtras notice={notice} />
      {children}
    </div>
  );
}

/**
 * Выбор входа прямо в уведомлении: экрана Настроек для микрофона ещё нет (его делает ЧАТ 1),
 * а починить себя владелец должен уметь в тот момент, когда проблему увидел, — иначе
 * предупреждение только расстраивает.
 *
 * Класс каждого входа подписан: «iPhone» и «виртуальный» — ровно те, что молчат, и владелец
 * должен видеть это до выбора, а не после.
 */
function MicPicker({
  inputs,
  onChange,
  colors,
}: {
  inputs: readonly { deviceId: string; label: string; inputClass: MicInputClass; active: boolean }[];
  onChange?: (deviceId: string) => void;
  colors: ThemeColors;
}) {
  return (
    <div data-mic-picker className="mt-2 flex flex-col gap-1">
      {inputs.map((input) => (
        <button
          key={input.deviceId}
          type="button"
          data-mic-option={input.deviceId}
          data-mic-class={input.inputClass}
          data-mic-active={input.active ? 'yes' : 'no'}
          disabled={!onChange || input.active}
          onClick={() => onChange?.(input.deviceId)}
          className="text-left text-[13px] px-3 py-2 rounded-[10px] disabled:opacity-60"
          style={{ border: `1px solid ${colors.muted}33`, color: colors.muted }}
        >
          {input.active ? '● ' : '○ '}
          {input.label === '' ? 'Микрофон без названия' : input.label}
          {input.inputClass === 'built-in' ? ' — встроенный' : input.inputClass === 'continuity' ? ' — iPhone/iPad' : input.inputClass === 'virtual' ? ' — виртуальный' : ''}
        </button>
      ))}
    </div>
  );
}

/** What exactly is waiting for a decision, how long it waits before refusing itself, and the buttons. */
function PermissionPromptCard({ prompt, colors, children }: { prompt: PermissionPrompt; colors: ThemeColors; children?: ReactNode }) {
  return (
    <div className="w-full px-[22px] py-4 flex flex-col gap-1.5" style={{ ...GLASS, border: `1px solid ${LUNA.goldTop}55` }}>
      <span className="text-[10px] uppercase" style={{ ...MONO, color: LUNA.goldText }}>
        {L.permissionTitle}
      </span>
      <p className="text-[14px] break-words" style={{ color: colors.text }} data-permission-question>
        {prompt.question}
      </p>
      <p className="text-[12px]" style={{ color: colors.muted }}>
        {L.autoRejectIn(prompt.secondsLeft)}
      </p>
      {/* Длинный блок-2 п.1: the raw action id (and, for the broker's own dangerous commands, the
          literal shell command) — same fold as HistoryRow's own «подробнее», never on by default. */}
      <details className="text-[12px]" style={{ color: colors.muted }} data-permission-technical>
        <summary className="cursor-pointer select-none">{L.moreDetails}</summary>
        <p className="mt-1 break-words">{prompt.technical}</p>
      </details>
      {children}
    </div>
  );
}

/** «Источники в этом разговоре» — only the files the answers cited (conversation-sources.ts). */
function SourcesCard({ sources }: { sources: ConversationSource[] }) {
  return (
    <div data-sources-card className="w-full px-[22px] py-5 flex flex-col gap-3 text-[14px]" style={GLASS}>
      <span className="text-[10px]" style={{ ...MONO, color: LUNA.label }}>
        {L.sourcesTitle}
      </span>
      {sources.map((source) => (
        <div key={`${source.file}·${source.place ?? ''}`} className="flex justify-between gap-2.5 min-w-0">
          <span className="min-w-0 break-words [overflow-wrap:anywhere]">{source.file}</span>
          {source.place && (
            <span className="shrink-0 text-[12px]" style={{ ...MONO, color: LUNA.goldText }}>
              {source.place}
            </span>
          )}
        </div>
      ))}
      <span className="text-[12px]" style={{ color: '#7F8A90' }}>
        {L.sourcesNote}
      </span>
    </div>
  );
}
