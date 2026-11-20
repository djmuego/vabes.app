import test from 'node:test';
import assert from 'node:assert/strict';
import { freeCrewStops } from '../src/layout/freeCrewStops.ts';
import { idleStopClearOfWork } from '../src/live/cityIdleVignettes.ts';
import { routeStreet, streetBlock } from '../src/layout/groundStreets.ts';


test('hiding all social destinations disperses nine free actors away from workers and project blocks', () => {
  const plaza={x:400,y:300};
  const blocks=[{left:150,right:350,top:480,bottom:700}];
  const workers=[{x:400,y:404},{x:592,y:510}];
  const picked=[];
  for(let actor=0;actor<9;actor++) {
    const goal=freeCrewStops([],plaza,actor,blocks,[...workers,...picked])[0];
    assert.ok(goal,`actor ${actor}`);
    assert.notDeepEqual(goal,plaza);
    assert.ok([...workers,...picked].every(other=>Math.hypot(goal.x-other.x,goal.y-other.y)>=88));
    assert.ok(blocks.every(block=>goal.x<=block.left||goal.x>=block.right||goal.y<=block.top||goal.y>=block.bottom));
    picked.push(goal);
  }
  assert.equal(new Set(picked.map(point=>`${point.x},${point.y}`)).size,9);
});

test('resting heroes reserve space just like walking destinations', () => {
  const desired=[{x:0,y:0},{x:96,y:0},{x:192,y:0}];
  const resting={x:0,y:0}, arriving={x:192,y:0};
  assert.deepEqual(freeCrewStops(desired,{x:0,y:0},2,[],[resting,arriving]),[{x:96,y:0}]);
});

test('a completely blocked fallback stays still instead of inventing a shared unsafe goal', () => {
  assert.deepEqual(freeCrewStops([],{x:0,y:0},0,[{left:-1000,right:1000,top:-1000,bottom:1000}],[]),[]);
});


test('the upper WebMoon approach leaves reachable, separated homes for all nine free actors', () => {
  const plaza = { x: 1146, y: 197 };
  const districtColumns = [0, 800, 1600];
  const lots = districtColumns.map(column => {
    const x = column + 356;
    return { entry: { x: x + 168, y: 692 }, perimeter: [
      { x: x - 41, y: 692 }, { x: x + 378, y: 692 },
      { x: x + 378, y: 226 }, { x: x - 41, y: 226 },
    ] };
  });
  const blocks = [
    streetBlock({ x: 966, y: 0 }, { w: 360, h: 132 }),
    ...districtColumns.flatMap(x => [
      streetBlock({ x, y: 340 }, { w: 278, h: 208 }),
      streetBlock({ x: x + 356, y: 254 }, { w: 336, h: 380 }),
    ]),
  ];
  const homes = [];
  for (let actor = 0; actor < 9; actor++) {
    const home = freeCrewStops([], plaza, actor, blocks, homes)
      .find(point => idleStopClearOfWork(point, lots));
    assert.ok(home, `No safe home for actor ${actor + 1}`);
    assert.ok(routeStreet(plaza, home, blocks, plaza.y, home.x));
    assert.ok(homes.every(other => Math.hypot(other.x - home.x, other.y - home.y) >= 88));
    homes.push(home);
  }
});
