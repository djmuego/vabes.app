const LIST_CACHE_TTL_MS = 2000;
const LIST_CAP = 2000;

export function createChatFilesListCache(ttlMs = LIST_CACHE_TTL_MS) {
  const cache = new Map();
  return {
    get(key) {
      const row = cache.get(key);
      if (!row || Date.now() > row.expires) {
        cache.delete(key);
        return null;
      }
      return row.payload;
    },
    set(key, payload) {
      cache.set(key, { expires: Date.now() + ttlMs, payload });
    },
    LIST_CAP,
  };
}