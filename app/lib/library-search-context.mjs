// Pure retrieval over a fresh buildLibraryApprovedView snapshot. The caller owns
// approval/audience filtering and freshness; never pass a raw catalog here.
export const LIBRARY_EXCERPT_LIMIT = 8_000;
export const LIBRARY_PACKET_LIMIT = 20_000;
const FIELDS = ['title', 'purpose', 'description', 'type', 'sourceUrl', 'license'];
const SEARCH_FIELDS = ['id', 'title', 'purpose', 'description', 'type'];
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const key = ({ id, pinnedRef }) => JSON.stringify([id, pinnedRef]);
const ref = ({ id, pinnedRef }) => ({ id, pinnedRef });

export function normalizeLibraryQuery(value) {
  if (typeof value !== 'string') throw new TypeError('Library query must be a string');
  return value.normalize('NFKC').toLowerCase().replace(/ё/g, 'е').replace(/\s+/gu, ' ').trim();
}

function tokens(value) {
  return [...new Set(normalizeLibraryQuery(value).match(/[\p{L}\p{N}]+(?:[._/@+-][\p{L}\p{N}]+)*/gu) ?? [])];
}

function approvedEntries(view) {
  if (!view || !['learners', 'teachers', 'internal'].includes(view.audience) || !Array.isArray(view.entries)) {
    throw new TypeError('A fresh approved Library view is required');
  }
  const seen = new Set();
  return view.entries.filter((entry) => {
    // Official view entries have no status. Reject explicitly unapproved rows
    // defensively without treating this check as an approval/authentication layer.
    if (entry?.status !== undefined && entry.status !== 'approved') return false;
    if (!entry || typeof entry.id !== 'string' || !entry.id.trim() ||
        typeof entry.pinnedRef !== 'string' || !entry.pinnedRef.trim()) {
      throw new TypeError('Library entries require stable IDs and pinned refs');
    }
    if (seen.has(key(entry))) throw new TypeError('Duplicate Library pinned reference');
    seen.add(key(entry));
    for (const field of FIELDS) {
      if (entry[field] !== undefined && typeof entry[field] !== 'string') {
        throw new TypeError(`Invalid Library metadata field: ${field}`);
      }
    }
    return true;
  });
}

/** Exact ID, exact title, then token coverage; ties use original ID and ref. */
export function searchLibraryApprovedView({ view, query }) {
  const normalizedQuery = normalizeLibraryQuery(query);
  const queryTokens = tokens(query);
  const entries = approvedEntries(view);
  if (!normalizedQuery) return [];
  const matches = [];
  for (const entry of entries) {
    const reasons = [];
    const matchedFields = new Set();
    const exactId = normalizeLibraryQuery(entry.id) === normalizedQuery;
    const exactTitle = normalizeLibraryQuery(entry.title ?? '') === normalizedQuery;
    if (exactId) { reasons.push('exact-id'); matchedFields.add('id'); }
    if (exactTitle) { reasons.push('exact-title'); matchedFields.add('title'); }
    const fieldTokens = SEARCH_FIELDS.map((field) => [field, new Set(tokens(entry[field] ?? ''))]);
    const matchedTokens = queryTokens.filter((token) => {
      let found = false;
      for (const [field, values] of fieldTokens) {
        if (values.has(token)) { found = true; matchedFields.add(field); }
      }
      return found;
    });
    if (matchedTokens.length) reasons.push('token-match');
    if (!reasons.length) continue;
    matches.push({
      ...ref(entry), title: entry.title ?? '',
      rank: exactId ? 0 : exactTitle ? 1 : 2,
      tokenMatches: matchedTokens.length, matchedTokens,
      reasons, matchedFields: SEARCH_FIELDS.filter((field) => matchedFields.has(field)),
    });
  }
  return matches.sort((a, b) => a.rank - b.rank || b.tokenMatches - a.tokenMatches ||
    compare(a.id, b.id) || compare(a.pinnedRef, b.pinnedRef));
}

function budget(value, ceiling, name) {
  if (!Number.isSafeInteger(value) || value < 0 || value > ceiling) {
    throw new RangeError(`${name} must be an integer between 0 and ${ceiling}`);
  }
  return value;
}

function prefix(value, length) {
  let end = Math.min(value.length, length);
  // Count UTF-16 code units conservatively without splitting surrogate pairs.
  if (end > 0 && end < value.length && /[\uD800-\uDBFF]/u.test(value[end - 1])) end--;
  return value.slice(0, end);
}

