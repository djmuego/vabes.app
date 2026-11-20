import assert from 'node:assert/strict';
import test from 'node:test';
import { planDepotJourney, depotJourneyStep, projectDepotProviders, projectDepotCargo } from '../src/layout/projectDepot.ts';
import { onStreet } from '../src/layout/groundStreets.ts';

test('provider signs use only unique lanes actually assigned to this project and never guess from a model', () => {
  const providers = projectDepotProviders('project:a', ['1','2','3','4'], [
    { id:'1', parentId:'project:a', vendorLabel:'Codex' },
    { id:'1', parentId:'project:a', vendorLabel:'Codex' },
    { id:'2', parentId:'project:a', vendorLabel:'Claude' },
    { id:'3', parentId:'project:b', vendorLabel:'Cursor' },
    { id:'4', parentId:'project:a', vendorLabel:'Codex' },
    { id:'5', parentId:'project:a', vendorLabel:'Cursor' },
  ]);
  assert.deepEqual(providers,[{label:'Claude Code',kind:'claude',count:1},{label:'Codex',kind:'codex',count:2}]);
  assert.equal(projectDepotCargo(''), 'Исполнитель');
  assert.equal(projectDepotCargo('GPT-5'), 'GPT-5');
  assert.deepEqual(projectDepotProviders('project:a',[],[]),[]);
});

test('both legs stay outside building blocks and end at the selected service side', () => {
  const blocks=[{left:-20,right:40,top:-40,bottom:60}],from={x:-100,y:100},depot={x:0,y:100},goal={x:100,y:-100};
  const journey=planDepotJourney(from,goal,depot,blocks);
  assert.ok(journey);assert.deepEqual(journey.road.points.at(-1),goal);
  assert.ok(journey.pickupDistance>0);assert.equal(journey.pickupPause,.8);
  for(let i=1;i<journey.road.points.length;i++){
    const a=journey.road.points[i-1],b=journey.road.points[i];
    for(let j=0;j<=20;j++)assert.equal(onStreet({x:a.x+(b.x-a.x)*j/20,y:a.y+(b.y-a.y)*j/20},blocks),true);
  }
  assert.equal(planDepotJourney(from,goal,{x:0,y:0},blocks),null,'blocked pickup does not teleport through a building');
});

test('paired workers receive separated depot stops and their durations include the pickup pause', () => {
  const depot={x:0,y:60},people=[{x:-100,y:60},{x:130,y:60}];
  const trips=people.map((from,i)=>planDepotJourney(from,{x:(i?1:-1)*100,y:0},depot,[],i,2));
  assert.ok(trips.every(Boolean));
  assert.deepEqual(trips.map(trip=>trip.road.points.find(point=>point.y===60&&Math.abs(point.x)===36)?.x),[-36,36]);
  const arrivals=trips.map(trip=>trip.road.distance/70+trip.pickupPause);
  const together=Math.max(...arrivals);
  trips.forEach((trip,i)=>{
    const wait=together-arrivals[i];
    assert.equal(depotJourneyStep(arrivals[i],arrivals[i],trip.road.distance,trip.pickupDistance,trip.pickupPause).progress,1);
    assert.equal(arrivals[i]+wait,together);
  });
});

test('collecting is a bounded stationary visual phase, cargo begins after pickup and arrival remains distinct', () => {
  const step=elapsed=>depotJourneyStep(elapsed,10.8,100,40,.8);
  assert.equal(step(2).carrying,false);assert.equal(step(2).collecting,false);
  assert.equal(step(4).progress,.4);assert.equal(step(4).collecting,true);
  assert.equal(step(4.4).progress,.4);assert.equal(step(4.4).carrying,false);
  assert.ok(Math.abs(step(4.4).pickupProgress-.5)<1e-9);
  assert.equal(step(4.8).carrying,true);assert.equal(step(4.8).collecting,false);assert.ok(step(4.8).progress<1);
  assert.equal(step(10.8).progress,1);assert.equal(step(10.8).carrying,true);
  assert.equal(depotJourneyStep(2,10,100).progress,.2);
  assert.equal(depotJourneyStep(0,.8,0,0,.8).collecting,true);
  assert.equal(depotJourneyStep(.8,.8,0,0,.8).progress,1,'a stationary pickup can finish without dividing by zero');
});
