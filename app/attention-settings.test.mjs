import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAttentionSettings, createAttentionIncidents, attentionDecisionEligible, appendAttentionHandoff } from './attention-settings.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../.tmp');
fs.mkdirSync(root, { recursive: true });
function fixture(t, options = {}) {
  const dir = fs.mkdtempSync(path.join(root, 'attention-test-'));
  t.after(() => { assert.ok(path.resolve(dir).startsWith(path.resolve(root) + path.sep)); fs.rmSync(dir, { recursive: true, force: true }); });
  const f = { dir, file: path.join(dir, 'attention-policy.json'), now: Date.parse('2026-11-02T00:00:00Z') };
  f.open = () => createAttentionSettings({ file: f.file, defaultEnabled: true, defaultAfterMinutes: 240, now: () => f.now, ...options });
  f.service = f.open();
  f.handoff = { key: 'test', decision: { id: 'TASK-7', kind: 'ARCH', since: '2026-11-01T00:00:00Z', what: 'Review the architecture', recommendation: 'Use the established module boundary' }, questionsFile: path.join(dir, 'QUESTIONS.md'), answersFile: path.join(dir, '.dispatch', 'OWNER-ANSWERS.md'), afterMinutes: 30, stamp: '2026-11-02 07:00' };
  return f;
}

test('legacy defaults preserve the existing policy without writing or escalating', t => {
  const f = fixture(t);
  const status = f.service.publicStatus();
  assert.equal(status.enabled, true); assert.equal(status.afterMinutes, 240); assert.equal(status.source, 'legacy');
  assert.equal(status.activatedAt, null); assert.equal(status.graceUntil, null); assert.equal(fs.existsSync(f.file), false);
  const off = createAttentionSettings({ file: f.file, defaultEnabled: false, defaultAfterMinutes: 180 });
  assert.equal(off.publicStatus().enabled, false); assert.equal(off.publicStatus().afterMinutes, 180);
  assert.equal(attentionDecisionEligible(status, { ...f.handoff.decision, since: new Date(f.now - 239 * 60_000).toISOString() }, f.now), false);
  assert.equal(attentionDecisionEligible(status, { ...f.handoff.decision, since: new Date(f.now - 240 * 60_000).toISOString() }, f.now), true);
  assert.equal(fs.existsSync(f.handoff.questionsFile), false);
});

test('first enable and delay changes give old questions a full grace period; repeated save does not postpone forever', t => {
  const f = fixture(t);
  const saved = f.service.configure({ enabled: true, afterMinutes: 30 });
  assert.equal(saved.ok, true); assert.equal(saved.attentionPolicy.source, 'saved');
  assert.equal(attentionDecisionEligible(saved.attentionPolicy, f.handoff.decision, f.now), false);
  assert.equal(Date.parse(saved.attentionPolicy.graceUntil), f.now + 30 * 60_000);
  const activation = saved.attentionPolicy.activatedAt;
  f.now += 29 * 60_000;
  assert.equal(f.service.configure({ enabled: true, afterMinutes: 30 }).attentionPolicy.activatedAt, activation);
  assert.equal(attentionDecisionEligible(f.open().publicStatus(), f.handoff.decision, f.now), false);
  f.now += 60_000;
  assert.equal(attentionDecisionEligible(f.open().publicStatus(), f.handoff.decision, f.now), true);
  const changed = f.service.configure({ enabled: true, afterMinutes: 5 });
  assert.equal(Date.parse(changed.attentionPolicy.activatedAt), f.now);
  assert.equal(attentionDecisionEligible(changed.attentionPolicy, f.handoff.decision, f.now), false);
  f.now += 5 * 60_000;
  assert.equal(attentionDecisionEligible(f.open().publicStatus(), f.handoff.decision, f.now), true);
});

