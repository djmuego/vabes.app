/** Stage the existing voice handoff on an explicitly pinned owner HTML, without editing that source. */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { createHash } from 'node:crypto';
import { Script } from 'node:vm';
import { prepareMessageControlPage } from './message-control-handoff.mjs';
import { prepareMessageReportPage } from './message-report-handoff.mjs';

const [source, expectedSha256, outputDirectory, reportOption] = process.argv.slice(2);
if (reportOption && reportOption !== '--report-lifecycle') throw Error('Unknown staging option');
if (!source || !/^[a-f0-9]{64}$/.test(expectedSha256 || '') || !outputDirectory) throw Error('Usage: node prepare-message-nav-recheck.mjs <owner.html> <sha256> <own-output-directory> [--report-lifecycle]');
const input = resolve(source), output = resolve(outputDirectory), target = join(output, 'candidate.voice.html');
const manifest = join(output, 'stage.json');
if ([target, manifest].some(path => path.toLowerCase() === input.toLowerCase())) throw Error('Source and fixture outputs must be distinct');
const sha = value => createHash('sha256').update(value).digest('hex');
const before = await readFile(input);
if (sha(before) !== expectedSha256) throw Error('Owner HTML differs from the named SHA256; obtain the exact READY source');
const voicePage = prepareMessageControlPage(before.toString('utf8'), { projectNavigation: true });
const after = reportOption ? prepareMessageReportPage(voicePage) : voicePage;
let scripts = 0;
for (const [, attrs, code] of after.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
  if (/\b(?:src|type)\s*=/.test(attrs)) continue;
  new Script(code); scripts++;
}
if (prepareMessageControlPage(after, { projectNavigation: true }) !== after) throw Error('Non-idempotent voice handoff');
if (reportOption && prepareMessageReportPage(after) !== after) throw Error('Non-idempotent report lifecycle handoff');
await mkdir(output, { recursive: true });
await writeFile(target, after, { flag: 'wx' });
await writeFile(manifest, JSON.stringify({ source: input, sourceSha256: expectedSha256, candidate: target, reportLifecycle: Boolean(reportOption),
  candidateSha256: sha(after), inlineScriptsParsed: scripts, sourceUnchanged: sha(await readFile(input)) === expectedSha256 }, null, 2) + '\n', { flag: 'wx' });
console.log(await readFile(manifest, 'utf8'));
