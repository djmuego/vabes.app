// Reused from the owner-provided Luna source; see provenance.json.
import { ServerMessageMapper } from './events.mjs';
export const OUTPUT_SAMPLE_RATE = 24_000;
const INPUT_SAMPLE_RATE = 16_000;
const BYTES_PER_SAMPLE = 2;
export const DEFAULT_RECONNECT_DELAYS_MS = [500, 1_000, 2_000, 4_000, 8_000];
export const DEFAULT_START_TIMEOUT_MS = 10_000;
export const GEMINI_VAD = { automaticActivityDetection: { startOfSpeechSensitivity: 'START_SENSITIVITY_LOW', prefixPaddingMs: 200 } };
export class GeminiLiveTransport {
    deps;
    kind = 'gemini-live';
    outputSampleRate = OUTPUT_SAMPLE_RATE;
    cfg = null;
    on = null;
    mapper = null;
    session = null;
    generation = 0;
    closedByUser = false;
    forwardingAudio = true;
    dropAudioUntilTurnComplete = false;
    droppedOutBytes = 0;
    resumptionHandle;
    audioInBytes = 0;
    audioOutBytes = 0;
    sleep;
    reconnectDelaysMs;
    startTimeoutMs;
    log;
    constructor(deps) {
        this.deps = deps;
        this.sleep = deps.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
        this.reconnectDelaysMs = deps.reconnectDelaysMs ?? DEFAULT_RECONNECT_DELAYS_MS;
        this.startTimeoutMs = deps.startTimeoutMs ?? DEFAULT_START_TIMEOUT_MS;
        this.log = deps.log ?? (() => { });
    }
    async start(cfg, on) {
        this.cfg = cfg;
        this.on = on;
        this.mapper = new ServerMessageMapper(cfg.lang);
        this.closedByUser = false;
        this.forwardingAudio = true;
        this.dropAudioUntilTurnComplete = false;
        this.resumptionHandle = undefined;
        try {
            await this.openSession({ announceListening: true });
        }
        catch (error) {
            on.state('idle');
            throw error;
        }
    }
    pushAudio(pcm) {
        if (!this.session || !this.forwardingAudio) {
            return;
        }
        const bytes = Buffer.from(pcm.buffer, pcm.byteOffset, pcm.byteLength);
        this.audioInBytes += bytes.length;
        this.session.sendRealtimeInput({ audio: { data: bytes.toString('base64'), mimeType: `audio/pcm;rate=${INPUT_SAMPLE_RATE}` } });
    }
    interrupt() {
        this.dropAudioUntilTurnComplete = true;
        this.on?.interrupted();
        this.on?.state('listening');
    }
    setLang(lang) {
        this.mapper?.setLang(lang);
        this.session?.sendClientContent({
            turns: [{ role: 'user', parts: [{ text: `From now on, answer in the language of the question; the owner switched to ${lang}.` }] }],
            turnComplete: false,
        });
    }
    inject(text, options = {}) {
        this.session?.sendClientContent({ turns: [{ role: 'user', parts: [{ text }] }], turnComplete: options.reply === true });
    }
    standby() {
        this.forwardingAudio = false;
        this.session?.sendRealtimeInput({ audioStreamEnd: true });
        this.on?.state('idle');
    }
    resume() {
        this.forwardingAudio = true;
        this.on?.state('listening');
    }
    async close() {
        this.closedByUser = true;
        this.generation++;
        this.session?.close();
        this.session = null;
        this.on?.state('idle');
    }
    openSession(options) {
        const cfg = this.cfg;
        const generation = this.generation + 1;
        let settled = false;
        return new Promise((resolve, reject) => {
            const timer = setTimeout(() => settle(new Error(`live session setup timed out after ${this.startTimeoutMs} ms`)), this.startTimeoutMs);
            let session = null;
            let setupComplete = false;
            const settle = (error) => {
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
                    session?.close();
                    reject(new Error('voice transport closed while the live session was connecting'));
                    return;
                }
                this.adopt(session, generation);
                if (options.announceListening) {
                    this.on?.state('listening');
                }
                resolve();
            };
            const settleWhenReady = () => {
                if (session && setupComplete) {
                    settle(null);
                }
            };
            const config = {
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
                            this.dispatch(this.mapper.map(message));
                        }
                    },
                    onerror: () => {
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
                .catch((error) => settle(error instanceof Error ? error : new Error(String(error))));
        });
    }
    adopt(session, generation) {
        const previous = this.session;
        this.generation = generation;
        this.session = session;
        this.log('session_open', { generation, hasHandle: this.resumptionHandle != null });
        previous?.close();
    }
    async recoverFromLoss(reason) {
        const on = this.on;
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
            }
            catch (error) {
                if (this.closedByUser) {
                    return;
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
    dispatch(events) {
        const on = this.on;
        for (const event of events) {
            switch (event.type) {
                case 'state':
                    if (event.state === 'speaking' && this.dropAudioUntilTurnComplete) {
                        break;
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
                    break;
                case 'goAway':
                    this.log('goaway_received', { timeLeftMs: event.timeLeftMs, hasHandle: this.resumptionHandle != null });
                    void this.openSession({ announceListening: false }).catch((error) => {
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
    reportUsage(tokens) {
        const audioInSec = this.audioInBytes / (INPUT_SAMPLE_RATE * BYTES_PER_SAMPLE);
        const audioOutSec = this.audioOutBytes / (OUTPUT_SAMPLE_RATE * BYTES_PER_SAMPLE);
        this.audioInBytes = 0;
        this.audioOutBytes = 0;
        this.on.usage({
            audioInSec: round3(audioInSec),
            audioOutSec: round3(audioOutSec),
            textTokens: tokens.promptText + tokens.responseText,
            tokens,
        });
    }
    async answerToolCall(call) {
        const session = this.session;
        let response;
        let parts;
        try {
            const result = await this.on.toolCall(call);
            response = result.ok ? asObject(result.result) : { error: result.error ?? 'tool failed' };
            if (result.ok && result.media)
                parts = [{ inlineData: result.media }];
        }
        catch (error) {
            response = { error: error instanceof Error ? error.message : String(error) };
        }
        if (session && session === this.session) {
            session.sendToolResponse({ functionResponses: [{ id: call.id, name: call.name, response, ...(parts ? { parts } : {}) }] });
        }
    }
}
function asObject(value) {
    return typeof value === 'object' && value !== null ? value : { result: value ?? null };
}
function round3(value) {
    return Math.round(value * 1000) / 1000;
}
