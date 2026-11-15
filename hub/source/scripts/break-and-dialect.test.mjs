import test from 'node:test';
import assert from 'node:assert/strict';
import { BREAK_ACTIONS, BREAK_ACTION_IDS, BREAK_TOOL_ART, breakWorkPose } from '../src/components/groundCrewBreak.ts';
import { pickCityDialect, armCityDialect, playCityRecordedDialect, playCityHumanClip, playCityChirp, registerCityDialectVoices, registerCityHumanVoices, stopCityDialect } from '../src/live/cityDialect.ts';
import { pickCityLine } from '../src/live/cityDialogue.ts';

test('all 17 break scenes settle and their paired roles are visibly distinct', () => {
  assert.equal(BREAK_ACTION_IDS.length, 17);
  assert.deepEqual(new Set(BREAK_ACTION_IDS.map(id => BREAK_ACTIONS[id].amenity)), new Set(['water','table','toilet','kiosk','club']));
  for (const id of BREAK_ACTION_IDS) {
    for (const end of [0, 1, NaN, Infinity]) {
      const pose = breakWorkPose(id, end, -1);
      assert.equal(pose.tool, '', id);
      assert.ok([pose.bob,pose.angle,pose.impact,pose.head,...Object.values(pose.rig)].every(n => n === 0), id);
    }
    const lead = Array.from({length:21}, (_,i)=>breakWorkPose(id,i/20,1));
    assert.ok(lead.some(frame=>Object.values(frame.rig).some(n=>n!==0)), id);
    if (BREAK_ACTIONS[id].paired) {
      const reply = Array.from({length:21}, (_,i)=>breakWorkPose(id,i/20,1,true));
      assert.notDeepEqual(lead, reply, id);
    }
  }
  assert.equal(Object.keys(BREAK_TOOL_ART).length, 14);
});

test('dialect syllables and Russian captions follow the same scene and use distinct replies', () => {
  const cue = { heroId:'06-sofa', kind:'peer', action:'kioskJam' };
  const start = pickCityDialect(cue, 2);
  const reply = pickCityDialect({ ...cue, reply:true }, 2);
  assert.notEqual(start.text, reply.text);
  assert.match(pickCityLine({heroId:'01-vabes',kind:'idle',action:'returnToTown'}, 'playful', 2).text, /проснулся/i);
  assert.match(pickCityLine({heroId:'01-vabes',kind:'alert',action:'crewAlarm'}, 'professional', 2).text, /общий сигнал/i);
  const chess = breakWorkPose('chessBreak', .52, 1);
  assert.equal(chess.sharedTool,'chessBoard');
  assert.equal(breakWorkPose('chessBreak', 1, 1).sharedTool, undefined);
  assert.notEqual(start.text, pickCityDialect({ kind:'work' }, 2).text);
  assert.notEqual(start.text, pickCityDialect(cue, 1).text);
  assert.match(pickCityLine(cue, 'playful', 2).text, /вафля/i);
  assert.match(pickCityLine({ ...cue, reply:true }, 'playful', 2).text, /автомат/i);
  assert.ok(start.sounds.every(([vowel, tone]) => /^[aeiou]$/.test(vowel) && tone>0));
});

test('the shared audio channel uses short recordings, actor-specific Russian clips and brief chirps', async () => {
  const notes = [];
  const samples = [];
  let ctx;
  const param = () => ({ setValueAtTime(){}, linearRampToValueAtTime(){}, exponentialRampToValueAtTime(){} });
  const node = () => ({ connect(){}, disconnect(){} });
  globalThis.document = { hidden:false };
  globalThis.AudioContext = class {
    state = 'suspended';
    currentTime = 0;
    destination = {};
    constructor(){ ctx=this; }
    async resume(){ this.state='running'; }
    async decodeAudioData(){ return {duration:5}; }
    createGain(){ return {...node(),gain:param()}; }
    createBufferSource(){ return {...node(),start(...args){samples.push(args);},stop(){}}; }
    createOscillator(){ return {...node(),frequency:param(),start(){notes.push(this.type);},stop(){}}; }
  };
  const url='data:audio/mpeg;base64,AA==';
  registerCityDialectVoices(new Map([['07-pip',{url,clips:[[0,1.6],[2,.45]]}]]));
  registerCityHumanVoices(new Map([['ada.mp3',{heroId:'03-ada',url,clips:[['Проверяю.',.1,.6]]}]]));
  try {
    assert.equal(playCityRecordedDialect('07-pip'),'unavailable');
    assert.equal(await armCityDialect(true,true),true);
    assert.equal(playCityRecordedDialect('07-pip'),'spoken');
    assert.deepEqual(samples[0].slice(1),[2,.45]);
    assert.equal(playCityChirp(0),'busy');
    ctx.currentTime=2;
    assert.equal(playCityHumanClip('07-pip','Проверяю.'),'unavailable');
    assert.equal(playCityHumanClip('03-ada','Проверяю.'),'spoken');
    ctx.currentTime=4;
    assert.equal(playCityRecordedDialect('06-sofa'),'unavailable');
    assert.equal(playCityChirp(0),'spoken');
    assert.deepEqual(notes,['sine']);
    globalThis.document.hidden=true;
    assert.equal(playCityRecordedDialect('07-pip'),'unavailable');
  } finally {
    stopCityDialect();
    delete globalThis.AudioContext;
    delete globalThis.document;
  }
});
