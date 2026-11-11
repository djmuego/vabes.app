import test from 'node:test';
import assert from 'node:assert/strict';
import { clubComedyAction, clubComedyCooldown, crewReadableScale } from '../src/live/cityMischief.ts';
import { breakWorkPose, BREAK_ACTIONS } from '../src/components/groundCrewBreak.ts';
import { pickCityLine, cityHero } from '../src/live/cityDialogue.ts';

const input = {style:'mischievous',now:20,nextAt:10,ordinal:0,clubVisible:true,workOnly:false,leadAssigned:false,partnerAssigned:false,freeCount:2};
test('club comedy is exclusive to the requested leisure mode and never pulls real workers', () => {
  assert.equal(clubComedyAction(input),'clubFoam');
  assert.equal(clubComedyAction({...input,ordinal:1}),'clubCourier');
  for (const patch of [{style:'professional'},{style:'respectful'},{style:'playful'},{leadAssigned:true},{partnerAssigned:true},{workOnly:true},{clubVisible:false},{freeCount:1},{now:9}]) {
    assert.equal(clubComedyAction({...input,...patch}),null,JSON.stringify(patch));
  }
});
test('club cooldown is bounded and quiet mode has more breathing room', () => {
  assert.equal(clubComedyCooldown(true),42);
  assert.equal(clubComedyCooldown(false),25);
  const next = input.now + clubComedyCooldown(false);
  assert.equal(clubComedyAction({...input,nextAt:next,now:next-.1}),null);
  assert.ok(clubComedyAction({...input,nextAt:next,now:next}));
});
test('the two new scenes have distinct roles, props and neutral finite endpoints', () => {
  const traces=[];
  for (const id of ['clubFoam','clubCourier']) {
    assert.equal(BREAK_ACTIONS[id].amenity,'club');
    const frames=Array.from({length:31},(_,i)=>breakWorkPose(id,i/30,1));
    const partner=Array.from({length:31},(_,i)=>breakWorkPose(id,i/30,1,true));
    assert.notDeepEqual(frames,partner);
    for(const pose of frames) assert.ok([pose.bob,pose.head,pose.angle,pose.shiftX??0,...Object.values(pose.rig)].every(Number.isFinite));
    assert.equal(frames[0].tool,'');assert.equal(frames.at(-1).tool,'');
    traces.push(JSON.stringify(frames));
  }
  assert.notEqual(traces[0],traces[1]);
  assert.ok(breakWorkPose('clubFoam',.4,1).tool.includes('foam'));
  assert.equal(breakWorkPose('clubCourier',.7,1).tool,'');
  assert.equal(breakWorkPose('clubCourier',.7,1,true).tool,'clubParcel');
});
test('mischievous profiles remain named and work animations have neutral captions', () => {
  assert.ok(cityHero('02-bid').mischievous.includes('крошки'));
  const work={heroId:'02-bid',kind:'work',action:'projectWork'};
  assert.equal(pickCityLine(work,'mischievous',2).text,'На площадке.');
  const lead=pickCityLine({heroId:'07-pip',kind:'peer',action:'clubFoam'},'mischievous',0);
  const reply=pickCityLine({heroId:'08-patch',kind:'peer',action:'clubFoam',reply:true},'mischievous',0);
  assert.notEqual(lead.text,reply.text);
});
test('hero readability grows gently when zooming out and never grows without bound', () => {
  assert.equal(crewReadableScale(1),1);
  assert.ok(crewReadableScale(.5)>1);
  assert.equal(crewReadableScale(.001),1.55);
  assert.equal(crewReadableScale(10),.9);
  assert.equal(crewReadableScale(NaN),1);
});
