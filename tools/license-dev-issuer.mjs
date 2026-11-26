#!/usr/bin/env node
/**
 * Development entitlement issuer — synthetic keys under .tmp/license-dev only.
 * Accepted in verification only when VABES_DEV_LICENSE=1.
 */
import { createPrivateKey, generateKeyPairSync } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { signEntitlementCompact } from '../app/lib/license/test-signing.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, '.tmp', 'license-dev');

function ensureKeyMaterial() {
  fs.mkdirSync(outDir, { recursive: true });
  const privPath = path.join(outDir, 'private.pem');
  const pubPath = path.join(outDir, 'public.pem');
  const kidPath = path.join(outDir, 'kid.txt');
  if (!fs.existsSync(privPath) || !fs.existsSync(pubPath)) {
    const { publicKey, privateKey } = generateKeyPairSync('ed25519');
    const kid = 'dev-local';
    fs.writeFileSync(privPath, privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 });
    fs.writeFileSync(pubPath, publicKey.export({ type: 'spki', format: 'pem' }));
    fs.writeFileSync(kidPath, kid, 'utf8');
  }
  return {
    privateKeyPem: fs.readFileSync(privPath, 'utf8'),
    publicKeyPem: fs.readFileSync(pubPath, 'utf8'),
    kid: fs.existsSync(kidPath) ? fs.readFileSync(kidPath, 'utf8').trim() : 'dev-local',
  };
}

const args = process.argv.slice(2);
if (args.includes('--gen-keys')) {
  const keys = ensureKeyMaterial();
  process.stdout.write(`${keys.kid} keys in ${outDir}\n`);
  process.exit(0);
}

const payloadIdx = args.indexOf('--payload');
if (payloadIdx === -1 || !args[payloadIdx + 1]) {
  process.stderr.write('Usage: license-dev-issuer.mjs --gen-keys | --payload <file.json>\n');
  process.exit(1);
}

const keys = ensureKeyMaterial();
const privateKey = createPrivateKey(keys.privateKeyPem);
const payload = JSON.parse(fs.readFileSync(path.resolve(args[payloadIdx + 1]), 'utf8'));
const compact = signEntitlementCompact(payload, privateKey, keys.kid);
process.stdout.write(`${compact}\n`);