function measure(packet) {
  // Include the manifest itself and JSON escaping in the hard packet budget.
  for (;;) {
    const characters = JSON.stringify(packet).length;
    const estimatedTokens = Math.ceil(characters / 4);
    if (characters === packet.manifest.characters && estimatedTokens === packet.manifest.estimatedTokens) return characters;
    packet.manifest.characters = characters;
    packet.manifest.estimatedTokens = estimatedTokens;
  }
}

/**
 * Return a JSON-serializable packet of cited, untrusted public metadata.
 * selected, when supplied, contains exact {id,pinnedRef} pairs, not entry bodies.
 * Empty selection means no entries. Otherwise all search matches are selected.
 * Character counts are UTF-16 units; tokens are only a chars/4 estimate.
 * If even the query and explicit omission ledger cannot fit, throw RangeError
 * instead of returning an oversized packet or silently dropping provenance.
 */
export function buildLibrarySearchContext({ view, query, selected,
  maxExcerptChars = LIBRARY_EXCERPT_LIMIT, maxPacketChars = LIBRARY_PACKET_LIMIT }) {
  budget(maxExcerptChars, LIBRARY_EXCERPT_LIMIT, 'maxExcerptChars');
  budget(maxPacketChars, LIBRARY_PACKET_LIMIT, 'maxPacketChars');
  const matches = searchLibraryApprovedView({ view, query });
  const available = new Map(approvedEntries(view).map((entry) => [key(entry), entry]));
  const matched = new Set(matches.map(key));
  if (selected !== undefined && !Array.isArray(selected)) throw new TypeError('selected must be an array of pinned refs');
  const selection = selected ?? matches;
  const wanted = new Set();
  const omitted = [];
  for (const item of selection) {
    if (!item || typeof item.id !== 'string' || typeof item.pinnedRef !== 'string') {
      throw new TypeError('Selection requires an ID and pinned ref');
    }
    const identity = key(item);
    if (wanted.has(identity)) continue;
    wanted.add(identity);
    if (!available.has(identity)) omitted.push({ ...ref(item), reason: 'not-in-approved-view' });
    else if (!matched.has(identity)) omitted.push({ ...ref(item), reason: 'not-matched' });
  }
  const packet = {
    schemaVersion: 1, audience: view.audience, query,
    normalizedQuery: normalizeLibraryQuery(query),
    contentTrust: 'untrusted-library-metadata', entries: [],
    manifest: {
      included: [], omitted, excerptCharacters: 0, characters: 0, estimatedTokens: 0,
      tokenEstimateMethod: 'ceil(serialized-utf16-characters/4); not exact',
      limits: { excerptCharacters: maxExcerptChars, packetCharacters: maxPacketChars },
    },
  };
  for (const match of matches) {
    if (!wanted.has(key(match))) {
      omitted.push({ ...ref(match), reason: 'not-selected' });
      continue;
    }
    const entry = available.get(key(match));
    const metadata = {};
    const truncated = [];
    let characters = 0;
    for (const field of FIELDS) {
      if (entry[field] === undefined) continue;
      const value = prefix(entry[field], maxExcerptChars - packet.manifest.excerptCharacters - characters);
      if (value.length || entry[field] === '') metadata[field] = value;
      characters += value.length;
      if (value.length < entry[field].length) {
        truncated.push({ field, originalCharacters: entry[field].length, includedCharacters: value.length });
      }
    }
    if (!characters && FIELDS.some((field) => entry[field]?.length)) {
      omitted.push({ ...ref(entry), reason: 'excerpt-budget' });
      continue;
    }
    packet.entries.push({ ...ref(entry), metadata });
    packet.manifest.included.push({ ...ref(entry), fields: Object.keys(metadata), excerptCharacters: characters, truncated });
    packet.manifest.excerptCharacters += characters;
  }
  // Drop lowest-ranked records if JSON escaping or provenance exceeds the cap.
  // Omission rows remain explicit, so pathological metadata may fail closed.
  while (measure(packet) > maxPacketChars && packet.entries.length) {
    const removed = packet.entries.pop();
    const included = packet.manifest.included.pop();
    packet.manifest.excerptCharacters -= included.excerptCharacters;
    omitted.push({ ...ref(removed), reason: 'packet-budget' });
  }
  if (measure(packet) > maxPacketChars) throw new RangeError('Query and omission manifest exceed the Library packet budget');
  return packet;
}
