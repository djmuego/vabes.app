import { createCpuEngine } from '../voice-cpu-pilot/engine.mjs';
import { createPilotHandler } from '../voice-cpu-pilot/server.mjs';

export function createDashboardMessageTts({ token, getPort, python, model, engine = createCpuEngine({ python, model }) }) {
  return {
    handle: createPilotHandler({ engine, token, getPort, servePage: false }),
    close: () => engine.close(),
  };
}