test('disabled policy remains off, re-enabling resets grace, and new decisions wait from their own creation', t => {
  const f = fixture(t);
  const disabled = f.service.configure({ enabled: false, afterMinutes: 5 });
  assert.equal(disabled.ok, true); assert.equal(disabled.attentionPolicy.graceUntil, null);
  f.now += 60 * 60_000;
  assert.equal(attentionDecisionEligible(f.open().publicStatus(), f.handoff.decision, f.now), false);
  f.service.configure({ enabled: true, afterMinutes: 5 });
  f.now += 5 * 60_000;
  const newQuestion = { ...f.handoff.decision, since: new Date(f.now).toISOString() };
  assert.equal(attentionDecisionEligible(f.open().publicStatus(), newQuestion, f.now), false);
  assert.equal(attentionDecisionEligible(f.open().publicStatus(), newQuestion, f.now + 5 * 60_000), true);
});

test('validation rejects invalid values without modifying saved preferences', t => {
  const f = fixture(t); f.service.configure({ enabled: false, afterMinutes: 30 });
  for (const [input, code] of [[null, 'invalid-settings'], [{ enabled: 'yes', afterMinutes: 30 }, 'invalid-enabled'], ...[0, 4, 1441, 1.5, '30', null].map(afterMinutes => [{ enabled: true, afterMinutes }, 'invalid-timeout'])]) {
    const original = fs.readFileSync(f.file, 'utf8');
    assert.equal(f.service.configure(input).errorCode, code); assert.equal(fs.readFileSync(f.file, 'utf8'), original);
  }
  assert.equal(f.service.configure({ enabled: true, afterMinutes: 1440 }).ok, true);
});

test('money/access/production/data and unknown permissions remain owner decisions', t => {
  const f = fixture(t); fs.writeFileSync(f.handoff.questionsFile, '# Questions\n');
  const policy = f.service.publicStatus();
  for (const kind of ['MONEY', 'ACCESS', 'PROD', 'DATA', 'OTHER', undefined]) {
    const decision = { ...f.handoff.decision, kind };
    assert.equal(attentionDecisionEligible(policy, decision, f.now), false);
    assert.equal(appendAttentionHandoff({ ...f.handoff, decision }).handedOff, false);
  }
  assert.equal(fs.readFileSync(f.handoff.questionsFile, 'utf8'), '# Questions\n'); assert.equal(fs.existsSync(f.handoff.answersFile), false);
  for (const kind of ['SCOPE', 'GO', 'CONFLICT', 'ARCH', 'CHECK']) assert.equal(attentionDecisionEligible(policy, { ...f.handoff.decision, kind }, f.now), true);
});

test('known question target is required; a handoff appends a request before an audit marker and no answer', t => {
  const f = fixture(t);
  assert.equal(appendAttentionHandoff(f.handoff).handedOff, false); assert.equal(fs.existsSync(f.handoff.answersFile), false);
  fs.writeFileSync(f.handoff.questionsFile, '# Questions\n');
  const writes = [];
  const trackedAppend = (file, text) => { writes.push(file); fs.appendFileSync(file, text); };
  const result = appendAttentionHandoff(f.handoff, trackedAppend);
  assert.equal(result.handedOff, true); assert.deepEqual(writes, [f.handoff.questionsFile, f.handoff.answersFile]);
  const q = fs.readFileSync(f.handoff.questionsFile, 'utf8'), a = fs.readFileSync(f.handoff.answersFile, 'utf8');
  assert.match(q, /ASK ARCHITECT · OWNER-TIMEOUT/); assert.match(q, /MONEY\/ACCESS\/PROD\/DATA always remain owner decisions/);
  assert.match(q, /CHECK: act only when an allowed workaround exists/); assert.match(a, /ТАБЛО: решение TASK-7 передано архитектору/);
  assert.doesNotMatch(a, /· ОТВЕТ (?:ВЛАДЕЛЬЦА|АРХИТЕКТОРА) ·/);
  const before = [q, a]; assert.equal(appendAttentionHandoff(f.handoff).already, true);
  assert.deepEqual([fs.readFileSync(f.handoff.questionsFile, 'utf8'), fs.readFileSync(f.handoff.answersFile, 'utf8')], before);
});

