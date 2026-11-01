import type { Lang, Pcm16, ToolCall, VoiceConfig, VoiceEvents, VoiceTransport } from '@luna/contracts';
import { ServerMessageMapper, type LiveServerMessageLike, type TurnTokens, type VoiceEvent } from './events';

export const OUTPUT_SAMPLE_RATE = 24_000; // the Live API always answers at 24 kHz
const INPUT_SAMPLE_RATE = 16_000;
const BYTES_PER_SAMPLE = 2;

/** Reconnect schedule after a lost session: docs/tasks/S1-01-PLAN.md §6. */
export const DEFAULT_RECONNECT_DELAYS_MS = [500, 1_000, 2_000, 4_000, 8_000];
export const DEFAULT_START_TIMEOUT_MS = 10_000;

/** What the transport needs from a Live session — the four calls it makes, nothing else. */
export interface LiveSessionLike {
  sendRealtimeInput(input: { audio?: { data: string; mimeType: string }; audioStreamEnd?: boolean }): void;
  sendClientContent(content: { turns: { role: 'user'; parts: { text: string }[] }[]; turnComplete: boolean }): void;
  sendToolResponse(response: { functionResponses: { id: string; name: string; response: Record<string, unknown>; parts?: { inlineData: { mimeType: 'image/png'; data: string } }[] }[] }): void;
  close(): void;
}

export interface LiveConnectConfigLike {
  responseModalities: ['AUDIO'];
  systemInstruction: string;
  tools?: { functionDeclarations: { name: string; description: string; parametersJsonSchema: Record<string, unknown> }[] }[];
  inputAudioTranscription: object;
  outputAudioTranscription: object;
  sessionResumption: { handle?: string };
  /** Ч2-041 / самопрерывания: the server's voice activity detection (see GEMINI_VAD). */
  realtimeInputConfig?: { automaticActivityDetection: { startOfSpeechSensitivity: 'START_SENSITIVITY_LOW' | 'START_SENSITIVITY_HIGH'; prefixPaddingMs?: number } };
}

/**
 * Ч2-041 «начало ответа обрезается» and «прервано» in silence (длинный блок 07.10): Gemini Live's own default is
 * START_SENSITIVITY_HIGH — «detect the start of speech more often» (@google/genai StartSensitivity). With the mic open
 * while Луна speaks, the first syllables of her own voice (before the browser's echo canceller has converged) or a
 * noise in a quiet room were taken for the owner barging in: the server cut the reply. LOW, and 200 ms of speech
 * before a start is committed. A real barge-in still works — the owner talks for longer than that; «стоп» goes
 * through layer 0 anyway.
 */
export const GEMINI_VAD = { automaticActivityDetection: { startOfSpeechSensitivity: 'START_SENSITIVITY_LOW', prefixPaddingMs: 200 } } as const;

export interface LiveConnectParams {
  model: string;
  config: LiveConnectConfigLike;
  callbacks: {
    onmessage: (message: LiveServerMessageLike) => void;
    onerror?: (error: { message?: string }) => void;
    onclose?: (event: { code?: number; reason?: string }) => void;
  };
}

/** `ai.live.connect` from @google/genai, or a fake in tests. */
export type LiveConnect = (params: LiveConnectParams) => Promise<LiveSessionLike>;

export interface GeminiLiveTransportDeps {
  model: string;
  connect: LiveConnect;
  sleep?: (ms: number) => Promise<void>;
  reconnectDelaysMs?: number[];
  startTimeoutMs?: number;
  /**
   * S1-01c: the transport used to log nothing at all — a session drop was invisible
   * even to the core's own log, so a real 12-minute run could not say whether goAway
   * arrived, whether a handle was held, or what a reconnect attempt did. Optional and
   * a no-op by default so existing callers/tests are unaffected.
   */
  log?: (event: string, data?: Record<string, unknown>) => void;
}

/**
 * VoiceTransport over the Gemini Live API. Owns one live session at a time, replaces
 * it transparently on goAway and after a lost connection (using the session
 * resumption handle the server keeps sending), and turns server messages into the
 * contract's events through ServerMessageMapper. The API key never enters this class:
 * it lives in whatever `connect` was built around (packages/voice/src/index.ts).
 */
export class GeminiLiveTransport implements VoiceTransport {
  readonly kind = 'gemini-live' as const;
  readonly outputSampleRate = OUTPUT_SAMPLE_RATE;

