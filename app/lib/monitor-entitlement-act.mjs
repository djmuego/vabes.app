/** License observe hooks wired from monitor `act` (tested separately from the giant module). */

export function licenseObserveBeforeMonitorAct(bodyAction, licenseObserveAction) {
  if (typeof licenseObserveAction !== 'function') return;
  switch (bodyAction) {
    case 'project-create':
      licenseObserveAction('project.create');
      break;
    case 'project-cycle-create':
      licenseObserveAction('agent.add');
      break;
    default:
      break;
  }
}