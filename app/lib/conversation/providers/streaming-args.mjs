import crypto from 'node:crypto';
import { buildArchitectChannelArgs, normalizeArchitectMode } from '../../architect-cli-mode.mjs';

const FORBIDDEN = Object.freeze([
  '--force', '--yolo', '--dangerously-skip-permissions',
  '--dangerously-bypass-approvals-and-sandbox', 'danger-full-access',
]);

/**
 * @param {string[]} args
 */
export function assertNoForbiddenFlags(args) {
  for (const part of args) {
    const s = String(part).toLowerCase();
    if (FORBIDDEN.includes(s)) throw new Error(`forbidden-flag:${part}`);
  }
}

/**
 * @param {{ provider: string, mode?: string, mcpConfigPath?: string, profile?: { model?: string, effort?: string }, binding?: object, prompt?: string }} input
 */
export function buildStreamingProviderArgs(input) {
  const provider = String(input.provider || 'claude').toLowerCase();
  const mode = normalizeArchitectMode(input.mode);
  const base = buildArchitectChannelArgs({
    channel: provider,
    mode,
    mcpConfigPath: input.mcpConfigPath,
  });
  const profile = input.profile || {};
  if (provider === 'claude') {
    const session = input.binding?.sessionId;
    const args = [
      '-p',
      '--output-format', 'stream-json',
      '--verbose',
      '--include-partial-messages',
      ...base.filter((a) => a !== '-p'),
      ...(session ? ['--resume', String(session)] : ['--session-id', crypto.randomUUID()]),
    ];
    assertNoForbiddenFlags(args);
    return { args, promptOnStdin: true };
  }
  if (provider === 'codex') {
    const effort = profile.effort || 'medium';
    const thread = input.binding?.threadId;
    const modeTail = mode === 'work'
      ? ['--approve-for-me']
      : ['--sandbox', 'read-only'];
    const args = thread
      ? ['exec', 'resume', String(thread), '-', ...modeTail]
      : ['exec', '--skip-git-repo-check', '--json', ...modeTail,
        '-c', `model_reasoning_effort="${effort}"`,
        '--output-last-message', '__VABES_LAST_MSG__'];
    assertNoForbiddenFlags(args);
    return { args, promptOnStdin: true, usesLastMessage: true };
  }
  if (provider === 'cursor') {
    const model = profile.model || 'composer-2.5';
    const chatId = input.binding?.chatId;
    const args = [
      '-p', '--trust',
      '--output-format', 'stream-json',
      '--stream-partial-output',
      '--model', model,
      ...base.filter((a) => !['-p', '--output-format', 'text', '--model', 'composer-2.5'].includes(a)),
      ...(chatId ? ['--resume', String(chatId)] : []),
    ];
    assertNoForbiddenFlags(args);
    return {
      args,
      promptOnStdin: false,
      promptArgv: true,
      createChatFirst: !chatId,
    };
  }
  return { args: [], promptOnStdin: true };
}

export function absoluteCapMs(mode) {
  return normalizeArchitectMode(mode) === 'work' ? 30 * 60_000 : 10 * 60_000;
}

/** Cursor first turn: separate `agent create-chat` argv (shell: false). */
export function buildCursorCreateChatArgs() {
  const args = ['create-chat'];
  assertNoForbiddenFlags(args);
  return { args, promptOnStdin: false, promptArgv: false };
}