  private cfg: VoiceConfig | null = null;
  private on: VoiceEvents | null = null;
  private mapper: ServerMessageMapper | null = null;
  private session: LiveSessionLike | null = null;
  /** Bumped whenever the current session changes; callbacks from older sessions are ignored. */
  private generation = 0;
  private closedByUser = false;
  private forwardingAudio = true;
  /**
   * Set by interrupt(). With automatic VAD the server only stops for speech, so after a
   * local stop it keeps streaming the same turn; every chunk of it is dropped here until
   * the server's own turnComplete.
   */
  private dropAudioUntilTurnComplete = false;
  /** Ч2-041: model audio dropped here this turn (after a local interrupt) — the per-turn line says how much. */
  private droppedOutBytes = 0;
  private resumptionHandle: string | undefined;
  private audioInBytes = 0;
  private audioOutBytes = 0;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly reconnectDelaysMs: number[];
  private readonly startTimeoutMs: number;
  private readonly log: (event: string, data?: Record<string, unknown>) => void;

  constructor(private readonly deps: GeminiLiveTransportDeps) {
    this.sleep = deps.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
    this.reconnectDelaysMs = deps.reconnectDelaysMs ?? DEFAULT_RECONNECT_DELAYS_MS;
    this.startTimeoutMs = deps.startTimeoutMs ?? DEFAULT_START_TIMEOUT_MS;
    this.log = deps.log ?? (() => {});
  }

  async start(cfg: VoiceConfig, on: VoiceEvents): Promise<void> {
    this.cfg = cfg;
    this.on = on;
    this.mapper = new ServerMessageMapper(cfg.lang);
    this.closedByUser = false;
    this.forwardingAudio = true;
    this.dropAudioUntilTurnComplete = false;
    this.resumptionHandle = undefined;
    try {
      await this.openSession({ announceListening: true });
    } catch (error) {
      // Review a1 MEDIUM: this used to also call on.error(...) here, so the owner saw
      // the same failure twice — once as this rejection (the RPC's own error), once as
      // a broadcast 'error' event every connected client received. The rejection alone
      // carries the reason back to whoever called start(); on.state('idle') is still
      // the honest thing for every other client to see.
      on.state('idle');
      throw error;
    }
  }

  pushAudio(pcm: Pcm16): void {
    if (!this.session || !this.forwardingAudio) {
      return;
    }
    const bytes = Buffer.from(pcm.buffer, pcm.byteOffset, pcm.byteLength);
    this.audioInBytes += bytes.length;
    this.session.sendRealtimeInput({ audio: { data: bytes.toString('base64'), mimeType: `audio/pcm;rate=${INPUT_SAMPLE_RATE}` } });
  }

  /**
   * Local barge-in only: drops what the owner has not heard yet and shows 'listening'.
   * With automatic activity detection the server is interrupted by speech, not by us;
   * an owner who presses the button and says nothing lets the model finish unheard
   * (docs/tasks/S1-01-PLAN.md §9-3).
   */
  interrupt(): void {
    this.dropAudioUntilTurnComplete = true;
    this.on?.interrupted();
    this.on?.state('listening');
  }

  setLang(lang: Lang): void {
    this.mapper?.setLang(lang);
    // turnComplete: false adds context without asking for a reply. Choosing the reply
    // language itself is the model's job (it answers in the language it hears).
    this.session?.sendClientContent({
      turns: [{ role: 'user', parts: [{ text: `From now on, answer in the language of the question; the owner switched to ${lang}.` }] }],
      turnComplete: false,
    });
  }

  /** Ч2-034: the core's own note into the conversation — never the owner's words, and never transcribed
   * as theirs (input transcription is of audio only). */
  inject(text: string, options: { reply?: boolean } = {}): void {
    this.session?.sendClientContent({ turns: [{ role: 'user', parts: [{ text }] }], turnComplete: options.reply === true });
  }

  standby(): void {
    this.forwardingAudio = false;
    this.session?.sendRealtimeInput({ audioStreamEnd: true });
    this.on?.state('idle');
  }

  resume(): void {
    this.forwardingAudio = true;
    this.on?.state('listening');
  }

  async close(): Promise<void> {
    this.closedByUser = true;
    this.generation++;
    this.session?.close();
    this.session = null;
    this.on?.state('idle');
  }

