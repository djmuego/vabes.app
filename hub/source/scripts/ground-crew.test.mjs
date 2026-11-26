import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ACTION_IDS, GAIT_IDS, PEER_ACTIONS, PROJECT_ACTIONS, SOLO_PROJECT_ACTIONS, TEAM_PROJECT_ACTIONS, MACHINE_PROJECT_ACTIONS, VEHICLE_PROJECT_ACTIONS, vehicleTravelPose,
  carryPose, groundPath, groundPoint, walkPose, workPose,
} from '../src/components/groundCrewMotion.ts';
import { TOOL_ART } from '../src/components/groundCrewTools.ts';
import { BREAK_ACTIONS } from '../src/components/groundCrewBreak.ts';

function finitePose({ rig, ...pose }) {
  return [...Object.values(rig), ...Object.values(pose).filter((n) => typeof n === 'number')].every(Number.isFinite);
}

test('all twenty gaits have distinct finite left and right foot motion', () => {
  assert.equal(GAIT_IDS.length, 20);
  const traces = GAIT_IDS.map((id) => {
    const frames = Array.from({ length: 31 }, (_, i) => walkPose(id, i * 1.9, -1));
    assert.ok(frames.every(finitePose), id);
    assert.ok(frames.some(({ rig }) => rig.footLiftL > 0 && rig.strideL !== rig.strideR), id);
    assert.ok(frames.some(({ rig }) => rig.footLiftR > 0), id);
    return JSON.stringify(frames);
  });
  assert.equal(new Set(traces).size, GAIT_IDS.length);
});

test('each action has a unique trajectory and settles before the walk back', () => {
  assert.equal(PROJECT_ACTIONS.length, 40);
  assert.equal(PEER_ACTIONS.length, 25 + Object.keys(BREAK_ACTIONS).length);
  assert.equal(SOLO_PROJECT_ACTIONS.length, 30);
  assert.equal(TEAM_PROJECT_ACTIONS.length, 10);
  const traces = ACTION_IDS.map((id) => {
    const frames = Array.from({ length: 31 }, (_, i) => workPose(id, i / 30, -1));
    assert.ok(frames.every(finitePose), id);
    assert.ok(frames.some(({ rig }) => Object.values(rig).some((n) => n !== 0)), id);
    for (const endpoint of [frames[0], frames[30]]) {
      assert.ok(Object.values(endpoint.rig).every((n) => n === 0), id);
      assert.equal(endpoint.tool, '', id);
    }
    return JSON.stringify(frames);
  });
  assert.equal(new Set(traces).size, ACTION_IDS.length);
  assert.equal(workPose('handoff', .7, 1, true).tool, 'crate');
  assert.equal(workPose('handoff', .7, 1).tool, '');
  assert.ok(workPose('snowball', .58, 1).airborne > 0);
});

test('sparring trades turns, feints recoil, and the high kick stays on one leg', () => {
  assert.ok(workPose('spar', .35, 1).rig.reachR > .4);
  assert.ok(workPose('spar', .35, -1, true).shiftX > 0);
  assert.ok(workPose('spar', .5, -1, true).rig.reachL > .4);
  assert.ok(workPose('feint', .4, -1, true).squash > .05);
  assert.ok(workPose('airkick', .5, 1).rig.kickR > .4);
  assert.equal(workPose('airkick', .5, 1).rig.kickL, undefined);
  assert.equal(workPose('prankBox', .56, 1).tool, 'surprise');
  assert.equal(workPose('prankBox', .56, -1, true).tool, '');
  assert.equal(workPose('rockPaper', .71, 1).tool, 'rockSign');
  assert.equal(workPose('rockPaper', .71, -1, true).tool, 'paperSign');
  for (const id of PEER_ACTIONS) for (const direction of [-1, 1]) {
    for (const role of [false, true]) {
      const samples = Array.from({ length: 81 }, (_, i) => workPose(id, i / 80, direction, role));
      assert.ok(samples.every(finitePose), id);
      assert.ok(samples.every(pose => Math.abs(pose.shiftX || 0) <= 10), id);
    }
  }
});

test('team construction aligns shared props and gives partners distinct responsibilities', () => {
  const shared = { prefab: 'prefabMachine', teamSaw: 'crosscut', teamBeam: 'beam', pairCode: 'workstation', liftModule: 'module' };
  for (const id of TEAM_PROJECT_ACTIONS) {
    const lead = Array.from({ length: 61 }, (_, i) => workPose(id, i / 60, 1));
    const partner = Array.from({ length: 61 }, (_, i) => workPose(id, i / 60, 1, true));
    assert.notDeepEqual(lead, partner, id);
    for (const pose of [...lead, ...partner]) {
      assert.ok(finitePose(pose), id);
      if (pose.tool) assert.ok(TOOL_ART[pose.tool], pose.tool);
      if (pose.sharedTool) assert.ok(TOOL_ART[pose.sharedTool], pose.sharedTool);
    }
    for (const [i, pose] of lead.entries()) assert.equal(pose.sharedTool, partner[i].sharedTool, id);
    assert.equal(lead[30].sharedTool, shared[id]);
    assert.equal(lead[0].sharedTool, undefined);
    assert.equal(lead[60].sharedTool, undefined);
  }
  assert.equal(workPose('siteShield', .48, 1, true).tool, 'shield');
  assert.equal(workPose('siteShield', .48, -1).tool, 'torch');
  assert.equal(carryPose('syncWiring', walkPose('escort', 10, -1), -1, true).tool, 'plug');
  assert.equal(carryPose('syncWiring', walkPose('escort', 10, 1), 1).tool, 'coil');
  assert.ok(workPose('liftModule', .51, 1).bob < -6);
  assert.ok(workPose('liftModule', .51, -1, true).bob < -6);
});