test('question append failure never creates a false handoff marker', t => {
  const f = fixture(t); fs.writeFileSync(f.handoff.questionsFile, '# Questions\n');
  assert.throws(() => appendAttentionHandoff(f.handoff, () => { throw new Error('offline simulated write failure'); }));
  assert.equal(fs.existsSync(f.handoff.answersFile), false);
  assert.equal(appendAttentionHandoff(f.handoff).handedOff, true);
  assert.equal((fs.readFileSync(f.handoff.questionsFile, 'utf8').match(/ASK ARCHITECT/g) || []).length, 1);
});

test('failure after a successful question append recovers its marker without appending the request twice', t => {
  const f = fixture(t); fs.writeFileSync(f.handoff.questionsFile, '# Questions\n');
  const partialAppend = (file, text) => { if (file === f.handoff.answersFile) throw new Error('simulated audit failure'); fs.appendFileSync(file, text); };
  assert.throws(() => appendAttentionHandoff(f.handoff, partialAppend));
  const requestBefore = fs.readFileSync(f.handoff.questionsFile, 'utf8'); assert.equal(fs.existsSync(f.handoff.answersFile), false);
  const recovered = appendAttentionHandoff(f.handoff);
  assert.equal(recovered.recovered, true); assert.equal(fs.readFileSync(f.handoff.questionsFile, 'utf8'), requestBefore);
  assert.equal((fs.readFileSync(f.handoff.answersFile, 'utf8').match(/ТАБЛО:/g) || []).length, 1);
  const nextOccurrence = { ...f.handoff, decision: { ...f.handoff.decision, since: '2026-11-02T00:00:00Z' } };
  assert.equal(appendAttentionHandoff(nextOccurrence).handedOff, true);
  assert.equal((fs.readFileSync(f.handoff.questionsFile, 'utf8').match(/ASK ARCHITECT/g) || []).length, 2);
});

test('a question truncated before its final marker is retried as a complete request', t => {
  const f = fixture(t); fs.writeFileSync(f.handoff.questionsFile, '# Questions\n');
  const truncated = (file, text) => {
    assert.equal(file, f.handoff.questionsFile);
    fs.appendFileSync(file, text.slice(0, -20));
    throw new Error('simulated partial append before completion marker');
  };
  assert.throws(() => appendAttentionHandoff(f.handoff, truncated));
  assert.equal(fs.existsSync(f.handoff.answersFile), false);
  assert.equal(appendAttentionHandoff(f.handoff).recovered, false);
  const q = fs.readFileSync(f.handoff.questionsFile, 'utf8');
  assert.equal((q.match(/\[VABES-OWNER-TIMEOUT:[a-f0-9]+\]\n/g) || []).length, 1);
  assert.ok(q.indexOf('MONEY/ACCESS/PROD/DATA always remain owner decisions') < q.indexOf('Task: TASK-7'));
});

test('a complete question missing only its terminal newline is finalized without a duplicate request', t => {
  const f = fixture(t); fs.writeFileSync(f.handoff.questionsFile, '# Questions\n');
  assert.throws(() => appendAttentionHandoff(f.handoff, (file, text) => { fs.appendFileSync(file, text.slice(0, -1)); throw new Error('simulated missing terminal newline'); }));
  assert.equal(appendAttentionHandoff(f.handoff).recovered, true);
  const q = fs.readFileSync(f.handoff.questionsFile, 'utf8');
  assert.equal((q.match(/ASK ARCHITECT/g) || []).length, 1);
  assert.equal((q.match(/\[VABES-OWNER-TIMEOUT:[a-f0-9]+\]\n/g) || []).length, 1);
});

test('an existing audit file without a terminal newline receives a separate recognizable marker', t => {
  const f = fixture(t); fs.writeFileSync(f.handoff.questionsFile, '# Questions\n');
  fs.mkdirSync(path.dirname(f.handoff.answersFile)); fs.writeFileSync(f.handoff.answersFile, 'Previous owner note without newline');
  assert.equal(appendAttentionHandoff(f.handoff).handedOff, true);
  assert.match(fs.readFileSync(f.handoff.answersFile, 'utf8'), /Previous owner note without newline\n- 2026-11-02 07:00 · ТАБЛО:/);
});

