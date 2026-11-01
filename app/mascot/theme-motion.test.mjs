import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { rigs as cartoonRigs, renderCharacter } from '../../brand/agents/cartoon-team-v01/cartoon-five.mjs';

const artSource = fs.readFileSync(new URL('./theme-art.js', import.meta.url), 'utf8');
const motionSource = fs.readFileSync(new URL('./theme-motion.js', import.meta.url), 'utf8');
function load(extra = {}) {
  const context = vm.createContext({ performance: { now: () => 10000 }, ...extra });
  vm.runInContext(artSource, context);
  vm.runInContext(motionSource, context);
  return { context, art: context.VabesThemeArt, motion: context.VabesMascotMotion };
}
const { art, motion } = load();
function finitePose(pose) { for (const [name, value] of Object.entries(pose)) if (typeof value === 'number') assert.ok(Number.isFinite(value), name + ' must remain finite'); }
function near(actual, expected, tolerance = 1e-10) { assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} differs from ${expected}`); }

test('eyes acquire an upward target before the bounded head, including a subtle head lift', () => {
  const pose = new motion.Pose(.3);
  pose.step(1, 1 / 60, {}, true);
  let frame = pose.step(1 + 1 / 60, 1 / 60, { x: 1, y: -1 }, true);
  assert.ok(frame.eyeX > frame.x && frame.x > 0);
  assert.ok(frame.eyeY < frame.y && frame.y < 0);
  assert.ok(frame.lift < 0 && frame.lift >= -3.6);
  assert.ok(frame.x < .08 && Math.abs(frame.y) < .08, 'head must not jump to its target');
  for (let i = 2; i <= 300; i++) frame = pose.step(1 + i / 60, 1 / 60, { x: 1, y: -1 }, true);
  assert.ok(frame.x > .999 && frame.eyeX > .999);
  assert.ok(frame.y < -.999 && frame.eyeY < -.999);
  assert.ok(frame.lift < -3.59 && frame.lift >= -3.6);
  assert.ok(Math.abs(frame.tilt) <= 12);
});

test('large cursor reversals remain smooth and cannot overshoot rig limits', () => {
  const pose = new motion.Pose(.4);
  pose.step(1, 1 / 60, {}, true);
  let previous = { x: 0, y: 0 };
  for (let i = 1; i <= 1000; i++) {
    const direction = Math.floor(i / 17) % 2 ? 1 : -1;
    const frame = pose.step(1 + i / 60, 1 / 60, { x: direction * 1e9, y: -direction * 1e9, mood: 'attention' }, true);
    finitePose(frame);
    assert.ok(Math.abs(frame.x) <= 1 && Math.abs(frame.y) <= 1);
    assert.ok(Math.abs(frame.eyeX) <= 1 && Math.abs(frame.eyeY) <= 1);
    assert.ok(Math.abs(frame.tilt) <= 12 && frame.eyeOpen >= .025 && frame.eyeOpen <= 1);
    assert.ok(Math.abs(frame.x - previous.x) < .11 && Math.abs(frame.y - previous.y) < .11, 'bounded per-frame head movement');
    assert.ok(frame.lift >= -3.6 && frame.lift <= 0);
    previous = frame;
  }
});

test('head and gaze convergence are consistent at 30, 60 and 120 frames per second', () => {
  const samples = [30, 60, 120].map(rate => {
    const pose = new motion.Pose(.2);
    pose.step(1, 1 / rate, {}, true);
    let frame;
    for (let i = 1; i <= rate; i++) frame = pose.step(1 + i / rate, 1 / rate, { x: .8, y: -.7 }, true);
    return frame;
  });
  for (const sample of samples.slice(1)) for (const key of ['x', 'y', 'eyeX', 'eyeY', 'lift']) near(sample[key], samples[0][key]);
});

test('frame delays and invalid frame deltas cannot produce a snap or unstable pose', () => {
  for (const dt of [0, -1, NaN, Infinity, 60, 3600]) {
    const pose = new motion.Pose(.2);
    pose.step(1, 1 / 60, {}, true);
    const frame = pose.step(300, dt, { x: 1, y: -1, mood: 'alert' }, true);
    finitePose(frame);
    assert.ok(frame.x >= 0 && frame.x < .25, 'a resumed frame must keep bounded head movement');
    assert.ok(frame.eyeX >= frame.x && frame.eyeX <= 1);
    assert.ok(frame.eyeY <= frame.y && frame.eyeY >= -1);
  }
});

test('a stopped host frame retains its last gaze instead of snapping to neutral', () => {
  const pose = new motion.Pose(.2);
  pose.step(1, 1 / 60, {}, true);
  let live;
  for (let i = 1; i <= 60; i++) live = pose.step(1 + i / 60, 1 / 60, { x: .75, y: -.8 }, true);
  const frozen = pose.step(100, 1, { x: 0, y: 0 }, false);
  for (const key of ['x', 'y', 'eyeX', 'eyeY', 'tilt', 'lift']) near(frozen[key], live[key]);
  for (const key of ['breath', 'nod', 'foot', 'plume', 'flow']) assert.equal(frozen[key], 0);
  const resume = pose.step(100 + 1 / 60, 1 / 60, { x: .75, y: -.8 }, true);
  assert.ok(resume.x > .7 && resume.eyeX > .7 && resume.lift < -2.5);
});

test('reduced motion is time-independent and keeps the emotional static expression', () => {
  const pose = new motion.Pose(.2);
  const first = pose.step(10, 1 / 60, { x: 1, y: -1, mood: 'attention', waiting: true, reduced: true }, true);
  const later = pose.step(200, 60, { x: -1, y: 1, mood: 'attention', waiting: true, reduced: true }, true);
  assert.deepEqual(later, first);
  assert.equal(first.x, 0); assert.equal(first.y, 0); assert.equal(first.eyeX, 0); assert.equal(first.eyeY, 0);
  assert.equal(first.tilt, 5); assert.equal(first.eyeOpen, 1);
  for (const key of ['breath', 'nod', 'foot', 'plume', 'flow', 'lift']) assert.equal(Math.abs(first[key]), 0);
  const joy = pose.step(205, 1 / 60, { mood: 'happy', reduced: true }, true);
  assert.equal(joy.joy, true); assert.ok(joy.eyeOpen < 1);
});

test('all vector themes expose independent shared articulation and the robot retains its original feet', () => {
  const required = ['head', 'head-yaw', 'head-lift', 'torso', 'eye-left', 'eye-right', 'gaze-left', 'gaze-right', 'brow-left', 'brow-right', 'lid-left', 'lid-right', 'beak'];
  for (const theme of ['robot', 'hologram', 'hologram-classic']) {
    const svg = art.svg(theme, 'rig-' + theme);
    const parts = [...svg.matchAll(/data-part="([^"]+)"/g)].map(match => match[1]);
    assert.equal(parts.length, new Set(parts).size, 'independent parts cannot share a name');
    for (const name of required) assert.equal(parts.filter(part => part === name).length, 1, theme + ': ' + name);
    assert.match(svg, /data-part="head-lift"><g data-part="head-yaw"><g data-part="head">/, 'lift, yaw and head rotate in coherent nested groups');
    assert.match(svg, /class="vmt-art"/); assert.match(svg, /aria-hidden="true"/);
  }
  const robotParts = [...art.svg('robot').matchAll(/data-part="([^"]+)"/g)].map(match => match[1]);
  assert.ok(robotParts.includes('core') && robotParts.includes('core-halo'));
  assert.ok(robotParts.includes('feet-left') && robotParts.includes('feet-right'));
  assert.equal(robotParts.some(name => /wing|plume|arm/i.test(name)), false, 'the selected robot stays wingless and armless');
  const hologram = art.svg('hologram');
  assert.match(hologram, /data-part="light-flow"/); assert.match(hologram, /data-part="sparkle"/);
  assert.match(hologram, /stop-opacity="0?\.\d+"/, 'spectral materials retain translucent highlights');
  assert.equal(art.svg('unknown'), null);
});

test('gradient, clip and filter references resolve inside unique instance namespaces', () => {
  const allIds = new Set();
  for (const [theme, namespace] of [['robot', 'instance-a'], ['robot', 'instance-b'], ['hologram', 'instance-c'], ['hologram', 'instance-d'], ['hologram-classic', 'instance-e'], ['hologram-classic', 'instance-f']]) {
    const svg = art.svg(theme, namespace);
    const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
    assert.equal(ids.length, new Set(ids).size);
    for (const id of ids) { assert.ok(id.startsWith(namespace + '-')); assert.equal(allIds.has(id), false); allIds.add(id); }
    for (const match of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(match[1]), 'unresolved paint or clip: ' + match[1]);
  }
});

class FakeNode {
  constructor(ownerDocument) { this.ownerDocument = ownerDocument; this.attributes = new Map(); this.children = []; this.dataset = {}; }
  setAttribute(name, value) { this.attributes.set(name, String(value)); }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  removeAttribute(name) { this.attributes.delete(name); }
  append(child) { child.parent = this; this.children.push(child); }
  remove() { this.removed = true; if (this.parent) this.parent.children = this.parent.children.filter(child => child !== this); }
}
class FakeDocument {
  hidden = false;
  addEventListener() {}
  createElement(name) {
    if (name !== 'template') return new FakeNode(this);
    const template = { content: {} };
    Object.defineProperty(template, 'innerHTML', { set: markup => {
      const svg = new FakeNode(this);
      svg.parts = [...markup.matchAll(/data-part="([^"]+)"/g)].map(match => { const node = new FakeNode(this); node.dataset.part = match[1]; return node; });
      svg.querySelectorAll = selector => { assert.equal(selector, '[data-part]'); return svg.parts; };
      template.content.firstElementChild = svg;
    } });
    return template;
  }
}
function adapterFixture() {
  const document = new FakeDocument();
  const loaded = load({ document });
  const owl = new FakeNode(document); owl.shadowRoot = new FakeNode(document); owl.button = new FakeNode(document); owl.svg = new FakeNode(document); owl.button.append(owl.svg);
  owl.parts = { original: true }; owl.state = { connected: true, notificationId: 'preserved-baseline' }; owl.mood = 'working'; owl.reduced = { matches: false }; owl.isConnected = true; owl.calls = [];
  owl.getBoundingClientRect = () => ({ left: 100, top: 100, width: 200, height: 200 });
  owl.draw = function (...args) { this.calls.push(args); return 'natural-draw'; };
  return { ...loaded, document, owl };
}

test('renderer preserves exact legacy transforms when optional rig geometry is absent',()=>{
  for(const theme of ['robot','hologram','hologram-classic']){
    const document=new FakeDocument(),loaded=load({document}),container=new FakeNode(document);
    const fallback=new loaded.motion.Renderer(container,theme);fallback.pose=new loaded.motion.Pose(.2);
    const left=theme==='robot'?111:113,right=theme==='robot'?209:207;
    const geometry={headPivot:{x:160,y:158},headYawPivot:{x:160,y:140},torsoPivot:{x:160,y:257},torsoScenePivot:{x:160,y:267},rootPivot:{x:160,y:266},beakPivot:{x:160,y:132},eyes:{left:{x:left,y:119},right:{x:right,y:119}},footPivots:{left:{x:114,y:274},right:{x:207,y:274}},footScenePivots:{left:{x:theme==='robot'?114:131,y:265},right:{x:theme==='robot'?207:189,y:265}},wingPivots:{left:{x:119,y:170},right:{x:201,y:170}}};
    loaded.context.VabesThemeArt={svg:loaded.art.svg,capabilities:id=>({...loaded.art.capabilities(id),...geometry})};
    const explicit=new loaded.motion.Renderer(container,theme);explicit.pose=new loaded.motion.Pose(.2);
    const director=new loaded.motion.MotionDirector({theme,demo:true});director.play('takeoff');
    for(let frame=0;frame<120;frame++){
      const time=frame/60,input={x:.6,y:-.4,mood:'attention',talk:.7},scene=director.step(1/60,input,true);
      assert.deepEqual(fallback.draw(time,1/60,input,true,scene),explicit.draw(time,1/60,input,true,scene));
      for(const name of Object.keys(fallback.parts))assert.deepEqual(fallback.parts[name].attributes,explicit.parts[name].attributes,theme+': '+name);
    }
  }
});

test('shared renderer follows the five cartoon rigs at their actual eyes, shoulders and foot joints',()=>{
  for(const [id,rig]of Object.entries(cartoonRigs)){
    const document=new FakeDocument();document.createElementNS=(_namespace,name)=>Object.assign(new FakeNode(document),{localName:name});
    const loaded=load({document});loaded.context.VabesThemeArt={svg:(_theme,namespace)=>renderCharacter(id,namespace),capabilities:()=>rig};
    const renderer=new loaded.motion.Renderer(new FakeNode(document),'hologram');
    const scene=Object.fromEntries(Object.keys(loaded.motion.channelLimits).map(key=>[key,0]));Object.assign(scene,{eyeClose:.6,wingL:22,wingR:-19,footL:4,footR:-3,footLiftL:2,footLiftR:1,crouch:2,roll:3});
    const pose=renderer.draw(1,1/60,{mood:'calm',reduced:true},false,scene);
    assert.equal(pose.hover,0,id+' is a grounded rig despite using the hologram adapter slot');
    for(const side of ['left','right']){
      const eye=rig.eyes[side],wing=rig.wingPivots[side],foot=rig.footPivots[side],step=rig.footScenePivots[side],left=side==='left';
      assert.equal(renderer.parts['eye-'+side].getAttribute('transform'),`translate(${eye.x} ${eye.y}) scale(1 1.000) translate(${-eye.x} ${-eye.y}) translate(${eye.x} ${eye.y}) scale(1 0.400) translate(${-eye.x} ${-eye.y})`,id+': blink remains centered');
      assert.equal(renderer.parts['wing-'+side].getAttribute('transform'),`rotate(${left?'22.000':'-19.000'} ${wing.x} ${wing.y})`,id+': shoulder stays attached');
      assert.equal(renderer.parts['feet-'+side].getAttribute('transform'),`rotate(0.000 ${foot.x} ${foot.y}) translate(0 ${left?'-2.000':'-1.000'}) rotate(${left?'4.000':'-3.000'} ${step.x} ${step.y})`,id+': foot joints stay attached');
    }
    assert.equal(renderer.motionRoot.getAttribute('transform'),'translate(0.000 0.000) rotate(3.000 160 266) translate(160 266) scale(1.0000 1.0000) translate(-160 -266)');
  }
});

test('optional head, torso, beak and root pivots apply without changing shared motion channels',()=>{
  const document=new FakeDocument();document.createElementNS=(_namespace,name)=>Object.assign(new FakeNode(document),{localName:name});
  const loaded=load({document}),rig={...cartoonRigs['04-ori'],headPivot:{x:151,y:157},headYawPivot:{x:152,y:141},torsoPivot:{x:153,y:255},rootPivot:{x:154,y:264},beakPivot:{x:155,y:134}};
  loaded.context.VabesThemeArt={svg:(_theme,namespace)=>renderCharacter('04-ori',namespace),capabilities:()=>rig};
  const renderer=new loaded.motion.Renderer(new FakeNode(document),'hologram');
  renderer.draw(1,1/60,{reduced:true},false);
  assert.equal(renderer.parts.head.getAttribute('transform'),'rotate(0.000 151 157) rotate(0.000 151 157)');
  assert.match(renderer.parts['head-yaw'].getAttribute('transform'),/translate\(152 141\).*translate\(-152 -141\)/);
  assert.match(renderer.parts.torso.getAttribute('transform'),/translate\(153 255\).*translate\(-153 -255\)/);
  assert.equal(renderer.parts.beak.getAttribute('transform'),'translate(155 134) scale(1 1.000) translate(-155 -134)');
  assert.equal(renderer.motionRoot.getAttribute('transform'),'translate(0.000 0.000) rotate(0.000 154 264) translate(154 264) scale(1.0000 1.0000) translate(-154 -264)');
});

test('adapter retains natural rig/state, reuses one instance and restores the original draw', () => {
  const { motion, owl } = adapterFixture();
  const original = owl.draw, natural = owl.svg, parts = owl.parts, state = owl.state;
  const adapter = motion.attach(owl, { getGaze: () => ({ x: .7, y: -.8 }) });
  assert.equal(motion.attach(owl), adapter);
  assert.equal(owl.draw(1, 1 / 60, true), 'natural-draw');
  assert.equal(adapter.setTheme('robot'), true); assert.equal(adapter.theme, 'robot');
  const robotSvg = adapter.renderer.svg;
  assert.equal(owl.getAttribute('data-mascot-theme'), 'robot');
  const pose = owl.draw(2, 1 / 60, true); assert.ok(pose.eyeX > 0 && pose.lift < 0);
  assert.equal(owl.svg, natural); assert.equal(owl.parts, parts); assert.equal(owl.state, state);
  assert.equal(adapter.setTheme('hologram'), true); assert.equal(robotSvg.removed, true);
  const hologramSvg = adapter.renderer.svg;
  adapter.destroy();
  assert.equal(hologramSvg.removed, true); assert.equal(owl.draw, original); assert.equal(owl.getAttribute('data-mascot-theme'), null);
  assert.equal(owl.shadowRoot.children.length, 0); assert.equal(owl.parts, parts); assert.equal(owl.state, state);
  const count = owl.calls.length; adapter.destroy(); assert.equal(owl.calls.length, count);
});

test('missing theme art falls back to natural and leaves no alternate character', () => {
  const { context, motion, owl } = adapterFixture();
  const original = owl.draw;
  const adapter = motion.attach(owl);
  assert.equal(adapter.setTheme('robot'), true);
  const removed = adapter.renderer.svg;
  vm.runInContext('globalThis.VabesThemeArt = { svg: () => null };', context);
  assert.equal(adapter.setTheme('hologram'), false);
  assert.equal(adapter.theme, 'natural'); assert.equal(adapter.renderer, null); assert.equal(removed.removed, true);
  assert.equal(owl.getAttribute('data-mascot-theme'), null); assert.equal(owl.draw(1, 1, false), 'natural-draw');
  adapter.destroy(); assert.equal(owl.draw, original);
  assert.equal(motion.attach({}), null);
});

test('adapter honors host visibility and reduced motion without owning a frame loop', () => {
  const { motion, owl } = adapterFixture();
  const adapter = motion.attach(owl, { getGaze: () => ({ x: .7, y: -.8 }) }); adapter.setTheme('robot');
  const live = owl.draw(2, 1 / 60, true);
  owl.hidden = true;
  const hidden = owl.draw(3, 1 / 60, true);
  near(hidden.x, live.x); near(hidden.eyeX, live.eyeX); assert.equal(hidden.breath, 0);
  owl.hidden = false; owl.reduced.matches = true;
  const reduced = owl.draw(4, 1 / 60, true);
  assert.equal(reduced.x, 0); assert.equal(reduced.eyeX, 0); assert.equal(reduced.breath, 0);
  const successor = () => 'new-owner'; owl.draw = successor;
  const beforeCalls=owl.calls.length;
  adapter.destroy(); assert.equal(owl.draw, successor, 'cleanup cannot overwrite a later draw owner');
  assert.equal(owl.calls.length,beforeCalls,'cleanup cannot run a stale natural drawer after ownership changed');
});


test('voice amplitude drives a bounded jaw without generating sound and reduced motion stops it',()=>{
  const {motion,owl}=adapterFixture();const adapter=motion.attach(owl);adapter.setTheme('robot');owl.talkTarget=1;
  const pose=owl.draw(2,1/60,true);assert.ok(pose.talk>0&&pose.talk<1);assert.match(adapter.renderer.parts.jaw.getAttribute('transform'),/translate/);
  owl.talkTarget=0;let last=pose;for(let i=0;i<30;i++)last=owl.draw(2+i/60,1/60,true);assert.ok(last.talk<.001);
  owl.reduced.matches=true;owl.talkTarget=1;assert.equal(owl.draw(3,1/60,true).talk,0);adapter.destroy();
});


function normalizedGroup(svg, part) {
  const group = new RegExp('<g\\b[^>]*\\bdata-part="' + part + '"[^>]*>').exec(svg);
  assert.ok(group, part + ' group must exist');
  const start = group.index;
  let depth = 0;
  for (const match of svg.slice(start).matchAll(/<\/?g\b[^>]*>/g)) {
    depth += match[0].startsWith('</') ? -1 : 1;
    if (!depth) return svg.slice(start, start + match.index + match[0].length).replace(/>\s+</g, '><').trim();
  }
  assert.fail('Unclosed ' + part + ' group');
}
const hash = value => crypto.createHash('sha256').update(value).digest('hex');

test('the fourth appearance preserves the complete selected robot and pearl hologram artwork', () => {
  // Captured before adding the fourth appearance; existing selected-theme identities stay stable.
  const robot = art.svg('robot', 'preserved-robot').replace(/>\s+</g, '><').trim();
  assert.equal(hash(robot), 'b4cec403b62432fc5091c498f331d73c33ad7bb9010a0e39ee34d9980ae3bba6');
  const pearl = art.svg('hologram', 'preserved-hologram-v3').replace(/>\s+</g, '><').trim();
  assert.equal(hash(pearl), 'b585b5fecc18fca77b94e8f9e1b2f9857c765c6de00d477f3657012fbb309d61');
});

test('v3 capabilities require real wings, talons and light parts inside one coherent hover rig', () => {
  const hologram = art.capabilities('hologram'), robot = art.capabilities('robot');
  assert.ok(Object.isFrozen(hologram) && Object.isFrozen(robot));
  assert.equal(hologram.feet, true); assert.equal(hologram.hover, true);
  assert.equal(robot.feet, true); assert.equal(robot.hover, false);
  for (const name of ['feet-left', 'feet-right']) assert.ok(robot.requiredParts.includes(name));
  for (const name of ['hover', 'feet-left', 'feet-right', 'wing-left', 'wing-screen', 'wing-screen-content', 'accessory', 'wing-right', 'body-core', 'body-shell', 'light-segments']) assert.ok(hologram.requiredParts.includes(name));
  const svg = art.svg('hologram', 'light-contract');
  const parts = [...svg.matchAll(/data-part="([^"]+)"/g)].map(match => match[1]);
  for (const name of ['hover', 'feet-left', 'feet-right', 'wing-left', 'wing-screen', 'wing-screen-content', 'accessory', 'wing-right', 'body-core', 'body-shell', 'light-segments', 'segment-upper', 'segment-lower', 'anchor-light']) assert.equal(parts.filter(part => part === name).length, 1, name);
  const assembly = normalizedGroup(svg, 'hover');
  for (const name of ['head', 'torso', 'feet-left', 'feet-right', 'wing-left', 'wing-right']) assert.ok(assembly.includes('data-part="' + name + '"'), name + ' must follow the same hover assembly');
  for (const name of ['wing-left', 'wing-right', 'feet-left', 'feet-right']) assert.match(normalizedGroup(svg, name), /<path\b[^>]*\bfill="(?!none)[^"]+"/, name + ' has a filled anatomical surface');
  for (const theme of ['robot', 'hologram', 'hologram-classic']) {
    const available = [...art.svg(theme).matchAll(/data-part="([^"]+)"/g)].map(match => match[1]);
    for (const name of art.capabilities(theme).requiredParts) assert.ok(available.includes(name), theme + ' required part: ' + name);
  }
});

test('hologram hover is deterministic, bounded and does not drift across frame rates', () => {
  const sample = rate => {
    const pose = new motion.Pose(.3);
    pose.step(0, 1 / rate, { theme: 'hologram' }, false);
    let frame, smallest = Infinity, largest = -Infinity;
    for (let i = 1; i <= rate * 120; i++) {
      frame = pose.step(i / rate, 1 / rate, { theme: 'hologram', mood: 'calm' }, true);
      finitePose(frame);
      assert.ok(Math.abs(frame.hover) <= 6, 'hover stays close to the fixed host anchor');
      assert.ok(Math.abs(frame.segmentShift) <= 10, 'light segments remain within their shell');
      assert.ok(frame.lightStrength > 0 && frame.lightStrength <= 1, 'a readable static material remains');
      smallest = Math.min(smallest, frame.hover); largest = Math.max(largest, frame.hover);
    }
    assert.ok(largest - smallest > .5, 'the hologram has its own hover movement');
    return { frame, smallest, largest };
  };
  const a = sample(30), b = sample(60), repeat = sample(60);
  near(a.frame.hover, b.frame.hover, .03); near(a.frame.segmentShift, b.frame.segmentShift, .03);
  near(a.smallest, b.smallest, .03); near(a.largest, b.largest, .03);
  assert.deepEqual(repeat, b);
});

test('paused hologram holds its anchor pose and resumes without advancing hidden time', () => {
  const uninterrupted = new motion.Pose(.2), paused = new motion.Pose(.2);
  for (const pose of [uninterrupted, paused]) pose.step(0, 1 / 60, { theme: 'hologram' }, false);
  let before;
  for (let i = 1; i <= 90; i++) {
    uninterrupted.step(i / 60, 1 / 60, { theme: 'hologram' }, true);
    before = paused.step(i / 60, 1 / 60, { theme: 'hologram' }, true);
  }
  for (let i = 1; i <= 60; i++) {
    const frozen = paused.step(5000 + i, 60, { theme: 'hologram' }, false);
    near(frozen.hover, before.hover); near(frozen.segmentShift, before.segmentShift);
    assert.equal(frozen.lightPulse, 0); assert.ok(frozen.lightStrength > 0);
  }
  const expected = uninterrupted.step(91 / 60, 1 / 60, { theme: 'hologram' }, true);
  const resumed = paused.step(9000, 1 / 60, { theme: 'hologram' }, true);
  near(resumed.hover, expected.hover); near(resumed.segmentShift, expected.segmentShift);
  const reduced = paused.step(9001, 1, { theme: 'hologram', reduced: true }, true);
  assert.equal(Math.abs(reduced.hover), 0); assert.equal(Math.abs(reduced.segmentShift), 0); assert.equal(reduced.lightPulse, 0);
  assert.ok(reduced.lightStrength > 0);
});

test('attention emits one bounded light impulse and repeated snapshots do not pulse again', () => {
  const pose = new motion.Pose(.2);
  const input = { theme: 'hologram', mood: 'attention', waiting: true };
  pose.step(0, 1 / 60, { theme: 'hologram', mood: 'calm' }, true);
  let peak = 0, frame;
  for (let i = 1; i <= 600; i++) {
    frame = pose.step(i / 60, 1 / 60, input, true);
    assert.ok(frame.lightPulse >= 0 && frame.lightPulse <= 1);
    peak = Math.max(peak, frame.lightPulse);
    if (i > 180) assert.ok(frame.lightPulse < .001, 'unchanged attention cannot create recurring flashes');
  }
  assert.ok(peak > .2, 'a real attention transition has a visible light signal');
  pose.step(11, 1 / 60, { theme: 'hologram', mood: 'calm' }, true);
  peak = 0;
  for (let i = 1; i <= 60; i++) peak = Math.max(peak, pose.step(11 + i / 60, 1 / 60, input, true).lightPulse);
  assert.ok(peak > .2, 'a later real transition can signal again');
});

test('hologram light impulse uses live motion time and remains quiet while hidden', () => {
  const live = new motion.Pose(.2), paused = new motion.Pose(.2);
  const calm = { theme: 'hologram', mood: 'calm' }, attention = { theme: 'hologram', mood: 'attention', waiting: true };
  for (const pose of [live, paused]) pose.step(0, 1 / 60, calm, true);
  for (let i = 1; i <= 12; i++) { live.step(i / 60, 1 / 60, attention, true); paused.step(i / 60, 1 / 60, attention, true); }
  const hidden = paused.step(10000, 120, attention, false); assert.equal(hidden.lightPulse, 0);
  const expected = live.step(13 / 60, 1 / 60, attention, true);
  const resumed = paused.step(10001, 1 / 60, attention, true);
  near(resumed.lightPulse, expected.lightPulse); near(resumed.hover, expected.hover);
});

test('missing mandatory hologram anatomy or a robot foot safely falls back to natural art', () => {
  for (const [theme, part] of [['hologram-classic', 'neck'], ['hologram-classic', 'body-core'], ['hologram', 'body-core'], ['hologram', 'wing-left'], ['hologram', 'wing-right'], ['hologram', 'feet-left'], ['hologram', 'feet-right'], ['robot', 'feet-left'], ['robot', 'feet-right']]) {
    const { context, motion, owl } = adapterFixture();
    const adapter = motion.attach(owl); adapter.setTheme(theme === 'robot' ? 'hologram' : 'robot');
    const previous = adapter.renderer.svg;
    context.__missingPart = part;
    vm.runInContext(`{ const original = VabesThemeArt; globalThis.VabesThemeArt = { ...original, svg: (...args) => original.svg(...args)?.replace('data-part="' + __missingPart + '"', 'data-damaged-part="' + __missingPart + '"') }; }`, context);
    assert.equal(adapter.setTheme(theme), false, theme + ' cannot run an incomplete rig');
    assert.equal(adapter.theme, 'natural'); assert.equal(adapter.renderer, null); assert.equal(previous.removed, true);
    assert.equal(owl.getAttribute('data-mascot-theme'), null); assert.equal(owl.draw(1, 1, false), 'natural-draw'); adapter.destroy();
  }
});

test('hologram renderer consumes host frames and suppresses hidden or reduced movement', () => {
  const { context, motion, owl } = adapterFixture();
  let frameRequests = 0; context.requestAnimationFrame = () => { frameRequests++; };
  const adapter = motion.attach(owl); assert.equal(adapter.setTheme('hologram'), true);
  const r = adapter.renderer;
  const before = r.frames;
  let live;
  for (let i = 1; i <= 20; i++) live = owl.draw(i / 60, 1 / 60, true);
  assert.equal(r.frames, before + 20); assert.equal(frameRequests, 0);
  assert.match(r.parts.hover.getAttribute('transform'), /translate/);
  assert.ok(r.parts['feet-left'] && r.parts['feet-right'] && r.parts['wing-left'] && r.parts['wing-right']);
  assert.match(r.parts['feet-left'].getAttribute('transform'), /^rotate\(/);
  assert.equal(r.parts['plume-left'], undefined);
  owl.hidden = true; const hidden = owl.draw(2, 1, true);
  near(hidden.hover, live.hover); near(hidden.segmentShift, live.segmentShift); assert.equal(hidden.lightPulse, 0);
  owl.hidden = false; owl.onScreen = false; const offscreen = owl.draw(3, 1, true);
  near(offscreen.hover, live.hover); assert.equal(offscreen.lightPulse, 0);
  owl.onScreen = true; owl.reduced.matches = true; const reduced = owl.draw(4, 1, true);
  assert.equal(Math.abs(reduced.hover), 0); assert.equal(Math.abs(reduced.segmentShift), 0); assert.equal(reduced.lightPulse, 0);
  assert.equal(frameRequests, 0); adapter.destroy();
});

test('acknowledging an existing question does not produce another attention impulse', () => {
  const pose = new motion.Pose(.2);
  pose.step(0, 1 / 60, { theme: 'hologram', mood: 'calm' }, true);
  for (let i = 1; i <= 180; i++) pose.step(i / 60, 1 / 60, { theme: 'hologram', mood: 'attention', waiting: true }, true);
  let peak = 0;
  for (let i = 1; i <= 120; i++) peak = Math.max(peak, pose.step(3 + i / 60, 1 / 60, { theme: 'hologram', mood: 'attention', waiting: false }, true).lightPulse);
  assert.equal(peak, 0, 'clearing waiting is acknowledgement, not a new owner question');
});

test('an explicit renderer cue emits one light pulse without creating a frame loop', () => {
  const { context, motion, owl } = adapterFixture();
  let frameRequests = 0; context.requestAnimationFrame = () => { frameRequests++; };
  const adapter = motion.attach(owl); adapter.setTheme('hologram');
  owl.draw(0, 1 / 60, true);
  const renderer = adapter.renderer; renderer.pulse();
  let peak = 0, last;
  for (let i = 1; i <= 180; i++) { last = owl.draw(i / 60, 1 / 60, true); peak = Math.max(peak, last.lightPulse); }
  assert.ok(peak > .2 && peak <= 1); assert.equal(last.lightPulse, 0);
  assert.equal(frameRequests, 0); assert.ok(renderer.anchors.head.x > 0 && renderer.anchors.viewBox > 0);
  near(renderer.anchors.hoverOffset, renderer.pose.hover); adapter.destroy();
});

test('host flight input changes only bounded smooth hologram glide and releases precisely', () => {
  const pose = new motion.Pose(.2);
  pose.step(0, 1 / 60, { theme: 'hologram' }, false);
  let last = { glide: 0 };
  for (let i = 1; i <= 120; i++) {
    const next = pose.step(i / 60, 1 / 60, { theme: 'hologram', flight: 1000 }, true);
    assert.ok(next.glide >= 0 && next.glide <= 1); assert.ok(next.glide - last.glide >= 0 && next.glide - last.glide < .08);
    assert.ok(Math.abs(next.hover) < 6); last = next;
  }
  assert.ok(last.glide > .999);
  for (let i = 1; i <= 180; i++) {
    const next = pose.step(2 + i / 60, 1 / 60, { theme: 'hologram', flight: 0 }, true);
    assert.ok(next.glide >= 0 && next.glide <= last.glide); assert.ok(last.glide - next.glide < .08); last = next;
  }
  assert.ok(last.glide < .00001, 'the hologram returns to its own fixed hover anchor');
});


test('v3 uses sculpted spectral surfaces and almond eye clips without technical lens rings', () => {
  const svg = art.svg('hologram', 'sculpted-test');
  assert.match(svg, /data-design="hologram-v3"/); assert.match(svg, /data-material="spectral-plumage"/);
  for (const side of ['left', 'right']) {
    const clip = svg.match(new RegExp('<clipPath id="sculpted-test-eye-' + side + '">([\\s\\S]*?)</clipPath>'));
    assert.ok(clip, side + ' eye clip exists');
    assert.match(clip[1], /<path\b[^>]*\bd="[^"]*[CQ][^"]*"/); assert.doesNotMatch(clip[1], /<ellipse\b|<circle\b/);
    const gaze = normalizedGroup(svg, 'gaze-' + side);
    assert.match(gaze, /fill="url\(#sculpted-test-iris\)"/); assert.doesNotMatch(gaze, /stroke-dasharray/);
    assert.ok(normalizedGroup(svg, 'lid-' + side).includes('fill="url(#sculpted-test-face-pearl)"'));
  }
  for (const name of ['body-core', 'body-shell']) assert.match(svg, new RegExp('data-part="' + name + '"[^>]*\\bfill="url\\(#[^)]+\\)"'));
  assert.doesNotMatch(svg, /stroke-dasharray/, 'the v3 appearance has no technical dashed lens or wireframe rings');
});


test('art and motion enumerate exactly four stable appearances and all can be selected safely', () => {
  const ids = ['natural', 'robot', 'hologram', 'hologram-classic'];
  assert.deepEqual(Array.from(art.themes, theme => theme.id), ids);
  assert.deepEqual(Array.from(motion.validThemes).sort(), [...ids].sort());
  for (const language of ['en', 'ru']) {
    const labels = Array.from(art.themes, theme => theme[language]);
    assert.ok(labels.every(label => typeof label === 'string' && label.trim()));
    assert.equal(new Set(labels).size, 4);
  }
  const { motion: isolatedMotion, owl } = adapterFixture();
  const original = owl.svg, state = owl.state, parts = owl.parts;
  const adapter = isolatedMotion.attach(owl);
  for (const id of [...ids, 'hologram', 'natural']) {
    assert.equal(adapter.setTheme(id), true); assert.equal(adapter.theme, id);
    assert.equal(owl.svg, original); assert.equal(owl.state, state); assert.equal(owl.parts, parts);
    assert.equal(owl.button.children.filter(child => child !== original).length, id === 'natural' ? 0 : 1);
  }
  adapter.setTheme('hologram-classic');
  assert.equal(adapter.setTheme('unavailable-theme'), false); assert.equal(adapter.theme, 'natural');
  assert.equal(owl.getAttribute('data-mascot-theme'), null); adapter.destroy();
});

test('the luminous classic retains its earlier anatomy with a dense neck and clearly surfaced face', () => {
  const namespace = 'classic-proof', svg = art.svg('hologram-classic', namespace);
  assert.match(svg, /data-design="hologram-classic-face-v2"/);
  const neck = svg.match(/<path data-part="neck"[^>]*\/>/g);
  assert.equal(neck?.length, 1); assert.match(neck[0], /fill="url\(#classic-proof-neck-density\)"/);
  assert.doesNotMatch(neck[0], /(?:opacity|fill-opacity)="(?:0|0?\.\d+)"/);
  const gradient = svg.match(/<linearGradient id="classic-proof-neck-density"[^>]*>[\s\S]*?<\/linearGradient>/g);
  assert.equal(gradient?.length, 1); assert.doesNotMatch(gradient[0], /stop-opacity=/);
  assert.ok(normalizedGroup(svg, 'torso').includes('data-part="neck"'));
  // The latest owner request permits face density and contour changes, preserving shape geometry.
  const torso = normalizedGroup(svg, 'torso').replace(neck[0], '');
  assert.equal(hash(torso), 'ceadad2d26d5a1cf2c2cebb5a454ea75116a8e56f4bd7fcaded45d384fe00fe4');
  const head = normalizedGroup(svg, 'head');
  const headShapes = [...head.matchAll(/<path\b[^>]*\bd="([^"]+)"/g)].slice(0, 4).map(match => match[1]);
  assert.equal(hash(JSON.stringify(headShapes)), 'ed581b5704e2c54223edfc2ec7672060b7f353978e7d803a2a51ea3819ee0643');
  for (const id of ['head-surface', 'face']) {
    const surface = svg.match(new RegExp('<(?:linear|radial)Gradient id="classic-proof-' + id + '"[^>]*>[\\s\\S]*?</(?:linear|radial)Gradient>'));
    assert.ok(surface, id + ' material must exist');
    const alpha = [...surface[0].matchAll(/\b(?:stop-)?opacity="([^"]+)"/g)].map(match => Number(match[1]));
    assert.ok(alpha.every(value => value === 1), id + ' must be fully opaque');
    assert.ok((surface[0].match(/<stop\b/g) || []).length >= 2);
  }
  for (const id of ['head-surface', 'face']) {
    const shape = head.match(new RegExp('<path\\b[^>]*fill="url\\(#classic-proof-' + id + '\\)"[^>]*>'));
    assert.ok(shape, id + ' must fill its actual face shape');
    assert.doesNotMatch(shape[0], /\s(?:opacity|fill-opacity)="(?:0|0?\.\d+)"/);
    assert.match(shape[0], /\bstroke="#[0-9a-f]{3,8}"/i);
    assert.ok(Number(shape[0].match(/stroke-width="([^"]+)"/)[1]) >= 1);
  }
  const capabilities = art.capabilities('hologram-classic');
  assert.equal(capabilities.hover, true); assert.equal(capabilities.feet, false);
  assert.ok(capabilities.requiredParts.includes('neck'));
  const parts = [...svg.matchAll(/data-part="([^"]+)"/g)].map(match => match[1]);
  assert.equal(parts.some(name => /(?:^|-)(?:foot|feet|wing|plume|arm)(?:-|$)/i.test(name)), false);
});

test('both hover-capable appearances share bounded light cues and pause without hidden-time drift', () => {
  for (const theme of ['hologram', 'hologram-classic']) {
    const live = new motion.Pose(.2), paused = new motion.Pose(.2);
    const calm = { theme, mood: 'calm' }, attention = { theme, mood: 'attention', waiting: true };
    for (const pose of [live, paused]) pose.step(0, 1 / 60, calm, true);
    let before;
    for (let i = 1; i <= 12; i++) { live.step(i / 60, 1 / 60, attention, true); before = paused.step(i / 60, 1 / 60, attention, true); }
    for (let i = 1; i <= 30; i++) {
      const hidden = paused.step(10000 + i, 60, attention, false);
      near(hidden.hover, before.hover); near(hidden.segmentShift, before.segmentShift); assert.equal(hidden.lightPulse, 0);
    }
    const expected = live.step(13 / 60, 1 / 60, attention, true), resumed = paused.step(20000, 1 / 60, attention, true);
    near(resumed.hover, expected.hover); near(resumed.segmentShift, expected.segmentShift); near(resumed.lightPulse, expected.lightPulse);
    let peak = 0, last;
    for (let i = 14; i <= 240; i++) {
      last = paused.step(20000 + i / 60, 1 / 60, attention, true); finitePose(last);
      peak = Math.max(peak, last.lightPulse); assert.ok(Math.abs(last.hover) <= 6 && last.lightPulse >= 0 && last.lightPulse <= 1);
      if (i > 180) assert.equal(last.lightPulse, 0, theme + ' cannot emit recurring attention flashes');
    }
    assert.ok(peak > .8, theme + ' needs real light motion through its hover capability');
    const reduced = paused.step(50000, 1, { ...attention, reduced: true }, true);
    assert.equal(Math.abs(reduced.hover), 0); assert.equal(Math.abs(reduced.segmentShift), 0); assert.equal(reduced.lightPulse, 0); assert.ok(reduced.lightStrength > 0);
  }
});

test('classic articulation, voice and explicit pulses consume only eligible host frames', () => {
  const { context, motion, owl } = adapterFixture(); let frameRequests = 0;
  context.requestAnimationFrame = () => { frameRequests++; };
  const adapter = motion.attach(owl, { getGaze: () => ({ x: .7, y: -.8 }) });
  assert.equal(adapter.setTheme('hologram-classic'), true); const renderer = adapter.renderer;
  assert.equal(renderer.parts['feet-left'], undefined); assert.equal(renderer.parts['wing-left'], undefined); assert.ok(renderer.parts.neck);
  owl.talkTarget = .8; renderer.pulse(); let live, peak = 0;
  for (let i = 1; i <= 60; i++) { live = owl.draw(i / 60, 1 / 60, true); peak = Math.max(peak, live.lightPulse); }
  assert.ok(live.talk > .7 && peak > .8); assert.ok(live.eyeX > live.x && live.eyeY < live.y); assert.match(renderer.parts.jaw.getAttribute('transform'), /translate/);
  assert.equal(frameRequests, 0);
  owl.hidden = true; const hidden = owl.draw(50, 60, true); near(hidden.hover, live.hover); assert.equal(hidden.lightPulse, 0); assert.equal(hidden.talk, 0);
  owl.hidden = false; owl.onScreen = false; const offscreen = owl.draw(60, 60, true); near(offscreen.hover, live.hover); assert.equal(offscreen.lightPulse, 0);
  owl.onScreen = true; owl.reduced.matches = true; const reduced = owl.draw(70, 1, true);
  assert.equal(Math.abs(reduced.hover), 0); assert.equal(reduced.lightPulse, 0); assert.equal(reduced.talk, 0);
  assert.equal(frameRequests, 0); adapter.destroy();
});

// DIRECTOR_V3_CONTRACT_TESTS: behavioral contracts, independent of SVG keyframe coordinates.
const baseSceneIds = ['takeoff','hover','glide-left','glide-right','land','land-from-above','hop','step-left','step-right','turn-left','turn-right','working-read','working-write','working-think','working-build','working-review','listening','speaking','explaining-left','explaining-right','agree','disagree','gentle-mentor','curious','bored','playful','preen','stretch','nap','wake','invite','celebrate','button-tap','desk-type','hand-wave','hand-shrug','point-left','point-right','return-attention','paper-toss','catch','answer-arrived','coin-trick','gift','dance','surprise','coffee-break','high-five'];
const coreBodySceneIds = ["arms-up","big-wave","dumbbell-curl","dumbbell-press","boxing-jab","boxing-combo","shadow-duck","victory-flex","warmup-shoulders","side-stretch","squats","march","sneaky-walk","tiptoe","robot-dance","disco-dance","air-guitar","juggle","balance","silly-bow","facepalm","peekaboo","walk-cycle","taekwondo-kick","karate-block","jumping-jacks","button-mash"];
const finalBodySceneIds = ["menu-patrol","bubble-blaster"];
const bodySceneIds = [...coreBodySceneIds,...finalBodySceneIds];
const compatibilitySoloIds = ["twins-spar","twins-prank","twins-chase"];
const initialShipSceneIds = ["ship-tablet","ship-lever","ship-radar","ship-aura-check","ship-receive","ship-route","ship-shield","ship-dodge","ship-repair","ship-joystick","ship-launch","ship-docking"];
const propSceneIds = ["prop-blaster","prop-comb","prop-camera","prop-listen","prop-water","prop-fishing","prop-umbrella","prop-magnifier","prop-coffee","prop-paperplane","prop-magic","prop-clean"];
const additionalShipSceneIds = ["ship-dish","ship-buttons-calm","ship-buttons-rush","ship-buttons-lazy","ship-limit","ship-reconnect"];
const extraStateSceneIds = ["sphere-sleepy","sphere-sleep","sphere-dive","ship-signal-left","ship-signal-right","ship-signal-both","attention-flag"];
const extraStateSceneSpecs = [
 ["sphere-sleepy","Клонится ко сну","Getting sleepy",5.4,"ship"],
 ["sphere-sleep","Спит у сферы","Sleeping by the sphere",6.4,"ship"],
 ["sphere-dive","Ныряет в сферу и возвращается","Diving into the sphere and returning",7.2,"ship"],
 ["ship-signal-left","Сигнал слева","Signal from the left",4.8,"ship"],
 ["ship-signal-right","Сигнал справа","Signal from the right",4.8,"ship"],
 ["ship-signal-both","Сигналы с двух сторон","Signals from both sides",5.2,"ship"],
 ["attention-flag","Флаг внимания","Attention flag",6,"ship"]
];
const shipSceneIds = [...initialShipSceneIds,...additionalShipSceneIds,...extraStateSceneIds];
const soloSceneIds = [...initialShipSceneIds,...propSceneIds,...additionalShipSceneIds];
// Literal public scene metadata is a stable contract, with no build-artifact dependency.
const soloSceneSpecs = [
 ["ship-tablet","Проверяет планшет","Checking the tablet",5.2,"ship"],
 ["ship-lever","Переводит рычаг","Moving the lever",4.8,"ship"],
 ["ship-radar","Сканирует радар","Scanning the radar",5.6,"ship"],
 ["ship-aura-check","Проверяет энергию внизу","Checking the energy below",4.8,"ship"],
 ["ship-receive","Принимает сигнал","Receiving a signal",5.2,"ship"],
 ["ship-route","Прокладывает маршрут","Plotting a route",5.8,"ship"],
 ["ship-shield","Поднимает защиту","Raising the shield",4.8,"ship"],
 ["ship-dodge","Уворачивается у пульта","Dodging beside the console",4.4,"ship"],
 ["ship-repair","Подкручивает крепление","Repairing a fitting",5.6,"ship"],
 ["ship-joystick","Управляет джойстиком","Steering the joystick",5.4,"ship"],
 ["ship-launch","Готовится к старту","Preparing for launch",4.8,"ship"],
 ["ship-docking","Мягко стыкуется","A gentle docking",5.4,"ship"],
 ["prop-blaster","Бластер конфетти","Confetti blaster",5.6,"props"],
 ["prop-comb","Причёсывает хохолок","Combing the crest",4.8,"props"],
 ["prop-camera","Ловит удачный кадр","Finding the perfect shot",5.2,"props"],
 ["prop-listen","Прислушивается","Listening closely",4.8,"props"],
 ["prop-water","Поливает маленький росток","Watering a little sprout",5.6,"props"],
 ["prop-fishing","Ловит хорошую идею","Fishing for a good idea",6.2,"props"],
 ["prop-umbrella","Раскрывает зонт","Opening an umbrella",5.2,"props"],
 ["prop-magnifier","Изучает деталь","Inspecting a detail",5.2,"props"],
 ["prop-coffee","Делает глоток кофе","Taking a coffee sip",5.2,"props"],
 ["prop-paperplane","Запускает самолётик","Launching a paper plane",5.4,"props"],
 ["prop-magic","Показывает маленький фокус","A little magic trick",5.2,"props"],
 ["prop-clean","Протирает пульт","Polishing the console",5.2,"props"],
 ["ship-dish","Ловит сигнал тарелкой","Catching a satellite signal",6.2,"ship"],
 ["ship-buttons-calm","Спокойно нажимает кнопки","Calm button presses",5,"ship"],
 ["ship-buttons-rush","Торопится у пульта","Rushed button presses",4.8,"ship"],
 ["ship-buttons-lazy","Лениво нажимает кнопку","A lazy button press",5.6,"ship"],
 ["ship-limit","Терпеливо ждёт лимит","Waiting for a limit",5.2,"ship"],
 ["ship-reconnect","Восстанавливает соединение","Reconnecting the cable",5.8,"ship"]
];
const sceneIds = [...baseSceneIds,...coreBodySceneIds,...compatibilitySoloIds,...finalBodySceneIds,...soloSceneIds,...extraStateSceneIds,'oops'];
const themes = ['natural','robot','hologram','hologram-classic'];
const plain = value => JSON.parse(JSON.stringify(value));
const zeroPose = pose => { for (const [key,value] of Object.entries(pose)) near(value,0,1e-9); };
function advanceDirector(director, seconds, rate=120, input={}) {
  const count=Math.floor(seconds*rate+1e-8),dt=1/rate;
  let pose=director.read().pose;
  for(let i=0;i<count;i++)pose=director.step(dt,input,true);
  const remainder=seconds-count*dt;
  if(remainder>1e-10)pose=director.step(remainder,input,true);
  return pose;
}
function assertDirectorPose(pose, label='') {
  assert.deepEqual(Object.keys(pose).sort(),Object.keys(motion.channelLimits).sort());
  for(const [key,limit] of Object.entries(motion.channelLimits)) {
    assert.ok(Number.isFinite(pose[key]),label+': finite '+key);
    assert.ok(Math.abs(pose[key])<=limit+1e-9,label+': bounded '+key+'='+pose[key]);
    if(['eyeClose','talk','pulse','flight','crouch','footLiftL','footLiftR','dive','vanish'].includes(key)||/^(reach|knee|kick)[LR]$/.test(key))assert.ok(pose[key]>=0,label+': nonnegative '+key);
  }
}

test('director exposes118 immutable finite scenes with ordered named phases and stable IDs',()=>{
  assert.equal(motion.scenes.length,118);
  assert.deepEqual(Array.from(motion.scenes,s=>s.id),sceneIds);
  assert.deepEqual(Array.from(motion.scenes.filter(s=>s.group==='body'),s=>s.id),bodySceneIds);
  assert.deepEqual(Array.from(motion.scenes.filter(s=>s.group==='duo'),s=>s.id),[]);
  assert.deepEqual(Array.from(motion.scenes.filter(s=>s.group==='ship'),s=>s.id),shipSceneIds);
  assert.deepEqual(Array.from(motion.scenes.filter(s=>s.group==='props'),s=>s.id),[...compatibilitySoloIds,...propSceneIds]);
  assert.ok(Object.isFrozen(motion.scenes)&&Object.isFrozen(motion.channelLimits));
  for(const scene of motion.scenes){assert.ok(Object.isFrozen(scene)&&Object.isFrozen(scene.phases));assert.ok(scene.duration>0&&scene.duration<30);assert.ok(scene.en&&scene.ru&&scene.group);assert.equal(scene.phases[0].at,0);for(let i=0;i<scene.phases.length;i++){const phase=scene.phases[i];assert.ok(phase.id&&Object.isFrozen(phase));assert.ok(phase.at>=0&&phase.at<1);if(i)assert.ok(phase.at>scene.phases[i-1].at);}}
});

test('all472 archetype/scene combinations are deterministic, bounded, finite and return to their anchor',()=>{
  for(const theme of themes)for(const scene of motion.scenes){
    const a=new motion.MotionDirector({theme}),b=new motion.MotionDirector({theme});a.play(scene.id);b.play(scene.id);
    const count=Math.ceil((scene.duration+.2)*60);
    for(let frame=0;frame<count;frame++){const input={mood:'calm',talk:0};const p=a.step(1/60,input,true);assertDirectorPose(p,theme+'/'+scene.id);assert.deepEqual(p,b.step(1/60,input,true));}
    assert.equal(a.read().active,false,theme+'/'+scene.id);near(a.read().progress,1);zeroPose(a.read().pose);
  }
});

test('director phase and pose converge at30,60 and120fps without absolute-host-time dependence',()=>{
  for(const theme of themes)for(const id of sceneIds){const results=[30,60,120].map(rate=>{const d=new motion.MotionDirector({theme});d.play(id);advanceDirector(d,1.2,rate);return d.read();});for(const item of results.slice(1)){near(item.elapsed,results[0].elapsed,1e-9);assert.equal(item.phase,results[0].phase);for(const key of Object.keys(motion.channelLimits))near(item.pose[key],results[0].pose[key],1e-7);}}
});

test('director reads are pure copies; invalid commands/deltas cannot advance or corrupt a scene',()=>{
  const d=new motion.MotionDirector({theme:'natural'});assert.equal(d.play('missing-scene'),false);assert.equal(d.read().sequence,0);d.play('curious');advanceDirector(d,.8);const before=plain(d.read());
  const read=d.read();read.pose.x=999;assert.deepEqual(plain(d.read()),before);
  for(const dt of [0,-1,NaN,Infinity,-Infinity,undefined]){d.step(dt,{talk:1},true);assert.deepEqual(plain(d.read()),before);}
  assert.equal(d.play('not-a-scene'),false);assert.deepEqual(plain(d.read()),before);
  const a=new motion.MotionDirector(),b=new motion.MotionDirector();a.play('hop');b.play('hop');assert.deepEqual(a.step(10000),b.step(.05));
});

test('moving=false freezes the exact director timeline and every channel; reduced cancels to a safe anchor',()=>{
  for(const theme of themes){const a=new motion.MotionDirector({theme}),b=new motion.MotionDirector({theme});a.play('takeoff');b.play('takeoff');advanceDirector(a,2);advanceDirector(b,2);const before=plain(a.read());for(let i=0;i<100;i++){a.step(999,{talk:1,mood:'alert'},false);assert.deepEqual(plain(a.read()),before);}assert.deepEqual(a.step(1/60),b.step(1/60));const reduced=a.step(1/60,{reduced:true,talk:1},true);zeroPose(reduced);assert.equal(a.read().active,false);assert.equal(a.read().id,null);zeroPose(a.step(1/60,{reduced:true},true));}
});

test('scene playback uses no independent timers, RAF, audio, microphone or network authority',()=>{
  const forbidden=()=>{throw new Error('Director must remain host-driven and silent');};
  const loaded=load({requestAnimationFrame:forbidden,cancelAnimationFrame:forbidden,setTimeout:forbidden,setInterval:forbidden,fetch:forbidden,Audio:forbidden,AudioContext:forbidden,navigator:{mediaDevices:{getUserMedia:forbidden}}});
  const d=new loaded.motion.MotionDirector({theme:'natural'});d.play('speaking');for(let i=0;i<600;i++)d.step(1/60,{talk:i<100?.8:0},true);d.stop();d.configure({ambient:true});for(let i=0;i<1000;i++)d.step(1/60,{mood:'calm'},true);assertDirectorPose(d.read().pose);
});

test('takeoff anticipates, rises, tucks feet, glides, extends for contact and settles in order',()=>{
  const d=new motion.MotionDirector({theme:'natural'}),duration=motion.scenes.find(s=>s.id==='takeoff').duration;d.play('takeoff');let at=0;const sample=fraction=>{advanceDirector(d,(fraction-at)*duration);at=fraction;return {state:d.read(),pose:d.read().pose};};
  const crouch=sample(.12);assert.ok(crouch.pose.crouch>1);assert.ok(crouch.pose.y>-.1);assert.equal(crouch.state.phase,'anticipation');
  const rise=sample(.34);assert.ok(rise.pose.y<-5&&rise.pose.flight>.5);assert.ok(Math.abs(rise.pose.wingL)>1&&Math.abs(rise.pose.wingR)>1);
  const powered=sample(.5);assert.ok(powered.pose.y<-20);assert.ok(powered.pose.footLiftL>0&&powered.pose.footLiftR>0,'both real feet tuck in flight');
  const glide=sample(.68);assert.equal(glide.state.phase,'glide');assert.ok(glide.pose.wingL>10&&glide.pose.wingR<-10);
  const approach=sample(.84);assert.equal(approach.state.phase,'approach');assert.ok(approach.pose.y>powered.pose.y);assert.ok(approach.pose.footLiftL<powered.pose.footLiftL&&approach.pose.footLiftR<powered.pose.footLiftR);
  const contact=sample(.895);assert.equal(contact.state.phase,'contact');near(contact.pose.y,0,.01);assert.ok(contact.pose.crouch>.5);
  const settle=sample(.98);assert.equal(settle.state.phase,'settle');assert.ok(settle.pose.crouch<contact.pose.crouch);sample(1.02);assert.equal(d.read().active,false);zeroPose(d.read().pose);
});

test('archetypes retain distinct physical channels and left/right steps alternate real foot lifts',()=>{
  const traces=[];for(const theme of themes){const d=new motion.MotionDirector({theme});d.play('takeoff');const trace=[];for(let i=0;i<360;i++){const p=d.step(1/60);trace.push(p);if(theme==='robot')assert.ok(p.y>=-9);for(const key of ['wingL','wingR'])assert.ok(Math.abs(p[key])<=60,'arm channel stays bounded');}traces.push(JSON.stringify(trace));}assert.equal(new Set(traces).size,4);
  for(const theme of ['natural','robot','hologram'])for(const id of ['step-left','step-right']){const d=new motion.MotionDirector({theme});d.play(id);let left=false,right=false;for(let i=0;i<200;i++){const p=d.step(1/60);assert.ok(!(p.footLiftL>.05&&p.footLiftR>.05),'a perched step needs one foot in contact');left ||= p.footLiftL>.3;right ||= p.footLiftR>.3;}assert.ok(left&&right,theme+'/'+id+' must alternate feet');}
});

test('retargeting a live scene starts from the visible pose for every archetype',()=>{
  for(const theme of themes){const d=new motion.MotionDirector({theme});d.play('takeoff');advanceDirector(d,2.3);const before=d.read().pose;d.play('curious');assert.deepEqual(d.read().pose,before);const after=d.step(.0001);for(const [key,limit]of Object.entries(motion.channelLimits))assert.ok(Math.abs(after[key]-before[key])<Math.max(.0002,limit*.002),theme+': retarget discontinuity '+key);}
});

test('soft stop preserves the current pose, settles finitely and is not renewed by repeated stop',()=>{
  for(const theme of themes){const d=new motion.MotionDirector({theme});d.play('takeoff');advanceDirector(d,2.4);const before=d.read().pose;d.stop();assert.deepEqual(d.read().pose,before);const first=d.step(1/120);for(const[key,limit]of Object.entries(motion.channelLimits))assert.ok(Math.abs(first[key]-before[key])<limit*.02+1e-8);advanceDirector(d,.18);d.stop();advanceDirector(d,.29);assert.equal(d.read().active,false,'stop deadline must not renew');zeroPose(d.read().pose);}
});

test('speech envelope remains synchronized through scene stop and gestures never invent speech',()=>{
  for(const theme of themes){const d=new motion.MotionDirector({theme});d.play('speaking');for(let i=0;i<60;i++)assert.equal(d.step(1/60,{talk:0}).talk,0);advanceDirector(d,.3,120,{talk:.8});assert.ok(d.read().pose.talk>.79);d.stop();for(let i=0;i<70;i++){const p=d.step(1/120,{talk:.8});assert.ok(p.talk>.79,'scene stop cannot close a mouth while live speech continues');}advanceDirector(d,.7,120,{talk:0});assert.ok(d.read().pose.talk<1e-5);}
});

test('adapter playback preserves host choices, original objects and frame authority; stale commands cannot wake after destroy',()=>{
  const {context,motion,owl}=adapterFixture();let requested=0,wakes=0;context.requestAnimationFrame=()=>{requested++;};owl.syncAnimation=()=>{wakes++;};owl.setAttribute('motion','on');const parts=owl.parts,state=owl.state,svg=owl.svg;
  const adapter=motion.attach(owl);adapter.configure({character:'calm',ambient:false});adapter.setTheme('hologram');assert.equal(adapter.play('takeoff'),true);for(let i=0;i<90;i++)owl.draw(i/60,1/60,true);const before=adapter.director.read();owl.hidden=true;for(let i=0;i<20;i++)owl.draw(999,1,true);assert.deepEqual(adapter.director.read(),before);assert.equal(requested,0);assert.equal(owl.parts,parts);assert.equal(owl.state,state);assert.equal(owl.svg,svg);
  adapter.destroy();const after=wakes;assert.equal(adapter.play('hop'),false);adapter.stop();adapter.configure({ambient:true});assert.equal(wakes,after,'disposed adapter cannot reactivate the restored host');assert.equal(requested,0);
});
test('production priority interrupts flight, work and idle scenes without repeated recovery renewal; lab demo stays explicit',()=>{
 for(const theme of themes)for(const id of ['takeoff','working-read','nap']){
  const d=new motion.MotionDirector({theme});d.play(id);advanceDirector(d,.7);const before=d.read().pose;const first=d.step(1/120,{waiting:true,mood:'attention'});assert.equal(d.read().phase,'recover');for(const[key,limit]of Object.entries(motion.channelLimits))assert.ok(Math.abs(first[key]-before[key])<limit*.03+1e-7,'priority transition must blend '+key);for(let i=0;i<90;i++)d.step(1/120,{waiting:true,mood:'attention'});assert.equal(d.read().active,false,'unchanged urgent input cannot renew recovery');
  const lab=new motion.MotionDirector({theme,demo:true});lab.play(id);advanceDirector(lab,.7);lab.step(1/60,{waiting:true,mood:'attention'});assert.equal(lab.read().active,true);assert.notEqual(lab.read().phase,'recover');
 }
});

test('ambient movement is opt-in, host-clock driven and quiet during urgent, offline or social states',()=>{
 const off=new motion.MotionDirector();advanceDirector(off,30,60,{mood:'calm'});assert.equal(off.read().sequence,0);assert.equal(off.read().active,false);
 for(const input of [{mood:'attention'},{mood:'alert'},{mood:'offline'},{mood:'resting'},{mood:'calm',talk:.8},{mood:'calm',listening:true}]){const d=new motion.MotionDirector({ambient:true});advanceDirector(d,20,60,input);assert.equal(d.read().sequence,0,'ambient must not intrude: '+JSON.stringify(input));}
 const enabled=new motion.MotionDirector({ambient:true});for(let i=0;i<100;i++)enabled.step(600,{mood:'calm'},false);assert.equal(enabled.read().sequence,0);advanceDirector(enabled,12.2);assert.equal(enabled.read().sequence,1);enabled.configure({ambient:false});const sequence=enabled.read().sequence;advanceDirector(enabled,25);assert.equal(enabled.read().sequence,sequence);
});

test('observed work gestures require an explicit supported activity and yield to real speech/listening',()=>{
 for(const theme of themes){const unknown=new motion.MotionDirector({theme,activity:'free text says coding'});zeroPose(unknown.step(.05,{mood:'calm'}));
  const known=new motion.MotionDirector({theme,activity:'coding'});advanceDirector(known,1);assert.ok(Object.values(known.read().pose).some(value=>Math.abs(value)>.001));assert.equal(known.read().active,false,'observed work is a small base gesture, not fabricated explicit playback');assert.equal(known.read().sequence,0);
  for(const input of [{talk:.8,mood:'calm'},{listening:true,mood:'calm'}]){const a=new motion.MotionDirector({theme,activity:'coding'}),b=new motion.MotionDirector({theme});for(let i=0;i<90;i++)assert.deepEqual(a.step(1/60,input),b.step(1/60,input),'observed work must yield to a real conversation');}
 }
});

test('all declared loopable scenes cross their cycle boundary continuously; wake cannot loop',()=>{
 assert.equal(motion.scenes.find(scene=>scene.id==='wake').loopable,false);
 for(const theme of themes)for(const scene of motion.scenes.filter(s=>s.loopable)){
  const d=new motion.MotionDirector({theme});d.play(scene.id,{loop:true});advanceDirector(d,scene.duration-.004,240);const before=d.read().pose,sequence=d.read().sequence;const after=d.step(.008);assert.equal(d.read().active,true);assert.equal(d.read().sequence,sequence);for(const[key,limit]of Object.entries(motion.channelLimits))assert.ok(Math.abs(before[key]-after[key])<limit*.06+1e-7,theme+'/'+scene.id+': loop jump '+key);
 }
});
test('configured listening is idempotent, suppresses ambient work and releases only after it ends',()=>{
 const d=new motion.MotionDirector({ambient:true,activity:'coding'});d.configure({listening:true});const before=plain(d.read());for(let i=0;i<100;i++)d.configure({listening:true});assert.deepEqual(plain(d.read()),before);advanceDirector(d,20);assert.equal(d.read().sequence,0);assert.equal(d.read().active,false);d.configure({listening:false,activity:null});advanceDirector(d,12.3);assert.equal(d.read().sequence,1);
});

test('shared pointer listeners survive one adapter and are removed after the final idempotent destroy',()=>{
 const {context,motion,owl,document}=adapterFixture();const docListeners=new Map(),windowListeners=new Map();
 const add=map=>(name,fn)=>{const set=map.get(name)||new Set();set.add(fn);map.set(name,set);};const remove=map=>(name,fn)=>map.get(name)?.delete(fn);const count=map=>[...map.values()].reduce((sum,set)=>sum+set.size,0);
 document.addEventListener=add(docListeners);document.removeEventListener=remove(docListeners);context.addEventListener=add(windowListeners);context.removeEventListener=remove(windowListeners);
 const other=new FakeNode(document);other.shadowRoot=new FakeNode(document);other.button=new FakeNode(document);other.svg=new FakeNode(document);other.button.append(other.svg);other.draw=()=>{};other.parts={};other.isConnected=true;other.getBoundingClientRect=()=>({left:0,top:0,width:100,height:100});
 const a=motion.attach(owl),b=motion.attach(other);assert.equal(motion.attach(owl),a);assert.equal(count(docListeners),3);assert.equal(count(windowListeners),1);a.destroy();assert.equal(count(docListeners),3);b.destroy();assert.equal(count(docListeners),0);assert.equal(count(windowListeners),0);b.destroy();a.destroy();assert.equal(count(docListeners),0);assert.equal(count(windowListeners),0);
});

// Pure forward-kinematics contracts use anatomical fixtures rather than rendered SVG transforms.
const armFixtures = [
 {id:'natural',face:{left:49,right:207,top:37,bottom:167},radius:8,scale:.94,left:{x:79,y:166,ex:63.02,ey:187.62,hx:67.72,hy:210.18},right:{x:177,y:166,ex:192.98,ey:187.62,hx:188.28,hy:210.18}},
 {id:'shared',face:{left:70,right:250,top:50,bottom:180},radius:9,scale:1,left:{x:104,y:191,ex:87,ey:214,hx:92,hy:238},right:{x:216,y:191,ex:233,ey:214,hx:228,hy:238}}
];
const handRig=load().context.VabesHandRig;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function finiteArm(q,label){for(const [key,value]of Object.entries(q)){if(typeof value==='number')assert.ok(Number.isFinite(value),label+': '+key);else for(const [axis,n]of Object.entries(value))assert.ok(Number.isFinite(n),label+': '+key+'.'+axis);}}

test('neutral arm solver preserves anatomical joint positions, segment lengths and mirrored hands',()=>{
 assert.equal(typeof handRig.solveArm,'function');
 for(const fixture of armFixtures){
  const solved={};for(const side of ['left','right']){const a=fixture[side],q=handRig.solveArm(a,{},side);solved[side]=q;finiteArm(q,fixture.id+'/'+side);near(q.angle,0);near(q.elbow,0);near(q.wrist,0);near(q.stretch,1);near(q.worldElbow.x,a.ex);near(q.worldElbow.y,a.ey);near(q.worldHand.x,a.hx);near(q.worldHand.y,a.hy);near(distance(a,q.worldElbow),Math.hypot(17,23)*fixture.scale);near(distance(q.worldElbow,q.worldHand),Math.hypot(5,24)*fixture.scale);}
  near(solved.left.worldHand.x+solved.right.worldHand.x,fixture.left.x+fixture.right.x);near(solved.left.worldHand.y,solved.right.worldHand.y);
 }
});

test('all29 body,3 compatibility solo and30 new ship/prop scenes produce finite connected arm and leg geometry',()=>{
 for(const theme of themes)for(const id of [...bodySceneIds,...compatibilitySoloIds,...soloSceneIds]){
  const director=new motion.MotionDirector({theme,character:'balanced',demo:true});assert.equal(director.play(id,{intensity:.75}),true);const duration=motion.scenes.find(s=>s.id===id).duration;
  for(let frame=0;frame<Math.ceil((duration+.1)*60);frame++){
   const pose=director.step(1/60,{mood:'calm',talk:0},true);assertDirectorPose(pose,theme+'/'+id);
   for(const fixture of armFixtures)for(const side of ['left','right']){const a=fixture[side],q=handRig.solveArm(a,pose,side),label=theme+'/'+id+'/'+fixture.id+'/'+side;finiteArm(q,label);assert.ok(q.stretch>=1&&q.stretch<=3.5,label+': bounded extension');near(distance(a,q.worldElbow),Math.hypot(17,23)*fixture.scale*q.stretch,1e-8);near(distance(q.worldElbow,q.worldHand),Math.hypot(5,24)*fixture.scale*q.stretch,1e-8);assert.ok(distance(a,q.worldHand)<=(Math.hypot(17,23)+Math.hypot(5,24))*fixture.scale*q.stretch+1e-8,label+': endpoint cannot exceed connected limb length');}
   for(const fixture of legFixtures)for(const side of ['left','right']){const a=fixture[side],q=handRig.solveLeg(a,pose,side),label=theme+'/'+id+'/'+fixture.id+'/'+side;finiteArm(q,label);assert.ok(q.segment>0,label+': positive connected segments');near(distance(a,q.knee),q.segment,1e-8);near(distance(q.knee,q.ankle),q.segment,1e-8);assert.ok(distance(a,q.ankle)<=2*q.segment+1e-8,label+': ankle cannot exceed connected limb length');}
  }
 }
});

test('balanced overhead scenes clear the head and the raised side-wave stays outside the face',()=>{
 for(const theme of themes)for(const id of ['arms-up','big-wave','dumbbell-press']){
  const director=new motion.MotionDirector({theme,character:'balanced',demo:true});director.play(id,{intensity:.75});const duration=motion.scenes.find(s=>s.id===id).duration,apex=new Map();
  for(let frame=0;frame<Math.ceil(duration*120);frame++){
   const pose=director.step(1/120,{mood:'calm',talk:0},true);
   for(const fixture of armFixtures)for(const side of (id==='big-wave'?['right']:['left','right'])){const q=handRig.solveArm(fixture[side],pose,side),p=q.worldHand,b=fixture.face,r=fixture.radius,label=theme+'/'+id+'/'+fixture.id+'/'+side;const outside=p.x+r<=b.left||p.x-r>=b.right||p.y+r<=b.top||p.y-r>=b.bottom;assert.ok(outside,label+': hand overlaps face at '+JSON.stringify(p));const key=fixture.id+'/'+side;apex.set(key,Math.min(apex.get(key)??Infinity,p.y+r));}
  }
  for(const fixture of armFixtures)for(const side of (id==='big-wave'?['right']:['left','right'])){const y=apex.get(fixture.id+'/'+side);assert.ok(y<(id==='big-wave'?(fixture.face.top+fixture.face.bottom)/2:fixture.face.top),theme+'/'+id+'/'+fixture.id+'/'+side+': overhead clears the head; side-wave rises past mid-face');}
 }
});

test('arm shoulder, elbow, wrist and reach remain independent and one side cannot drive the other',()=>{
 for(const fixture of armFixtures){const a=fixture.right,base=handRig.solveArm(a,{},'right');
  const shoulder=handRig.solveArm(a,{armR:40},'right');assert.notEqual(shoulder.angle,base.angle);assert.ok(distance(shoulder.worldElbow,base.worldElbow)>1);near(distance(a,shoulder.worldElbow),distance(a,base.worldElbow));near(distance(shoulder.worldElbow,shoulder.worldHand),distance(base.worldElbow,base.worldHand));
  const elbow=handRig.solveArm(a,{elbowR:45},'right');near(elbow.angle,base.angle);near(elbow.worldElbow.x,base.worldElbow.x);near(elbow.worldElbow.y,base.worldElbow.y);assert.notEqual(elbow.elbow,base.elbow);assert.ok(distance(elbow.worldHand,base.worldHand)>1);near(distance(elbow.worldElbow,elbow.worldHand),distance(base.worldElbow,base.worldHand));
  const wrist=handRig.solveArm(a,{wristR:35},'right');assert.notEqual(wrist.wrist,base.wrist);assert.deepEqual(wrist.worldElbow,base.worldElbow);assert.deepEqual(wrist.worldHand,base.worldHand);near(wrist.angle,base.angle);near(wrist.elbow,base.elbow);
  const reach=handRig.solveArm(a,{reachR:.5},'right');assert.ok(reach.stretch>base.stretch);assert.ok(distance(a,reach.worldElbow)>distance(a,base.worldElbow));assert.ok(distance(reach.worldElbow,reach.worldHand)>distance(base.worldElbow,base.worldHand));near(reach.angle,base.angle);near(reach.elbow,base.elbow);near(distance(a,reach.worldElbow)/distance(a,base.worldElbow),distance(reach.worldElbow,reach.worldHand)/distance(base.worldElbow,base.worldHand));
  const left=handRig.solveArm(fixture.left,{armR:80,elbowR:-60,wristR:40,reachR:.9},'left');assert.deepEqual(left,handRig.solveArm(fixture.left,{},'left'));
 }
});

const legFixtures=[
 {id:'natural',left:{x:104,y:224,length:11.85,fy:235.85},right:{x:152,y:224,length:11.85,fy:235.85}},
 {id:'shared',left:{x:127,y:254,length:15,fy:269},right:{x:193,y:254,length:15,fy:269}}
];

test('neutral legs keep their ankle anchors, outward knees and connected equal segments',()=>{
 assert.equal(typeof handRig.solveLeg,'function');
 for(const fixture of legFixtures){const solved={};for(const side of ['left','right']){const a=fixture[side],q=handRig.solveLeg(a,{},side);solved[side]=q;finiteArm(q,fixture.id+'/'+side);near(q.ankle.x,a.x);near(q.ankle.y,a.fy);near(q.angle,0);near(q.foot,0);near(distance(a,q.knee),q.segment);near(distance(q.knee,q.ankle),q.segment);assert.ok(q.segment>a.length/2&&q.segment<a.length*.55);assert.ok(side==='left'?q.knee.x<a.x:q.knee.x>a.x,'neutral knee bends outward');}
  near(solved.left.knee.x+solved.right.knee.x,fixture.left.x+fixture.right.x);near(solved.left.knee.y,solved.right.knee.y);
 }
});

test('leg solver mirrors opposed poses and keeps coincident ankle and hip connected',()=>{
 for(const fixture of legFixtures){const l=handRig.solveLeg(fixture.left,{legL:35,strideL:-7,kickL:.2,kneeL:25,footLiftL:4,footL:-15},'left'),r=handRig.solveLeg(fixture.right,{legR:-35,strideR:7,kickR:.2,kneeR:25,footLiftR:4,footR:15},'right'),center=fixture.left.x+fixture.right.x;
  for(const joint of ['knee','ankle']){near(l[joint].x+r[joint].x,center);near(l[joint].y,r[joint].y);}near(l.segment,r.segment);near(l.foot,-r.foot);
  for(const side of ['left','right'])for(const offset of [-1e-6,0,1e-6]){const a=fixture[side],suffix=side==='left'?'L':'R',q=handRig.solveLeg(a,{['footLift'+suffix]:a.length+offset},side);finiteArm(q,fixture.id+'/'+side+'/coincident/'+offset);near(q.ankle.x,a.x);near(q.ankle.y,a.y-offset);assert.ok(q.segment>0);near(distance(a,q.knee),q.segment,1e-8);near(distance(q.knee,q.ankle),q.segment,1e-8);if(offset===0)assert.ok(side==='left'?q.knee.x<a.x:q.knee.x>a.x,'folded knee keeps deterministic outward direction');}
 }
});

test('knee, shoe angle, stride and kick articulate independently without cross-driving the other leg',()=>{
 for(const fixture of legFixtures){const a=fixture.right,base=handRig.solveLeg(a,{},'right'),bent=handRig.solveLeg(a,{kneeR:60},'right');assert.deepEqual(bent.ankle,base.ankle);assert.ok(distance(bent.knee,base.knee)>1);near(distance(a,bent.knee),bent.segment);near(distance(bent.knee,bent.ankle),bent.segment);
  const shoe=handRig.solveLeg(a,{footR:30},'right');assert.deepEqual(shoe.knee,base.knee);assert.deepEqual(shoe.ankle,base.ankle);assert.notEqual(shoe.foot,base.foot);
  const stride=handRig.solveLeg(a,{strideR:7},'right');near(stride.ankle.x-base.ankle.x,7);near(stride.ankle.y,base.ankle.y);
  const kick=handRig.solveLeg(a,{legR:-105,kickR:.8},'right');assert.ok(kick.ankle.y<a.y,'high kick rises above the hip');near(distance(a,kick.knee),kick.segment);near(distance(kick.knee,kick.ankle),kick.segment);
  assert.deepEqual(handRig.solveLeg(fixture.left,{legR:-105,kneeR:60,kickR:.8,strideR:7,footR:30},'left'),handRig.solveLeg(fixture.left,{},'left'));
 }
});

// Public solo-scene behavior is sampled through the director, without SVG or keyframe inspection.
function sampleSoloScene(theme,id){
 const director=new motion.MotionDirector({theme,character:'balanced',demo:true});
 assert.equal(director.play(id,{intensity:.75}),true);
 const duration=motion.scenes.find(scene=>scene.id===id).duration,frames=[];
 for(let sample=0;sample<32;sample++){advanceDirector(director,duration/32,120,{mood:'calm',talk:0});const pose=director.read().pose;assertDirectorPose(pose,theme+'/'+id);frames.push(pose);}
 return {director,frames};
}

test('the30 solo ship and prop scenes publish their exact labels, groups and durations',()=>{
 const actual=Array.from(motion.scenes).filter(scene=>soloSceneIds.includes(scene.id)).map(scene=>[scene.id,scene.ru,scene.en,scene.duration,scene.group]);
 assert.deepEqual(plain(actual),soloSceneSpecs);
 assert.equal(new Set(soloSceneIds).size,30);
});

test('each solo scene has a distinct visible pose trace and returns to a finite neutral anchor',()=>{
 for(const theme of themes){const signatures=new Map();for(const id of soloSceneIds){
  const {director,frames}=sampleSoloScene(theme,id);
  assert.ok(frames.some(pose=>Object.values(pose).some(value=>Math.abs(value)>.001)),theme+'/'+id+': scene must visibly move');
  const signature=JSON.stringify(frames.map(pose=>Object.keys(motion.channelLimits).sort().map(key=>Math.round(pose[key]*10000))));
  assert.ok(!signatures.has(signature),theme+'/'+id+': duplicates pose trace of '+signatures.get(signature));signatures.set(signature,id);
  advanceDirector(director,.2);assert.equal(director.read().active,false,theme+'/'+id);assertDirectorPose(director.read().pose,theme+'/'+id+'/end');zeroPose(director.read().pose);
 }assert.equal(signatures.size,30);}
});

test('every solo scene recovers on urgent input, stops softly and cancels safely for reduced motion',()=>{
 for(const theme of themes)for(const id of soloSceneIds){
  const duration=motion.scenes.find(scene=>scene.id===id).duration;
  for(const command of ['urgent','stop','reduced']){
   const director=new motion.MotionDirector({theme});director.play(id,{intensity:.75});advanceDirector(director,duration*.4);const before=director.read().pose;
   if(command==='urgent'){const first=director.step(1/120,{mood:'attention',waiting:true},true);assert.equal(director.read().phase,'recover',theme+'/'+id);for(const[key,limit]of Object.entries(motion.channelLimits))assert.ok(Math.abs(first[key]-before[key])<limit*.03+1e-7,theme+'/'+id+': urgent recovery blends '+key);advanceDirector(director,1,120,{mood:'attention',waiting:true});}
   else if(command==='stop'){director.stop();assert.deepEqual(director.read().pose,before);advanceDirector(director,1);}
   else {zeroPose(director.step(1/120,{reduced:true},true));assert.equal(director.read().id,null);}
   assert.equal(director.read().active,false,theme+'/'+id+'/'+command);assertDirectorPose(director.read().pose,theme+'/'+id+'/'+command);if(command!=='urgent')zeroPose(director.read().pose);
  }
 }
});

test('aura inspection looks down with the eyes, pitched head and a coordinated body lean',()=>{
 for(const theme of themes){const {frames}=sampleSoloScene(theme,'ship-aura-check');
  const lookingDown=frames.filter(pose=>pose.headPitch>.001&&pose.eyeY>.001&&['crouch','y','roll','bodySquash'].some(key=>Math.abs(pose[key]||0)>.001));
  assert.ok(lookingDown.length>=2,theme+': aura inspection must visibly look and lean downward together');
 }
});

test('explicit literal cues are equivalent to manual scene playback and forward playback options',()=>{
 const cues={"incoming":"ship-receive","work":"ship-tablet","scan":"ship-radar","aura":"ship-aura-check","repair":"ship-repair","route":"ship-route","send":"prop-paperplane","receive":"ship-receive","connectionlost":"ship-reconnect","reconnected":"ship-receive","limit":"ship-limit","retry":"ship-reconnect","error":"ship-repair","ownerquestion":"attention-flag","reviewchanges":"ship-tablet","complete":"celebrate","owner-question":"attention-flag","guard":"ship-shield","stuck":"ship-repair","powerdown":"ship-aura-check","provider-limit":"ship-limit","iteration-cap":"ship-limit","phase-planning":"ship-route","phase-analysis":"ship-radar","phase-coding":"ship-buttons-calm","phase-testing":"ship-tablet","phase-review":"ship-tablet","phase-documentation":"ship-tablet","phase-debugging":"ship-repair","snowball-left":"twins-spar","snowball-right":"twins-prank","snowball-up":"twins-prank","snowball-down":"twins-prank","snowball-catch":"catch"};
 for(const theme of themes)for(const[cue,id]of Object.entries(cues)){
  const invoked=new motion.MotionDirector({theme}),manual=new motion.MotionDirector({theme}),options={intensity:.4,loop:false,aim:{x:.2,y:-.3}};
  assert.equal(typeof invoked.playCue,'function');assert.equal(invoked.playCue(cue,options),true,theme+'/'+cue);assert.equal(manual.play(id,options),true);assert.deepEqual(invoked.read(),manual.read());
  for(let frame=0;frame<90;frame++)assert.deepEqual(invoked.step(1/60,{mood:'calm',talk:0},true),manual.step(1/60,{mood:'calm',talk:0},true),theme+'/'+cue);
 }
 const director=new motion.MotionDirector();director.play('curious');advanceDirector(director,.8);const before=plain(director.read());
 for(const cue of ['unknown-cue','',null,undefined,{},0]){assert.equal(director.playCue(cue),false);assert.deepEqual(plain(director.read()),before,'invalid cue cannot mutate active playback');}
});

test('legacy solo prop aliases remain callable while ambient defaults exclude obsolete guest scenes',()=>{
 for(const theme of themes){
  for(const id of compatibilitySoloIds){const director=new motion.MotionDirector({theme});assert.equal(director.play(id),true);assert.equal(director.read().id,id);assert.equal(director.read().active,true);const scene=motion.scenes.find(s=>s.id===id);assert.equal(scene.group,'props');assert.doesNotMatch(scene.ru+' '+scene.en,/Pip|Patch|близнец|поединок|погоня/i);assertDirectorPose(director.step(1/60,{mood:'calm'},true),theme+'/'+id);}
  const ambient=new motion.MotionDirector({theme,ambient:true}),seen=new Set();
  for(let frame=0;frame<180*60;frame++){ambient.step(1/60,{mood:'calm',talk:0},true);const state=ambient.read();if(state.active&&state.id){assert.ok(!compatibilitySoloIds.includes(state.id),theme+': solo ambient selected legacy guest ID '+state.id);seen.add(state.id);}}
  assert.ok(seen.size>0,theme+': ambient exclusion check must observe playback');
 }
});



test('snowball cue presets and custom aims are bounded defensive per-play values',()=>{
 const presets={"snowball-left":{"x":-1,"y":-0.15},"snowball-right":{"x":1,"y":-0.15},"snowball-up":{"x":0,"y":-1},"snowball-down":{"x":0,"y":1},"snowball-catch":{"x":0,"y":-0.6}};
 for(const [cue,aim]of Object.entries(presets)){const director=new motion.MotionDirector({demo:true});assert.equal(director.playCue(cue),true);assert.deepEqual(plain(director.read().aim),aim);const first=director.read();first.aim.x=99;assert.deepEqual(plain(director.read().aim),aim);advanceDirector(director,.7);assert.deepEqual(plain(director.read().aim),aim);const paused=plain(director.read());director.step(999,{},false);assert.deepEqual(plain(director.read()),paused);director.stop();assert.deepEqual(plain(director.read().aim),aim);advanceDirector(director,.6);assert.equal(director.read().aim,null);}
 const director=new motion.MotionDirector({demo:true}),aim={x:8,y:-8};director.play('twins-prank',{aim});aim.x=0;assert.deepEqual(plain(director.read().aim),{x:1,y:-1});const before=plain(director.read());assert.equal(director.play('missing-scene',{aim:{x:0,y:0}}),false);assert.deepEqual(plain(director.read()),before);
 for(const invalid of [null,{},'up',{x:0},{x:NaN,y:1},{x:Infinity,y:0},[0,1]]){director.play('twins-prank',{aim:invalid});assert.equal(director.read().aim,null);}
 director.playCue('snowball-up',{aim:{x:-.4,y:.3}});assert.deepEqual(plain(director.read().aim),{x:-.4,y:.3});director.step(1/60,{reduced:true},true);assert.equal(director.read().aim,null);director.playCue('snowball-right');advanceDirector(director,8);assert.equal(director.read().active,false);assert.equal(director.read().aim,null);director.playCue('snowball-left');director.play('curious');assert.equal(director.read().aim,null);
});

test('both host wrapper paths forward aim and follow frames without owning an animation clock',()=>{
 const {context,motion,owl}=adapterFixture(),props=[],follow=[];let raf=0;context.requestAnimationFrame=()=>{raf++;};context.VabesHandRig={...context.VabesHandRig,prop:(svg,id,u,meta)=>props.push({svg,id,u,meta})};context.VabesCompanionFollow={onFrame:(host,ms,state)=>follow.push({host,ms,state})};const api=motion.attach(owl,{getGaze:()=>({x:0,y:0})});api.configure({demo:true});
 for(const theme of ['natural','robot']){api.setTheme(theme);api.play('twins-prank',{aim:{x:.4,y:-.7}});props.length=0;follow.length=0;owl.draw(2,1/60,true);assert.equal(props.length,1);assert.equal(props[0].id,'twins-prank');assert.deepEqual(plain(props[0].meta.aim),{x:.4,y:-.7});assert.equal(follow.length,1);assert.equal(follow[0].host,owl);assert.equal(follow[0].ms,2000);assert.equal(follow[0].state.moving,true);assert.equal(follow[0].state.sceneId,'twins-prank');}
 api.destroy();assert.equal(raf,0);
});

// NEW_STATE_CONTRACT tests are independently selectable while rendering work remains isolated.
test('NEW_STATE_CONTRACT seven public states and root visibility channels retain their metadata and neutral limits',()=>{
 const actual=Array.from(motion.scenes).filter(scene=>extraStateSceneIds.includes(scene.id)).map(scene=>[scene.id,scene.ru,scene.en,scene.duration,scene.group]);
 assert.deepEqual(plain(actual),extraStateSceneSpecs);assert.equal(new Set(extraStateSceneIds).size,7);assert.equal(motion.scenes.length,118);assert.equal(motion.scenes.filter(scene=>scene.group==='ship').length,25);assert.equal(motion.scenes.filter(scene=>scene.group==='props').length,15);assert.equal(motion.scenes.filter(scene=>scene.group==='body').length,29);assert.equal(motion.scenes.filter(scene=>scene.group==='duo').length,0);
 for(const key of ['dive','vanish'])assert.equal(motion.channelLimits[key],1,key+': normalized channel limit');
 for(const theme of themes){const director=new motion.MotionDirector({theme});assertDirectorPose(director.read().pose,theme+'/neutral');for(const key of ['dive','vanish'])assert.equal(director.read().pose[key],0,theme+'/'+key);}
});

test('NEW_STATE_CONTRACT all seven states are distinct finite host-clock clips and finish neutral across four archetypes',()=>{
 for(const theme of themes){const signatures=new Set();for(const id of extraStateSceneIds){
  const director=new motion.MotionDirector({theme,character:'balanced',demo:true}),duration=motion.scenes.find(scene=>scene.id===id).duration,trace=[];let peakClosure=0;assert.equal(director.play(id,{intensity:.75}),true);
  for(let frame=0;frame<Math.ceil((duration+.2)*60);frame++){const pose=director.step(1/60,{mood:'calm',talk:0},true);assertDirectorPose(pose,theme+'/'+id);peakClosure=Math.max(peakClosure,pose.eyeClose);if(frame%6===0)trace.push(Object.keys(motion.channelLimits).sort().map(key=>Math.round(pose[key]*10000)));}
  assert.ok(trace.some(frame=>frame.some(value=>value!==0)),theme+'/'+id+': state must visibly move');const signature=JSON.stringify(trace);assert.ok(!signatures.has(signature),theme+'/'+id+': duplicate state trace');signatures.add(signature);
  if(id==='sphere-sleep')assert.ok(peakClosure>.9,theme+': sleep closes the eyes at default intensity');if(id==='sphere-sleepy')assert.ok(peakClosure>.75,theme+': sleepy state has heavy slow blinks');assert.equal(director.read().active,false,theme+'/'+id);zeroPose(director.read().pose);
 }assert.equal(signatures.size,7);}
});

test('NEW_STATE_CONTRACT host pause freezes all seven timelines and visibility channels without a resume jump',()=>{
 for(const theme of themes)for(const id of extraStateSceneIds){
  const paused=new motion.MotionDirector({theme,demo:true}),control=new motion.MotionDirector({theme,demo:true}),duration=motion.scenes.find(scene=>scene.id===id).duration;paused.play(id);control.play(id);advanceDirector(paused,duration*.45);advanceDirector(control,duration*.45);const before=plain(paused.read());
  for(let frame=0;frame<20;frame++){paused.step(999,{mood:'alert',talk:1},false);assert.deepEqual(plain(paused.read()),before,theme+'/'+id);}
  assert.deepEqual(paused.step(1/60,{mood:'calm',talk:0},true),control.step(1/60,{mood:'calm',talk:0},true),theme+'/'+id+': resumed timeline');
 }
});

test('NEW_STATE_CONTRACT reduced motion cancels all seven states and restores root visibility safely',()=>{
 for(const theme of themes)for(const id of extraStateSceneIds){
  const director=new motion.MotionDirector({theme,demo:true}),duration=motion.scenes.find(scene=>scene.id===id).duration;director.play(id);advanceDirector(director,duration*.45);
  const pose=director.step(1/60,{reduced:true,talk:1},true);assertDirectorPose(pose,theme+'/'+id+'/reduced');zeroPose(pose);assert.equal(director.read().active,false);assert.equal(director.read().id,null);assert.equal(pose.dive,0);assert.equal(pose.vanish,0);zeroPose(director.step(1/60,{reduced:true},true));
 }
});

test('NEW_STATE_CONTRACT sphere dive anticipates before falling, fully vanishes in the requested window and returns',()=>{
 for(const theme of themes){
  const director=new motion.MotionDirector({theme,demo:true}),duration=motion.scenes.find(scene=>scene.id==='sphere-dive').duration,samples=[];director.play('sphere-dive');
  for(let frame=0;frame<Math.ceil((duration+.2)*120);frame++){const pose=director.step(1/120,{mood:'calm',talk:0},true);assertDirectorPose(pose,theme+'/sphere-dive');samples.push({u:(frame+1)/(120*duration),pose});}
  const anticipation=samples.find(sample=>sample.u<.4&&sample.pose.crouch>.01&&sample.pose.dive<.1);assert.ok(anticipation,theme+': a visible preparation precedes the dive');
  const falling=samples.find(sample=>sample.u>anticipation.u&&sample.u<.58&&sample.pose.dive>.25&&sample.pose.dive>anticipation.pose.dive+.1);assert.ok(falling,theme+': downward motion follows preparation');
  assert.ok(Math.max(...samples.filter(sample=>sample.u<.59).map(sample=>sample.pose.dive))>=.95,theme+': character root reaches the sphere');
  const hidden=samples.filter(sample=>sample.u>=.4&&sample.u<=.58);assert.ok(hidden.length>0);for(const sample of hidden)near(sample.pose.vanish,1,1e-6);
  assert.equal(director.read().active,false);zeroPose(director.read().pose);
  const fixture=adapterFixture(),doc=fixture.document;doc.createElementNS=(_namespace,name)=>Object.assign(new FakeNode(doc),{localName:name});
  const api=fixture.motion.attach(fixture.owl,{getGaze:()=>({x:0,y:0})});api.configure({demo:true});api.setTheme(theme);
  const svg=theme==='natural'?fixture.owl.svg:api.renderer.svg,root=theme==='natural'?svg.children.find(node=>node.getAttribute('data-vmt-motion-root')!==null):api.renderer.motionRoot;assert.ok(root,theme+': dedicated actor root');
  const aura=new FakeNode(doc);svg.append(aura);api.play('sphere-dive',{intensity:.75});advanceDirector(api.director,duration*.45);fixture.owl.draw(4,0,true);
  assert.equal(root.getAttribute('opacity'),'0',theme+': actor root becomes fully invisible');const transform=root.getAttribute('transform').match(/^translate\(([-\d.]+) ([-\d.]+)\)/);assert.ok(transform&&Number(transform[2])>100,theme+': actor descends below the perch');assert.equal(svg.getAttribute('opacity'),null);assert.equal(aura.parent,svg,theme+': separate aura remains outside hidden actor root');assert.equal(aura.getAttribute('opacity'),null);
  fixture.owl.reduced.matches=true;fixture.owl.draw(5,1/60,true);assert.equal(root.getAttribute('opacity'),'1',theme+': reduced motion restores actor visibility');api.destroy();
 }
});

test('NEW_STATE_CONTRACT explicit sleep signal and attention cues remain silent and forward manual playback options',()=>{
 const forbidden=()=>{throw new Error('New states must remain silent and driven by the host clock');};
 const quiet=load({requestAnimationFrame:forbidden,cancelAnimationFrame:forbidden,setTimeout:forbidden,setInterval:forbidden,fetch:forbidden,Audio:forbidden,AudioContext:forbidden,navigator:{mediaDevices:{getUserMedia:forbidden}}}).motion;
 const cues={sleepy:'sphere-sleepy',sleep:'sphere-sleep','sphere-dive':'sphere-dive','signal-left':'ship-signal-left','signal-right':'ship-signal-right','signal-both':'ship-signal-both',attention:'attention-flag','owner-question':'attention-flag',ownerquestion:'attention-flag'};
 for(const theme of themes)for(const[cue,id]of Object.entries(cues)){
  const invoked=new quiet.MotionDirector({theme,demo:true}),manual=new quiet.MotionDirector({theme,demo:true}),options={intensity:.6,loop:false};assert.equal(invoked.playCue(cue,options),true,theme+'/'+cue);assert.equal(manual.play(id,options),true);assert.deepEqual(invoked.read(),manual.read());
  const duration=quiet.scenes.find(scene=>scene.id===id).duration;for(let frame=0;frame<Math.ceil((duration+.2)*60);frame++)assert.deepEqual(invoked.step(1/60,{mood:'calm',talk:0},true),manual.step(1/60,{mood:'calm',talk:0},true),theme+'/'+cue);
  const before=plain(invoked.read());assert.equal(invoked.playCue('unsupported-new-state'),false);assert.deepEqual(plain(invoked.read()),before);
 }
});

test('NEW_STATE_CONTRACT full comb gesture keeps the measured hand inside the viewBox near the crest',()=>{
 for(const theme of themes){const director=new motion.MotionDirector({theme,character:'balanced',demo:true}),duration=motion.scenes.find(scene=>scene.id==='prop-comb').duration;director.play('prop-comb',{intensity:1});advanceDirector(director,duration*.5);const pose=director.read().pose;assertDirectorPose(pose,theme+'/prop-comb');
  for(const fixture of armFixtures){const solved=handRig.solveArm(fixture.right,pose,'right'),hand=solved.worldHand,view=fixture.id==='natural'?{min:-24,max:280}:{min:0,max:320},radius=fixture.radius;finiteArm(solved,theme+'/'+fixture.id+'/comb');
   assert.ok(hand.x-radius>=view.min&&hand.x+radius<=view.max&&hand.y-radius>=view.min&&hand.y+radius<=view.max,theme+'/'+fixture.id+': comb hand remains inside the artwork');
   assert.ok(hand.x>=fixture.face.left-2*radius&&hand.x<=fixture.face.right+2*radius&&Math.abs(hand.y-fixture.face.top)<=3*radius,theme+'/'+fixture.id+': comb hand reaches the crest area, not a distant side point');
  }
 }
});


// WORK_PRESENTATION_CONTRACT remains separate from factual/explicit director read state.
test('WORK_PRESENTATION_CONTRACT eight factual activities drive gentle hands and pure work presentations',()=>{
 const activities={planning:'ship-route',analysis:'ship-radar',coding:'ship-buttons-calm',architecture:'ship-route',testing:'ship-tablet',debugging:'ship-repair',review:'ship-tablet',documentation:'ship-tablet'};
 for(const theme of themes)for(const [activity,id]of Object.entries(activities)){const director=new motion.MotionDirector({theme,activity});advanceDirector(director,2.6,120,{mood:'working'});const pose=director.read().pose;assertDirectorPose(pose,theme+'/'+activity);assert.ok(['armL','armR','elbowL','elbowR','wristL','wristR','reachL','reachR'].some(key=>Math.abs(pose[key])>.001),theme+'/'+activity+': actual hands articulate');for(const key of ['armL','armR','elbowL','elbowR','wristL','wristR','reachL','reachR'])assert.ok(Math.abs(pose[key])<=motion.channelLimits[key]*.35+1e-8,theme+'/'+activity+': gentle hand amplitude');assert.equal(director.read().active,false);assert.equal(director.read().sequence,0);assert.equal(director.read().id,null);assert.equal(director.presentation().id,id);near(director.presentation().progress,(director.clock%7)/7);const factual=plain(director.read()),presentation=plain(director.presentation());director.presentation().id='changed-copy';assert.deepEqual(plain(director.presentation()),presentation);for(let i=0;i<20;i++)director.configure({activity});assert.deepEqual(plain(director.read()),factual);assert.deepEqual(plain(director.presentation()),presentation);}
});

test('WORK_PRESENTATION_CONTRACT unknown cleared stale urgent and social facts cannot invent work or events',()=>{
 for(const theme of themes){
  for(const activity of [null,undefined,'unknown','free text coding','constructor',{id:'coding',fresh:false}]){const director=new motion.MotionDirector({theme,activity:'coding'});advanceDirector(director,2.6);assert.equal(director.presentation().id,'ship-buttons-calm');director.configure({activity});zeroPose(director.step(1/60,{mood:'working'},true));assert.deepEqual(plain(director.presentation()),{id:null,progress:0});assert.equal(director.read().sequence,0);}
  for(const input of [{mood:'offline'},{mood:'attention'},{mood:'alert'},{mood:'resting'},{mood:'working',waiting:true},{mood:'working',talk:.8},{mood:'working',listening:true}]){const director=new motion.MotionDirector({theme,activity:'coding'});director.step(.05,input,true);assert.deepEqual(plain(director.presentation()),{id:null,progress:0});for(const key of ['armL','armR','elbowL','elbowR','wristL','wristR','reachL','reachR'])assert.equal(director.read().pose[key],0);assert.equal(director.read().sequence,0);}
  const director=new motion.MotionDirector({theme,activity:'coding',demo:true});director.play('curious');advanceDirector(director,.8);assert.equal(director.presentation().id,'curious');near(director.presentation().progress,director.read().progress);director.stop();assert.equal(director.presentation().id,'curious');advanceDirector(director,.5);assert.equal(director.presentation().id,'ship-buttons-calm');
 }
});

test('WORK_PRESENTATION_CONTRACT both prop wrapper paths present current work instead of the last completed scene',()=>{
 const fixture=adapterFixture(),calls=[];fixture.context.VabesHandRig={...fixture.context.VabesHandRig,prop:(_svg,id,progress)=>calls.push({id,progress})};const api=fixture.motion.attach(fixture.owl,{getGaze:()=>({x:0,y:0})});api.configure({demo:true});for(const theme of ['natural','robot']){api.setTheme(theme);api.play('curious');advanceDirector(api.director,5);assert.equal(api.director.read().active,false);api.configure({activity:'coding'});advanceDirector(api.director,2.6);calls.length=0;fixture.owl.draw(3,0,true);assert.equal(calls.length,1);assert.equal(calls[0].id,'ship-buttons-calm');near(calls[0].progress,api.director.presentation().progress);api.configure({activity:null});calls.length=0;fixture.owl.draw(4,0,true);assert.equal(calls[0].id,null);}api.destroy();
});
