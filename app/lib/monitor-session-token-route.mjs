import { authorizeLocalRequest, hostAllowed } from './local-request-auth.mjs';

export { hostAllowed };

export function sessionTokenRouteAllowed(req, port) {
  return authorizeLocalRequest(req, { port, requireToken: false, strictFetchSite: true });
}