export interface PixelPoint { x: number; y: number }
export interface CardRect { left: number; top: number; width: number; height: number }
/** One card can carry several tasks; waiting must not stop a different running task. */
export function routeTask<T extends { executor: string; status: string }>(links: readonly T[], anchorId: string): T | undefined {
  const linked = links.filter(link => anchorId === `executor:${link.executor}`);
  return linked.find(link => link.status === 'running') ?? linked.find(link => link.status === 'awaiting_confirmation') ?? linked[0];
}
/** Intersect the ray from the sphere centre with the near boundary of a DOM card. */
export function cardEdge(origin: PixelPoint, rect: CardRect): PixelPoint {
  const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
  const dx = origin.x - x, dy = origin.y - y;
  const scale = 1 / Math.max(Math.abs(dx) / (rect.width / 2), Math.abs(dy) / (rect.height / 2), 1);
  return { x: x + dx * scale, y: y + dy * scale };
}
/**
 * Bézier controls of a link (B9 часть 6): it leaves the sphere's rim along the rim's tangent —
 * starting a little to the equator side and sweeping toward the card, no stub sticking out of the
 * sphere — and meets the card edge along the ray from the centre, where the connector dot sits.
 */
export function linkControls(centre: PixelPoint, radius: number, end: PixelPoint): [PixelPoint, PixelPoint, PixelPoint, PixelPoint] {
  const angle = Math.atan2(end.y - centre.y, end.x - centre.x);
  const turn = Math.sign(Math.sin(angle) * Math.cos(angle)) || 1, start = angle - turn * .32;
  const p0 = { x: centre.x + Math.cos(start) * radius, y: centre.y + Math.sin(start) * radius };
  const reach = Math.hypot(end.x - p0.x, end.y - p0.y);
  const p1 = { x: p0.x - turn * Math.sin(start) * radius * .45, y: p0.y + turn * Math.cos(start) * radius * .45 };
  return [p0, p1, { x: end.x - Math.cos(angle) * reach * .35, y: end.y - Math.sin(angle) * reach * .35 }, end];
}
/** Where the energy pulse of a working link is (0 sphere → 1 card), or -1 between pulses: one 1.1 s
 * run every 3.2 s — rare enough to read as «busy», not as an alarm. */
export function pulseAt(seconds: number): number {
  const t = seconds % 3.2;
  return t < 1.1 ? t / 1.1 : -1;
}
export function linkActivity(online: boolean, status: string | undefined, freshEffect: boolean) {
  const active = online && status === 'running', waiting = online && status === 'awaiting_confirmation';
  return { active, waiting, packet: online && (active || status === 'done' && freshEffect), gold: active || waiting };
}