test('corrupt saved policy fails closed and never silently overwrites preferences', t => {
  const f = fixture(t); fs.writeFileSync(f.file, '{invalid');
  const status = f.service.publicStatus(); assert.equal(status.enabled, false); assert.equal(status.lastErrorCode, 'settings-read-error');
  assert.equal(attentionDecisionEligible(status, f.handoff.decision, f.now), false);
  assert.equal(f.service.configure({ enabled: true, afterMinutes: 5 }).errorCode, 'settings-read-error');
  assert.equal(fs.readFileSync(f.file, 'utf8'), '{invalid');
});


test('manual, delayed and architect modes persist and respect immediate versus grace handoff', t => {
  const f=fixture(t);
  assert.equal(f.service.publicStatus().mode,'after-delay');
  let r=f.service.configure({mode:'manual',afterMinutes:5});
  assert.equal(r.ok,true);assert.equal(r.attentionPolicy.enabled,false);
  assert.equal(attentionDecisionEligible(r.attentionPolicy,f.handoff.decision,f.now),false);
  r=f.service.configure({mode:'architect',afterMinutes:5});
  assert.equal(r.ok,true);assert.equal(r.attentionPolicy.graceUntil,null);
  assert.equal(attentionDecisionEligible(r.attentionPolicy,f.handoff.decision,f.now),true);
  assert.equal(f.open().publicStatus().mode,'architect');
  r=f.service.configure({mode:'after-delay',afterMinutes:5});
  assert.equal(attentionDecisionEligible(r.attentionPolicy,f.handoff.decision,f.now),false);
  assert.equal(attentionDecisionEligible(r.attentionPolicy,f.handoff.decision,f.now+300000),true);
  assert.equal(f.service.configure({mode:'anything',afterMinutes:5}).errorCode,'invalid-mode');
});

test('architect triages owner-sensitive items without fabricating consent; guards are delegated as diagnosis', t => {
  const f=fixture(t);fs.writeFileSync(f.handoff.questionsFile,'# Questions\n');
  const policy=f.service.configure({mode:'architect',afterMinutes:5}).attentionPolicy;
  for(const kind of ['MONEY','ACCESS','PROD','DATA','ALERT','GUARD']) {
    const decision={...f.handoff.decision,id:'CASE-'+kind,kind};
    assert.equal(attentionDecisionEligible(policy,decision,f.now),true);
    assert.equal(appendAttentionHandoff({...f.handoff,decision,mode:'architect'}).handedOff,true);
  }
  const q=fs.readFileSync(f.handoff.questionsFile,'utf8'),a=fs.readFileSync(f.handoff.answersFile,'utf8');
  assert.match(q,/architect mode: immediate handoff/);
  assert.match(q,/not fabricated owner consent/);
  assert.doesNotMatch(a,/· ОТВЕТ (?:ВЛАДЕЛЬЦА|АРХИТЕКТОРА) ·/);
});

test('critical incident identity survives restarts and ignores passive resource/quota/manual pauses', t => {
  const f=fixture(t),file=path.join(f.dir,'incidents.json');
  const open=()=>createAttentionIncidents({file,now:()=>f.now});
  let incidents=open();
  const lane={key:'sample',n:4,power:'down',state:'none',dup:1};
  assert.deepEqual(incidents([{...lane,power:'limited',state:'provider-limit'},{...lane,n:5,power:'off',state:'stop'}]),[]);
  assert.equal(fs.existsSync(file),false);
  let result=incidents([lane]);assert.equal(result.length,1);const first=result[0];
  f.now+=60000;incidents=open();result=incidents([lane]);assert.equal(result[0].since,first.since);
  incidents([]);f.now+=20000;assert.equal(incidents([lane])[0].since,first.since);
  incidents([]);f.now+=31000;assert.notEqual(incidents([lane])[0].since,first.since);
});
