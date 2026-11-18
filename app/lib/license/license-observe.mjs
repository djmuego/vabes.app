import { canLicenseAction } from './license-gates.mjs';
import { reduceLicenseState } from './license-state.mjs';
import { verifyEntitlementToken } from './entitlement-verify.mjs';
import { createLicenseStore } from './license-store.mjs';
import { buildVerificationKeySet, loadDevPublicKeyFromTmp } from './verification-keys.mjs';
import { projectLicenseView } from './license-projection.mjs';

export function normalizeLicenseEnforcement(value) {
  const v = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (v === 'enforce') return 'observe';
  if (v === 'observe') return v;
  return 'off';
}

/**
 * Item 8: licenseActive semantics vs enforcement mode.
 * @param {{ licenseActive?: boolean, license?: { enforcement?: string } }} settings
 */
export function effectiveLicenseActive(settings, env = process.env) {
  const on = settings?.licenseActive === true;
  const raw = typeof settings?.license?.enforcement === 'string' ? settings.license.enforcement.trim().toLowerCase() : '';
  if (raw === 'enforce') return on && env.VABES_DEV_LICENSE === '1';
  const mode = normalizeLicenseEnforcement(settings?.license?.enforcement);
  if (mode === 'off' || mode === 'observe') return on;
  return on;
}

export function licenseDevMarkVisible(settings, env = process.env) {
  return normalizeLicenseEnforcement(settings?.license?.enforcement) === 'enforce' && env.VABES_DEV_LICENSE === '1';
}

/**
 * @param {{
 *   owlDir: string,
 *   repoRoot: string,
 *   env?: NodeJS.ProcessEnv,
 *   nowSec?: () => number,
 *   deviceFingerprintHash?: string | null,
 *   deviceKeyThumbprint?: string | null,
 *   appendJournal?: (text: string) => void,
 *   log?: (text: string) => void,
 *   countProjects?: () => number,
 *   countAgents?: () => number,
 * }} deps
 */
export function createLicenseObserveRuntime(deps) {
  const env = deps.env ?? process.env;
  const nowSec = deps.nowSec ?? (() => Math.floor(Date.now() / 1000));
  const store = deps.store ?? createLicenseStore(deps.owlDir);
  const countProjects = deps.countProjects ?? (() => 0);
  const countAgents = deps.countAgents ?? (() => 0);

  function resolveRow() {
    const loaded = store.load();
    const compact = loaded.token || store.readTokenCompact?.() || null;
    const hasToken = Boolean(compact);
    let verification = { ok: false, reason: 'no-token' };
    if (hasToken) {
      const dfp = deps.deviceFingerprintHash ?? null;
      const dkt = deps.deviceKeyThumbprint ?? null;
      if (!dfp || !dkt) {
        verification = { ok: false, reason: 'device-unavailable' };
      } else {
        const devMat = loadDevPublicKeyFromTmp(deps.repoRoot);
        const keys = buildVerificationKeySet(devMat, env);
        verification = verifyEntitlementToken(compact, {
          publicKeys: keys,
          deviceFingerprintHash: dfp,
          deviceKeyThumbprint: dkt,
          nowSec: nowSec(),
        });
      }
    }
    const row = reduceLicenseState({
      hasToken,
      verification,
      nowSec: nowSec(),
      highestTimeSeenSec: loaded.state?.highestTimeSeenSec ?? null,
      lastRefresh: loaded.state?.lastRefresh ?? null,
    });
    return row;
  }

  function gateContext(extra = {}) {
    const row = resolveRow();
    return {
      mode: row.mode,
      state: row.state,
      caps: row.caps,
      counts: {
        projects: countProjects(),
        agents: countAgents(),
        ...(extra.counts || {}),
      },
      archiveDays: extra.archiveDays,
    };
  }

  function projection(extra) {
    return projectLicenseView(resolveRow(), extra);
  }

  function beforeEntitlementAction(action, settings, extra = {}) {
    const mode = normalizeLicenseEnforcement(settings?.license?.enforcement);
    if (mode === 'off') return { allowed: true, mode };
    const decision = canLicenseAction(action, gateContext(extra));
    if (mode === 'observe') {
      if (!decision.allowed) {
        const line = `было бы запрещено: action=${action} reason=${decision.reason ?? 'denied'}`;
        if (typeof deps.appendJournal === 'function') deps.appendJournal(line);
        else if (typeof deps.log === 'function') deps.log(line);
      }
      return { allowed: true, mode, decision };
    }
    if (!decision.allowed) {
      return { allowed: false, mode, decision };
    }
    return { allowed: true, mode, decision };
  }

  return { beforeEntitlementAction, gateContext, projection, resolveRow, normalizeMode: normalizeLicenseEnforcement };
}