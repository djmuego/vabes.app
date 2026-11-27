/** Account preferences are presentation data, never an operational permission grant. */
export const PROFILE_VERSION = 1;
/** Profile row used before a WebMoon identity is linked (AUD-24). */
export const LOCAL_PROFILE_USER_ID = 'local';
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;

const EXPERIENCE = new Set(['beginner', 'intermediate', 'expert']);
const DEPTH = new Set(['concise', 'balanced', 'detailed']);
const STYLE = new Set(['professional', 'playful', 'respectful', 'serious']);
const AUTONOMY = new Set(['ask', 'routine']);
const AUDIENCE = new Set(['unknown', 'under20', '20plus']);
const LANGUAGE = new Set(['ru', 'en']);
export const AGE_YEARS_MIN = 1;
export const AGE_YEARS_MAX = 120;
const FIELDS = new Set([
  'displayName', 'locale', 'timezone', 'experience', 'programmingLanguages', 'stack',
  'explanationDepth', 'interactionStyle', 'autonomy', 'voiceEnabled', 'voiceVolume',
  'notificationsEnabled', 'audience', 'birthYear', 'ageYears',
]);

export function defaultAccountProfile() {
  return {
    version: PROFILE_VERSION,
    displayName: '', locale: 'ru', timezone: 'Asia/Bangkok', experience: 'intermediate',
    programmingLanguages: [], stack: [], explanationDepth: 'balanced',
    interactionStyle: 'respectful', autonomy: 'ask', voiceEnabled: false,
    voiceVolume: 50, notificationsEnabled: true, audience: 'unknown', birthYear: null,
    ageYears: null,
  };
}

export function validateAgeYearsValue(value) {
  if (value === null || value === '' || value === undefined) return null;
  const age = typeof value === 'number' ? value : Number(value);
  if (!Number.isInteger(age) || age < AGE_YEARS_MIN || age > AGE_YEARS_MAX) throw new RangeError('ageYears');
  return age;
}

export function ageYearsFromBirthYear(birthYear, { now = new Date() } = {}) {
  if (!Number.isInteger(birthYear)) return null;
  const current = now.getFullYear();
  const age = current - birthYear;
  if (age < 0 || age > 120) return null;
  return age;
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
    } else if (field === 'birthYear') {
      if (value === null || value === '') {
        patch[field] = null;
      } else {
        const year = typeof value === 'number' ? value : Number(value);
        const current = new Date().getFullYear();
        if (!Number.isInteger(year) || year < current - 120 || year > current) throw new RangeError(field);
        patch[field] = year;
      }
    } else if (field === 'ageYears') {
      patch[field] = validateAgeYearsValue(value);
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

export function projectFarmAudience(profile, { authenticated = false, now = new Date() } = {}) {
  if (!authenticated) return { band: 'unknown', source: 'none', ageVerified: false, ageYears: null, birthYear: null };
  const birthYear = Number.isInteger(profile?.birthYear) ? profile.birthYear : null;
  let ageYears = Number.isInteger(profile?.ageYears) ? profile.ageYears : null;
  let ageSource = ageYears != null ? 'account-age-years' : null;
  if (ageYears == null) {
    ageYears = ageYearsFromBirthYear(birthYear, { now });
    if (ageYears != null) ageSource = 'account-birth-year';
  }
  let band = AUDIENCE.has(profile?.audience) ? profile.audience : 'unknown';
  let source = band === 'unknown' ? 'none' : 'account-self-declared';
  if (ageYears != null) {
    band = ageYears < 20 ? 'under20' : '20plus';
    source = ageSource ?? source;
  }
  return { band, source, ageVerified: false, ageYears, birthYear };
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
