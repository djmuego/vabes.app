import test from 'node:test';
import assert from 'node:assert/strict';
import { yardAssignments } from '../src/live/yardAssignments.ts';

const a='project:luna', b='project:redhub', c='project:vabes';
const roster=[{id:'Ada',district:a},{id:'Pip',district:a},{id:'Bik',district:b},{id:'Vabes',district:c}];
const count=(jobs,lot)=>[...jobs.values()].filter(id=>id===lot).length;

test('an empty board has no work crew, and Luna receives exactly its active line count',()=>{
  assert.equal(yardAssignments(roster,[{id:a,running:0},{id:b,running:0}]).size,0);
  for (const running of [1,2,3,4]) {
    const jobs=yardAssignments(roster,[{id:a,running},{id:b,running:0}]);
    assert.equal(count(jobs,a),running);
    assert.equal(jobs.get('Ada'),a);
    assert.equal(count(jobs,b),0);
  }
});

test('unchanged slots stay with the same hero and stopping a line releases the surplus',()=>{
  const old=yardAssignments(roster,[{id:a,running:2},{id:b,running:1}]);
  const next=yardAssignments(roster,[{id:a,running:1},{id:b,running:1}],old);
  assert.equal(next.get('Ada'),a);
  assert.equal(next.get('Bik'),b);
  assert.equal(next.has('Pip'),false);
});

test('oversubscribed city does not clone heroes or starve smaller active sites',()=>{
  const jobs=yardAssignments(roster,[{id:a,running:9},{id:b,running:1},{id:c,running:6}]);
  assert.equal(jobs.size,roster.length);
  assert.equal(count(jobs,b),1);
  assert.equal(count(jobs,c),1);
  assert.equal(count(jobs,a),2);
});
