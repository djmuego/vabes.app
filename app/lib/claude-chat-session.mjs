/** Durable binding between a Vabes chat and one Claude Code CLI session. */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PROJECT = /^[a-z0-9_-]{1,64}$/i;
const THREAD = /^(architect|project-architect|lane-\d{1,4}|task-[a-z0-9][a-z0-9._-]{0,47}|agent-[a-z0-9][a-z0-9-]{3,64})$/i;

export function isClaudeChatIdentity(input) {
  return PROJECT.test(String(input?.project || '')) && THREAD.test(String(input?.thread || ''))
    && UUID.test(String(input?.chatId || ''));
}

export function createClaudeChatSessionBridge(root, io = fs) {
  const base = path.resolve(String(root || ''), 'claude-chat-sessions');
  const busy = new Set();

  function location(input) {
    const key = `${input.project}|${input.thread}|${input.chatId}`.toLowerCase();
    const hash = crypto.createHash('sha256').update(key).digest('hex');
    return { key, file: path.join(base, `${hash}.json`) };
  }

  function read(file) {
    try {
      const parsed = JSON.parse(io.readFileSync(file, 'utf8'));
      if (parsed?.v === 1 && UUID.test(String(parsed.sessionId || ''))) return parsed;
      return { corrupt: true };
    } catch (error) {
      if (error?.code === 'ENOENT') return null;
      return { corrupt: true };
    }
  }

  function write(file, binding) {
    io.mkdirSync(base, { recursive: true });
    const temp = `${file}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    try {
      io.writeFileSync(temp, JSON.stringify(binding), { encoding: 'utf8', mode: 0o600 });
      io.renameSync(temp, file);
    } finally {
      try { io.unlinkSync(temp); } catch {}
    }
  }

  return {
    async run(identity, input, invoke) {
      if (!isClaudeChatIdentity(identity)) {
        return { ok: false, source: 'claude', message: 'Некорректная привязка чата Claude Code.' };
      }
      const { key, file } = location(identity);
      if (busy.has(key)) {
        return { ok: false, source: 'claude', message: 'Claude Code уже отвечает в этом чате. Дождись ответа.' };
      }
      busy.add(key);
      try {
        const previous = read(file);
        if (previous?.corrupt) {
          return { ok: false, source: 'claude', message: 'Привязка сессии Claude Code повреждена. Открой новый чат.' };
        }
        const run = await invoke({
          ...input,
          claudeBound: true,
          claudeSessionId: previous?.sessionId || null,
          history: previous ? [] : input.history,
        });
        if (!run?.ok) return run;
        if (!UUID.test(String(run.sessionId || ''))) {
          return { ok: false, source: 'claude', message: 'Claude Code ответил без номера сессии. Привязка не сохранена; повтори запрос в новом чате.' };
        }
        if (previous && run.sessionId !== previous.sessionId) {
          return { ok: false, source: 'claude', message: 'Claude Code сменил сессию при возобновлении. Привязка сохранена без изменений.' };
        }
        if (!previous) {
          write(file, {
            v: 1,
            project: identity.project,
            thread: identity.thread,
            chatId: identity.chatId,
            sessionId: run.sessionId,
            createdAt: new Date().toISOString(),
          });
        }
        return { ...run, claudeSessionBound: true };
      } catch {
        return { ok: false, source: 'claude', message: 'Не удалось сохранить сессию Claude Code. Повтори запрос после проверки журнала.' };
      } finally {
        busy.delete(key);
      }
    },
  };
}
