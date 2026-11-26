/** Isolate blocking subscription CLI calls from the dashboard HTTP event loop. */
import { parentPort, workerData } from 'node:worker_threads';
import { runPlanningArchitectCli } from './planning-architect-cli.mjs';

try {
  parentPort.postMessage(runPlanningArchitectCli(workerData));
} catch {
  parentPort.postMessage({ ok: false, source: String(workerData?.channel || 'cli'), message: 'CLI worker failed.' });
}
