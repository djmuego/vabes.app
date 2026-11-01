import { expect, it } from 'vitest';
import type { Task } from '@luna/contracts';
import { CoreServer, Dispatcher, createSilentLogger } from '@luna/core';
import { CoreClient } from '../core/client';
import { SceneSignals } from './scene-signals';
import { deriveScene } from './scene-state';
import { PermissionController } from '../core/permissionController';

it.each(['codex', 'claude'])('maps %s task.list, updates and permission events across the core WebSocket', async executor => {
  const task: Task = { id: `wire-${executor}`, executor, kind: 'coding', title: 'Isolated event test', status: 'queued', createdAt: '2026-10-16T00:00:00Z', updatedAt: '2026-10-16T00:00:00Z', input: {}, log: [] };
  let listed = [task];
  const log = createSilentLogger(), token = 'isolated-vision-test-not-a-provider-key';
  const server = await CoreServer.start({ port: 0, token, allowedOrigins: [], log, dispatcher: new Dispatcher({ 'task.list': () => listed }, { ping: () => ({ ok: true, version: 'fixture', uptimeSec: 0 }) }, log) });
  const client = new CoreClient({ url: `ws://127.0.0.1:${server.port}/`, token: async () => token, requestTimeoutMs: 1000 });
  const signals = new SceneSignals(), effects: string[] = [];
  const stop = signals.start(client, batch => effects.push(...batch.map(effect => effect.kind)));
  const permission = new PermissionController(client), stopPermission = permission.start();
  const wait = async (predicate: () => boolean) => { const until = Date.now() + 2000; while (!predicate()) { if (Date.now() > until) throw new Error('wire event timed out'); await new Promise(resolve => setTimeout(resolve, 10)); } };
  try {
    client.connect(); await wait(() => client.getStatus() === 'online');
    signals.seed(await client.request<Task[]>('task.list', {}));
    expect(effects).toEqual([]);
    // The broker can publish adjacent states within the same millisecond.
    const publish = async (status: Task['status'], second: number) => { listed = [{ ...task, status, log: [{ at: `2026-10-16T00:00:0${second}Z`, text: status }] }]; server.broadcast('task.update', { ...listed[0] }); await wait(() => signals.tasks.get(task.id)?.status === status); };
    await publish('running', 1); expect(effects).toEqual(['delegated']);
    server.broadcast('permission.request', { id: 'wire-permission', taskId: task.id, action: 'git_push', detail: 'Isolated approval test', expiresAt: new Date(Date.now() + 60_000).toISOString() });
    await wait(() => permission.snapshot?.kind === 'pending');
    expect(permission.snapshot?.request.taskId).toBe(task.id);
    expect(permission.snapshot!.request.expiresAt - Date.now()).toBeGreaterThan(59_000);
    await publish('awaiting_confirmation', 2);
    const view = deriveScene({ online: true, privacy: false, micOn: false, capturing: false, inputLevel: 0, outputLevel: 0, processing: false, tasks: [...signals.tasks.values()] });
    expect(view.links[0]).toMatchObject({ taskId: task.id, status: 'awaiting_confirmation', flow: false });
    await publish('running', 3); await publish('done', 4);
    expect(effects).toEqual(['delegated', 'result']);
    signals.seed(await client.request<Task[]>('task.list', {}));
    server.broadcast('task.update', { ...listed[0] });
    await new Promise(resolve => setTimeout(resolve, 30));
    expect(effects).toEqual(['delegated', 'result']);
  } finally { stopPermission(); stop(); client.close(); await server.close(); }
});
