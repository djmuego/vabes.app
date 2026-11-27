import fs from 'node:fs';
import path from 'node:path';
import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync, sign } from 'node:crypto';

function canonicalFingerprintParts(parts) {
  return JSON.stringify({
    machineGuid: String(parts.machineGuid ?? '').trim().toLowerCase(),
    diskSerial: String(parts.diskSerial ?? '').trim().toLowerCase(),
    installSalt: String(parts.installSalt ?? '').trim(),
  });
}

export function hashDeviceFingerprint(parts) {
  return `sha256:${createHash('sha256').update(canonicalFingerprintParts(parts), 'utf8').digest('hex')}`;
}

export function thumbprintPublicKey(publicKey) {
  const der = publicKey.export({ format: 'der', type: 'spki' });
  return `sha256:${createHash('sha256').update(der).digest('hex')}`;
}

const DPAPI_SCRIPT = `
param([string]$Action,[string]$Path,[string]$PayloadB64)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Security
if ($Action -eq 'protect') {
  $bytes = [Convert]::FromBase64String($PayloadB64)
  $prot = [Security.Cryptography.ProtectedData]::Protect($bytes, $null, [Security.Cryptography.DataProtectionScope]::CurrentUser)
  [IO.File]::WriteAllBytes($Path, $prot)
} elseif ($Action -eq 'unprotect') {
  $prot = [IO.File]::ReadAllBytes($Path)
  $plain = [Security.Cryptography.ProtectedData]::Unprotect($prot, $null, [Security.Cryptography.DataProtectionScope]::CurrentUser)
  [Convert]::ToBase64String($plain)
} else { throw 'unknown action' }
`;

/**
 * @param {{
 *   platform?: string,
 *   readMachineGuid?: () => Promise<string> | string,
 *   readDiskSerial?: () => Promise<string> | string,
 *   readOrCreateInstallSalt?: () => Promise<string> | string,
 *   runDpapi?: (cmd: { action: 'protect' | 'unprotect', path: string, payloadB64?: string }) => Promise<string | void>,
 *   log?: (...args: unknown[]) => void,
 *   keyDir?: string,
 *   generateKeyPair?: typeof generateKeyPairSync,
 * }} deps
 */
export function createDeviceIdentity(deps = {}) {
  const platform = deps.platform ?? process.platform;
  const log = deps.log ?? (() => {});
  const generateKeyPair = deps.generateKeyPair ?? generateKeyPairSync;
  let cachedPrivateKey = null;
  let cachedPublicKey = null;
  let cachedFingerprint = null;

  async function readPart(fn) {
    if (typeof fn !== 'function') return { ok: false, reason: 'identity-unconfigured' };
    const v = await fn();
    if (typeof v !== 'string' || !v.trim()) return { ok: false, reason: 'identity-read-failed' };
    return { ok: true, value: v };
  }

  async function fingerprintHash() {
    if (cachedFingerprint) return { ok: true, hash: cachedFingerprint };
    if (platform !== 'win32') {
      return { ok: false, reason: 'unsupported' };
    }
    const machineGuid = await readPart(deps.readMachineGuid);
    const diskSerial = await readPart(deps.readDiskSerial);
    const installSalt = await readPart(deps.readOrCreateInstallSalt);
    if (!machineGuid.ok || !diskSerial.ok || !installSalt.ok) {
      return { ok: false, reason: machineGuid.reason || diskSerial.reason || installSalt.reason };
    }
    cachedFingerprint = hashDeviceFingerprint({
      machineGuid: machineGuid.value,
      diskSerial: diskSerial.value,
      installSalt: installSalt.value,
    });
    return { ok: true, hash: cachedFingerprint };
  }

  async function ensureKeyPair() {
    if (cachedPrivateKey && cachedPublicKey) {
      return { ok: true, privateKey: cachedPrivateKey, publicKey: cachedPublicKey };
    }
    if (platform !== 'win32') return { ok: false, reason: 'unsupported' };
    const keyPath = deps.keyDir ? path.join(deps.keyDir, 'device-key.dpapi') : null;
    if (keyPath && typeof deps.runDpapi === 'function' && fs.existsSync(keyPath)) {
      try {
        const b64 = await deps.runDpapi({ action: 'unprotect', path: keyPath });
        if (typeof b64 === 'string' && b64.length > 0) {
          const der = Buffer.from(b64, 'base64');
          cachedPrivateKey = createPrivateKey({ key: der, format: 'der', type: 'pkcs8' });
          cachedPublicKey = createPublicKey(cachedPrivateKey);
          return { ok: true, privateKey: cachedPrivateKey, publicKey: cachedPublicKey };
        }
      } catch (e) {
        log('device-key-load: ' + e.message);
      }
    }
    const { publicKey, privateKey } = generateKeyPair('ed25519');
    if (typeof deps.runDpapi === 'function' && keyPath) {
      const der = privateKey.export({ format: 'der', type: 'pkcs8' });
      const payloadB64 = der.toString('base64');
      await deps.runDpapi({ action: 'protect', path: keyPath, payloadB64 });
    }
    cachedPrivateKey = privateKey;
    cachedPublicKey = publicKey;
    return { ok: true, privateKey, publicKey };
  }

  return {
    platform,
    async getFingerprintHash() {
      const fp = await fingerprintHash();
      if (!fp.ok) return fp;
      // Never log raw components — only confirm presence in tests via spy on log.
      log('device-fingerprint-ready');
      return fp;
    },
    async getDeviceKeyThumbprint() {
      const keys = await ensureKeyPair();
      if (!keys.ok) return keys;
      return { ok: true, thumbprint: thumbprintPublicKey(keys.publicKey) };
    },
    async getDevicePublicKeyBase64url() {
      const keys = await ensureKeyPair();
      if (!keys.ok) return keys;
      return {
        ok: true,
        value: keys.publicKey.export({ format: 'der', type: 'spki' }).toString('base64url'),
      };
    },
    async sign(data) {
      const keys = await ensureKeyPair();
      if (!keys.ok) return keys;
      if (typeof data === 'string') data = Buffer.from(data, 'utf8');
      const signature = sign(null, data, keys.privateKey);
      return { ok: true, signature: signature.toString('base64url') };
    },
    /** For tests: load private key material without touching real DPAPI */
    loadTestKeyPair(privateKeyDer, publicKeyDer) {
      cachedPrivateKey = createPrivateKey({ key: privateKeyDer, format: 'der', type: 'pkcs8' });
      cachedPublicKey = createPublicKey({ key: publicKeyDer, format: 'der', type: 'spki' });
    },
    getDpapiHelperScript() {
      return DPAPI_SCRIPT;
    },
  };
}