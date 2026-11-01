import type { CoreClient } from '../core/client';
import { toTask } from '../core/taskController';
import { observeTasks, type SceneEffect, type SceneTask } from './scene-state';

/** Snapshots reconcile state; only actual wire events produce an impulse. No connection owner. */
export class SceneSignals {
  private known = new Map<string, SceneTask>();
  private emitted = new Set<string>();
  get tasks(): ReadonlyMap<string, SceneTask> { return this.known; }
  seed(tasks: readonly SceneTask[]) { this.known = observeTasks(this.known, tasks, true).tasks; }
  start(client: Pick<CoreClient, 'on' | 'onStatus'>, emit: (effects: SceneEffect[]) => void): () => void {
    const offTask = client.on('task.update', payload => {
      const task = toTask(payload);
      if (!task) return;
      const observed = observeTasks(this.known, [task], false, true);
      this.known = observed.tasks;
      const fresh = observed.effects.filter(effect => !this.emitted.has(effect.key));
      for (const effect of fresh) this.emitted.add(effect.key);
      while (this.emitted.size > 256) this.emitted.delete(this.emitted.values().next().value!);
      if (fresh.length) emit(fresh);
    });
    const offStatus = client.onStatus(status => { if (status !== 'online') emit([]); });
    return () => { offTask(); offStatus(); };
  }
}
