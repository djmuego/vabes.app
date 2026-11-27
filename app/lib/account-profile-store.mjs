import { defaultAccountProfile, inspectAvatar, validateProfilePatch, LOCAL_PROFILE_USER_ID } from './account-profile.mjs';

const TABLES = `
CREATE TABLE IF NOT EXISTS vabes_account_profiles (
  user_id TEXT PRIMARY KEY, display_name TEXT NOT NULL, locale TEXT NOT NULL,
  timezone TEXT NOT NULL, experience TEXT NOT NULL, programming_languages TEXT NOT NULL,
  stack TEXT NOT NULL, explanation_depth TEXT NOT NULL, interaction_style TEXT NOT NULL,
  autonomy TEXT NOT NULL, voice_enabled INTEGER NOT NULL, voice_volume INTEGER NOT NULL,
  notifications_enabled INTEGER NOT NULL, audience TEXT NOT NULL, birth_year INTEGER,
  age_years INTEGER, updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS vabes_account_avatars (
  user_id TEXT PRIMARY KEY, mime TEXT NOT NULL, bytes BLOB NOT NULL, updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS vabes_account_profile_link (
  slot INTEGER PRIMARY KEY CHECK (slot = 1),
  webmoon_uid TEXT NOT NULL
);`;

function accountId(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(value)) throw new TypeError('user id');
  return value;
}

function ensureProfileColumns(db) {
  const cols = db.prepare('PRAGMA table_info(vabes_account_profiles)').all();
  if (cols.length && !cols.some(column => column.name === 'birth_year')) {
    db.exec('ALTER TABLE vabes_account_profiles ADD COLUMN birth_year INTEGER');
  }
  if (cols.length && !cols.some(column => column.name === 'age_years')) {
    db.exec('ALTER TABLE vabes_account_profiles ADD COLUMN age_years INTEGER');
  }
}

export function createAccountProfileStore(db, { now = Date.now } = {}) {
  db.exec(TABLES);
  ensureProfileColumns(db);
  const select = db.prepare('SELECT * FROM vabes_account_profiles WHERE user_id = ?');
  const avatarMeta = db.prepare('SELECT mime FROM vabes_account_avatars WHERE user_id = ?');
  const avatarSelect = db.prepare('SELECT mime, bytes FROM vabes_account_avatars WHERE user_id = ?');
  const avatarUpsert = db.prepare('INSERT INTO vabes_account_avatars (user_id,mime,bytes,updated_at) VALUES (?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET mime=excluded.mime,bytes=excluded.bytes,updated_at=excluded.updated_at');
  const avatarDelete = db.prepare('DELETE FROM vabes_account_avatars WHERE user_id = ?');
  const linkSelect = db.prepare('SELECT webmoon_uid FROM vabes_account_profile_link WHERE slot = 1');
  const linkUpsert = db.prepare('INSERT INTO vabes_account_profile_link (slot, webmoon_uid) VALUES (1, ?) ON CONFLICT(slot) DO UPDATE SET webmoon_uid = excluded.webmoon_uid');
  const profileUpsert = db.prepare(`INSERT INTO vabes_account_profiles
    (user_id,display_name,locale,timezone,experience,programming_languages,stack,explanation_depth,interaction_style,autonomy,voice_enabled,voice_volume,notifications_enabled,audience,birth_year,age_years,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT(user_id) DO UPDATE SET
    display_name=excluded.display_name,locale=excluded.locale,timezone=excluded.timezone,
    experience=excluded.experience,programming_languages=excluded.programming_languages,
    stack=excluded.stack,explanation_depth=excluded.explanation_depth,
    interaction_style=excluded.interaction_style,autonomy=excluded.autonomy,
    voice_enabled=excluded.voice_enabled,voice_volume=excluded.voice_volume,
    notifications_enabled=excluded.notifications_enabled,audience=excluded.audience,
    birth_year=excluded.birth_year,age_years=excluded.age_years,updated_at=excluded.updated_at`);

  function linkedWebmoonUid() {
    const row = linkSelect.get();
    return row?.webmoon_uid ?? null;
  }

  function resolveActiveUserId() {
    return linkedWebmoonUid() || LOCAL_PROFILE_USER_ID;
  }

  function copyProfileIfMissing(fromId, toId) {
    const from = accountId(fromId);
    const to = accountId(toId);
    if (select.get(to)) return;
    const row = select.get(from);
    if (!row) return;
    const time = now();
    profileUpsert.run(
      to, row.display_name, row.locale, row.timezone, row.experience,
      row.programming_languages, row.stack, row.explanation_depth, row.interaction_style,
      row.autonomy, row.voice_enabled, row.voice_volume, row.notifications_enabled, row.audience,
      row.birth_year, row.age_years, time,
    );
    const avatar = avatarSelect.get(from);
    if (avatar) avatarUpsert.run(to, avatar.mime, avatar.bytes, time);
  }

  function linkWebmoonUid(webmoonUid) {
    const uid = accountId(webmoonUid);
    copyProfileIfMissing(LOCAL_PROFILE_USER_ID, uid);
    linkUpsert.run(uid);
    return { webmoonUid: uid, profileUserId: resolveActiveUserId() };
  }

  function get(userId) {
    const id = accountId(userId);
    const row = select.get(id);
    const base = defaultAccountProfile();
    if (!row) return { ...base, hasAvatar: Boolean(avatarMeta.get(id)) };
    return {
      ...base, displayName: row.display_name, locale: row.locale, timezone: row.timezone,
      experience: row.experience, programmingLanguages: JSON.parse(row.programming_languages),
      stack: JSON.parse(row.stack), explanationDepth: row.explanation_depth,
      interactionStyle: row.interaction_style, autonomy: row.autonomy,
      voiceEnabled: Boolean(row.voice_enabled), voiceVolume: row.voice_volume,
      notificationsEnabled: Boolean(row.notifications_enabled), audience: row.audience,
      birthYear: row.birth_year == null ? null : Number(row.birth_year),
      ageYears: row.age_years == null ? null : Number(row.age_years),
      hasAvatar: Boolean(avatarMeta.get(id)), updatedAt: new Date(row.updated_at).toISOString(),
    };
  }

  function patch(userId, input) {
    const id = accountId(userId);
    const next = { ...get(id), ...validateProfilePatch(input) };
    const time = now();
    profileUpsert.run(
      id, next.displayName, next.locale, next.timezone, next.experience,
      JSON.stringify(next.programmingLanguages), JSON.stringify(next.stack),
      next.explanationDepth, next.interactionStyle, next.autonomy,
      Number(next.voiceEnabled), next.voiceVolume, Number(next.notificationsEnabled),
      next.audience, next.birthYear, next.ageYears, time,
    );
    return get(id);
  }

  function setAvatar(userId, bytes, declaredMime) {
    const id = accountId(userId);
    const { mime } = inspectAvatar(bytes, declaredMime);
    avatarUpsert.run(id, mime, Buffer.from(bytes), now());
    return { mime, hasAvatar: true };
  }

  return {
    get, patch, setAvatar, linkedWebmoonUid, resolveActiveUserId, linkWebmoonUid,
    getAvatar(userId) {
      const row = avatarSelect.get(accountId(userId));
      return row ? { mime: row.mime, bytes: row.bytes } : null;
    },
    removeAvatar(userId) { avatarDelete.run(accountId(userId)); return { hasAvatar: false }; },
  };
}
