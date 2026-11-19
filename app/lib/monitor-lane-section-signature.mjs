/** AUD-15: lanes slice cache signature — file mtimes, process liveness, time bucket. */
export function laneSectionSignature(lanes, now, { pathJoin, mtimeOf, readText, alive }) {
  const files = lanes
    .map((l) => {
      const loopLog = pathJoin(l.dir, 'logs', 'loop.log');
      return `${l.n}:${mtimeOf(loopLog)}:${mtimeOf(pathJoin(l.dir, 'config.json'))}:${mtimeOf(pathJoin(l.dir, 'STOP'))}:${mtimeOf(pathJoin(l.dir, 'loop.pid'))}`;
    })
    .join('|');
  const runtime = lanes
    .map((l) => {
      const pid = Number((readText(pathJoin(l.dir, 'loop.pid')) || '').trim()) || 0;
      return `${l.n}:${alive(pid) ? 1 : 0}`;
    })
    .join(',');
  const bucket = Math.floor(now / 15_000);
  return `${files}|${runtime}|${bucket}`;
}