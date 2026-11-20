import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import vm from 'node:vm';
import ts from 'typescript';

const assetRoot = new URL('../src/assets/city-voice/cartoon-v02/',import.meta.url);
const manifest = JSON.parse(fs.readFileSync(new URL('manifest.json',assetRoot),'utf8'));
const read = path => fs.readFileSync(new URL(path,import.meta.url),'utf8');
const systemRoot = new URL('../src/assets/system-voice/',import.meta.url);
const systemManifest = JSON.parse(fs.readFileSync(new URL('manifest.json',systemRoot),'utf8'));
const systemSource = new URL('../../../brand/agents/system-event-voice-v01/',import.meta.url);
const systemTexts = new Map([
  ['system.build.passed','Сборка готова.'],
  ['system.tests.passed','Проверки пройдены.'],
  ['system.owner.answer_needed','Нужен ваш ответ.'],
]);

test('all nine heroes have the four new ElevenLabs clips with verified local bytes', () => {
  const heroes = new Map();
  for (const [file,entry] of Object.entries(manifest)) {
    assert.equal(entry.provider,'elevenlabs');
    assert.equal(entry.model,'eleven_v3');
    const bytes = fs.readFileSync(new URL(file,assetRoot));
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),entry.sha256);
    assert.equal(entry.clips.length,1);
    const [text,offset,duration] = entry.clips[0];
    assert.equal(offset,0);
    assert.ok(duration >= .18 && duration < 8);
    const texts = heroes.get(entry.heroId) ?? new Set(); texts.add(text); heroes.set(entry.heroId,texts);
  }
  assert.equal(heroes.size,9);
  for (const texts of heroes.values()) assert.deepEqual([...texts].sort(),['Приступаю.','Разбираюсь.','Нужен ваш ответ.','В работе.'].sort());
});

test('exactly three system recordings retain the original verified audio and common narrator', () => {
  const source = JSON.parse(fs.readFileSync(new URL('manifest.json',systemSource),'utf8'));
  assert.deepEqual(systemManifest.clips.map(clip=>clip.id), [...systemTexts.keys()]);
  assert.deepEqual(fs.readdirSync(systemRoot).sort(), ['manifest.json',...systemManifest.clips.map(clip=>clip.id+'.mp3')].sort());
  for (const clip of systemManifest.clips) {
    const original = source.clips.find(entry=>entry.id===clip.id);
    assert.equal(clip.text,systemTexts.get(clip.id));
    assert.equal(clip.text,original.text);
    assert.equal(clip.durationSeconds,original.durationSeconds);
    assert.equal(clip.sha256,original.sha256);
    assert.equal(systemManifest.voiceId,original.voiceId);
    assert.equal(systemManifest.modelId,original.modelId);
    const bytes = fs.readFileSync(new URL(clip.id+'.mp3',systemRoot));
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),clip.sha256);
    assert.ok(bytes.equals(fs.readFileSync(new URL(original.file,systemSource))));
  }
});

test('the real registry separates the system narrator from all nine heroes and retired announcers', () => {
  let registered;
  const requested=[];
  const module={exports:{}};
  const compiled=ts.transpileModule(read('../src/live/cityVoiceBank.ts'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
  vm.runInNewContext(compiled.replaceAll('import.meta.glob','glob'), {
    module,exports:module.exports,
    glob(pattern) {
      requested.push(pattern);
      if (pattern.endsWith('/cartoon-v02/manifest.json')) return {[pattern]:manifest};
      if (pattern.endsWith('/system-voice/manifest.json')) return {[pattern]:systemManifest};
      if (pattern.endsWith('/system-voice/*.mp3')) return Object.fromEntries(systemManifest.clips.map(({id})=>
        ['../assets/system-voice/'+id+'.mp3','data:audio/mpeg;base64,'+fs.readFileSync(new URL(id+'.mp3',systemRoot)).toString('base64')]));
      if (pattern.endsWith('/cartoon-v02/*.mp3')) return Object.fromEntries(Object.keys(manifest).map(file=>['../assets/city-voice/cartoon-v02/'+file,'data:audio/mpeg;base64,'+fs.readFileSync(new URL(file,assetRoot)).toString('base64')]));
      return {};
    },
    require(name) {
      if(name==='./cityDialect') return {registerCityDialectVoices(){},registerCityHumanVoices(bank){registered=bank;}};
      if(name==='../assets/city-voice/catalog.json') return {default:{clips:[]}};
      throw new Error(name);
    },
  });
  assert.equal(module.exports.CITY_SYSTEM_NARRATOR,'system-vabes');
  assert.equal(registered.size,39);
  assert.equal([...registered.values()].filter(entry=>entry.heroId!=='system-vabes').length,36);
  for (const [id,text] of systemTexts) {
    const entry = registered.get(id);
    assert.equal(entry.heroId,'system-vabes');
    assert.equal(entry.clips[0][0],text);
    assert.equal(entry.clips[0][1],0);
  }
  const heroDecision = registered.get('01-vabes.answer_needed.mp3');
  const systemDecision = registered.get('system.owner.answer_needed');
  assert.equal(heroDecision.heroId,'01-vabes');
  assert.equal(heroDecision.clips[0][0],systemDecision.clips[0][0]);
  assert.notEqual(heroDecision.url,systemDecision.url);
  assert.ok(requested.every(path=>!path.includes('/approved/')));
  for(const entry of registered.values()) assert.ok(entry.url.startsWith('data:audio/'));
});
