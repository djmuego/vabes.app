import assert from 'node:assert/strict';
import test from 'node:test';
import { truckDeliveryDue, truckDeliveryCooldown } from '../src/live/truckDelivery.ts';
import { truckDriverPose } from '../src/components/groundCrewMotion.ts';
import { TOOL_ART } from '../src/components/groundCrewTools.ts';

const eligible = { construction:true, active:true, readiness:34, warehouse:true,
  workIndex:3, now:22, nextGlobal:18, nextProject:0, busy:false };

test('delivery starts only at an incomplete active construction site with a warehouse', () => {
  assert.equal(truckDeliveryDue(eligible), true);
  for (const change of [{construction:false},{active:false},{readiness:100},{warehouse:false},
    {workIndex:1},{now:17},{busy:true},{nextProject:30},{nextGlobal:30}]) {
    assert.equal(truckDeliveryDue({...eligible,...change}), false, JSON.stringify(change));
  }
  assert.equal(truckDeliveryDue({...eligible,readiness:null}), true);
});

test('later deliveries remain staggered and need an eligible supply turn', () => {
  const resumed = {...eligible, now:170, nextProject:150, nextGlobal:140};
  assert.equal(truckDeliveryDue(resumed), false);
  assert.equal(truckDeliveryDue({...resumed,workIndex:7}), true);
  const cooldown = truckDeliveryCooldown('pulsatoria');
  assert.ok(cooldown>=110 && cooldown<=135);
  assert.equal(cooldown, truckDeliveryCooldown('pulsatoria'));
});

test('truck driver stays seated and visible through loading, tipping and empty departure', () => {
  for (const facing of [-1,1]) {
    const empty = truckDriverPose(10,facing,0);
    const loaded = truckDriverPose(50,facing,1);
    const tipping = truckDriverPose(0,facing,1,.54);
    const settled = truckDriverPose(0,facing,1,.98);
    const returning = truckDriverPose(22,facing,0);
    for (const pose of [empty,loaded,tipping,settled,returning]) {
      assert.equal(pose.machine.id,'gravelTruck');
      assert.equal(pose.shiftX,facing*36);
      assert.ok(pose.rig.kneeL>0);
      assert.ok(Object.values(pose.machine).filter(n=>typeof n==='number').every(Number.isFinite));
      assert.equal(pose.tool,'');
    }
    assert.equal(empty.machine.cargo,0);
    assert.equal(loaded.machine.cargo,1);
    assert.ok(tipping.machine.bucket < -20);
    assert.ok(tipping.machine.material>0);
    assert.equal(tipping.machine.spin,0);
    assert.equal(settled.machine.cargo,0);
    assert.equal(settled.machine.bucket,0);
    assert.equal(returning.machine.cargo,0);
    assert.equal(returning.machine.material,0);
    assert.equal(returning.machine.bucket,0);
    assert.notEqual(returning.machine.spin,loaded.machine.spin);
  }
  assert.match(TOOL_ART.gravelTruck,/data-machine-part="cargo"/);
});
