const CYBER_VABES_PREFIX = '/mascot/cyber/vabes/';
const CYBER_VABES_ROOT = 'app/mascot/cyber/vabes';

const ROOT_FILES = new Map([
  ['rig.json', 'application/json; charset=utf-8'],
  ['vabes-puppet.js', 'text/javascript; charset=utf-8'],
]);

/** @returns {{ relPath: string, contentType: string } | null} */
export function resolveCyberVabesMascotAsset(pathname) {
  if (typeof pathname !== 'string' || !pathname.startsWith(CYBER_VABES_PREFIX)) return null;
  const rest = pathname.slice(CYBER_VABES_PREFIX.length);
  if (!rest || rest.includes('\\')) return null;
  const segments = rest.split('/');
  if (segments.some(segment => segment === '.' || segment === '..' || segment === '')) return null;
  if (segments.length === 1) {
    const contentType = ROOT_FILES.get(segments[0]);
    if (!contentType) return null;
    return { relPath: `${CYBER_VABES_ROOT}/${segments[0]}`, contentType };
  }
  if (segments.length !== 2 || segments[0] !== 'parts') return null;
  const name = segments[1];
  if (!/^[a-zA-Z0-9_-]+\.webp$/.test(name)) return null;
  return { relPath: `${CYBER_VABES_ROOT}/parts/${name}`, contentType: 'image/webp' };
}

export { CYBER_VABES_PREFIX };
