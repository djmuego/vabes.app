import type { Lang, Pcm16, ToolCall } from '@luna/contracts';

/**
 * The subset of the Live API server message the mapper reads. Structural on purpose:
 * tests build these by hand, production passes @google/genai's LiveServerMessage, and
 * neither side needs the SDK's classes.
 */
export interface LiveServerMessageLike {
  setupComplete?: object;
  serverContent?: {
    modelTurn?: { parts?: { inlineData?: { mimeType?: string; data?: string } }[] };
    turnComplete?: boolean;
    interrupted?: boolean;
    inputTranscription?: TranscriptionLike;
    outputTranscription?: TranscriptionLike;
  };
  toolCall?: { functionCalls?: { id?: string; name?: string; args?: Record<string, unknown> }[] };
  toolCallCancellation?: { ids?: string[] };
  usageMetadata?: {
    promptTokenCount?: number;
    responseTokenCount?: number;
    promptTokensDetails?: ModalityCountLike[];
    responseTokensDetails?: ModalityCountLike[];
    thoughtsTokenCount?: number;
  };
  goAway?: { timeLeft?: string };
  sessionResumptionUpdate?: { newHandle?: string; resumable?: boolean };
  voiceActivity?: { voiceActivityType?: string; audioOffset?: string };
}

interface TranscriptionLike {
  text?: string;
  finished?: boolean;
  languageCode?: string;
}

interface ModalityCountLike {
  modality?: string;
  tokenCount?: number;
}

export interface TurnTokens {
  promptText: number;
  promptAudio: number;
  responseText: number;
  responseAudio: number;
  thoughts: number;
}

export type SessionState = 'listening' | 'thinking' | 'speaking' | 'idle';

/** What one server message means for the VoiceTransport, in the order it should be applied. */
export type VoiceEvent =
  | { type: 'state'; state: SessionState }
  | { type: 'transcript'; role: 'user' | 'assistant'; text: string; lang: Lang; final: boolean }
  | { type: 'audioOut'; pcm: Pcm16 }
  | { type: 'interrupted' }
  | { type: 'turnComplete'; tokens: TurnTokens }
  | { type: 'toolCall'; calls: ToolCall[] }
  | { type: 'toolCallCancelled'; ids: string[] }
  | { type: 'goAway'; timeLeftMs: number }
  | { type: 'resumptionHandle'; handle: string }
  /** The provider sent an audio chunk this mapper cannot decode. Nothing was queued for it. */
  | { type: 'malformedAudio'; message: string };

/**
 * Translates Live API server messages into VoiceEvents. Holds the little state the
 * translation needs: whether the current model turn has already produced audio (so
 * 'speaking' fires once per turn) and whether this provider sends VAD signals (so a
 * finished input transcription can stand in for them when it does not — the 2.5
 * fallback model sends none, docs/tasks/S1-01-PLAN.md §4).
 */
export class ServerMessageMapper {
  private speakingInTurn = false;
  private providerSendsVad = false;

  constructor(private lang: Lang) {}

  setLang(lang: Lang): void {
    this.lang = lang;
  }

