/** License observe hooks wired from monitor `act` (tested separately from the giant module). */

export const MONITOR_ACT_LICENSE_ACTIONS = Object.freeze({
  'project-create': 'project.create',
  'project-cycle-create': 'agent.add',
});

export function licenseObserveBeforeMonitorAct(bodyAction, licenseObserveAction) {
  const licenseAction = MONITOR_ACT_LICENSE_ACTIONS[bodyAction];
  if (licenseAction && typeof licenseObserveAction === 'function') {
    licenseObserveAction(licenseAction);
  }
}

/** Same callback shape as `handleChatApi` / `handleChatSend` in production `monitor.mjs`. */
export function createChatApiBeforeEntitlementAction(licenseObserveAction) {
  return (action, extra) => licenseObserveAction(action ?? 'architect.send', extra);
}