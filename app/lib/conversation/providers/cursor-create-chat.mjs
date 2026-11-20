import { safeChildEnv } from '../../safe-child-env.mjs';
import { runSpawnStream } from './spawn-stream.mjs';
import { buildCursorCreateChatArgs } from './streaming-args.mjs';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * @param {string} text
 * @returns {string|null}
 */
export function parseCursorCreateChatId(text) {
  const trimmed = String(text || '').trim();
  if (!trimmed) return null;
  try {
    const parsed = JSON.parse(trimmed);
    const id = parsed.chat_id || parsed.chatId || parsed.id;
    if (id && String(id).trim()) return String(id).trim();
  } catch { /* plain text */ }
  const match = trimmed.match(UUID);
  if (match) return match[0];
  const line = trimmed.split(/\r?\n/).map((row) => row.trim()).find(Boolean);
  return line && line.length <= 128 ? line : null;
}

/**
 * @param {object} input
 * @returns {Promise<{ chatId: string }|null>}
 */
export async function runCursorCreateChat(input) {
  const built = buildCursorCreateChatArgs();
  const command = input.deps?.command || input.deps?.resolveCommand?.('cursor')?.command || 'node';
  const runSpawn = input.deps?.runCreateChatStream || input.deps?.runSpawnStream || runSpawnStream;
  let stdout = '';
  const spawnResult = await runSpawn({
    command,
    args: built.args,
    cwd: input.cwd,
    env: safeChildEnv(input.env),
    signal: input.signal,
    inactivityMs: input.createChatInactivityMs ?? 30_000,
    absoluteMs: input.createChatAbsoluteMs ?? 60_000,
    spawnImpl: input.deps?.spawnImpl,
    killTree: input.deps?.killTree,
    onStdout: (chunk) => { stdout += chunk; },
  });
  if (spawnResult.exitCode !== 0 && spawnResult.killed) return null;
  const chatId = parseCursorCreateChatId(stdout);
  return chatId ? { chatId } : null;
}