  map(message: LiveServerMessageLike): VoiceEvent[] {
    const events: VoiceEvent[] = [];

    if (message.setupComplete) {
      events.push({ type: 'state', state: 'listening' });
    }

    if (message.voiceActivity) {
      this.providerSendsVad = true;
      if (message.voiceActivity.voiceActivityType === 'ACTIVITY_END') {
        events.push({ type: 'state', state: 'thinking' });
      }
    }

    const content = message.serverContent;
    if (content) {
      if (content.inputTranscription?.text !== undefined) {
        events.push(this.transcript('user', content.inputTranscription));
        if (content.inputTranscription.finished && !this.providerSendsVad) {
          events.push({ type: 'state', state: 'thinking' });
        }
      }
      if (content.outputTranscription?.text !== undefined) {
        events.push(this.transcript('assistant', content.outputTranscription));
      }
      if (content.interrupted) {
        this.speakingInTurn = false;
        events.push({ type: 'interrupted' }, { type: 'state', state: 'listening' });
      }
      for (const part of content.modelTurn?.parts ?? []) {
        if (!part.inlineData?.data) {
          continue;
        }
        // Decode before touching any state: a bad chunk must not flip speakingInTurn
        // without ever emitting the 'speaking' event that flip was supposed to cause.
        let pcm: Pcm16;
        try {
          pcm = decodePcm16(part.inlineData.data);
        } catch (error) {
          events.push({ type: 'malformedAudio', message: error instanceof Error ? error.message : String(error) });
          continue;
        }
        if (!this.speakingInTurn) {
          this.speakingInTurn = true;
          events.push({ type: 'state', state: 'speaking' });
        }
        events.push({ type: 'audioOut', pcm });
      }
      if (content.turnComplete) {
        this.speakingInTurn = false;
        events.push({ type: 'turnComplete', tokens: readTokens(message.usageMetadata) }, { type: 'state', state: 'listening' });
      }
    }

    if (message.toolCall?.functionCalls?.length) {
      const calls: ToolCall[] = message.toolCall.functionCalls.map((call) => ({
        id: call.id ?? '',
        name: call.name ?? '',
        args: call.args ?? {},
      }));
      events.push({ type: 'toolCall', calls }, { type: 'state', state: 'thinking' });
    }
    if (message.toolCallCancellation?.ids?.length) {
      events.push({ type: 'toolCallCancelled', ids: message.toolCallCancellation.ids });
    }
    if (message.goAway) {
      events.push({ type: 'goAway', timeLeftMs: parseSeconds(message.goAway.timeLeft) });
    }
    if (message.sessionResumptionUpdate?.resumable && message.sessionResumptionUpdate.newHandle) {
      events.push({ type: 'resumptionHandle', handle: message.sessionResumptionUpdate.newHandle });
    }

    return events;
  }

  private transcript(role: 'user' | 'assistant', t: TranscriptionLike): VoiceEvent {
    return { type: 'transcript', role, text: t.text ?? '', lang: langFromCode(t.languageCode) ?? this.lang, final: t.finished ?? false };
  }
}

/**
 * Base64 of little-endian PCM16 → samples. The copy is deliberate: the base64 buffer
 * is not reused. Throws on an odd byte count instead of silently truncating the last
 * byte (review a1 MEDIUM: a silent truncation left no trace anywhere that a chunk was
 * ever malformed) — the caller decides what "nothing to play" means for that chunk.
 */
function decodePcm16(base64: string): Pcm16 {
  const bytes = Buffer.from(base64, 'base64');
  if (bytes.length % 2 !== 0) {
    throw new Error(`audio chunk has an odd byte length (${bytes.length}), not valid PCM16`);
  }
  const pcm = new Int16Array(bytes.length / 2);
  for (let i = 0; i < pcm.length; i++) {
    pcm[i] = bytes.readInt16LE(i * 2);
  }
  return pcm;
}

function readTokens(usage: LiveServerMessageLike['usageMetadata']): TurnTokens {
  const count = (details: ModalityCountLike[] | undefined, modality: string) =>
    details?.find((d) => d.modality === modality)?.tokenCount ?? 0;
  return {
    promptText: count(usage?.promptTokensDetails, 'TEXT'),
    promptAudio: count(usage?.promptTokensDetails, 'AUDIO'),
    responseText: count(usage?.responseTokensDetails, 'TEXT'),
    responseAudio: count(usage?.responseTokensDetails, 'AUDIO'),
    thoughts: usage?.thoughtsTokenCount ?? 0,
  };
}

/** Protobuf Duration as the API prints it: "12.5s". Unparseable → 0, so the caller reconnects at once. */
function parseSeconds(duration: string | undefined): number {
  const seconds = Number((duration ?? '').replace(/s$/, ''));
  return Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds * 1000) : 0;
}

/** "en-US" → 'en'. Anything outside the contract's Lang union is ignored, not guessed. */
function langFromCode(code: string | undefined): Lang | undefined {
  const prefix = code?.split('-')[0]?.toLowerCase();
  return prefix === 'ru' || prefix === 'en' || prefix === 'de' ? prefix : undefined;
}
