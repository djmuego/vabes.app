const SECRET_KEY_RX = /(?:TOKEN|PASSWORD|SECRET|API_KEY|PRIVATE_KEY)/i;

const ENV_ALLOWLIST = new Set(['CLAUDE_CODE_OAUTH_TOKEN']);

/**
 * Strip secret-like environment variables before spawning user-facing CLIs.
 * @param {Record<string, string|undefined>} [extra]
 */
export function safeChildEnv(extra = {}) {
  const out = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (typeof value !== 'string') continue;
    if (SECRET_KEY_RX.test(key) && !ENV_ALLOWLIST.has(key)) continue;
    out[key] = value;
  }
  for (const [key, value] of Object.entries(extra || {})) {
    if (value == null) continue;
    out[key] = String(value);
  }
  return out;
}