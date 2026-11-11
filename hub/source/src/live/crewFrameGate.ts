type FrameGateOptions = {
  document?: Document;
  requestFrame?: typeof requestAnimationFrame;
  cancelFrame?: typeof cancelAnimationFrame;
  now?: () => number;
  Observer?: typeof IntersectionObserver;
};

/** Schedule city frames only while its portal has a visible intersection. */
export function createCrewFrameGate(
  host: Element,
  onFrame: (now: number) => void,
  onResume: (now: number) => void,
  options: FrameGateOptions = {},
) {
  const doc = options.document ?? document;
  const requestFrame = options.requestFrame ?? requestAnimationFrame;
  const cancelFrame = options.cancelFrame ?? cancelAnimationFrame;
  const now = options.now ?? (() => performance.now());
  const Observer = options.Observer ?? globalThis.IntersectionObserver;
  let intersecting = true;
  let frame: number | null = null;
  let disposed = false;

  const available = () => !disposed && !doc.hidden && intersecting && host.isConnected;
  const tick = (time: number) => {
    frame = null;
    if (!available()) return;
    frame = requestFrame(tick);
    onFrame(time);
  };
  const sync = () => {
    if (!available()) {
      if (frame !== null) cancelFrame(frame);
      frame = null;
      return;
    }
    if (frame === null) {
      onResume(now());
      frame = requestFrame(tick);
    }
  };

  const observer = Observer ? new Observer((entries) => {
    intersecting = entries.some((entry) => entry.target === host && entry.isIntersecting);
    sync();
  }) : null;
  observer?.observe(host);
  doc.addEventListener('visibilitychange', sync);
  sync();

  return () => {
    disposed = true;
    if (frame !== null) cancelFrame(frame);
    frame = null;
    observer?.disconnect();
    doc.removeEventListener('visibilitychange', sync);
  };
}
