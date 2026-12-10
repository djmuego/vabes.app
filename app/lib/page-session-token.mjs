/**
 * Injectable fetch wrapper: one renewal flight on 403 for same-origin /api/ calls with token.
 */

function mergeHeaders(initHeaders, baseHeaders) {
  const headers = new Headers(baseHeaders);
  if (initHeaders) {
    const extra = initHeaders instanceof Headers ? initHeaders : new Headers(initHeaders);
    extra.forEach((v, k) => headers.set(k, v));
  }
  return headers;
}

function requestUrl(input) {
  if (typeof input === 'string') return input;
  if (input && typeof input.href === 'string') return input.href;
  if (input && typeof input.url === 'string') return input.url;
  return '';
}

function hasReplayableBody(input, init) {
  if (init?.body != null) return true;
  if (input && typeof input !== 'string' && input.body != null) return true;
  return false;
}

/**
 * @param {{
 *   fetchFn: typeof fetch,
 *   getToken: () => string,
 *   setToken: (token: string) => void,
 *   renewUrl?: string,
 *   tokenHeader?: string,
 * }} deps
 */
export function createSessionFetchWrapper(deps) {
  const {
    fetchFn,
    getToken,
    setToken,
    renewUrl = '/api/session/token',
    tokenHeader = 'x-loops-token',
  } = deps;
  let renewFlight = null;

  async function renewOnce() {
    if (!renewFlight) {
      renewFlight = (async () => {
        try {
          const response = await fetchFn(renewUrl, { cache: 'no-store' });
          if (!response.ok) return false;
          const payload = await response.json();
          const next = typeof payload?.token === 'string' ? payload.token : '';
          if (!next) return false;
          setToken(next);
          return true;
        } catch {
          return false;
        }
      })().finally(() => {
        renewFlight = null;
      });
    }
    return renewFlight;
  }

  return async function sessionAwareFetch(input, init = {}) {
    const url = requestUrl(input);
    const path = url.startsWith('http') ? new URL(url).pathname : url.split('?')[0];
    const isApi = path.startsWith('/api/');
    const baseHeaders = typeof input !== 'string' && input?.headers ? input.headers : undefined;
    const headers = mergeHeaders(init.headers, baseHeaders);
    const token = getToken();
  if (isApi && token && !headers.has(tokenHeader)) headers.set(tokenHeader, token);

    const doFetch = () => {
      if (typeof input === 'string') return fetchFn(input, { ...init, headers });
      return fetchFn(input, { ...init, headers });
    };

    let response = await doFetch();
    if (!isApi || response.status !== 403 || !token) return response;
    if (hasReplayableBody(input, init)) return response;

    const renewed = await renewOnce();
    if (!renewed) return response;
    headers.set(tokenHeader, getToken());
    return doFetch();
  };
}