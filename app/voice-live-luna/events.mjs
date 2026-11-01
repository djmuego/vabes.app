// Reused from the owner-provided Luna source; see provenance.json.
export class ServerMessageMapper {
    lang;
    speakingInTurn = false;
    providerSendsVad = false;
    constructor(lang) {
        this.lang = lang;
    }
    setLang(lang) {
        this.lang = lang;
    }
    map(message) {
        const events = [];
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
                let pcm;
                try {
                    pcm = decodePcm16(part.inlineData.data);
                }
                catch (error) {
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
            const calls = message.toolCall.functionCalls.map((call) => ({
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
    transcript(role, t) {
        return { type: 'transcript', role, text: t.text ?? '', lang: langFromCode(t.languageCode) ?? this.lang, final: t.finished ?? false };
    }
}
function decodePcm16(base64) {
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
function readTokens(usage) {
    const count = (details, modality) => details?.find((d) => d.modality === modality)?.tokenCount ?? 0;
    return {
        promptText: count(usage?.promptTokensDetails, 'TEXT'),
        promptAudio: count(usage?.promptTokensDetails, 'AUDIO'),
        responseText: count(usage?.responseTokensDetails, 'TEXT'),
        responseAudio: count(usage?.responseTokensDetails, 'AUDIO'),
        thoughts: usage?.thoughtsTokenCount ?? 0,
    };
}
function parseSeconds(duration) {
    const seconds = Number((duration ?? '').replace(/s$/, ''));
    return Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds * 1000) : 0;
}
function langFromCode(code) {
    const prefix = code?.split('-')[0]?.toLowerCase();
    return prefix === 'ru' || prefix === 'en' || prefix === 'de' ? prefix : undefined;
}
