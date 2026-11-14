import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { resolve, relative, sep, dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import voiceLock from './lib/hero-voice-lock.cjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cast = voiceLock.readVoiceCast(root);
const source = resolve(root, 'brand/agents/city-cartoon-voice-v02');
const destination = resolve(root, 'hub/source/src/assets/city-voice/cartoon-v02');
const manifest = JSON.parse(await readFile(resolve(source, 'manifest.json'), 'utf8'));
const heroes = new Set(['01-vabes','02-bid','03-ada','04-ori','05-evi','06-sofa','07-pip','08-patch','09-adam']);
const lines = new Map([['start','Приступаю.'],['investigate','Разбираюсь.'],['answer_needed','Нужен ваш ответ.'],['working','В работе.']]);
const catalog = {};
const copies = [];
for (const clip of manifest.clips ?? []) {
  voiceLock.assertVoiceBinding(cast,{heroId:clip.heroId,voiceId:clip.voiceId,modelId:clip.modelId,provider:clip.provider});
  if (!heroes.has(clip.heroId) || lines.get(clip.lineId) !== clip.text || clip.provider !== 'elevenlabs') throw new Error('Unexpected voice identity or phrase');
  if (!(clip.durationSeconds >= .18 && clip.durationSeconds < 8)) throw new Error('Invalid clip duration');
  const input = resolve(source, clip.file);
  if (relative(source, input).startsWith('..'+sep) || !input.startsWith(source+sep)) throw new Error('Unsafe asset path');
  const bytes = await readFile(input);
  const hash = createHash('sha256').update(bytes).digest('hex');
  if (hash !== clip.sha256) throw new Error('Audio hash mismatch');
  const file = `${clip.heroId}.${clip.lineId}.mp3`;
  if (catalog[file]) throw new Error('Duplicate audio identity');
  catalog[file] = {heroId:clip.heroId,provider:clip.provider,voiceId:clip.voiceId,model:clip.modelId,sha256:hash,clips:[[clip.text,0,clip.durationSeconds]]};
  copies.push([input,resolve(destination,file)]);
}
if (copies.length !== heroes.size*lines.size) throw new Error('Incomplete cartoon voice bank');
await mkdir(destination,{recursive:true});
for (const [input,output] of copies) await copyFile(input,output);
await writeFile(resolve(destination,'manifest.json'),JSON.stringify(catalog,null,2)+'\n','utf8');
console.log(JSON.stringify({installed:copies.length,heroes:heroes.size,destination}));
