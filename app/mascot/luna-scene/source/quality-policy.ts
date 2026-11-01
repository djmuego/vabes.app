/** Three consecutive slow seconds, excluding inactive time reset by the host. */
export class QualityGuard {
  private started = 0;
  private frames = 0;
  private slowWindows = 0;
  reset(now: number) { this.started = now; this.frames = 0; this.slowWindows = 0; }
  frame(now: number): boolean {
    this.frames++;
    const elapsed = now - this.started;
    if (elapsed < 1000) return false;
    const fps = Math.max(0, this.frames - 1) * 1000 / elapsed;
    this.slowWindows = fps < 45 ? this.slowWindows + 1 : 0;
    this.started = now; this.frames = 1;
    return this.slowWindows >= 3;
  }
}
export function scenePixelRatio(width: number, height: number, deviceDpr: number, low: boolean) {
  return Math.min(deviceDpr, low ? 1 : 1.5, Math.sqrt(1_200_000 / Math.max(1, width * height)));
}
/**
 * Review H2 (21.10): a visible window without focus keeps drawing — the owner talks to Luna while working in
 * another app — at the 30 fps cap; only a hidden window stops (the frame driver's `visible`). The compact widget
 * is never focused and is already capped, so it is exempt.
 */
export function effectiveLow(low: boolean, compact: boolean, focused: boolean): boolean {
  return low || (!compact && !focused);
}
