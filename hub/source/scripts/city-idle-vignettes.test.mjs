import assert from 'node:assert/strict';
import test from 'node:test';
import { cityIdleVignette, idleCompanionTilt, idleStopClearOfWork } from '../src/live/cityIdleVignettes.ts';

const base = {now:60,nextAt:18,ordinal:0,live:true,workOnly:false,style:'playful',quiet:false,giftReady:true,gardenReady:true};

test('restorative scenes alternate gifts and garden care with bounded cooldowns', () => {
  assert.deepEqual(cityIdleVignette(base), {kind:'gift',action:'shareGingerbread',cooldown:42});
  assert.deepEqual(cityIdleVignette({...base,ordinal:1}), {kind:'garden',action:'waterPlant',cooldown:48});
  assert.equal(cityIdleVignette({...base,now:17}), null);
  assert.equal(cityIdleVignette({...base,live:false}), null);
  assert.equal(cityIdleVignette({...base,workOnly:true}), null);
  assert.equal(cityIdleVignette({...base,style:'professional',gardenReady:false}), null);
  const garden = [1,3,5].map(ordinal => cityIdleVignette({...base,ordinal,giftReady:false})?.action);
  assert.deepEqual(garden, ['waterPlant','prunePlant','fertilizePlant']);
});

const companion = (x, y = 0, state = {}) => ({at:{x,y}, assignment:null, job:null, ...state});

test('free characters tilt toward the closest idle neighbor and return toward neutral at range', () => {
  const actor = companion(0);
  const near = idleCompanionTilt(actor, [actor, companion(45), companion(-105)]);
  const far = idleCompanionTilt(actor, [actor, companion(95)]);
  assert.ok(near > far && far > 0 && near <= 8);
  assert.equal(idleCompanionTilt(actor, [companion(-45)]), -near);
  assert.equal(idleCompanionTilt(actor, [companion(120)]), 0);
  assert.equal(idleCompanionTilt(actor, [companion(0, 45)]), 0);
  assert.equal(idleCompanionTilt(actor, [companion(5)]), 0);
});

test('active, assigned, and cycling characters do not take part in idle glances', () => {
  const actor = companion(0);
  const assigned = companion(-20, 0, {assignment:'site'});
  const busy = companion(-24, 0, {job:{mode:'break',action:'highfive'}});
  const cyclist = companion(-30, 0, {job:{mode:'patrol',action:'cycleRide'}});
  const walker = companion(60, 0, {job:{mode:'patrol',action:null}});
  assert.equal(idleCompanionTilt(actor, [assigned, busy, cyclist]), 0);
  assert.equal(idleCompanionTilt(assigned, [actor]), 0);
  assert.ok(idleCompanionTilt(actor, [assigned, busy, cyclist, walker]) > 0);
  assert.ok(idleCompanionTilt(walker, [actor]) < 0);
});

test('idle stops stay clear of a fictional work-zone buffer', () => {
  const lots = [{entry:{x:50,y:50},perimeter:[{x:0,y:0},{x:100,y:0},{x:100,y:100},{x:0,y:100}]}];
  assert.equal(idleStopClearOfWork({x:245,y:50},lots), false);
  assert.equal(idleStopClearOfWork({x:260,y:50},lots), true);
  assert.equal(idleStopClearOfWork({x:50,y:50},lots), false);
  assert.equal(idleStopClearOfWork({x:0,y:0},[]), true);
});