  /**
   * Opens a session and resolves once the server says setupComplete. `handle` resumes
   * a previous session's context. The new session becomes current only after setup,
   * so a goAway replacement overlaps the old one instead of leaving a gap.
   */
  private openSession(options: { announceListening: boolean }): Promise<void> {
    const cfg = this.cfg!;
    const generation = this.generation + 1;
    let settled = false;

    return new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => settle(new Error(`live session setup timed out after ${this.startTimeoutMs} ms`)), this.startTimeoutMs);
      let session: LiveSessionLike | null = null;
      let setupComplete = false;

      const settle = (error: Error | null) => {
        if (settled) {
          return;
        }
        settled = true;
        clearTimeout(timer);
        if (error) {
          session?.close();
          reject(error);
          return;
        }
        if (this.closedByUser) {
          // close() ran while this session was still connecting: it must never become
          // current, or the microphone would flow again into a transport the owner stopped.
          session?.close();
          reject(new Error('voice transport closed while the live session was connecting'));
          return;
        }
        this.adopt(session!, generation);
        if (options.announceListening) {
          this.on?.state('listening');
        }
        resolve();
      };

      // The session object comes back from connect()'s promise; setupComplete comes
      // through the callbacks. Nothing says which lands first, so wait for both.
      const settleWhenReady = () => {
        if (session && setupComplete) {
          settle(null);
        }
      };

      const config: LiveConnectConfigLike = {
        responseModalities: ['AUDIO'],
        systemInstruction: cfg.persona,
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        sessionResumption: this.resumptionHandle ? { handle: this.resumptionHandle } : {},
        realtimeInputConfig: GEMINI_VAD,
      };
      if (cfg.tools.length > 0) {
        config.tools = [
          {
            functionDeclarations: cfg.tools.map((tool) => ({
              name: tool.name,
              description: tool.description,
              parametersJsonSchema: tool.inputSchema,
            })),
          },
        ];
      }

