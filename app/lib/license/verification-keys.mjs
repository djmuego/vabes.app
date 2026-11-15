import { createPublicKey } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/** Production signing keys ship empty until WebMoon publishes them. */
export const PRODUCTION_SIGNING_KEYS = Object.freeze({});

/**
 * @param {{ publicKeyPem?: string, publicKeyDer?: Buffer, kid?: string } | null} devMaterial
 * @param {{ devLicense?: boolean }} [env]
 * @returns {Record<string, import('node:crypto').KeyObject>}
 */
export function buildVerificationKeySet(devMaterial, env = process.env) {
  const keys = { ...PRODUCTION_SIGNING_KEYS };
  if (env?.VABES_DEV_LICENSE === '1' && devMaterial) {
    const kid = devMaterial.kid ?? 'dev-local';
    if (devMaterial.publicKeyPem) {
      keys[kid] = createPublicKey(devMaterial.publicKeyPem);
    } else if (devMaterial.publicKeyDer) {
      keys[kid] = createPublicKey({ key: devMaterial.publicKeyDer, format: 'der', type: 'spki' });
    }
  }
  return keys;
}

/**
 * Load dev public key written by tools/license-dev-issuer.mjs under repo .tmp/
 * @param {string} repoRoot
 */
export function loadDevPublicKeyFromTmp(repoRoot) {
  const file = path.join(repoRoot, '.tmp', 'license-dev', 'public.pem');
  if (!fs.existsSync(file)) return null;
  const kidFile = path.join(repoRoot, '.tmp', 'license-dev', 'kid.txt');
  const kid = fs.existsSync(kidFile) ? fs.readFileSync(kidFile, 'utf8').trim() : 'dev-local';
  return { kid, publicKeyPem: fs.readFileSync(file, 'utf8') };
}