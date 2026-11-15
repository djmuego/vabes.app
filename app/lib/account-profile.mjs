/** Account preferences are presentation data, never an operational permission grant. */
export const PROFILE_VERSION = 1;
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;

const EXPERIENCE = new Set(['beginner', 'intermediate', 'expert']);
const DEPTH = new Set(['concise', 'balanced', 'detailed']);
const STYLE = new Set(['professional', 'playful', 'respectful', 'serious']);
const AUTONOMY = new Set(['ask', 'routine']);
const AUDIENCE = new Set(['unknown', 'under20', '20plus']);
const LANGUAGE = new Set(['ru', 'en']);
const FIELDS = new Set([
  'displayName', 'locale', 'timezone', 'experience', 'programmingLanguages', 'stack',
  'explanationDepth', 'interactionStyle', 'autonomy', 'voiceEnabled', 'voiceVolume',
  'notificationsEnabled', 'audience',
]);

export function defaultAccountProfile() {
  return {
    version: PROFILE_VERSION,
    displayName: '', locale: 'ru', timezone: 'Asia/Bangkok', experience: 'intermediate',
    programmingLanguages: [], stack: [], explanationDepth: 'balanced',
    interactionStyle: 'respectful', autonomy: 'ask', voiceEnabled: false,
    voiceVolume: 50, notificationsEnabled: true, audience: 'unknown',
  };
}

function labels(value, field) {
  if (!Array.isArray(value) || value.length > 16) throw new RangeError(field);
  const normalized = value.map(item => {
    if (typeof item !== 'string') throw new TypeError(field);
    const label = item.trim();
    if (!label || label.length > 40 || /[\x00-\x1f<>]/u.test(label)) throw new RangeError(field);
    return label;
  });
  return [...new Set(normalized)];
}

export function validateProfilePatch(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new TypeError('profile');
  const patch = {};
  for (const [field, value] of Object.entries(input)) {
    if (!FIELDS.has(field)) throw new TypeError(`unsupported field: ${field}`);
    if (field === 'displayName') {
      if (typeof value !== 'string' || !value.trim() || value.trim().length > 80 || /[\x00-\x1f<>]/u.test(value)) throw new RangeError(field);
      patch[field] = value.trim();
    } else if (field === 'locale') {
      if (!LANGUAGE.has(value)) throw new RangeError(field);
      patch[field] = value;
    } else if (field === 'timezone') {
      if (typeof value !== 'string' || value.length > 64) throw new RangeError(field);
      try { new Intl.DateTimeFormat('en', { timeZone: value }); }
      catch { throw new RangeError(field); }
      patch[field] = value;
    } else if (field === 'programmingLanguages' || field === 'stack') {
      patch[field] = labels(value, field);
    } else if (field === 'experience' || field === 'explanationDepth' || field === 'interactionStyle' || field === 'autonomy' || field === 'audience') {
      const allowed = { experience: EXPERIENCE, explanationDepth: DEPTH, interactionStyle: STYLE, autonomy: AUTONOMY, audience: AUDIENCE }[field];
      if (!allowed.has(value)) throw new RangeError(field);
      patch[field] = value;
    } else if (field === 'voiceVolume') {
      if (!Number.isInteger(value) || value < 0 || value > 100) throw new RangeError(field);
      patch[field] = value;
    } else {
      if (typeof value !== 'boolean') throw new TypeError(field);
      patch[field] = value;
    }
  }
  return patch;
}

export function projectFarmAudience(profile, { authenticated = false } = {}) {
  if (!authenticated) return { band: 'unknown', source: 'none', ageVerified: false };
  const band = AUDIENCE.has(profile?.audience) ? profile.audience : 'unknown';
  return { band, source: band === 'unknown' ? 'none' : 'account-self-declared', ageVerified: false };
}

export function inspectAvatar(bytes, declaredMime) {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  if (!data.length || data.length > AVATAR_MAX_BYTES) throw new RangeError('avatar size');
  const png = data.length > 24 && [137,80,78,71,13,10,26,10].every((byte, index) => data[index] === byte);
  const jpg = data.length > 4 && data[0] === 0xff && data[1] === 0xd8 && data.at(-2) === 0xff && data.at(-1) === 0xd9;
  const webp = data.length > 16 && String.fromCharCode(...data.subarray(0, 4)) === 'RIFF' && String.fromCharCode(...data.subarray(8, 12)) === 'WEBP';
  const mime = png ? 'image/png' : jpg ? 'image/jpeg' : webp ? 'image/webp' : null;
  if (!mime || mime !== declaredMime) throw new TypeError('avatar type');
  return { mime, size: data.length };
}
