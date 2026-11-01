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
    assert.equal(renderer.motionRoot.getAttribute('transform'),'translate(0.000 0.000) rotate(3.000 160 266)');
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
  assert.equal(renderer.motionRoot.getAttribute('transform'),'translate(0.000 0.000) rotate(0.000 154 264)');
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
const sceneIds = ['takeoff','hover','glide-left','glide-right','land','land-from-above','hop','step-left','step-right','turn-left','turn-right','working-read','working-write','working-think','working-build','working-review','listening','speaking','explaining-left','explaining-right','agree','disagree','gentle-mentor','curious','bored','playful','preen','stretch','nap','wake','invite','celebrate','oops'];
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
    if(['eyeClose','talk','pulse','flight','crouch','footLiftL','footLiftR'].includes(key))assert.ok(pose[key]>=0,label+': nonnegative '+key);
  }
}

test('director exposes33 immutable finite scenes with ordered named phases and stable IDs',()=>{
  assert.deepEqual(Array.from(motion.scenes,s=>s.id),sceneIds);
  assert.ok(Object.isFrozen(motion.scenes)&&Object.isFrozen(motion.channelLimits));
  for(const scene of motion.scenes){assert.ok(Object.isFrozen(scene)&&Object.isFrozen(scene.phases));assert.ok(scene.duration>0&&scene.duration<30);assert.ok(scene.en&&scene.ru&&scene.group);assert.equal(scene.phases[0].at,0);for(let i=0;i<scene.phases.length;i++){const phase=scene.phases[i];assert.ok(phase.id&&Object.isFrozen(phase));assert.ok(phase.at>=0&&phase.at<1);if(i)assert.ok(phase.at>scene.phases[i-1].at);}}
});

test('all132 archetype/scene combinations are deterministic, bounded, finite and return to their anchor',()=>{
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
  const traces=[];for(const theme of themes){const d=new motion.MotionDirector({theme});d.play('takeoff');const trace=[];for(let i=0;i<360;i++){const p=d.step(1/60);trace.push(p);if(theme==='robot'){assert.equal(p.wingL,0);assert.equal(p.wingR,0);assert.ok(p.y>=-9);}if(theme==='hologram-classic'){for(const key of ['wingL','wingR','footL','footR','footLiftL','footLiftR'])assert.equal(p[key],0);}}traces.push(JSON.stringify(trace));}assert.equal(new Set(traces).size,4);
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
