import { describe, expect, it } from 'vitest';
import { deriveScene, updateVoiceLevels, observeTasks, frameDue, type SceneInput, type SceneTask } from './scene-state';

const running: SceneTask = { id: 'a', executor: 'codex', status: 'running', updatedAt: '2026-10-15T10:00:00Z' };
const input: SceneInput = { online: true, micOn: true, capturing: true, inputLevel: .6, outputLevel: .4, processing: false, privacy: false, tasks: [running] };

describe('independent voice and work signals', () => {
  it('does not allocate a connection for every historical or queued task', () => {
    const history = Array.from({ length: 1000 }, (_, id) => ({ ...running, id: String(id), status: 'done' as const }));
    expect(deriveScene({ ...input, tasks: [...history, { ...running, status: 'queued' }] }).links).toHaveLength(0);
    expect(deriveScene({ ...input, tasks: history, visibleTaskIds: ['2'] }).links.map(link => link.taskId)).toEqual(['2']);
  });
  it('renders privacy as C11 with no capture, playback waves or processing even with stale voice samples', () => {
    const view = deriveScene({ ...input, privacy: true, processing: true });
    expect(view.mode).toBe('C11');
    expect(view.caption).toBe('Приват');
    expect(view.micOn).toBe(false);
    expect(view.inputLevel).toBe(0);
    expect(view.outputLevel).toBe(0);
    expect(view.processing).toBe(false);
    expect(view.links[0].flow).toBe(true);
    updateVoiceLevels(view, { inputLevel: 1, outputLevel: 1 }, true);
    expect([view.inputLevel, view.outputLevel]).toEqual([0, 0]);
  });
  it('blocks input when power is off without erasing playback or background work', () => {
    const view = deriveScene({ ...input, micOn: false });
    expect(view.inputLevel).toBe(0);
    expect(view.outputLevel).toBe(.4);
    expect(view.links[0].flow).toBe(true);
  });
  it('requires actual capture and does not invent speech for processing', () => {
    expect(deriveScene({ ...input, capturing: false, outputLevel: 0, processing: true }).inputLevel).toBe(0);
  });
  it('stops only the waiting task, preserving a second task on the same executor', () => {
    const view = deriveScene({ ...input, tasks: [{ ...running, status: 'awaiting_confirmation' }, { ...running, id: 'b' }] });
    expect(view.links.map(link => [link.taskId, link.flow])).toEqual([['a', false], ['b', true]]);
  });
  it('does not animate stale/offline operations or an unregistered executor', () => {
    expect(deriveScene({ ...input, online: false }).links[0].flow).toBe(false);
    expect(deriveScene({ ...input, tasks: [{ ...running, executor: 'antigravity' }] }).links).toEqual([]);
  });
});

describe('observed transitions', () => {
  it('does not replay historical completion, duplicate completion or stale running', () => {
    const done = { ...running, status: 'done' as const, updatedAt: '2026-10-15T10:01:00Z' };
    const historical = observeTasks(new Map(), [done], true);
    expect(historical.effects).toEqual([]);
    const first = observeTasks(new Map(), [running], true);
    const completed = observeTasks(first.tasks, [done], false);
    expect(completed.effects.map(effect => effect.kind)).toEqual(['result']);
    expect(observeTasks(completed.tasks, [done, running], false).effects).toEqual([]);
    expect(observeTasks(completed.tasks, [running], false).tasks.get('a')?.status).toBe('done');
  });
  it('emits delegation only for a newly observed assigned running task', () => {
    expect(observeTasks(new Map(), [running], false).effects[0].kind).toBe('delegated');
    expect(observeTasks(new Map(), [{ ...running, executor: undefined }], false).effects).toEqual([]);
    const unassigned = new Map([[running.id, { ...running, executor: undefined }]]);
    expect(observeTasks(unassigned, [running], false, true).effects[0].kind).toBe('delegated');
  });
});

it('renders no background frames, limits low mode and keeps reduced motion static', () => {
  expect(frameDue(1000, 0, { visible: false, low: false, reduced: false })).toBe(false);
  expect(frameDue(20, 0, { visible: true, low: true, reduced: false })).toBe(false);
  expect(frameDue(34, 0, { visible: true, low: true, reduced: false })).toBe(true);
  expect(frameDue(1000, 0, { visible: true, low: false, reduced: true })).toBe(false);
});
