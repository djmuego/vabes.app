import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import vm from 'node:vm';
import { prepareMessageControlPage } from './message-control-handoff.mjs';

const root = process.env.VABES_NAV_ROOT || fileURLToPath(new URL('../../../codex-project-interior-1119/', import.meta.url));
const sha = value => createHash('sha256').update(value).digest('hex');
const pins = { standalone: '626cb261c6568815379cfa902fc04d782df5775acd5cbd06481cead245d2b6d0', combined: '45efa97110b7e59bd84216abf621d51d8bf4c58db0de412883e22b16769a1b09', composed: '355f362adba4a8767f25862e3ffe317467431ab617603290eb9a2ca7abfa97f5' };
const staged = [];

for (const [variant, hash] of Object.entries(pins)) {
  test(`${variant}: pin exact stage, apply voice only, parse, preserve navigation/menu and repeat safely`, async () => {
    const path = variant === 'composed' ? join(root, '.tmp/project-composition-1120/verified/index.html') : join(root, '.tmp/project-nav-1120/verified', variant + '.html');
    const before = await readFile(path, 'utf8'); assert.equal(sha(before), hash);
    assert.throws(() => prepareMessageControlPage(before), /anchor/);
    const after = prepareMessageControlPage(before, { projectNavigation: true });
    assert.equal(prepareMessageControlPage(after, { projectNavigation: true }), after);
    assert.throws(() => prepareMessageControlPage(after.replace('CHAT_MESSAGE_RETURN=null;setChatsHubProjectKey', 'setChatsHubProjectKey'), { projectNavigation: true }), /Partial/);
    for (const [start, end] of [
      ['<!-- VABES_PROJECT_PLAN_LAUNCH_START -->', '<!-- VABES_PROJECT_PLAN_LAUNCH_END -->'],
      ['function openProjectArchitectChat(){', '\n}\n'],
      ["window.addEventListener('hashchange',()=>{if(ROUTE_HASH_SUPPRESS", '</script>'],
      ['function openProjectWorkspace(', 'function projectListDescription('],
      ['function openChatsProjectAppearanceMenu(', 'function openChatsProjectAppearanceDialog('],
    ]) {
      const begin = before.indexOf(start), finish = before.indexOf(end, begin + start.length);
      assert.ok(begin >= 0 && finish > begin); assert.ok(after.includes(before.slice(begin, finish)), start);
    }
    let scripts = 0;
    for (const [, attrs, code] of after.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
      if (/\b(?:src|type)\s*=/.test(attrs)) continue;
      new vm.Script(code); scripts++;
    }
    assert.ok(scripts >= 6);
    staged.push({ variant, sourcePath: path, sourceSha256: hash, candidateSha256: sha(after), scripts });
    if (process.env.VABES_VOICE_STAGE_DIR) {
      await mkdir(process.env.VABES_VOICE_STAGE_DIR, { recursive: true });
      await writeFile(join(process.env.VABES_VOICE_STAGE_DIR, variant + '.before.html'), before);
      await writeFile(join(process.env.VABES_VOICE_STAGE_DIR, variant + '.voice.html'), after);
    }
  });
}

test.after(async () => {
  if (process.env.VABES_VOICE_STAGE_DIR) {
    await mkdir(process.env.VABES_VOICE_STAGE_DIR, { recursive: true });
    await writeFile(join(process.env.VABES_VOICE_STAGE_DIR, 'stage.json'), JSON.stringify({ navigationHead: '980d439a0749b6a5ae2d672b42440e50ead28a7f', staged }, null, 2) + '\n');
  }
});
