/** Layout is sampled on mount/resize, never on pointer events. The owner controls this lifetime. */
export function subscribeScenePointer(canvas: HTMLCanvasElement, pointer: { current: number[] }, enabled: boolean, target: Window = window): () => void {
  const reset = () => { pointer.current = [0, 0]; };
  reset();
  if (!enabled) return () => {};
  let box = canvas.getBoundingClientRect();
  const measure = () => { box = canvas.getBoundingClientRect(); };
  const move = (event: PointerEvent) => {
    if (box.width && box.height) pointer.current = [((event.clientX - box.left) / box.width - .5) * 2, ((event.clientY - box.top) / box.height - .5) * 2];
  };
  target.addEventListener('pointermove', move, { passive: true });
  target.addEventListener('resize', measure); target.addEventListener('blur', reset);
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
  observer?.observe(canvas);
  return () => { target.removeEventListener('pointermove', move); target.removeEventListener('resize', measure); target.removeEventListener('blur', reset); observer?.disconnect(); reset(); };
}
