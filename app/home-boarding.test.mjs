import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
const c=vm.createContext({});vm.runInContext(await readFile(new URL('./home-ship-model.js',import.meta.url),'utf8'),c);const api=c.VabesShipModel;
test('boarding refuses full craft and chooses only free slots without replacing occupants',()=>{
 const fleet=api.validate({main:'original',extras:[{id:'ship:full',variant:'01-classic',pilot:'hero:03-ada'},{id:'ship:room',variant:'04-honeycomb',pilot:'hero:04-ori',seats:['hero:05-evi',null,'hero:02-bid','hero:06-sofa']}]});
 assert.equal(api.boardingSlot(fleet,'ship:full','hero:08-patch'),null);
 assert.equal(api.boardingSlot(fleet,'ship:room','hero:08-patch',.5,.35),'1');
 assert.ok(api.boardingSlots(fleet,'main','hero:08-patch').length);
 assert.ok(api.boardingSlot(fleet,'main','hero:08-patch',.5,.35));
 assert.equal(fleet.extras[0].pilot,'hero:03-ada');
 assert.equal(api.boardingSlot(fleet,'ship:full','hero:03-ada'),'pilot');
});
test('upgradeMainForBoarding adds honeycomb seats on original hull',()=>{
 const fleet=api.validate({main:'original',extras:[]});
 const next=api.upgradeMainForBoarding(fleet);
 assert.equal(next.main,'04-honeycomb');
 assert.equal(next.mainSeats.length,4);
});
test('main hull capacity counts its actual passenger slots and validates the hero',()=>{
 const fleet=api.validate({main:'04-honeycomb',mainSeats:['hero:03-ada','hero:04-ori','hero:05-evi','hero:02-bid'],extras:[]});
 assert.equal(api.boardingSlot(fleet,'main','hero:08-patch'),null);
 assert.equal(api.boardingSlot(fleet,'main','hero:fake'),null);
 const open=api.clearHero(fleet,'hero:05-evi');assert.equal(api.boardingSlot(open,'main','hero:08-patch'),'2');
});
