// Offline identity guard. Never calls a speech provider or reads credentials.
const fs = require('node:fs');
const path = require('node:path');

const HERO_IDS = Object.freeze(['01-vabes', '02-bid', '03-ada', '04-ori', '05-evi', '06-sofa', '07-pip', '08-patch', '09-adam']);
const PROVIDER = 'elevenlabs';
const MODEL_ID = 'eleven_v3';

function validateVoiceCast(cast) {
  if (!cast || cast.schemaVersion !== 1 || cast.registryId !== 'vabes-voice-cast-v1') throw new Error('Unsupported hero voice registry');
  if (cast.provider !== PROVIDER || cast.modelId !== MODEL_ID) throw new Error('Hero voice provider/model drift');
  if (!Array.isArray(cast.heroes) || cast.heroes.length !== HERO_IDS.length) throw new Error('Voice registry must contain all nine heroes');
  const ids = new Set();
  const voices = new Set();
  for (const hero of cast.heroes) {
    if (!hero || !HERO_IDS.includes(hero.heroId) || ids.has(hero.heroId)) throw new Error('Unknown or duplicate hero identity in voice registry');
    if (typeof hero.voiceId !== 'string' || !/^[A-Za-z0-9]{20}$/.test(hero.voiceId) || voices.has(hero.voiceId)) throw new Error('Invalid or duplicate hero voice ID');
    if (typeof hero.name !== 'string' || !hero.name.trim() || typeof hero.identityId !== 'string' || !hero.identityId.trim()) throw new Error('Missing stable hero name or identity');
    ids.add(hero.heroId);
    voices.add(hero.voiceId);
  }
  return cast;
}

function readVoiceCast(root) {
  return validateVoiceCast(JSON.parse(fs.readFileSync(path.join(root, 'brand/agents/voice-cast-v01.json'), 'utf8')));
}

function getHeroVoice(cast, id) {
  const hero = cast?.heroes?.find(entry => entry.heroId === id);
  if (!hero || !HERO_IDS.includes(id)) throw new Error(`Unknown hero voice identity: ${String(id)}`);
  return hero;
}

function assertVoiceBinding(cast, binding) {
  const hero = getHeroVoice(cast, binding?.heroId);
  if (binding.provider !== cast.provider || binding.modelId !== cast.modelId || binding.voiceId !== hero.voiceId) {
    throw new Error(`Locked voice binding mismatch for ${hero.heroId}`);
  }
  return hero;
}

module.exports = { HERO_IDS, validateVoiceCast, readVoiceCast, getHeroVoice, assertVoiceBinding };
