/* Conversation service v2 page wiring (AUD-08 part 2). Behind chat.serviceV2 only. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.VabesChatsConvPage = Object.freeze(api);
})(typeof globalThis !== 'undefined' ? globalThis : null, () => {
  const CONV_ID_PREFIX = 'vabes.conv.id.v1.';
  const CONV_LAST_SEQ_PREFIX = 'vabes.conv.lastSeq.v1.';
  /** @type {import('./chats-conv-client.js').createChatsConvClient extends Function ? ReturnType<import('./chats-conv-client.js').createChatsConvClient> : any} */
  let client = null;
  let unsub = null;
  let streamThrottle = null;
  let pendingUi = null;
  const transcripts = new Map();

  function getOrCreateConversationId(storage, scope) {
    const key = CONV_ID_PREFIX + String(scope || '');
    const existing = storage.getItem(key);
    if (existing && /^[0-9a-f-]{36}$/i.test(existing)) return existing;
    const id = root.crypto?.randomUUID?.() || `00000000-0000-4000-8000-${Math.random().toString(16).slice(2, 14).padEnd(12, '0')}`;
    storage.setItem(key, id);
    return id;
  }

  function ensureClient(deps) {
    const factory = root.VabesChatsConvClient?.createChatsConvClient;
    if (!factory) throw new Error('conv-client-missing');
    if (!client) {
      client = factory({
        origin: deps.origin || root.location?.origin || 'http://127.0.0.1:7090',
        getToken: () => String(deps.getToken?.() || ''),
        fetch: deps.fetch || root.fetch?.bind(root),
      });
      streamThrottle = root.VabesChatsHub?.createStreamUiThrottle?.({ minIntervalMs: 100 }) || {
        schedule: (fn) => fn(),
        cancel: () => {},
        flush: () => {},
      };
    }
    return client;
  }

  function transcriptKey(project, thread) {
    return `${project}::${thread}`;
  }

  function getThreadRoot() {
    return root.document?.querySelector?.('[data-planning-thread]');
  }

  function getScrollHost() {
    return root.document?.querySelector?.('.ppl-planning-thread-scroll') || getThreadRoot();
  }

  function renderMarkdown(text) {
    const fn = root.VabesChatMarkdown?.renderChatMarkdown;
    return typeof fn === 'function' ? fn(text) : String(text || '');
  }

  function appendMessageRow(deps, message, ctx) {
    const hub = root.VabesChatsHub;
    const render = hub?.renderChatsMessageBlockHTML;
    if (!render) return false;
    const host = getThreadRoot();
    if (!host) return false;
    const html = render(deps.esc, deps.language === 'en' ? 'en' : 'ru', message, host.childElementCount, {
      companion: ctx.companion,
      projectKey: ctx.projectKey,
      chatsVsc: true,
      threadHeroId: ctx.threadHeroId,
      activeChannels: ctx.activeChannels || [],
      renderMarkdown,
    });
    const stick = hub.shouldStickToBottom?.(getScrollHost()) ?? true;
    host.insertAdjacentHTML('beforeend', html);
    if (stick) deps.scrollToEnd?.();
    return true;
  }

  function upsertPendingRow(deps, state) {
    const hub = root.VabesChatsHub;
    const render = hub?.renderConvPendingAssistantRowHTML;
    const host = getThreadRoot();
    if (!render || !host) return;
    let row = host.querySelector('[data-conv-pending]');
    const html = render(deps.esc, deps.language === 'en' ? 'en' : 'ru', state);
    if (!row) {
      host.insertAdjacentHTML('beforeend', html);
      row = host.querySelector('[data-conv-pending]');
    } else {
      const template = root.document.createElement('template');
      template.innerHTML = html;
      const next = template.content.querySelector('[data-conv-pending]');
      if (next) row.replaceWith(next);
    }
    pendingUi = row;
  }

  function clearPendingRow() {
    pendingUi?.remove?.();
    pendingUi = null;
  }

  function upsertFailureRow(deps, payload) {
    const hub = root.VabesChatsHub;
    const render = hub?.renderConvFailureRowHTML;
    const host = getThreadRoot();
    if (!render || !host) return;
    clearPendingRow();
    host.insertAdjacentHTML(
      'beforeend',
      render(deps.esc, deps.language === 'en' ? 'en' : 'ru', {
        cause: payload.message || payload.error,
        retryAt: payload.retryAt,
        jobId: payload.jobId,
        conversationId: payload.conversationId,
      }),
    );
  }

  async function ensureLegacyImport(deps, project, thread, conversationId) {
    const res = await deps.fetch?.(`${deps.origin || root.location?.origin || ''}/api/conv/meta`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-vabes-page-token': String(deps.getToken?.() || ''),
      },
      body: JSON.stringify({ project, thread, conversationId, importLegacy: true }),
    });
    if (res && !res.ok) throw new Error('import-failed');
  }

  async function loadHistoryPage(deps, project, thread, conversationId, beforeSeq) {
    const json = await ensureClient(deps).history({ project, conversationId, before: beforeSeq, limit: 50 });
    const events = Array.isArray(json.events) ? json.events : [];
    return events
      .filter((evt) => evt?.type === 'user.message' || evt?.type === 'assistant.message')
      .map((evt) => ({
        id: String(evt.id || evt.seq || ''),
        role: evt.type === 'user.message' ? 'user' : 'assistant',
        text: String(evt.payload?.text || evt.text || ''),
        at: Number(evt.at) || Date.now(),
        seq: Number(evt.seq) || 0,
      }));
  }

  function wireStoreSidebar(deps) {
    const store = client?.store;
    if (!store?.subscribeStore) return;
    store.subscribeStore((conversationId, view) => {
      deps.syncSidebarBusy?.(conversationId, view);
    });
  }

  function handleConvEvent(deps, ctx, evt) {
    const type = String(evt?.type || '');
    if (type === 'assistant.delta' || type === 'assistant.message') {
      if (type === 'assistant.delta') {
        try { deps.onAssistantDelta?.(String(evt.text || evt.payload?.text || ''), ctx); } catch { /* ignore */ }
      }
      streamThrottle.schedule(() => {
        const text = String(evt.text || evt.payload?.text || '');
        upsertPendingRow(deps, { phase: evt.phase || 'streaming', elapsedSec: evt.elapsedSec, previewText: renderMarkdown(text), jobId: evt.jobId });
      });
      return;
    }
    if (type === 'job.finished') {
      clearPendingRow();
      const text = String(evt.text || evt.payload?.text || evt.reply || '').trim();
      if (text) {
        appendMessageRow(deps, { id: evt.messageId || `a-${evt.seq}`, role: 'assistant', text, at: Date.now() }, ctx);
        deps.onAssistantFinal?.(text, ctx);
      }
      return;
    }
    if (type === 'job.failed' || type === 'job.interrupted') {
      upsertFailureRow(deps, { ...evt, conversationId: ctx.conversationId });
    }
  }

  function subscribeConv(deps, ctx) {
    unsub?.();
    unsub = ensureClient(deps).subscribe({
      project: ctx.projectKey,
      conversationId: ctx.conversationId,
      activeConversationId: ctx.conversationId,
      after: Number(ctx.lastSeq) || 0,
      onEvent: (evt) => handleConvEvent(deps, ctx, evt),
    });
    wireStoreSidebar(deps);
  }

  return {
    async ensureThreadBooted(deps) {
      const project = deps.projectKey;
      const thread = deps.threadId;
      const scope = deps.historyScope || `${project}|${thread}`;
      const conversationId = getOrCreateConversationId(deps.storage || root.localStorage, scope);
      const key = transcriptKey(project, thread);
      let state = transcripts.get(key);
      if (!state) {
        state = { messages: [], imported: false, lastSeq: 0, conversationId, scope };
        transcripts.set(key, state);
      }
      state.conversationId = conversationId;
      if (!state.imported) {
        await ensureLegacyImport(deps, project, thread, conversationId);
        state.imported = true;
        const rows = await loadHistoryPage(deps, project, thread, conversationId, Number.MAX_SAFE_INTEGER);
        state.messages = rows;
        state.lastSeq = Number(rows.at(-1)?.seq) || 0;
      }
      subscribeConv(deps, {
        projectKey: project,
        threadId: thread,
        conversationId,
        lastSeq: state.lastSeq,
        companion: deps.companion,
        threadHeroId: deps.threadHeroId,
        activeChannels: deps.activeChannels,
      });
      return state;
    },

    refreshIncrementalTranscript(deps, ctx) {
      const host = getThreadRoot();
      if (!host) return false;
      const hub = root.VabesChatsHub;
      const win = hub?.tailMessageWindow?.(ctx.messages || [], hub.CHATS_CONV_VISIBLE_LIMIT || 50) || { visible: ctx.messages || [] };
      const render = hub?.renderChatsMessageBlockHTML;
      if (!render) return false;
      const chunks = win.visible.map((m, index) =>
        render(deps.esc, deps.language === 'en' ? 'en' : 'ru', m, index, {
          companion: ctx.companion,
          projectKey: ctx.projectKey,
          chatsVsc: true,
          threadHeroId: ctx.threadHeroId,
          activeChannels: ctx.activeChannels || [],
          renderMarkdown,
        }),
      );
      host.innerHTML = chunks.join('') || host.innerHTML;
      return true;
    },

    async submitMessage(deps) {
      const outbound = String(deps.outbound || '').trim();
      if (!outbound) return { ok: false, error: 'empty' };
      const project = deps.projectKey;
      const thread = deps.threadId;
      const scope = deps.historyScope;
      const conversationId = getOrCreateConversationId(deps.storage || root.localStorage, scope);
      const clientId = `ui-${Date.now()}`;
      ensureClient(deps);
      try {
        await ensureClient(deps).send({
          project,
          thread,
          conversationId,
          text: outbound,
          clientId,
          provider: deps.provider,
          mode: deps.mode,
          power: deps.power,
        });
        deps.onUserAccepted?.(outbound, deps);
        appendMessageRow(
          deps,
          { id: clientId, role: 'user', text: deps.display || outbound, at: Date.now() },
          {
            companion: deps.companion,
            projectKey: project,
            threadHeroId: deps.threadHeroId,
            activeChannels: deps.activeChannels,
          },
        );
        return { ok: true };
      } catch (error) {
        return { ok: false, error: String(error?.message || error) };
      }
    },

    detach() {
      unsub?.();
      unsub = null;
      streamThrottle?.cancel?.();
      clearPendingRow();
    },
  };
});