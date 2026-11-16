/** Streaming assistant row and update throttle (AUD-08 scope 3). */

/**
 * @param {{ minIntervalMs?: number, now?: () => number }} opts
 */
export function createStreamUiThrottle(opts = {}) {
  const minInterval = Math.max(16, Number(opts.minIntervalMs ?? 100));
  const now = opts.now || (() => Date.now());
  let last = 0;
  let pending = null;
  let timer = null;
  return {
    schedule(fn) {
      const run = () => {
        timer = null;
        pending = null;
        last = now();
        fn();
      };
      const elapsed = now() - last;
      if (elapsed >= minInterval) {
        run();
        return;
      }
      pending = fn;
      if (timer) return;
      timer = setTimeout(run, minInterval - elapsed);
    },
    cancel() {
      if (timer) clearTimeout(timer);
      timer = null;
      pending = null;
    },
    flush() {
      if (timer) clearTimeout(timer);
      timer = null;
      const fn = pending;
      pending = null;
      if (fn) fn();
    },
  };
}

function tr(language, ru, en) {
  return language === 'en' ? en : ru;
}

/**
 * @param {(s: string) => string} esc
 * @param {'ru' | 'en'} language
 */
export function renderConvPendingAssistantRowHTML(esc, language, { phase, elapsedSec, previewText, jobId }) {
  const label = tr(language, 'Архитектор отвечает…', 'Architect is replying…');
  const phaseText = phase ? esc(String(phase)) : esc(tr(language, 'работа', 'running'));
  const elapsed = Number.isFinite(Number(elapsedSec)) ? Math.max(0, Math.floor(Number(elapsedSec))) : 0;
  const body = previewText ? String(previewText) : '';
  return `<div class="ppl-planning-msg-row ppl-planning-msg-row--assistant ppl-planning-msg-row--pending" data-conv-pending="1" data-conv-job-id="${esc(String(jobId || ''))}">
  <span class="ppl-planning-msg-avatar" aria-hidden="true"><span class="ppl-session-avatar" data-hero-id="01-vabes"></span></span>
  <div class="ppl-planning-msg ppl-planning-msg--assistant ppl-planning-msg--streaming">
    <span class="ppl-planning-msg-label">${esc(label)}</span>
    <p class="mut" data-conv-pending-phase>${phaseText} · ${elapsed}s</p>
    <div class="vabes-chat-msg-body" data-conv-pending-body>${body}</div>
  </div>
</div>`;
}