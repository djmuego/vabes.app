/* Read-only dashboard facts translated into shared motion cues. */
(() => {
 'use strict';
 const LIVE_KEY = 'vabes.owl.liveMotion';
 const CHARACTER_KEY = 'vabes.owl.motionCharacter';
 const DEDUPE_MS = 15000;
 const alertStates = {stuck:'stuck', 'provider-limit':'provider-limit', cap:'iteration-cap'};
 const moods = {
  calm: ['curious','stretch','preen','coffee-break','prop-water','prop-listen'],
  balanced: ['playful','invite','prop-paperplane','prop-camera','prop-magic','prop-fishing','coin-trick'],
  playful: ['dance','juggle','prop-blaster','twins-spar','twins-prank','prop-magic','air-guitar']
 };
 const delay = {calm:[90000,120000],balanced:[65000,105000],playful:[45000,80000]};
 const read = (key, fallback) => {
  try { return localStorage.getItem(key) ?? fallback; }
  catch { return fallback; }
 };
 const enabled = () => read(LIVE_KEY, 'on') !== 'off';
 const character = () => {
  const value = read(CHARACTER_KEY, 'balanced');
  return Object.hasOwn(moods, value) ? value : 'balanced';
 };
 const save = (key, value) => {
  try { localStorage.setItem(key, value); }
  catch {}
 };
 function facts(snapshot) {
  const entries = new Map();
  const add = (key, cue, priority) => entries.set(key, {cue,priority});
  for (const decision of snapshot.decisions || []) {
   if (decision.id == null) continue;
   const key = 'decision:' + decision.key + ':' + decision.id;
   if (decision.answered) add(key + ':answered', 'incoming', 1);
   else if (!decision.escalated) add(key, 'owner-question', 3);
  }
  for (const lane of snapshot.lanes || []) {
   const cue = alertStates[lane.state];
   if (cue) add('lane:' + lane.n + ':' + lane.state, cue, 2);
  }
  for (const event of snapshot.guard?.events || []) {
   if (event.t && /AUTO-STOP/i.test(event.text || '')) add('guard:' + event.n + ':' + event.t, 'guard', 2);
  }
  for (const event of snapshot.releasesToday || []) {
   if (event.t) add('release:' + event.n + ':' + event.t + ':' + (event.k || ''), 'complete', 1);
  }
  for (const event of snapshot.feed || []) {
   if (!event.t) continue;
   const key = 'feed:' + event.n + ':' + event.t + ':' + (event.k || '');
   if (['ANSWER','DECISION_ANSWER'].includes(event.type)) add(key,'incoming',1);
   if (!['DECIDE','REVIEW'].includes(event.type)) continue;
   const verdict = [event.verdict,event.label,event.text].map(value=>String(value || '').trim())
    .map(value=>value.match(/^(?:(?:verdict|решение)\s*:\s*)?(NO[- ]GO|GO)(?=\s|[:.!—–]|$)/i)?.[1])
    .find(Boolean);
   if (verdict && /^NO/i.test(verdict)) add(key, 'error', 1);
   else if (verdict) add(key,'complete',1);
  }
  return entries;
 }
 function create({now = Date.now, random = Math.random} = {}) {
  let prior = null, connected = null, due = 0, lastIdle = '', lastCharacter = '', sleepPhase = 0;
  let playing = null, lastSnapshot;
  const queued = new Map(), recent = new Map();
  function enqueue(cue, priority, at) {
   if (!queued.has(cue) && at - (recent.get(cue) ?? -Infinity) >= DEDUPE_MS) {
    queued.set(cue, {cue,priority,expires:at+30000});
   }
  }
  function observe(snapshot) {
   if (snapshot === lastSnapshot) return;
   lastSnapshot = snapshot;
   const at = now();
   if (!snapshot) {
    if (connected === true) enqueue('connectionlost',2,at);
    connected = false;
    return;
   }
   const next = facts(snapshot);
   if (connected === false && prior) enqueue('reconnected',2,at);
   if (prior && connected) for (const [key,event] of next) {
    if (!prior.has(key)) enqueue(event.cue,event.priority,at);
   }
   prior = next;
   connected = true;
  }
  function tick(adapter, context = {}) {
   const at = now(), style = character(), live = enabled();
   if (!adapter?.director) return;
   const director = adapter.director;
   if (!director.active) playing = null;
   const resetIdle = () => { const [min,max] = delay[style]; due = at + min + random() * (max-min); };
   if (!due || style !== lastCharacter) { lastCharacter = style; resetIdle(); }
   for (const [cue,event] of queued) if (event.expires <= at) queued.delete(cue);
   if (context.blocked || !context.visible || context.reduced || context.off) {
    if (playing && director.active) director.step(0,{reduced:true},false);
    playing = null;
    return;
   }
   adapter.configure({ambient:false,character:style,managed:true});
   if (context.quiet) {
    queued.clear();
    if (playing && playing.kind !== 'sleep') adapter.stop();
    if (live && !director.active && sleepPhase < 2) {
     const cue = sleepPhase === 0 ? 'sleepy' : 'sleep';
     if (adapter.playCue(cue,{intensity:.7,liveImpulse:true})) { sleepPhase++; playing={kind:'sleep',priority:0}; }
    }
    return;
   }
   if (sleepPhase) { sleepPhase=0; resetIdle(); }
   const event = [...queued.values()].sort((a,b)=>b.priority-a.priority)[0];
   if (event && (!director.active || playing && event.priority > playing.priority)) {
    queued.delete(event.cue);
    if (adapter.playCue(event.cue,{intensity:.85,liveImpulse:true})) {
     recent.set(event.cue,at);
     playing={kind:'event',priority:event.priority};
     resetIdle();
    }
    return;
   }
   if ((!live || context.working) && playing?.kind === 'idle') adapter.stop();
   if (!live || context.working || !connected || director.active || event) return;
   if (at < due) return;
   const choices = moods[style].filter(id=>id!==lastIdle);
   const scene = choices[Math.floor(random()*choices.length)];
   if (adapter.play(scene,{intensity:.65})) { lastIdle=scene; playing={kind:'idle',priority:0}; }
   resetIdle();
  }
  return {observe,tick};
 }
 globalThis.VabesLiveMotion = Object.freeze({create,enabled,character,save,LIVE_KEY,CHARACTER_KEY});
})();
