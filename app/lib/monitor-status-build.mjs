import { STATUS_SECTION_NAMES, sectionFingerprint } from './monitor-status-sections.mjs';

/** AUD-15: per-section slice cache; rebuild a section only when its signature changes. */
export function createIncrementalSectionedStatus({ core, slices }) {
  let fingerprints = Object.create(null);
  let versions = Object.fromEntries(STATUS_SECTION_NAMES.map((n) => [n, 0]));
  const cache = Object.create(null);
  const buildCounts = Object.fromEntries(STATUS_SECTION_NAMES.map((n) => [n, 0]));

  function sectionSlice(name) {
    return cache[name]?.slice ?? null;
  }

  return {
    sectionSlice,
    buildCounts() {
      return { ...buildCounts };
    },
    refresh() {
      const raw = { ...core() };
      const now = raw.now;
      for (const name of STATUS_SECTION_NAMES) {
        const spec = slices[name];
        if (!spec) continue;
        const sig = spec.signature(now, { sectionSlice });
        const hit = cache[name] && cache[name].sig === sig;
        if (!hit) {
          const slice = spec.build(now, { sectionSlice });
          cache[name] = { sig, slice };
          buildCounts[name] += 1;
        }
        Object.assign(raw, cache[name].slice);
      }
      for (const name of STATUS_SECTION_NAMES) {
        const fp = sectionFingerprint(raw, name);
        if (fingerprints[name] !== fp) {
          versions[name] = (versions[name] || 0) + 1;
          fingerprints[name] = fp;
        }
      }
      return { body: { ...raw, versions: { ...versions } } };
    },
  };
}