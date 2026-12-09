// Spawn arguments for a background command line that must never show a console window.
// DETACHED_PROCESS (Node `detached: true`) leaves cmd without any console, so every console program it starts
// (powershell in a .cmd launcher, chcp, findstr, taskkill, git) opens its own Windows Terminal window over the
// owner's apps. A non-detached `windowsHide` cmd gets a windowless console (CREATE_NO_WINDOW) that the whole
// tree inherits. libuv's job lets cmd's children break away silently, so a lane started this way keeps running
// after a board restart; only the cmd wrapper itself ends with the board.
export function hiddenCmd(line, env) {
  return ['cmd.exe', ['/d', '/v:off', '/s', '/c', `"${line}"`], { env, windowsHide: true, stdio: 'ignore', windowsVerbatimArguments: true }];
}
