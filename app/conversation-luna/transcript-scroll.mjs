export const STICK_TO_BOTTOM_PX = 80;
export function isNearBottom(box) {
    return box.scrollHeight - box.clientHeight - box.scrollTop <= STICK_TO_BOTTOM_PX;
}