test('paired comedy shows a timed catch and a synchronized reaction', () => {
  assert.ok(workPose('whoops', .51, 1).airborne > .5);
  assert.equal(workPose('whoops', .51, -1, true).tool, '');
  assert.equal(workPose('whoops', .68, -1, true).tool, 'hardhat');
  assert.equal(workPose('whoops', .68, 1).tool, '');
  assert.ok(workPose('playBump', .42, -1, true).rig.footLiftR > 10);
  assert.ok(workPose('shieldBuddy', .48, -1, true).squash > .1);
  assert.equal(workPose('rubberDuck', .73, -1, true).tool, 'diagnostic');
});

test('ground travel has exact endpoints and no jump at corners', () => {
  const from = { x: -3, y: 5 };
  const to = { x: 55, y: -17 };
  const path = groundPath(from, to, 59, 2);
  assert.deepEqual(groundPoint(path, 0), { ...from, facing: 1 });
  assert.deepEqual(groundPoint(path, 1), { ...to, facing: -1 });
  for (let i = 1; i <= 100; i++) {
    const previous = groundPoint(path, (i - 1) / 100);
    const next = groundPoint(path, i / 100);
    assert.ok(Math.hypot(next.x - previous.x, next.y - previous.y) <= path.distance / 100 + 1e-6);
  }
});

test('heavy machinery uses grounded articulated models with a complete safe idle', () => {
  assert.equal(MACHINE_PROJECT_ACTIONS.length, 12);
  const models = new Set();
  for (const id of MACHINE_PROJECT_ACTIONS) {
    const frames = Array.from({ length: 65 }, (_, i) => workPose(id, i / 64, 1));
    assert.equal(frames[0].machine, undefined, id);
    assert.equal(frames.at(-1).machine, undefined, id);
    const machines = frames.flatMap(frame => frame.machine ? [frame.machine] : []);
    assert.ok(machines.length > 50, id);
    assert.ok(machines.some(pose => pose.material > .25), id);
    for (const { id: model, ...pose } of machines) {
      assert.ok(Object.values(pose).every(Number.isFinite), model);
      assert.ok(pose.material >= 0 && pose.material <= 1, model);
      assert.match(TOOL_ART[model], /data-machine-part=/, model);
      models.add(model);
    }
  }
  assert.equal(models.size, 11);
  assert.ok(workPose('excavate', .42, 1).machine.arm > workPose('excavate', .62, 1).machine.arm);
  assert.ok(Math.abs(workPose('loadAggregate', .57, 1).machine.travel) > 3);
  assert.ok(workPose('hoistGirder', .47, 1).machine.bucket > 12);
  assert.equal(workPose('hoistGirder', .47, -1, true).tool, 'signalPaddle');
  assert.equal(workPose('pourFoundation', .56, -1, true).tool, 'screedRake');
  assert.equal(workPose('paintStencil', .55, 1).tool, 'sprayStencil');
  assert.equal(workPose('checkLevel', .55, 1).tool, 'spiritLevel');
});

test('ladder is carried, planted, climbed, and visibly tipped over', () => {
  assert.equal(carryPose('ladderWork', walkPose('stroll', 15, 1), 1).tool, 'ladderKit');
  assert.ok(workPose('ladderWork', .24, 1).machine.arm < -24);
  assert.ok(Math.abs(workPose('ladderWork', .5, 1).machine.arm) < 1);
  assert.ok(workPose('ladderWork', .55, 1).bob < -28);
  assert.ok(workPose('ladderWork', .8, 1).bob > -15);
  assert.ok(workPose('ladderWork', .91, 1).machine.arm < -35);
  assert.equal(workPose('ladderWork', 1, 1).machine, undefined);
});

test('tractor riding is distance-driven on the host route', () => {
  assert.deepEqual(VEHICLE_PROJECT_ACTIONS, ['tractorInspect']);
  assert.equal(vehicleTravelPose('ladderWork', 12, 1), null);
  const start = vehicleTravelPose('tractorInspect', 0, 1);
  const rolling = vehicleTravelPose('tractorInspect', 19, 1);
  const returning = vehicleTravelPose('tractorInspect', 19, -1);
  assert.equal(start.machine.id, 'inspectionTractor');
  assert.notEqual(start.machine.spin, rolling.machine.spin);
  assert.equal(rolling.machine.travel, 0);
  assert.equal(rolling.rig.kneeL, returning.rig.kneeL);
  assert.equal(rolling.head, -returning.head);
  assert.ok(finitePose(vehicleTravelPose('tractorInspect', NaN, 1)));
});
