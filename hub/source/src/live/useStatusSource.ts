/**
 * Data source for the preview. Opened from disk (file://) it shows the embedded snapshot and
 * makes no network calls at all. Served by the board (http/https, e.g. at /galaxy/) it tries a
 * same-origin GET /api/status once; if that returns status JSON it polls every 10 s, pausing
 * while the tab is hidden. It never calls any other endpoint (in particular never /api/control).
 */
import { useEffect, useState } from 'react';
import { looksLikeStatus } from '../adapter/statusAdapter';
import type { RawStatus } from '../adapter/types';

export const STATUS_URL = '/api/status';
export const POLL_MS = 10_000;
const TIMEOUT_MS = 8_000;

export type SourceState =
  | { mode: 'snapshot'; at: number | null }
  | { mode: 'live'; at: number }
  | { mode: 'lost'; at: number };

export interface StatusSource {
  data: RawStatus;
  source: SourceState;
}

export function canTryLive(protocol: string = window.location.protocol): boolean {
  return protocol === 'http:' || protocol === 'https:';
}

async function fetchStatus(signal: AbortSignal): Promise<RawStatus | null> {
  const response = await fetch(STATUS_URL, {
    method: 'GET',
    cache: 'no-store',
    credentials: 'same-origin',
    headers: { Accept: 'application/json' },
    signal,
  });
  if (!response.ok) return null;
  if (!(response.headers.get('content-type') ?? '').includes('json')) return null;
  const json: unknown = await response.json();
  return looksLikeStatus(json) ? json : null;
}

export function useStatusSource(snapshot: RawStatus): StatusSource {
  const [state, setState] = useState<StatusSource>(() => {
    const at = Date.parse(snapshot.capturedAt ?? '');
    return { data: snapshot, source: { mode: 'snapshot', at: Number.isFinite(at) ? at : null } };
  });

  useEffect(() => {
    if (!canTryLive()) return undefined;
    let phase: 'pending' | 'live' | 'gave-up' = 'pending';
    let disposed = false;
    let timer: number | undefined;
    let controller: AbortController | null = null;

    const clearTimer = () => {
      if (timer !== undefined) window.clearTimeout(timer);
      timer = undefined;
    };
    const schedule = () => {
      clearTimer();
      if (!disposed && phase === 'live' && !document.hidden) timer = window.setTimeout(poll, POLL_MS);
    };

    async function poll(): Promise<void> {
      timer = undefined;
      if (disposed || phase === 'gave-up' || document.hidden) return;
      controller?.abort();
      const own = new AbortController();
      controller = own;
      let timedOut = false;
      const timeout = window.setTimeout(() => {
        timedOut = true;
        own.abort();
      }, TIMEOUT_MS);
      let data: RawStatus | null = null;
      try {
        data = await fetchStatus(own.signal);
      } catch {
        data = null;
      } finally {
        window.clearTimeout(timeout);
      }
      // Aborted because the tab was hidden or a newer poll started: not a failure, just stop here.
      if (disposed || (own.signal.aborted && !timedOut)) return;
      if (data) {
        phase = 'live';
        const fresh = data;
        setState({ data: fresh, source: { mode: 'live', at: Date.now() } });
      } else if (phase === 'live') {
        setState((prev) => ({ data: prev.data, source: { mode: 'lost', at: prev.source.at ?? Date.now() } }));
      } else {
        phase = 'gave-up'; // not served by the board: stay on the embedded snapshot
        return;
      }
      schedule();
    }

    const onVisibility = () => {
      if (document.hidden) {
        clearTimer();
        controller?.abort();
      } else if (phase !== 'gave-up') {
        clearTimer();
        void poll();
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    void poll();
    return () => {
      disposed = true;
      clearTimer();
      controller?.abort();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return state;
}
