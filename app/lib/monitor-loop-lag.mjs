import { monitorEventLoopDelay, performance } from 'node:perf_hooks';

const SAMPLE_MS = 10_000;
const LOG_MIN_MS = 250;
const LOG_COOLDOWN_MS = 60_000;

/** Tracks event-loop delay; logs at most once per minute when max exceeds threshold. */
export function createMonitorLoopLag({ log = () => {}, now = () => Date.now() } = {}) {
  const histogram = monitorEventLoopDelay({ resolution: 20 });
  histogram.enable();
  let lastLogAt = 0;
  let snapshot = { maxMs: 0, p99Ms: 0, at: null };

  const tick = () => {
    const maxMs = Math.round(histogram.max / 1e6);
    const p99Ms = Math.round(histogram.percentile(99) / 1e6);
    snapshot = { maxMs, p99Ms, at: new Date(now()).toISOString() };
    if (maxMs >= LOG_MIN_MS && now() - lastLogAt >= LOG_COOLDOWN_MS) {
      lastLogAt = now();
      log(`loop-lag max=${maxMs} p99=${p99Ms}`);
    }
    histogram.reset();
  };

  const timer = setInterval(tick, SAMPLE_MS);
  timer.unref?.();

  return {
    snapshot: () => ({ ...snapshot }),
    dispose() {
      clearInterval(timer);
      histogram.disable();
    },
  };
}