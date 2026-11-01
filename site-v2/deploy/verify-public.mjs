/* Checks every public page of the new release: HTTP 200 and byte-equal to site-v2/dist. Writes .tmp/deploy-<rel>-verify.json */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), dist = path.join(root, 'site-v2', 'dist');
const rel = process.argv[2] || 'site-v2';
const manifest = JSON.parse(fs.readFileSync(path.join(dist, 'release-manifest.json'), 'utf8'));
const report = { release: rel, checkedAt: new Date().toISOString(), pages: [], errors: [] };
for (const route of manifest.routes) for (const lang of ['en', 'ru']) {
  const rp = (lang === 'ru' ? 'ru/' : '') + route, url = 'https://vabes.app/' + rp;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(20000), headers: { 'cache-control': 'no-cache' } });
    const body = Buffer.from(await r.arrayBuffer()), local = fs.readFileSync(path.join(dist, rp, 'index.html'));
    const ok = r.status === 200 && body.equals(local); report.pages.push({ url, status: r.status, ok }); if (!ok) report.errors.push(url);
  } catch (e) { report.errors.push(url + ' ' + e.message); }
}
fs.mkdirSync(path.join(root, '.tmp'), { recursive: true });
fs.writeFileSync(path.join(root, '.tmp', 'deploy-' + rel + '-verify.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ release: rel, pages: report.pages.length, ok: report.pages.filter(p => p.ok).length, errors: report.errors }, null, 1));
if (report.errors.length) process.exitCode = 1;
