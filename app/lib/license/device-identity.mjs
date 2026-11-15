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

  async function readPart(fn, fallback) {
    if (typeof fn !== 'function') return fallback;
    const v = await fn();
    return typeof v === 'string' ? v : fallback;
  }

  async function fingerprintHash() {
    if (cachedFingerprint) return { ok: true, hash: cachedFingerprint };
    if (platform !== 'win32') {
      return { ok: false, reason: 'unsupported' };
    }
    const machineGuid = await readPart(deps.readMachineGuid, 'fixture-guid');
    const diskSerial = await readPart(deps.readDiskSerial, 'fixture-disk');
    const installSalt = await readPart(deps.readOrCreateInstallSalt, 'fixture-salt');
    cachedFingerprint = hashDeviceFingerprint({ machineGuid, diskSerial, installSalt });
    return { ok: true, hash: cachedFingerprint };
  }

  async function ensureKeyPair() {
    if (cachedPrivateKey && cachedPublicKey) {
      return { ok: true, privateKey: cachedPrivateKey, publicKey: cachedPublicKey };
    }
    if (platform !== 'win32') return { ok: false, reason: 'unsupported' };
    const { publicKey, privateKey } = generateKeyPair('ed25519');
    if (typeof deps.runDpapi === 'function' && deps.keyDir) {
      const der = privateKey.export({ format: 'der', type: 'pkcs8' });
      const payloadB64 = der.toString('base64');
      const path = `${deps.keyDir}/device-key.dpapi`;
      await deps.runDpapi({ action: 'protect', path, payloadB64 });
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