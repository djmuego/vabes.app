import test from 'node:test';
import assert from 'node:assert/strict';
import voiceLock from './lib/hero-voice-lock.cjs';

const { HERO_IDS, validateVoiceCast, getHeroVoice, assertVoiceBinding } = voiceLock;
function fixture() {
  return {schemaVersion:1,registryId:'vabes-voice-cast-v1',provider:'elevenlabs',modelId:'eleven_v3',heroes:HERO_IDS.map((heroId,index)=>({heroId,name:heroId,identityId:heroId,voiceId:`testVoice${String(index).padStart(11,'0')}`}))};
}
const binding = (cast,id=HERO_IDS[0]) => ({heroId:id,voiceId:getHeroVoice(cast,id).voiceId,provider:cast.provider,modelId:cast.modelId});

test('valid registry binds exactly nine stable hero IDs to distinct voices', () => {
  const cast=validateVoiceCast(fixture());
  assert.equal(cast.heroes.length,9);
  for (const id of HERO_IDS) assert.equal(assertVoiceBinding(cast,binding(cast,id)).heroId,id);
});

test('missing, duplicated, or renamed hero identities are rejected', () => {
  const missing=fixture();missing.heroes.pop();assert.throws(()=>validateVoiceCast(missing),/nine/);
  const duplicate=fixture();duplicate.heroes[1].heroId=duplicate.heroes[0].heroId;assert.throws(()=>validateVoiceCast(duplicate),/duplicate/);
  const renamed=fixture();renamed.heroes[1].heroId='02-bik';assert.throws(()=>validateVoiceCast(renamed),/Unknown/);
  assert.throws(()=>getHeroVoice(fixture(),'unknown'),/Unknown/);
});

test('one hero cannot silently inherit another hero voice', () => {
  const cast=fixture();
  assert.throws(()=>assertVoiceBinding(cast,{...binding(cast),voiceId:cast.heroes[1].voiceId}),/mismatch/);
  const duplicate=fixture();duplicate.heroes[1].voiceId=duplicate.heroes[0].voiceId;assert.throws(()=>validateVoiceCast(duplicate),/duplicate/);
});

test('unknown voice IDs and provider/model fallbacks are rejected', () => {
  const cast=fixture();
  for (const patch of [{voiceId:'differentVoiceId99999'},{voiceId:null},{provider:'browser'},{provider:undefined},{modelId:'eleven_flash_v2_5'},{modelId:undefined}]) {
    assert.throws(()=>assertVoiceBinding(cast,{...binding(cast),...patch}),/mismatch/);
  }
  for (const patch of [{provider:'browser'},{modelId:'eleven_flash_v2_5'},{schemaVersion:2}]) assert.throws(()=>validateVoiceCast({...fixture(),...patch}));
});

test('invalid registry shape and malformed voice IDs fail closed', () => {
  for (const cast of [null,{},[],{...fixture(),heroes:null}]) assert.throws(()=>validateVoiceCast(cast));
  for (const voiceId of ['',null,'short','voice with spaces!!!',20]) {
    const cast=fixture();cast.heroes[0].voiceId=voiceId;assert.throws(()=>validateVoiceCast(cast),/voice ID/);
  }
});