      this.deps
        .connect({
          model: this.deps.model,
          config,
          callbacks: {
            onmessage: (message) => {
              if (message.setupComplete && !settled) {
                setupComplete = true;
                settleWhenReady();
                return;
              }
              if (generation === this.generation) {
                this.dispatch(this.mapper!.map(message));
              }
            },
            onerror: () => {
              // 'close' follows every error; the close handler decides what it means.
            },
            onclose: (event) => {
              this.log('session_closed', { code: event.code ?? null, reason: event.reason ?? '', generation, currentGeneration: this.generation, closedByUser: this.closedByUser, settled });
              if (!settled) {
                settle(new Error(`live session closed before setup (${event.code ?? '?'} ${event.reason ?? ''})`.trim()));
                return;
              }
              if (generation === this.generation && !this.closedByUser) {
                void this.recoverFromLoss(`live session closed (${event.code ?? '?'} ${event.reason ?? ''})`.trim());
              }
            },
          },
        })
        .then((opened) => {
          session = opened;
          settleWhenReady();
        })
        .catch((error: unknown) => settle(error instanceof Error ? error : new Error(String(error))));
    });
  }

  private adopt(session: LiveSessionLike, generation: number): void {
    const previous = this.session;
    this.generation = generation;
    this.session = session;
    this.log('session_open', { generation, hasHandle: this.resumptionHandle != null });
    previous?.close(); // a goAway replacement: the old session is done once the new one is up
  }

  /**
   * The connection is gone. S1-01c: this used to broadcast `error`+`idle` before even
   * trying to reconnect, so every drop was visible and audible even when the very next
   * attempt (typically ~500 ms later, with the last resumption handle) succeeded —
   * the opposite of docs/tasks/S1-01-PLAN.md §6's "ничего — если успели". Now nothing
   * is announced unless and until an attempt actually fails, so a reconnect that lands
   * within the schedule is silent; the owner is not told even after it succeeds
   * (state briefly repeats 'listening', which does not get to the UI — server.ts only
   * broadcasts on a change).
   */
  private async recoverFromLoss(reason: string): Promise<void> {
    const on = this.on!;
    this.session = null;
    this.log('recover_start', { reason });
    let announced = false;
    for (const [index, delay] of this.reconnectDelaysMs.entries()) {
      await this.sleep(delay);
      if (this.closedByUser) {
        return;
      }
      this.log('recover_attempt', { attempt: index + 1, delayMs: delay });
      try {
        await this.openSession({ announceListening: true });
        this.log('recover_ok', { attempt: index + 1, announced });
        return;
      } catch (error) {
        if (this.closedByUser) {
          return; // the owner closed during the attempt; not an error worth reporting
        }
        this.log('recover_attempt_failed', { attempt: index + 1, message: error instanceof Error ? error.message : String(error) });
        if (!announced) {
          on.error({ code: 'network', message: reason });
          on.state('idle');
          announced = true;
        }
      }
    }
    this.log('recover_gave_up', { attempts: this.reconnectDelaysMs.length });
    on.error({ code: 'provider_down', message: 'live session could not be restored' });
    on.state('idle');
  }

  private dispatch(events: VoiceEvent[]): void {
    const on = this.on!;
    for (const event of events) {
      switch (event.type) {
        case 'state':
          if (event.state === 'speaking' && this.dropAudioUntilTurnComplete) {
            break; // nothing is being played, so nothing is "speaking"
          }
          on.state(event.state);
          break;
        case 'transcript':
          on.transcript({ role: event.role, text: event.text, lang: event.lang, final: event.final });
          break;
        case 'audioOut':
          if (this.dropAudioUntilTurnComplete) {
            this.droppedOutBytes += event.pcm.byteLength;
            break;
          }
          this.audioOutBytes += event.pcm.byteLength;
          on.audioOut(event.pcm);
          break;
        case 'interrupted':
          // Ч2-041: the SERVER ended the turn (its VAD heard speech) — nothing more of it will come, so a drop
          // set by a local interrupt must not outlive it and swallow the next reply's audio.
          this.log('turn_audio', { end: 'server_interrupted', forwardedBytes: this.audioOutBytes, droppedBytes: this.droppedOutBytes });
          this.dropAudioUntilTurnComplete = false;
          this.droppedOutBytes = 0;
          on.interrupted();
          break;
        case 'turnComplete':
          this.log('turn_audio', { end: 'complete', forwardedBytes: this.audioOutBytes, droppedBytes: this.droppedOutBytes });
          this.dropAudioUntilTurnComplete = false;
          this.droppedOutBytes = 0;
          this.reportUsage(event.tokens);
          break;
        case 'toolCall':
          for (const call of event.calls) {
            void this.answerToolCall(call);
          }
          break;
        case 'toolCallCancelled':
          // The contract has no event for this yet (S1-01-PLAN §3, S2); the handler's
          // late answer is simply sent and ignored by the server.
          break;
        case 'goAway':
          // Replace the session while the old one still works. If this particular
          // attempt fails, the old session is left exactly as it was — still usable —
          // and eventually reconnects the normal way once the server actually cuts it
          // (recoverFromLoss). Review a1 MEDIUM: this used to be `.catch(() => {})`,
          // so a failed early attempt told the owner nothing at all.
          this.log('goaway_received', { timeLeftMs: event.timeLeftMs, hasHandle: this.resumptionHandle != null });
          void this.openSession({ announceListening: false }).catch((error: unknown) => {
            on.error({
              code: 'network',
              message: `reconnect ahead of goAway failed: ${error instanceof Error ? error.message : String(error)}`,
            });
          });
          break;
        case 'resumptionHandle':
          this.resumptionHandle = event.handle;
          this.log('handle_received');
          break;
        case 'malformedAudio':
          on.error({ code: 'unknown', message: event.message });
          break;
      }
    }
  }

  private reportUsage(tokens: TurnTokens): void {
    const audioInSec = this.audioInBytes / (INPUT_SAMPLE_RATE * BYTES_PER_SAMPLE);
    const audioOutSec = this.audioOutBytes / (OUTPUT_SAMPLE_RATE * BYTES_PER_SAMPLE);
    this.audioInBytes = 0;
    this.audioOutBytes = 0;
    this.on!.usage({
      audioInSec: round3(audioInSec),
      audioOutSec: round3(audioOutSec),
      textTokens: tokens.promptText + tokens.responseText,
      tokens,
    });
  }

  private async answerToolCall(call: ToolCall): Promise<void> {
    const session = this.session;
    let response: Record<string, unknown>;
    let parts: { inlineData: { mimeType: 'image/png'; data: string } }[] | undefined;
    try {
      const result = await this.on!.toolCall(call);
      response = result.ok ? asObject(result.result) : { error: result.error ?? 'tool failed' };
      if (result.ok && result.media) parts = [{ inlineData: result.media }];
    } catch (error) {
      response = { error: error instanceof Error ? error.message : String(error) };
    }
    // Answer the session the call came from; a replaced session never sees this id.
    if (session && session === this.session) {
      session.sendToolResponse({ functionResponses: [{ id: call.id, name: call.name, response, ...(parts ? { parts } : {}) }] });
    }
  }
}

function asObject(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : { result: value ?? null };
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}
