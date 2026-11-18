/** Browser PCM capture adapter with the Web Speech Recognition event shape. */
export function pcm16At16k(samples, sampleRate) {
  const ratio = sampleRate / 16000;
  const size = Math.max(0, Math.floor(samples.length / ratio));
  const out = new Int16Array(size);
  for (let i = 0; i < size; i += 1) {
    const first = Math.floor(i * ratio);
    const last = Math.min(samples.length, Math.max(first + 1, Math.floor((i + 1) * ratio)));
    let total = 0;
    for (let j = first; j < last; j += 1) total += samples[j];
    const clamped = Math.max(-1, Math.min(1, total / (last - first)));
    out[i] = clamped < 0 ? Math.round(clamped * 32768) : Math.round(clamped * 32767);
  }
  return new Uint8Array(out.buffer);
}

function toBase64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

/** Injected by the Chats hub; this class never reads Luna data or credentials. */
export function createLocalRecognitionClass({
  token,
  nativeRecognition,
  fetchImpl = globalThis.fetch?.bind(globalThis),
  mediaDevices = globalThis.navigator?.mediaDevices,
  AudioContextClass = globalThis.AudioContext || globalThis.webkitAudioContext,
  now = () => Date.now(),
} = {}) {
  return class LocalRecognition {
    lang = 'ru-RU';
    continuous = false;
    interimResults = false;
    maxAlternatives = 1;
    onstart = null;
    onresult = null;
    onerror = null;
    onend = null;

    constructor() {
      this.active = false;
      this.sessionId = null;
      this.stream = null;
      this.context = null;
      this.source = null;
      this.processor = null;
      this.native = null;
      this.frames = [];
      this.pendingFrames = 0;
      this.pending = Promise.resolve();
      this.lastPartialAt = 0;
      this.now = now;
    }

    async post(body) {
      const response = await fetchImpl('/api/voice-local-stt', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-loops-token': token },
        body: JSON.stringify(body),
        cache: 'no-store',
      });
      let result;
      try { result = await response.json(); }
      catch { throw new Error(response.status === 404 ? 'local-stt-unconfigured' : 'local-stt-failed'); }
      if (!result.ok) throw new Error(result.error || 'local-stt-failed');
      return result;
    }

    start() {
      if (this.active) throw new Error('already-active');
      this.active = true;
      void this.startLocal().catch((error) => {
        if (!this.active) return;
        const code = String(error?.message || 'local-stt-failed');
        if (nativeRecognition && ['local-stt-unconfigured', 'local-stt-unsupported', 'worker-not-ready', 'worker-start-failed', 'vosk-unavailable', 'model-missing'].includes(code)) {
          this.cleanupAudio();
          this.startNative();
          return;
        }
        this.fail(code);
      });
    }

    async startLocal() {
      if (!fetchImpl || !mediaDevices?.getUserMedia || !AudioContextClass) throw new Error('local-stt-unsupported');
      this.stream = await mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
      if (!this.active) { this.cleanupAudio(); return; }
      try { this.context = new AudioContextClass({ sampleRate: 16000 }); }
      catch { this.context = new AudioContextClass(); }
      await this.context.resume();
      if (!this.active) { this.cleanupAudio(); return; }
      this.source = this.context.createMediaStreamSource(this.stream);
      if (typeof this.context.createScriptProcessor !== 'function') throw new Error('local-stt-unsupported');
      this.processor = this.context.createScriptProcessor(4096, 1, 1);
      this.processor.onaudioprocess = (event) => {
        event.outputBuffer.getChannelData(0).fill(0);
        if (!this.active) return;
        const pcm = pcm16At16k(event.inputBuffer.getChannelData(0), this.context.sampleRate);
        if (!pcm.length) return;
        if (!this.sessionId) {
          this.frames.push(pcm);
          if (this.frames.length > 48) this.frames.shift();
        } else this.sendFrame(pcm);
      };
      this.source.connect(this.processor);
      this.processor.connect(this.context.destination);
      const result = await this.post({ op: 'start', language: this.lang.startsWith('en') ? 'en' : 'ru' });
      if (!this.active) { void this.post({ op: 'stop', sessionId: result.sessionId }).catch(() => {}); return; }
      this.sessionId = result.sessionId;
      if (this.context?.state === 'running' && typeof this.sessionId === 'string' && this.sessionId) {
        try { this.onstart?.(); } catch {}
      }
      for (const frame of this.frames.splice(0)) this.sendFrame(frame);
    }

    sendFrame(pcm) {
      if (!this.active || !this.sessionId) return;
      if (this.pendingFrames >= 64) { this.fail('local-stt-overloaded'); return; }
      this.pendingFrames += 1;
      const sessionId = this.sessionId;
      this.pending = this.pending.then(async () => {
        if (!this.active || this.sessionId !== sessionId) return;
        const result = await this.post({ op: 'chunk', sessionId, pcm: toBase64(pcm) });
        for (const event of result.events || []) {
          if (!this.active) break;
          if (event.type === 'partial' && event.text && this.interimResults) {
            const stamp = this.now();
            if (stamp - this.lastPartialAt < 250) continue;
            this.lastPartialAt = stamp;
            const transcript = String(event.text);
            const entry = Object.assign([{ transcript }], { isFinal: false });
            this.onresult?.({ resultIndex: 0, results: [entry] });
            continue;
          }
          if (event.type === 'final' && event.text) {
            const transcript = String(event.text);
            const entry = Object.assign([{ transcript }], { isFinal: true });
            this.onresult?.({ resultIndex: 0, results: [entry] });
            break;
          }
          if (event.type === 'error' || event.type === 'exit') this.fail(event.code || 'worker-exit');
        }
      }).catch((error) => { if (this.active) this.fail(String(error?.message || 'local-stt-failed')); })
        .finally(() => { this.pendingFrames -= 1; });
    }

    startNative() {
      if (!this.active) return;
      try {
        const native = new nativeRecognition();
        this.native = native;
        native.lang = this.lang;
        native.continuous = this.continuous;
        native.interimResults = this.interimResults;
        native.maxAlternatives = this.maxAlternatives;
        native.onstart = () => {
          if (this.active && this.native === native) try { this.onstart?.(); } catch {}
        };
        native.onresult = (event) => this.onresult?.(event);
        native.onerror = (event) => this.onerror?.(event);
        native.onend = () => this.onend?.();
        native.start();
      } catch { this.fail('recognition-start-failed'); }
    }

    fail(code) {
      this.onerror?.({ error: code });
      this.abort();
    }

    cleanupAudio() {
      if (this.processor) { this.processor.onaudioprocess = null; try { this.processor.disconnect(); } catch {} }
      if (this.source) { try { this.source.disconnect(); } catch {} }
      for (const track of this.stream?.getTracks?.() || []) track.stop();
      if (this.context) void this.context.close().catch(() => {});
      this.processor = null;
      this.source = null;
      this.stream = null;
      this.context = null;
      this.frames.length = 0;
    }

    abort() {
      if (!this.active) return;
      this.active = false;
      this.native?.abort?.();
      this.native = null;
      this.cleanupAudio();
      if (this.sessionId) void this.post({ op: 'stop', sessionId: this.sessionId }).catch(() => {});
      this.sessionId = null;
    }
  };
}
