/** Fetch and parse public HTTPS pages for title + short description (~2–3s budget). */

const URL_RX = /^https:\/\/[^\s<>"']+$/i;
const MAX_HTML = 512 * 1024;
const DEFAULT_TIMEOUT_MS = 2800;

function decodeBasicEntities(s) {
  return String(s || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function firstMeta(html, patterns) {
  for (const re of patterns) {
    const m = html.match(re);
    if (m && m[1]) return decodeBasicEntities(m[1]);
  }
  return '';
}

/**
 * @param {string} html
 * @param {string} url
 */
export function parseLinkPreviewHtml(html, url) {
  const chunk = String(html || '').slice(0, MAX_HTML);
  const title =
    firstMeta(chunk, [
      /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i,
      /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i,
      /<meta[^>]+name=["']twitter:title["'][^>]+content=["']([^"']+)["']/i,
      /<title[^>]*>([^<]{1,200})<\/title>/i,
    ]) || '';
  const description =
    firstMeta(chunk, [
      /<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i,
      /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:description["']/i,
      /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i,
      /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i,
    ]) || '';
  const ogType = firstMeta(chunk, [
    /<meta[^>]+property=["']og:type["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:type["']/i,
  ]).toLowerCase();
  const kind = classifyLinkKind(url, { ogType, description });
  const descTrim = description.slice(0, kind === 'article' ? 480 : 280);
  return {
    url,
    title: title.slice(0, 120) || fallbackTitleFromUrl(url),
    description: descTrim || undefined,
    kind,
    ogType: ogType || undefined,
  };
}

export function fallbackTitleFromUrl(url) {
  try {
    const u = new URL(url);
    const parts = u.pathname.split('/').filter(Boolean);
    if (/github\.com$/i.test(u.hostname) && parts.length >= 2) {
      return `${parts[0]}/${parts[1]}`;
    }
    const last = parts[parts.length - 1];
    if (last) return decodeURIComponent(last).replace(/[-_]/g, ' ').slice(0, 120);
    return u.hostname;
  } catch {
    return String(url).slice(0, 80);
  }
}

/**
 * @param {string} url
 * @param {{ ogType?: string, description?: string }} meta
 * @returns {'repository'|'article'|'link'}
 */
export function classifyLinkKind(url, meta = {}) {
  try {
    const u = new URL(url);
    if (/github\.com|gitlab\.com|bitbucket\.org/i.test(u.hostname)) return 'repository';
  } catch {
    /* ignore */
  }
  const og = String(meta.ogType || '');
  if (og.includes('article')) return 'article';
  if (String(meta.description || '').length >= 80) return 'article';
  return 'link';
}

export function assertPublicHttpsUrl(raw) {
  const url = String(raw || '').trim();
  if (!URL_RX.test(url)) return { ok: false, error: 'url' };
  let u;
  try {
    u = new URL(url);
  } catch {
    return { ok: false, error: 'url' };
  }
  if (u.protocol !== 'https:') return { ok: false, error: 'https-only' };
  const host = u.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.local') ||
    host === '127.0.0.1' ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    host.startsWith('169.254.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host)
  ) {
    return { ok: false, error: 'private-host' };
  }
  return { ok: true, url: u.href };
}

/**
 * @param {string} url
 * @param {{ timeoutMs?: number, fetchImpl?: typeof fetch }} [opts]
 */
export async function fetchLinkPreview(url, opts = {}) {
  const gate = assertPublicHttpsUrl(url);
  if (!gate.ok) return { ok: false, error: gate.error };
  const timeoutMs = Math.min(5000, Math.max(800, opts.timeoutMs ?? DEFAULT_TIMEOUT_MS));
  const fetchImpl = opts.fetchImpl ?? globalThis.fetch;
  if (typeof fetchImpl !== 'function') return { ok: false, error: 'no-fetch' };
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), timeoutMs);
  try {
    const res = await fetchImpl(gate.url, {
      method: 'GET',
      redirect: 'follow',
      signal: ac.signal,
      headers: {
        Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
        'User-Agent': 'VabesKnowledgePreview/1.0 (loopback; +https://vabes.app)',
      },
    });
    if (!res.ok) return { ok: false, error: 'http-' + res.status };
    const ctype = String(res.headers.get('content-type') || '').toLowerCase();
    if (ctype && !ctype.includes('text/html') && !ctype.includes('application/xhtml')) {
      return {
        ok: true,
        preview: {
          url: gate.url,
          title: fallbackTitleFromUrl(gate.url),
          kind: classifyLinkKind(gate.url, {}),
        },
      };
    }
    const reader = res.body?.getReader?.();
    let html = '';
    if (reader) {
      const dec = new TextDecoder('utf-8', { fatal: false });
      while (html.length < MAX_HTML) {
        const { done, value } = await reader.read();
        if (done) break;
        html += dec.decode(value, { stream: true });
      }
      try {
        reader.cancel();
      } catch {
        /* ignore */
      }
    } else {
      html = (await res.text()).slice(0, MAX_HTML);
    }
    const preview = parseLinkPreviewHtml(html, gate.url);
    return { ok: true, preview };
  } catch (e) {
    const msg = String(e?.name === 'AbortError' ? 'timeout' : e?.message || e);
    return { ok: false, error: msg.slice(0, 80) };
  } finally {
    clearTimeout(timer);
  }
}
