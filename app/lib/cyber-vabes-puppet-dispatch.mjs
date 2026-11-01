import { resolveCyberVabesAction } from './cyber-vabes-event-action.mjs';

/**
 * @param {{ play: (name: string) => void, isBusy?: () => boolean }} puppet
 * @param {{ line?: string, quietMode?: boolean, ownerReturned?: boolean, idleTick?: boolean, rng?: () => number }} input
 */
export function applyCyberVabesBoardLine(puppet, input = {}) {
  if (!puppet || typeof puppet.play !== 'function') {
    return { played: false, reason: 'no-puppet' };
  }
  const resolved = resolveCyberVabesAction(input);
  if (!resolved.action) {
    return { played: false, reason: resolved.reason };
  }
  if (typeof puppet.isBusy === 'function' && puppet.isBusy()) {
    return { played: false, reason: 'busy', action: resolved.action };
  }
  puppet.play(resolved.action);
  return { played: true, reason: resolved.reason, action: resolved.action };
}
