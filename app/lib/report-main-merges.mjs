import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

// Local checkouts per project key; first path with a .git wins. Missing repos are skipped.
export const REPO_PATHS = {
  luna: ['D:\\project\\AI-Assistant-Luna', 'D:\\project\\AI-Assistant-Luna\\luna'],
  webmoon: ['D:\\project\\webmoon'],
  pulsatoria: ['D:\\project\\katusha.halp'],
  vabes: ['D:\\project\\vabes.app'],
  redhub: ['D:\\project\\Red-Hub-Pro\\github-repository'],
};
const TIMEOUT_MS = 3000;
const cache = new Map();

// Read-only git (never fetch/pull/push). Returns stdout or null on any failure/timeout.
export function runGit(repo, args) {
  try { return execFileSync('git', ['-C', repo, '--no-optional-locks', ...args], { encoding: 'utf8', timeout: TIMEOUT_MS, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return null; }
}

export function parseMainLog(stdout, { key, project, eventDay }) {
  const events = [];
  for (const line of String(stdout || '').split(/\r?\n/)) {
    const [hash, ct, ...rest] = line.split('\t');
    const sec = Number(ct);
    if (!hash || !Number.isFinite(sec)) continue;
    const subject = rest.join('\t');
    const short = hash.slice(0, 8), t = sec * 1000;
    events.push({ t, date: eventDay(t), n: 0, key, project, lane: 'main', vendor: '', model: '', type: 'RELEASE', item: short, ru: '', title: '', text: subject, dur: null, exit: null, raw: `RELEASE main ${short} ${subject}`, source: 'main-merge' });
  }
  return events;
}

export function mainMergeEvents(projects, { fromT, toT, inRange, eventDay, git = runGit, paths = REPO_PATHS, exists = existsSync }) {
  const out = [];
  const since = new Date(fromT).toISOString(), until = Number.isFinite(toT) ? new Date(toT).toISOString() : 'now';
  for (const p of projects) {
    const repo = (paths[p.key] || []).find(r => exists(r + '\\.git') || exists(r + '/.git'));
    if (!repo) continue;
    const head = git(repo, ['rev-parse', 'origin/main']);
    if (head == null) continue;
    const ck = [repo, head.trim(), since, until].join('\u0000');
    if (!cache.has(ck)) cache.set(ck, git(repo, ['log', '--first-parent', 'origin/main', `--since=${since}`, `--until=${until}`, '--pretty=format:%H%x09%ct%x09%s']) || '');
    out.push(...parseMainLog(cache.get(ck), { key: p.key, project: p.name, eventDay }).filter(e => inRange(e.t)));
  }
  return out;
}
