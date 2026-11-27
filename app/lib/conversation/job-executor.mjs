import { maskChatSecrets } from '../chat-sessions.mjs';
import { runMcpPrimaryWithFailover } from '../vabes-connector-executor.mjs';
import { appendEvent, readEvents } from './store.mjs';

async function recentConversationEvents(dispatchDir, conversationId, limit) {
  const all = await readEvents({ dispatchDir, conversationId, limit: 10_000 });
  const lastSeq = all.length ? Number(all[all.length - 1].seq) : 0;
  const afterSeq = Math.max(0, lastSeq - limit);
  return readEvents({ dispatchDir, conversationId, afterSeq, limit });
}
import { formatMcpUntrustedPromptBlock, injectMcpUntrustedBlock } from './mcp-untrusted-prompt.mjs';
import { createStreamingProviderExecutor } from './streaming-executor.mjs';

export function fakeConversationExecutor(input = {}) {
  const text = String(input.text || '');
  return {
    ok: true,
    reply: maskChatSecrets(`fake:${text}`),
    source: 'fake',
  };
}

function pickExecutor(deps) {
  if (typeof deps.executor === 'function') return deps.executor;
  if (deps.streamingProviders === true) {
    return createStreamingProviderExecutor(deps);
  }
  if (process.env.VABES_CHAT_FAKE === '1' || process.env.NODE_TEST_CONTEXT) {
    return fakeConversationExecutor;
  }
  return (input) =>
    runMcpPrimaryWithFailover(input, { mcpHost: deps.mcpHost ?? null }).then((run) => ({
      ok: Boolean(run?.ok),
      reply: maskChatSecrets(String(run?.reply || run?.message || '')),
      source: run?.source || 'connector',
      class: run?.class,
      retryAt: run?.retryAt,
      attempts: run?.attempts,
    }));
}

/**
 * @param {{ dispatchDir: string, mcpHost?: object, executor?: Function, recentLimit?: number }} deps
 */
export function createConversationJobExecutor(deps) {
  const executor = pickExecutor(deps);
  const limit = Math.max(4, Number(deps.recentLimit || 12));
  return async function runConversationJob(job, onLive) {
    const history = [];
    let recentEvents = [];
    if (typeof deps.loadHistory === 'function') {
      recentEvents = await deps.loadHistory(job, limit);
    } else if (deps.dispatchDir && job.conversationId) {
      recentEvents = await recentConversationEvents(deps.dispatchDir, job.conversationId, limit);
    }
    for (const evt of recentEvents) {
      if (evt?.type === 'mcp.message') continue;
      history.push(evt);
    }
    const mcpBlock = formatMcpUntrustedPromptBlock(recentEvents);
    const prompt = injectMcpUntrustedBlock(job.text, mcpBlock);
    let run;
    try {
      run = await executor({
        text: prompt,
        project: job.project,
        thread: job.thread,
        conversationId: job.conversationId,
        provider: job.provider,
        mode: job.mode,
        power: job.power,
        history,
        onDelta: (chunk) => {
          if (typeof onLive === 'function') onLive({ type: 'assistant.delta', text: String(chunk || '') });
        },
      });
    } catch (error) {
      const err = new Error(String(error?.message || error));
      if (error?.class) err.class = error.class;
      if (error?.retryAt) err.retryAt = error.retryAt;
      if (error?.attempts) err.attempts = error.attempts;
      throw err;
    }
    if (!run?.ok) {
      const err = new Error(run?.message || 'executor-failed');
      if (run?.class === 'limit') {
        err.class = 'limit';
        err.retryAt = run.retryAt;
        err.attempts = run.attempts;
      }
      throw err;
    }
    await appendEvent({
      dispatchDir: deps.dispatchDir,
      conversationId: job.conversationId,
      type: 'assistant.message',
      payload: { text: run.reply, source: run.source },
    });
  };
}