/* Adapted from the owner-referenced Luna lunaMoon.ts; original shaders preserved. */
(()=>{
// Luna v2.3 — a dotted sphere on WebGL (one draw call), eight states each with its own animation
// (listening: a horizontal equalizer band across the sphere + a rim flare on the level, speaking: a
// warm glow from the centre + a soft wave, a scanning belt, running meridians, a double beat, the red
// limit, an offline flicker), six moods on top (warmth, brightness, sparkle, ring speed), HUD rings
// driven from the same frame, smooth transitions, no arcs. Ported from the design reference
// (design/luna-ui-v2/luna-moon.js v2.3, owner's replacement of the old blue "waves in/out" look for
// listening/speaking, 27.09) with its logic and shaders unchanged. Added around it: TypeScript types,
// a flat placeholder disc and a console.warn when WebGL is unavailable (the screen must not fall
// over), and a no-op stop() on every early exit (the reference returned undefined there).
// opts: size (css px, 380 by default; the mini moon 48–180), step (grid degrees: 2.1 ≈ 9.3k points,
// 3.5 ≈ 3.4k for the mini), maxFps (0 = uncapped; the mini — 30), getMood, getLevel (0..1 — mic level
// while listening, playback level while speaking; without it the shader fakes one, e.g. for the
// ?lunaState= preview), hud (an element with [data-ring="gold|blue|thin|inner|ticks|sweep|sat"] and
// .flare — optional).
// Not drawn while off screen (IntersectionObserver); prefers-reduced-motion — one static frame.
// Measuring: window.__lunaMeasure = true before creation → window.__lunaFT (JS ms per frame).

/** v2 names — lunaState.ts maps the screen's confirm/limit to awaiting_confirmation/limit_reached. */
                                                                                                                                           

                                                                                   

                              
                
                
                  
                           
                           
                                                                                                   
                                                                                                 
                          
 

                                                         
                                                                       
                                                                               

const UNIFORMS = ['uC', 'uS', 'uCt', 'uSt', 'uDpr', 'uDim', 'uPulse', 'uMix', 'uMode', 'uBreath', 'uScan', 'uGrid', 'uBeat', 'uGlitch', 'uW', 'uWarm', 'uBright', 'uTw', 'uT', 'uLevel']         ;

/** No WebGL: a flat disc where the sphere would be, so the HUD still frames something. */
function drawPlaceholder(cv                   , S        , dpr        )       {
  const ctx = cv.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const R = S * 166 / 380;
  const g = ctx.createRadialGradient(S * 0.42, S * 0.38, 0, S / 2, S / 2, R);
  g.addColorStop(0, '#1C2436'); g.addColorStop(0.7, '#0C111C'); g.addColorStop(1, '#070A11');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(S / 2, S / 2, R, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(158,220,242,.35)'; ctx.lineWidth = 1.5; ctx.stroke();
}

function makeMoon(cv                   , getState                 , opts              = {})             {
  const self                                                                  = { raf: 0, dead: false, io: null };
  const S = opts.size || 380, dpr = Math.min(2, window.devicePixelRatio || 1), DS = Math.round(S * dpr), PX = dpr * S / 380;
  const maxFps = opts.maxFps || 0, getMood = opts.getMood || (()           => 'calm'), getLevel = opts.getLevel || null;
  cv.width = DS; cv.height = DS;
  // ---------- the moon model: ~9 350 points, computed once ----------
  let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const seas                             = [[0.45, -0.35, 0.42], [0.2, 0.25, 0.33], [-0.15, -0.05, 0.3], [0.05, -0.75, 0.3], [-0.35, 0.45, 0.24], [0.62, 0.55, 0.2], [-0.1, 1.25, 0.36], [0.3, 2.2, 0.3], [-0.5, -1.6, 0.3], [0.1, 2.9, 0.26]];
  const craters                             = []; for (let k = 0; k < 26; k++) craters.push([Math.asin(rnd() * 1.8 - 0.9), rnd() * 6.283 - 3.1416, 0.05 + rnd() * 0.08]);
  const ang = (a1        , o1        , a2        , o2        ) => Math.acos(Math.max(-1, Math.min(1, Math.sin(a1) * Math.sin(a2) + Math.cos(a1) * Math.cos(a2) * Math.cos(o1 - o2))));
  const ss = (e0        , e1        , v        ) => { const t = Math.max(0, Math.min(1, (v - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const V           = [];   // per point: x,y,z, type, k, rimA, pit, size, rnd, longitude
  const step = (opts.step || 2.1) * Math.PI / 180;
  for (let lat = -Math.PI / 2 + step / 2; lat < Math.PI / 2; lat += step) {
    const n = Math.max(1, Math.round(2 * Math.PI * Math.cos(lat) / step));
    for (let j = 0; j < n; j++) {
      const lon = -Math.PI + (j + 0.5) * 2 * Math.PI / n;
      let sea = 0; for (const s of seas) sea = Math.max(sea, 1 - ss(s[2] * 0.55, s[2], ang(lat, lon, s[0], s[1])));
      let rim = 0, pit = 0; for (const c of craters) { const d = ang(lat, lon, c[0], c[1]) / c[2]; rim = Math.max(rim, Math.exp(-(((d - 1) / 0.16) ** 2))); if (d < 0.8) pit = 1; }
      const r = rnd();
      let t = 0, k        , size        ;
      if (sea > 0.35) { t = 1; k = (0.42 + 0.3 * r) * (0.6 + 0.4 * sea); size = 2.0 + 0.5 * sea; } else { k = 0.55 + 0.35 * r; size = 2.6; }
      let rA = 0; if (rim > 0.35) { t = 2; rA = 0.9 * rim; size = 2.9; }
      V.push(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon), t, k, rA, pit ? 0.45 : 1, size, r, lon);
    }
  }
  const VB = new Float32Array(V), N = VB.length / 10;
  const tilt = 0.3, ct = Math.cos(tilt), st = Math.sin(tilt);
  const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // ---------- state profiles: rotation speed, brightness, per-point pattern ----------
  const PROF                             = {
    idle:                  { sp: 0.06, dim: 1, mode: 0 },
    listening:             { sp: 0.08, dim: 1, mode: 1 },
    thinking:              { sp: 0.30, dim: 1, mode: 2 },
    speaking:              { sp: 0.07, dim: 1, mode: 3 },
    working:               { sp: 0.14, dim: 0.95, mode: 4 },
    awaiting_confirmation: { sp: 0.02, dim: 1, mode: 5 },
    limit_reached:         { sp: 0.03, dim: 0.6, mode: 6 },
    offline:               { sp: 0,    dim: 0.3, mode: 7 },
  };
  // ---------- WebGL: the whole sphere in one draw call on the GPU ----------
  const gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: false });
  if (!gl) {
    console.warn('Луна: WebGL недоступен — вместо сферы статичный диск');
    drawPlaceholder(cv, S, dpr);
    return () => {};
  }
  const sh = (type        , src        ) => { const o = gl.createShader(type) ; gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o) ?? 'shader'); return o; };
  const prog = (vs        , fs        ) => { const p = gl.createProgram() ; gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'program'); return p; };
  const FS = 'precision mediump float;varying vec4 vC;void main(){float r=length(gl_PointCoord-0.5)*2.;if(r>1.)discard;float f=r<0.35?mix(1.,0.85,r/0.35):0.85*(1.-(r-0.35)/0.65);float a=vC.a*f;gl_FragColor=vec4(vC.rgb*a,a);}';
  const VS = [
    'precision highp float;',
    'attribute vec3 aP;attribute vec4 aA;attribute vec3 aB;',
    'uniform float uC,uS,uCt,uSt,uDpr,uDim,uPulse,uMix,uMode,uBreath,uScan,uGrid,uBeat,uGlitch;',
    'uniform vec4 uW;uniform float uRes,uWarm,uBright,uTw,uT,uLevel;varying vec4 vC;',
    'void main(){',
    ' float x=aP.x,y=aP.y,z=aP.z;float Z0=-x*uS+z*uC;float Z=y*uSt+Z0*uCt;',
    ' if(Z<-0.05){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;return;}',
    ' float X=x*uC+z*uS;float Y=y*uCt-Z0*uSt;',
    ' float lit=max(0.,-0.5*X+0.45*Y+0.74*Z)*0.65+0.35;',
    ' float ty=aA.x;float a=aA.y*lit;if(ty>1.5&&aA.z>a)a=aA.z;a*=aA.w;',
    ' if(Z<0.25)a*=0.25+3.*Z;',
    ' if(Z<0.18){ty=1.;a=max(a,0.6*(1.-Z/0.18));}',
    ' float b=0.;float rr=length(vec2(X,Y));',
    ' if(uMode<0.5){a*=uBreath;}',
    ' else if(uMode<1.5){float fb=(Y+1.)*12.;float bi=floor(fb);fb=fract(fb);float hw=sqrt(max(0.,1.-Y*Y));float amp=0.22+0.78*uLevel*(0.35+0.65*(0.5+0.5*sin(uT*5.3+bi*1.9))*(0.6+0.4*sin(uT*2.1+bi*0.7)));float w=abs(X)/max(hw*amp,0.02);if(w<1.&&fb>0.2&&fb<0.8){b=(1.-w*w*w)*1.7;if(b*uMix>0.3)ty=1.;}float fr=pow(clamp(1.-Z,0.,1.),3.);if(fr*uLevel>0.25){ty=1.;}b=max(b,fr*1.4*(0.3+0.7*uLevel));}',
    ' else if(uMode<2.5){float d=abs(Y-uScan);if(d<0.07){b=1.2*(1.-d/0.07);if(b*uMix>0.5)ty=2.;}}',
    ' else if(uMode<3.5){float g=exp(-rr*rr/(0.05+0.20*uLevel));float d=abs(rr-uW.z);float wv=exp(-d*d/0.004)*0.8*(1.-uW.z);b=(g*(1.0+1.3*uLevel)+wv)*(0.75+0.25*uPulse);if(b*uMix>0.85)ty=2.;}',
    ' else if(uMode<4.5){float f=(aB.z+uGrid)*0.9549;f-=floor(f+0.5);float d=abs(f);if(d<0.05){b=0.9*(1.-d/0.05);if(b*uMix>0.4)ty=1.;}}',
    ' else if(uMode<5.5){if(ty>0.5&&ty<1.5)ty=0.;a*=0.75+0.7*uBeat*uMix;}',
    ' else if(uMode<6.5){ty=3.;}',
    ' else{if(uGlitch>0.5&&aB.y>0.97)a*=3.5;}',
    ' a*=uDim*(1.+0.35*uPulse*aB.y)*(1.+1.3*b*uMix);a=min(a,1.);',
    ' vec3 col=ty<0.5?vec3(0.973,0.894,0.737):ty<1.5?vec3(0.549,0.824,0.949):ty<2.5?vec3(0.922,0.973,1.):vec3(0.925,0.518,0.439);',
    ' col=mix(col,vec3(0.99,0.83,0.58),uWarm*0.4);',
    ' float tw=step(0.985,fract(sin(aB.y*9973.1+floor(uT*5.))*43758.5));a=min(1.,a*uBright+tw*uTw*0.7*step(0.,Z));',
    ' vC=vec4(col,a);',
    ' gl_PointSize=aB.x*(0.55+0.45*Z)*2.*uDpr+1.;',
    ' vec2 p=vec2(190.+X*166.,190.-Y*166.)/380.;',
    ' gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0.,1.);',
    '}',
  ].join('\n');
  let P1              ;
  try { P1 = prog(VS, FS); } catch (e) { console.error('Луна: шейдер', e); return () => {}; }
  const vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, VB, gl.STATIC_DRAW);
  const L1 = { aP: gl.getAttribLocation(P1, 'aP'), aA: gl.getAttribLocation(P1, 'aA'), aB: gl.getAttribLocation(P1, 'aB') };
  const U = {}                                                                  ; UNIFORMS.forEach((k) => { U[k] = gl.getUniformLocation(P1, k); });
  gl.viewport(0, 0, DS, DS); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.clearColor(0, 0, 0, 0);
  let lost = false;
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
  // ---------- a frame ----------
  let th = 0.6, last = performance.now(), visible = true;
  let spNow = 0.06, dimNow = 1, prevState = '', mix = 1, mode = 0;
  // HUD rings: speed of each ring (°/s, minus — counter-clockwise) per state, smooth spin-up / slow-down
  const RING                              = {
    //                      gold   blue   thin  inner  ticks  sweep  sat
    idle:                  [  1.5,  -1.0,   0,     0,     0.4,   36,   20 ],
    listening:             [  6,    -4,     1.5,  -1,     1,    110,   20 ],
    thinking:              [ 38,   -26,    11,   -16,     6,    270,   32 ],
    speaking:              [ 14,    -9,    -3,     4,     2,    120,   20 ],
    working:               [ 22,    22,     8,     8,     4,    160,   26 ],
    awaiting_confirmation: [  0,     0,     0,     0,     0,      0,    0 ],
    limit_reached:         [  0,     0,     0,     0,     0,      0,    0 ],
    offline:               [  0,     0,     0,     0,     0,      0,    0 ],
  };
  const RKEY = ['gold', 'blue', 'thin', 'inner', 'ticks', 'sweep', 'sat'];
  // Moods on top of the state: colour warmth, brightness, sparkle, ring speed multiplier. «Surprise» — a flash.
  const MOOD                         = {
    calm:     { warm: 0,   bright: 1,    tw: 0,   ring: 1 },
    joy:      { warm: 0.9, bright: 1.18, tw: 1,   ring: 1.35 },
    interest: { warm: 0,   bright: 1.1,  tw: 0.35, ring: 1.6 },
    care:     { warm: 0.65, bright: 0.86, tw: 0,   ring: 0.55 },
    surprise: { warm: 0.2, bright: 1.12, tw: 0.6, ring: 1.2 },
    sorry:    { warm: 0,   bright: 0.72, tw: 0,   ring: 0.45 },
  };
  let lvl = 0.5, mWarm = 0, mBright = 1, mTw = 0, mRing = 1, prevMood           = 'calm', flash = 0;
  const hud = opts.hud || null;
  const RL = RKEY.map((k) => (hud ? hud.querySelector             ('[data-ring="' + k + '"]') : null));
  const FL = hud ? hud.querySelector             ('.flare') : null;
  if (hud && (RL.some((el) => !el) || !FL) && typeof window !== 'undefined' && false) {
    // A hud was handed in but the markup does not have the layers RKEY expects — this only happens
    // from a real mismatch (a stale build, a screen that changed LunaHud without this file), not
    // from timing: by the time this constructor runs, `hud`'s own subtree is already committed.
    console.warn('lunaMoon: hud missing rings', RKEY.filter((_, i) => !RL[i]), FL ? '' : '+flare');
  }
  const RA = new Float64Array(7), RV = new Float64Array(7);
  RV.set(RING.idle); let prevRing = '';
  const w = window                 ;
  const measure = typeof window !== 'undefined' && w.__lunaMeasure;
  function draw(now        )       {
    const t0 = measure ? performance.now() : 0;
    const dt = Math.min(0.05, (now - last) / 1000); last = now; const t = now / 1000; const cur = getState();
    const pr = PROF[cur] || PROF.idle;
    if (cur !== prevState) { prevState = cur; mix = 0; mode = pr.mode; }
    mix = Math.min(1, mix + dt * 2.5);
    const ease = Math.min(1, dt * 2.5);
    spNow += (pr.sp - spNow) * ease; dimNow += (pr.dim - dimNow) * ease;
    if (!reduce) th += dt * spNow;
    const mk = getMood() || 'calm', mo = MOOD[mk] || MOOD.calm, me = Math.min(1, dt * 2);
    if (mk !== prevMood) { if (mk === 'surprise' || mk === 'joy') flash = 1; prevMood = mk; }
    if (cur !== prevRing) { if (prevRing) flash = Math.max(flash, 0.55); prevRing = cur; }
    mWarm += (mo.warm - mWarm) * me; mBright += (mo.bright - mBright) * me; mTw += (mo.tw - mTw) * me; mRing += (mo.ring - mRing) * me;
    if (FL) { const f = flash; FL.style.opacity = (f * 0.85).toFixed(3); FL.style.transform = 'scale(' + (1 + 0.28 * (1 - f)).toFixed(3) + ')'; }
    flash = Math.max(0, flash - dt * 1.6);
    const rt = RING[cur] || RING.idle, re = Math.min(1, dt * 1.8);
    for (let k = 0; k < 7; k++) { RV[k] += (rt[k]  * mRing * (1 + 1.5 * flash) - RV[k] ) * re; if (rt[k] === 0 && Math.abs(RV[k] ) < 0.3) RV[k] = 0; if (!reduce) RA[k] = (RA[k]  + RV[k]  * dt) % 360; const el = RL[k]; const ang = (k === 0 && mode === 4) ? Math.floor(RA[k]  / 12) * 12 : RA[k] ; if (el) el.style.transform = 'rotate(' + ang.toFixed(2) + 'deg)'; }
    const c = Math.cos(th), s = Math.sin(th), dim = dimNow;
    const pulse = mode === 3 ? 0.5 + 0.5 * Math.sin(t * 7) : mode === 1 ? 0.5 + 0.5 * Math.sin(t * 3) : 0;
    const bp = t % 1.3, beat = Math.exp(-(((bp - 0.12) / 0.06) ** 2)) + 0.65 * Math.exp(-(((bp - 0.36) / 0.06) ** 2));
    gl .clear(gl .COLOR_BUFFER_BIT);
    gl .useProgram(P1);
    gl .uniform1f(U.uC, c); gl .uniform1f(U.uS, s); gl .uniform1f(U.uCt, ct); gl .uniform1f(U.uSt, st); gl .uniform1f(U.uDpr, PX);
    gl .uniform1f(U.uDim, dim); gl .uniform1f(U.uPulse, pulse); gl .uniform1f(U.uMix, mix); gl .uniform1f(U.uMode, mode);
    gl .uniform1f(U.uBreath, 0.93 + 0.07 * Math.sin(t * 1.05));                 // idle: breathing
    gl .uniform4f(U.uW, 1 - ((t * 0.55) % 1), 1 - ((t * 0.55 + 0.5) % 1), (t * 0.8) % 1, (t * 0.8 + 0.5) % 1);  // listening: waves in · speaking: out
    gl .uniform1f(U.uScan, Math.sin(t * 1.7) * 0.92);                          // thinking: scanning belt
    gl .uniform1f(U.uGrid, t * 0.6);                                         // working: running meridians
    gl .uniform1f(U.uBeat, beat);                                          // awaiting «да»: double beat
    gl .uniform1f(U.uWarm, mWarm); gl .uniform1f(U.uBright, mBright * (1 + 0.35 * flash)); gl .uniform1f(U.uTw, mTw); gl .uniform1f(U.uT, t);
    {
      // v2.3: getLevel — mic level while listening, playback level while speaking, smoothed here
      // exactly like the reference. Without it (the ?lunaState= preview has no real level to read)
      // the shader fakes one with the same sine mix the reference itself falls back to.
      const raw = getLevel ? Math.max(0, Math.min(1, getLevel() || 0)) : 0.55 + 0.35 * Math.sin(t * 3.1) * Math.sin(t * 1.7) + 0.1 * Math.sin(t * 11.0);
      lvl += (raw - lvl) * Math.min(1, dt * 10);
      gl .uniform1f(U.uLevel, lvl);
    }
    gl .uniform1f(U.uGlitch, ((t * 9) | 0) % 11 === 0 ? 1 : 0);                  // offline: flicker
    gl .bindBuffer(gl .ARRAY_BUFFER, vbo);
    gl .enableVertexAttribArray(L1.aP); gl .vertexAttribPointer(L1.aP, 3, gl .FLOAT, false, 40, 0);
    gl .enableVertexAttribArray(L1.aA); gl .vertexAttribPointer(L1.aA, 4, gl .FLOAT, false, 40, 12);
    gl .enableVertexAttribArray(L1.aB); gl .vertexAttribPointer(L1.aB, 3, gl .FLOAT, false, 40, 28);
    gl .drawArrays(gl .POINTS, 0, N);
    gl .disableVertexAttribArray(L1.aP); gl .disableVertexAttribArray(L1.aA); gl .disableVertexAttribArray(L1.aB);
    if (measure) { const ft = w.__lunaFT || (w.__lunaFT = []); ft.push(performance.now() - t0); if (ft.length > 1200) ft.shift(); }
  }
  let lastDraw = 0;
  const loop = (now        ) => {
    self.raf = 0;
    if (self.dead || !visible || lost) return;
    if (!maxFps || now - lastDraw >= 1000 / maxFps - 2) { lastDraw = now; draw(now); }
    if (!reduce) self.raf = requestAnimationFrame(loop);
  };
  // Off screen (another artboard, a minimised tab) the moon is not drawn
  if ('IntersectionObserver' in window) {
    self.io = new IntersectionObserver((es) => {
      visible = es[es.length - 1] .isIntersecting;
      if (visible && !self.raf && !self.dead) { last = performance.now(); self.raf = requestAnimationFrame(loop); }
    });
    self.io.observe(cv);
  }
  self.raf = requestAnimationFrame(loop);

  return () => { self.dead = true; if (self.raf) cancelAnimationFrame(self.raf); self.raf = 0; if (self.io) self.io.disconnect(); };
}

globalThis.VabesMoon={makeMoon};})();
