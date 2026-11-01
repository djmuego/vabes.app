/**
 * When a new line arrives, the transcript follows it down — but only if the owner was already at
 * the bottom. Someone who scrolled up to reread an answer is not yanked back (P0-1, 23.09).
 */
export const STICK_TO_BOTTOM_PX = 80;

export function isNearBottom(box: { scrollTop: number; clientHeight: number; scrollHeight: number }): boolean {
  return box.scrollHeight - box.clientHeight - box.scrollTop <= STICK_TO_BOTTOM_PX;
}
