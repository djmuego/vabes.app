import { frameDue } from './scene-state';

export interface FrameHost {
  now(): number;
  visible(): boolean;
  active(): boolean;
  request(callback: (time: number) => void): number;
  cancel(handle: number): void;
  subscribe(callback: () => void): () => void;
}

/** One committed draw for static updates; no queued work while hidden or disposed. */
export function startFrameDriver(host: FrameHost, policy: { low: boolean; reduced: boolean }, draw: (deltaMs: number) => void) {
  let handle = 0, last = host.now(), stopped = false;
  const frame = (now: number) => {
    if (stopped || !host.visible() || !host.active()) return;
    if (frameDue(now, last, { ...policy, visible: true })) {
      const delta = Math.min(50, Math.max(0, now - last));
      last = now;
      draw(delta);
    }
    handle = host.request(frame);
  };
  const sync = () => {
    host.cancel(handle);
    if (stopped || !host.visible() || !host.active()) return;
    handle = host.request(now => {
      if (stopped || !host.visible() || !host.active()) return;
      last = now;
      draw(0);
      if (!policy.reduced && host.active()) handle = host.request(frame);
    });
  };
  const unsubscribe = host.subscribe(() => sync());
  sync();
  return () => { stopped = true; host.cancel(handle); unsubscribe(); };
}
