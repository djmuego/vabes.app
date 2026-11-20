/** Pin a released owner page and build only the existing voice overlay and its exact patch. */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, join, sep } from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { Script } from 'node:vm';
import { prepareMessageControlPage } from './message-control-handoff.mjs';
import { prepareMessageReportPage } from './message-report-handoff.mjs';

const [source, expectedHash, directory] = process.argv.slice(2);
if (!source || !/^[a-f0-9]{64}$/.test(expectedHash || '') || !directory)
  throw Error('Usage: node prepare-voice-overlay.mjs <READY-owner.html> <sha256> <new-output-directory>');
const input = resolve(source), output = resolve(directory);
if (input.toLowerCase().startsWith((output + sep).toLowerCase())) throw Error('Source must be outside the output directory');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const before = await readFile(input);
if (sha(before) !== expectedHash) throw Error('Owner preimage SHA256 mismatch; no output written');
const compose = text => prepareMessageReportPage(prepareMessageControlPage(text, { projectNavigation: true }));
const after = compose(before.toString('utf8'));
if (compose(after) !== after) throw Error('Voice overlay is not idempotent');
let scripts = 0;
for (const [, attributes, code] of after.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
  if (/\b(?:src|type)\s*=/.test(attributes)) continue;
  new Script(code); scripts++;
}
await mkdir(output);
await writeFile(join(output, 'preimage.html'), before, { flag: 'wx' });
await writeFile(join(output, 'candidate.voice.html'), after, { flag: 'wx' });
const diff = spawnSync('git', ['diff', '--no-index', '--no-ext-diff', '--no-color', '--', 'preimage.html', 'candidate.voice.html'], { cwd: output, encoding: 'utf8', windowsHide: true });
if (![0, 1].includes(diff.status)) throw Error(`Could not build voice patch: ${diff.stderr}`);
const patch = diff.stdout
  .replace(/^diff --git a\/preimage\.html b\/candidate\.voice\.html$/m, 'diff --git a/app/index.html b/app/index.html')
  .replace(/^--- a\/preimage\.html$/m, '--- a/app/index.html')
  .replace(/^\+\+\+ b\/candidate\.voice\.html$/m, '+++ b/app/index.html');
await writeFile(join(output, 'voice-overlay.patch'), patch, { flag: 'wx' });
if (sha(await readFile(input)) !== expectedHash) throw Error('Owner source changed during composition');
const manifest = { source: input, sourceSha256: expectedHash, preimage: join(output, 'preimage.html'),
  candidate: join(output, 'candidate.voice.html'), candidateSha256: sha(after),
  patch: join(output, 'voice-overlay.patch'), patchSha256: sha(patch),
  baseVoiceImplementation: '1e0426366bbc4258210c48a09b8bf82622f5d942',
  createdAt: new Date().toISOString(), inlineScriptsParsed: scripts, sourceUnchanged: true };
await writeFile(join(output, 'stage.json'), JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx' });
console.log(JSON.stringify(manifest, null, 2));
