import { createEscalationLedger } from './escalation-ledger.mjs';

/** Stable id for the append-only ledger (AUD-17 item 9). */
export function escalationLedgerId(projectKey, decision) {
  const id = decision?.id;
  if (!id) return '';
  return `${projectKey}:${id}`;
}

/**
 * @param {{ file: string, now?: () => number, ledger?: ReturnType<typeof createEscalationLedger> }} opts
 */
export function createMonitorEscalationPolicy(opts) {
  const now = opts.now ?? (() => Date.now());
  const ledger = opts.ledger ?? createEscalationLedger({ file: opts.file });
  return {
    ledger,
    shouldEscalate(projectKey, decision) {
      const id = escalationLedgerId(projectKey, decision);
      if (!id) return false;
      return ledger.shouldEscalate(id, now());
    },
    recordHandoff(projectKey, decision) {
      const id = escalationLedgerId(projectKey, decision);
      if (!id) return null;
      return ledger.recordEscalation(id, now());
    },
  };
}