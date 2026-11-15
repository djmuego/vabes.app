import { safeChildEnv } from '../../safe-child-env.mjs';
import { createNdjsonSplitter } from './ndjson-splitter.mjs';
import { runSpawnStream } from './spawn-stream.mjs';
import { absoluteCapMs, buildStreamingProviderArgs } from './streaming-args.mjs';
import { resolveProviderProfile } from './power-profiles.mjs';
import { errorEvent, finalEvent } from './events.mjs';

/**
 * @param {object} input
 * @param {string} input.provider
 * @param {(line: object, state: object, emit: Function) => void} input.parseLine
 * @param {(state: object, binding: object) => object} input.bindingFromState
 */
export async function runStreamingProvider(input) {
  const emit = (evt) => {
    try { input.onEvent?.(evt); } catch { /* */ }
  };
  const profile = resolveProviderProfile(input.settings, input.provider, input.power);
  const built = buildStreamingProviderArgs({
    provider: input.provider,
    mode: input.mode,
    mcpConfigPath: input.mcpConfigPath,
    profile,
    binding: input.binding || {},
    prompt: input.prompt,
  });
  const command = input.deps?.command || input.deps?.resolveCommand?.(input.provider)?.command || 'node';
  const commandArgs = input.deps?.commandArgs
    || input.deps?.resolveCommand?.(input.provider)?.args
    || built.args;

  const state = { text: '' };
  const splitter = createNdjsonSplitter((line) => {
    try {
      const row = JSON.parse(line);
      input.parseLine(row, state, emit);
    } catch { /* ignore unknown */ }
  });

  const runSpawn = input.deps?.runSpawnStream || runSpawnStream;
  const args = [...commandArgs];
  if (built.promptArgv && input.prompt) args.push(String(input.prompt));

  const spawnResult = await runSpawn({
    command,
    args,
    cwd: input.cwd,
    env: safeChildEnv(input.env),
    stdin: built.promptOnStdin ? String(input.prompt || '') : undefined,
    signal: input.signal,
    inactivityMs: input.inactivityMs ?? 90_000,
    absoluteMs: input.absoluteMs ?? absoluteCapMs(input.mode),
    spawnImpl: input.deps?.spawnImpl,
    killTree: input.deps?.killTree,
    onActivity: input.deps?.onActivity,
    onStdout: (chunk) => splitter.push(chunk),
    onStderr: () => { /* masked tail inside spawn */ },
  });

  splitter.flush();

  if (spawnResult.killed === 'inactivity' || spawnResult.killed === 'absolute') {
    emit(errorEvent('timeout', spawnResult.stderrTail || spawnResult.killed));
    return fail('timeout', spawnResult.stderrTail, input.binding);
  }
  if (spawnResult.killed === 'abort') {
    emit(errorEvent('cancelled', 'aborted'));
    return fail('cancelled', 'aborted', input.binding);
  }
  if (state.paidMode) {
    return fail('paid-mode', 'subscription required', input.binding);
  }

  let text = String(state.text || '').trim();
  if (input.deps?.lastMessage) text = String(input.deps.lastMessage).trim() || text;
  if (!text && spawnResult.exitCode !== 0) {
    emit(errorEvent('unknown', spawnResult.stderrTail || `exit-${spawnResult.exitCode}`));
    return fail('unknown', spawnResult.stderrTail, input.binding);
  }
  if (text) emit(finalEvent(text));

  const binding = input.bindingFromState(state, input.binding || {});
  return {
    ok: true,
    text,
    binding,
    usage: state.usage,
    class: undefined,
    retryAt: null,
    detail: '',
  };
}

function fail(klass, detail, binding) {
  return {
    ok: false,
    text: '',
    binding: binding || {},
    class: klass,
    retryAt: null,
    detail: String(detail || klass),
  };
}