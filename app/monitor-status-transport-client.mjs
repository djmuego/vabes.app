import { diffSectionVersions } from './lib/monitor-status-transport-page.mjs';

/** Browser status transport: SSE version notices with 5 s polling fallback. */
export function startBoardStatusTransport({ onApply, onError, pollMs = 5000 }) {
  let versions = null;
  let es = null;
  let poll = null;
  let inFlight = false;

  async function fetchFull() {
    const r = await fetch('/api/status', { cache: 'no-store' });
    if (!r.ok) throw new Error(`status ${r.status}`);
    return r.json();
  }

  async function fetchSections(names) {
    const q = names.map(encodeURIComponent).join(',');
    const r = await fetch(`/api/status?sections=${q}`, { cache: 'no-store' });
    if (!r.ok) throw new Error(`status ${r.status}`);
    return r.json();
  }

  async function applyFull(state) {
    versions = state.versions || null;
    await onApply(state, null);
  }

  async function applyVersions(nextVersions) {
    if (!nextVersions) return;
    const changed = diffSectionVersions(versions, nextVersions);
    versions = { ...nextVersions };
    if (!changed.length) return;
    const patch = await fetchSections(changed);
    await onApply(patch, changed);
  }

  async function pollTick() {
    if (inFlight) return;
    inFlight = true;
    try {
      await applyFull(await fetchFull());
    } catch (e) {
      onError(e);
    } finally {
      inFlight = false;
    }
  }

  function startPoll() {
    if (poll) return;
    void pollTick();
    poll = setInterval(pollTick, pollMs);
  }

  function startStream() {
    if (typeof EventSource === 'undefined') return startPoll();
    try {
      es = new EventSource('/api/status/events');
      es.onmessage = (ev) => {
        try {
          const data = JSON.parse(ev.data);
          if (data.versions) void applyVersions(data.versions);
        } catch {}
      };
      es.onerror = () => {
        es?.close();
        es = null;
        startPoll();
      };
      void fetchFull().then(applyFull).catch(onError);
    } catch {
      startPoll();
    }
  }

  startStream();
  return () => {
    es?.close();
    if (poll) clearInterval(poll);
  };
}