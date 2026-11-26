import { isAbsolute } from 'node:path';
import { createInterface } from 'node:readline';

const timeouts = { setupMs: 5_000, turnMs: 60_000, cancelMs: 3_000 };

/** A standalone ACP v1 client for one chat and one trusted workspace binding. */
export async function openArchitectAcpPilot({ input, output, binding, deadlines = timeouts }) {
  const { chatId, projectKey, cwd } = binding;
  if (!chatId || !projectKey || typeof cwd !== 'string' || !isAbsolute(cwd)) {
    throw new Error('Invalid Vabes chat binding');
  }

  const pending = new Map();
  const lines = createInterface({ input, crlfDelay: Infinity });
  let requestId = 0;
  let connectionError;
  let sessionId;
  let turn;

  function close(error = new Error('ACP session closed')) {
    if (connectionError) return;
    connectionError = error;
    for (const entry of pending.values()) {
      clearTimeout(entry.timer);
      entry.reject(error);
    }
    pending.clear();
    lines.close();
  }

  function send(message) {
    if (connectionError) return;
    try {
      output.write(JSON.stringify({ jsonrpc: '2.0', ...message }) + '\n');
    } catch (error) {
      close(error);
    }
  }

  function request(method, params, timeout) {
    if (connectionError) return Promise.reject(connectionError);
    const id = ++requestId;
    const { promise, resolve, reject } = Promise.withResolvers();
    const timer = setTimeout(() => close(new Error(`ACP response timed out: ${method}`)), timeout);
    pending.set(id, { resolve, reject, timer });
    send({ id, method, params });
    return promise;
  }

  lines.on('close', () => close(new Error('ACP peer disconnected')));
  lines.on('error', close);
  output.on('error', close);
  lines.on('line', (line) => {
    if (connectionError) return;
    let message;
    try {
      message = JSON.parse(line);
    } catch {
      close(new Error('ACP peer sent invalid JSON'));
      return;
    }
    if (message?.jsonrpc !== '2.0') {
      close(new Error('ACP peer sent an invalid message'));
      return;
    }
    if (message.method) {
      if (message.id != null) {
        // This pilot exports no filesystem, terminal or user approval operations.
        if (message.method === 'session/request_permission') {
          send({ id: message.id, result: { outcome: { outcome: 'cancelled' } } });
        } else {
          send({ id: message.id, error: { code: -32601, message: 'Unsupported client operation' } });
        }
        return;
      }
      if (message.method !== 'session/update' || message.params?.sessionId !== sessionId || !turn || turn.cancelled) {
        return;
      }
      try {
        turn.onUpdate(message.params.update);
      } catch (error) {
        close(error);
      }
      return;
    }
    const entry = pending.get(message.id);
    if (!entry) return;
    pending.delete(message.id);
    clearTimeout(entry.timer);
    if (message.error) {
      const error = new Error('ACP peer rejected the request');
      error.code = message.error.code;
      entry.reject(error);
    } else {
      entry.resolve(message.result);
    }
  });

  try {
    const initialized = await request('initialize', { protocolVersion: 1, clientCapabilities: {} }, deadlines.setupMs);
    if (initialized?.protocolVersion !== 1) throw new Error('ACP v1 is unavailable');
    const session = await request('session/new', { cwd, mcpServers: [] }, deadlines.setupMs);
    if (typeof session?.sessionId !== 'string' || !session.sessionId) throw new Error('ACP session was not created');
    sessionId = session.sessionId;
  } catch (error) {
    close(error);
    throw error;
  }

  function assertBinding(identity) {
    if (identity?.chatId !== chatId || identity.projectKey !== projectKey || identity.cwd !== cwd) {
      throw new Error('ACP session belongs to another chat or project');
    }
  }

  return {
    async prompt(identity, text, onUpdate = () => {}) {
      assertBinding(identity);
      if (connectionError) throw connectionError;
      if (turn) throw new Error('Wait for the current ACP turn to finish');
      if (typeof text !== 'string' || !text.trim()) throw new Error('ACP prompt is empty');
      const current = { onUpdate, cancelled: false, settled: Promise.withResolvers() };
      turn = current;
      void (async () => {
        try {
          const result = await request('session/prompt', { sessionId, prompt: [{ type: 'text', text }] }, deadlines.turnMs);
          current.settled.resolve({ stopReason: current.cancelled ? 'cancelled' : result?.stopReason });
        } catch (error) {
          if (error.code === -32800 && current.cancelled) current.settled.resolve({ stopReason: 'cancelled' });
          else current.settled.reject(error);
        } finally {
          clearTimeout(current.cancelTimer);
          turn = undefined;
        }
      })();
      return current.settled.promise;
    },
    async cancel(identity) {
      assertBinding(identity);
      const current = turn;
      if (!current) return false;
      if (!current.cancelled) {
        current.cancelled = true;
        current.cancelTimer = setTimeout(() => close(new Error('ACP cancellation was not acknowledged')), deadlines.cancelMs);
        send({ method: 'session/cancel', params: { sessionId } });
      }
      await current.settled.promise;
      return true;
    },
    close: () => close(),
  };
}
