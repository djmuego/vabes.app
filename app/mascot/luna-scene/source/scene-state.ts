/** UI-only observations, independent of the renderer and the protected voice controller. */
export interface SceneTask {
  id: string;
  executor?: string;
  status: 'queued' | 'running' | 'awaiting_confirmation' | 'done' | 'failed' | 'cancelled';
  updatedAt: string;
}
export interface SceneInput {
  online: boolean; micOn: boolean; capturing: boolean; processing: boolean; privacy: boolean;
  inputLevel: number; outputLevel: number; tasks: readonly SceneTask[];
  visibleTaskIds?: readonly string[];
  speaking?: boolean; permission?: boolean; errorKey?: string;
}
export interface SceneEffect { key: string; taskId: string; kind: 'delegated' | 'result' | 'error'; executor: string }
export interface SceneLink { taskId: string; executor: string; status: SceneTask['status']; flow: boolean }
const executors = new Set(['codex', 'claude', 'hermes']);
const clamp = (level: number) => Number.isFinite(level) ? Math.max(0, Math.min(1, level)) : 0;
export function deriveScene(input: SceneInput) {
  // «Слушаю» — состояние, а не громкость: в тихой комнате уровень нулевой, но Луна слушает (B6, карта §21).
  const open = input.online && !input.privacy && input.micOn && input.capturing;
  return {
    online: input.online, micOn: input.micOn && !input.privacy, privacy: input.privacy, processing: input.online && !input.privacy && input.processing,
    mode: input.privacy ? 'C11' as const : null, caption: input.privacy ? 'Приват' : null,
    speaking: input.online && !input.privacy && input.speaking === true,
    listening: open,
    permission: input.online && input.permission === true, errorKey: input.errorKey,
    inputLevel: open ? clamp(input.inputLevel) : 0,
    outputLevel: input.online && !input.privacy ? clamp(input.outputLevel) : 0,
    links: input.tasks.filter(task => task.executor && executors.has(task.executor) && (task.status === 'running' || task.status === 'awaiting_confirmation' || input.visibleTaskIds?.includes(task.id))).map(task => ({
      taskId: task.id, executor: task.executor!, status: task.status, flow: input.online && task.status === 'running',
    } satisfies SceneLink)),
  };
}
export type SceneView = ReturnType<typeof deriveScene>;
/** Ref samples use the same privacy gate as snapshots; a late sample cannot restore waves. */
export function updateVoiceLevels(view: SceneView, levels: { inputLevel: number; outputLevel: number }, capturing: boolean) {
  view.inputLevel = view.online && !view.privacy && view.micOn && capturing ? clamp(levels.inputLevel) : 0;
  view.outputLevel = view.online && !view.privacy ? clamp(levels.outputLevel) : 0;
}
/** Snapshots never create effects. Ordered wire states may share a millisecond; SceneSignals deduplicates effects. */
export function observeTasks(known: ReadonlyMap<string, SceneTask>, incoming: readonly SceneTask[], snapshot: boolean, orderedEvent = false) {
  const tasks = new Map(known);
  const effects: SceneEffect[] = [];
  for (const task of incoming) {
    const previous = tasks.get(task.id);
    if (previous && (Date.parse(previous.updatedAt) > Date.parse(task.updatedAt) || previous.updatedAt === task.updatedAt && (!orderedEvent || previous.status === task.status && previous.executor === task.executor))) continue;
    tasks.set(task.id, task);
    if (snapshot || !task.executor || !executors.has(task.executor)) continue;
    const kind = task.status === 'failed' && previous?.status !== 'failed' ? 'error' : task.status === 'done' && previous && previous.status !== 'done' ? 'result'
      : task.status === 'running' && (!previous || previous.status === 'queued' || previous.executor !== task.executor) ? 'delegated' : null;
    if (kind) effects.push({ key: `${task.id}:${task.updatedAt}:${kind}`, taskId: task.id, executor: task.executor, kind });
  }
  return { tasks, effects };
}
export function frameDue(now: number, last: number, policy: { visible: boolean; low: boolean; reduced: boolean }) {
  return policy.visible && !policy.reduced && now - last >= 1000 / (policy.low ? 30 : 60) - .2;
}
