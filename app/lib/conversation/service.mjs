import crypto from 'node:crypto';
import { appendEvent, ensureConversationStore, readEvents } from './store.mjs';
import { isPersistedEventType } from './events.mjs';

/**
 * @param {{
 *   dispatchDir: string,
 *   execute?: (job: object, onEvent: (evt: object) => void) => Promise<void>,
 *   maxConcurrentConversations?: number,
 *   now?: () => number,
 *   wait?: (ms: number) => Promise<void>,
 * }} opts
 */
export function createConversationService(opts) {
  const execute = opts.execute || (async () => {});
  const maxConv = Math.max(1, Number(opts.maxConcurrentConversations || 3));
  const now = opts.now || (() => Date.now());
  const wait = opts.wait || ((ms) => new Promise((resolve) => { setTimeout(resolve, ms); }));

  /** @type {Map<string, { jobs: object[], running: boolean, current?: object }>} */
  const conversations = new Map();
  /** @type {Map<string, { conversationId: string, jobId: string, seq: number }>} */
  const clientIds = new Map();
  /** @type {Set<string>} */
  const activeConversation = new Set();
  /** @type {Map<string, Set<(evt: object) => void>>} */
  const subscribers = new Map();
  /** @type {Map<string, object>} */
  const jobs = new Map();

  function emit(conversationId, event) {
    for (const fn of subscribers.get(conversationId) || []) {
      try { fn(event); } catch { /* subscriber */ }
    }
  }

  async function persist(conversationId, type, payload) {
    if (!isPersistedEventType(type)) return null;
    const event = await appendEvent(
      {
        dispatchDir: opts.dispatchDir,
        conversationId,
        type,
        payload,
        now,
      },
      { freeBytes: typeof opts.getFreeBytes === 'function' ? opts.getFreeBytes() : undefined },
    );
    emit(conversationId, event);
    return event;
  }

  async function runJob(conversationId, job) {
    const state = conversations.get(conversationId);
    if (!state) return;
    state.running = true;
    state.current = job;
    job.state = 'running';
    activeConversation.add(conversationId);
    try {
      await persist(conversationId, 'job.started', { jobId: job.id, clientId: job.clientId });
      await execute(job, (live) => {
        if (live?.type && !isPersistedEventType(live.type)) emit(conversationId, live);
      });
      await persist(conversationId, 'job.finished', { jobId: job.id });
      job.state = 'finished';
    } catch (error) {
      const payload = { jobId: job.id, message: String(error?.message || error) };
      if (error?.class === 'limit') {
        Object.assign(payload, { class: 'limit', retryAt: error.retryAt, attempts: error.attempts });
      }
      await persist(conversationId, 'job.failed', payload);
      job.state = 'failed';
    } finally {
      state.running = false;
      state.current = undefined;
      activeConversation.delete(conversationId);
      void pump(conversationId);
    }
  }

  async function pump(conversationId) {
    const state = conversations.get(conversationId);
    if (!state || state.running) return;
    while (state.jobs.length > 0) {
      if (activeConversation.size >= maxConv && !activeConversation.has(conversationId)) {
        await wait(20);
        if (activeConversation.size >= maxConv) continue;
      }
      const job = state.jobs.shift();
      if (!job) break;
      await runJob(conversationId, job);
    }
  }

  function ensureConversation(conversationId) {
    let state = conversations.get(conversationId);
    if (!state) {
      state = { jobs: [], running: false };
      conversations.set(conversationId, state);
    }
    return state;
  }

  return {
    async send({ project, thread, conversationId, text, clientId, provider, mode, power }) {
      const id = String(conversationId || '');
      const cid = String(clientId || '');
      if (!id || !cid) throw new Error('bad-input');
      const prior = clientIds.get(cid);
      if (prior) return { jobId: prior.jobId, seq: prior.seq, duplicate: true };

      const msg = await persist(id, 'user.message', { text, project, thread, provider, mode, power });
      const jobId = crypto.randomUUID();
      const job = {
        id: jobId, clientId: cid, conversationId: id, text, project, thread, provider, mode, power, state: 'queued',
      };
      jobs.set(jobId, job);
      clientIds.set(cid, { conversationId: id, jobId, seq: msg.seq });
      const state = ensureConversation(id);
      state.jobs.push(job);
      void pump(id);
      return { jobId, seq: msg.seq };
    },

    async cancel(jobId) {
      const job = jobs.get(String(jobId || ''));
      if (!job) return { ok: false };
      const state = conversations.get(job.conversationId);
      if (state?.current?.id === job.id) {
        job.cancelled = true;
        return { ok: true, pending: true };
      }
      const idx = state?.jobs.findIndex((row) => row.id === job.id) ?? -1;
      if (idx >= 0) state.jobs.splice(idx, 1);
      job.state = 'cancelled';
      return { ok: true };
    },

    subscribe(conversationId, afterSeq, onEvent) {
      const id = String(conversationId || '');
      const set = subscribers.get(id) || new Set();
      set.add(onEvent);
      subscribers.set(id, set);
      void (async () => {
        const replay = await readEvents({
          dispatchDir: opts.dispatchDir,
          conversationId: id,
          afterSeq: Number(afterSeq || 0),
        });
        for (const event of replay) onEvent(event);
      })();
      return () => {
        set.delete(onEvent);
        if (set.size === 0) subscribers.delete(id);
      };
    },

    isBusy(conversationId) {
      const id = String(conversationId || '');
      const state = conversations.get(id);
      return Boolean(state?.running || (state?.jobs?.length > 0));
    },

    async markInterruptedJobs() {
      const lines = [];
      for (const job of jobs.values()) {
        if (job.state === 'running') {
          job.state = 'interrupted';
          lines.push(job);
          await ensureConversationStore({
            dispatchDir: opts.dispatchDir,
            conversationId: job.conversationId,
            metaSeed: {},
          });
          await persist(job.conversationId, 'job.interrupted', { jobId: job.id });
        }
      }
      return lines;
    },
  };
}