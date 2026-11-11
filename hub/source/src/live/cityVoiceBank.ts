import { registerCityDialectVoices, registerCityHumanVoices, type CityHumanVoiceAsset, type CityVoiceAsset } from './cityDialect';

import catalog from '../assets/city-voice/catalog.json';

const dialectUrls = import.meta.glob<string>('../assets/squora/*.mp3', {eager:true,import:'default',query:'?inline'});
const dialectClips = new Map<string,Array<CityVoiceAsset['clips'][number]>>();
const assets = new Map<string,CityVoiceAsset>();

function isClip(value: unknown): value is readonly [number,number] {
  return Array.isArray(value) && value.length === 2 &&
    Number.isFinite(value[0]) && value[0] >= 0 && Number.isFinite(value[1]) && value[1] >= .18;
}

for (const entry of catalog.clips) {
  if (entry.source !== 'user-recording' || !('live' in entry) || !entry.live) continue;
  const clip = [entry.start,entry.duration];
  if (!isClip(clip)) continue;
  const clips = dialectClips.get(entry.heroId) ?? [];
  const pitchRate = 'pitchRate' in entry && typeof entry.pitchRate === 'number' && Number.isFinite(entry.pitchRate) ? entry.pitchRate : 1;
  const gain = 'gain' in entry && typeof entry.gain === 'number' && Number.isFinite(entry.gain) ? entry.gain : 1;
  clips.push([clip[0],clip[1],pitchRate,gain]);
  dialectClips.set(entry.heroId,clips);
}
for (const [heroId,clips] of dialectClips) {
  const url = dialectUrls['../assets/squora/' + heroId + '.mp3'];
  if (url) assets.set(heroId,{url,clips});
}
registerCityDialectVoices(assets);

const humanUrls = import.meta.glob<string>('../assets/city-voice/cartoon-v02/*.mp3', {eager:true,import:'default',query:'?inline'});
const humanManifests = import.meta.glob<unknown>('../assets/city-voice/cartoon-v02/manifest.json', {eager:true,import:'default'});
const humanManifest = Object.values(humanManifests)[0];
const humanAssets = new Map<string,CityHumanVoiceAsset>();

if (humanManifest && typeof humanManifest === 'object') {
  for (const [file,entry] of Object.entries(humanManifest)) {
    if (!entry || typeof entry !== 'object' || typeof entry.heroId !== 'string' || !Array.isArray(entry.clips)) continue;
    const url = humanUrls['../assets/city-voice/cartoon-v02/' + file];
    if (!url) continue;
    const clips = entry.clips.filter((row:unknown): row is [string,number,number] =>
      Array.isArray(row) && row.length === 3 && typeof row[0] === 'string' && isClip(row.slice(1)));
    if (clips.length) humanAssets.set(file,{heroId:entry.heroId,url,clips});
  }
}
export const CITY_SYSTEM_NARRATOR = 'system-vabes';
const systemUrls = import.meta.glob<string>('../assets/system-voice/*.mp3', {eager:true,import:'default',query:'?inline'});
const systemManifests = import.meta.glob<{clips: Array<{id:string; text:string; durationSeconds:number}>}>(
  '../assets/system-voice/manifest.json', {eager:true,import:'default'});
for (const {id, text, durationSeconds} of Object.values(systemManifests)[0]?.clips ?? []) {
  const url = systemUrls['../assets/system-voice/' + id + '.mp3'];
  if (url && isClip([0,durationSeconds])) humanAssets.set(id,{heroId:CITY_SYSTEM_NARRATOR,url,clips:[[text,0,durationSeconds]]});
}
registerCityHumanVoices(humanAssets);
