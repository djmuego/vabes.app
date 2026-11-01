/* Independent theme adapter: host animation remains the sole frame authority. */
(() => {
  'use strict';
  const validThemes=new Set(['natural','robot','hologram','hologram-classic']);
  const adapters=new WeakMap();let serial=0;
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,Number(n)||0));
  const smooth=(from,to,rate,dt)=>from+(to-from)*(1-Math.exp(-rate*dt));
  const pointer={inside:false,x:0,y:0,at:-Infinity};
  let listening=false,attachmentCount=0;
  const pointerMove=e=>{if(e.pointerType==='touch')return;pointer.inside=true;pointer.x=e.clientX;pointer.y=e.clientY;pointer.at=performance.now();};
  const pointerLeave=()=>{pointer.inside=false;};
  const pointerVisibility=()=>{if(document.hidden)pointerLeave();};
  function watchPointer() {
    if(listening||typeof document==='undefined')return;listening=true;
    document.addEventListener('pointermove',pointerMove,{passive:true});
    document.addEventListener('pointerleave',pointerLeave);
    globalThis.addEventListener?.('blur',pointerLeave);
    document.addEventListener('visibilitychange',pointerVisibility);
  }
  function unwatchPointer(){if(!listening||attachmentCount)return;listening=false;document.removeEventListener?.('pointermove',pointerMove);document.removeEventListener?.('pointerleave',pointerLeave);document.removeEventListener?.('visibilitychange',pointerVisibility);globalThis.removeEventListener?.('blur',pointerLeave);pointerLeave();}
  const sceneDefinitions = [
    ['takeoff','Взлёт и возвращение','Take off and return','flight',5.8],
    ['hover','Держаться в воздухе','Hold in the air','flight',4.8],
    ['glide-left','Полёт влево','Glide left','flight',5.4],
    ['glide-right','Полёт вправо','Glide right','flight',5.4],
    ['land','Мягкая посадка','Soft landing','flight',4.6],
    ['land-from-above','Посадка сверху','Land from above','flight',5.2],
    ['hop','Маленький прыжок','Small hop','flight',2.0],
    ['step-left','Шаги влево','Step left','flight',3.2],
    ['step-right','Шаги вправо','Step right','flight',3.2],
    ['turn-left','Посмотреть влево','Look left','life',2.8],
    ['turn-right','Посмотреть вправо','Look right','life',2.8],
    ['working-read','Читает и сопоставляет','Read and compare','work',4.6],
    ['working-write','Формулирует ответ','Compose an answer','work',4.4],
    ['working-think','Обдумывает план','Think through a plan','work',5.2],
    ['working-build','Собирает по шагам','Build step by step','work',4.8],
    ['working-review','Проверяет результат','Review the result','work',5.0],
    ['listening','Внимательно слушает','Listen carefully','conversation',4.4],
    ['speaking','Разговаривает','Speak','conversation',4.6],
    ['explaining-left','Объясняет слева','Explain on the left','conversation',4.8],
    ['explaining-right','Объясняет справа','Explain on the right','conversation',4.8],
    ['agree','Согласна','Agree','conversation',2.6],
    ['disagree','Предлагает перепроверить','Suggest a second look','conversation',3.2],
    ['gentle-mentor','Доброжелательная подсказка','Gentle guidance','conversation',4.4],
    ['curious','Любопытствует','Be curious','life',3.4],
    ['bored','Скучает в ожидании','Wait with a little boredom','life',4.6],
    ['playful','Играет и выглядывает','Playful peek','life',3.0],
    ['preen','Проверяет пёрышки','Inspect feathers','life',3.8],
    ['stretch','Потягивается','Stretch','life',3.0],
    ['nap','Дремлет','Doze','life',5.4],
    ['wake','Просыпается','Wake up','life',2.8],
    ['invite','Приглашает продолжить','Invite the next step','life',3.8],
    ['celebrate','Радуется результату','Celebrate a result','life',3.2],
    ['oops','Ой, попробуем иначе','Oops, try another way','life',2.8]
  ];
  const flightPhases=Object.freeze([{id:'anticipation',at:0},{id:'extension',at:.15},{id:'launch',at:.23},{id:'powered',at:.38},{id:'glide',at:.62},{id:'approach',at:.76},{id:'contact',at:.87},{id:'settle',at:.92}].map(Object.freeze));
  const scenes=Object.freeze(sceneDefinitions.map(([id,ru,en,group,duration])=>Object.freeze({id,ru,en,group,duration,loopable:id!=='wake',phases:group==='flight'&&!id.startsWith('step')&&id!=='hop'?flightPhases:Object.freeze([{id:'prepare',at:0},{id:'action',at:.18},{id:'hold',at:.4},{id:'recover',at:.78}].map(Object.freeze))})));
  const sceneMap=new Map(scenes.map(s=>[s.id,s]));
  const channelLimits=Object.freeze({x:24,y:38,roll:7,headYaw:1,headPitch:1,headTilt:10,eyeX:1,eyeY:1,eyeClose:.94,brow:3,wingL:60,wingR:60,footL:6,footR:6,footLiftL:4,footLiftR:4,crouch:3,flight:1,talk:1,pulse:1});
  const neutral=()=>Object.fromEntries(Object.keys(channelLimits).map(k=>[k,0]));
  const ease=u=>{u=clamp(u,0,1);return u*u*(3-2*u);};
  const ramp=(u,a,b)=>ease((u-a)/(b-a));
  const windowed=(u,a,b,c,d)=>ramp(u,a,b)*(1-ramp(u,c,d));
  const pulse=u=>Math.sin(Math.PI*clamp(u,0,1))**2;
  function sampleScene(id,u,t) {
    const p=neutral(),e=pulse(u),hold=windowed(u,0,.22,.76,1),peek=windowed(u,.04,.23,.63,.96),dir=id.endsWith('left')?-1:1;
    if(['takeoff','hover','glide-left','glide-right','land','land-from-above'].includes(id)) {
      const h=id==='land-from-above'?38:id==='hover'?24:32;
      const lift=ramp(u,.23,.43)*(1-ramp(u,.76,.87));
      p.y=-h*lift;p.crouch=2.6*windowed(u,0,.12,.19,.25)+2*pulse((u-.87)/.13);
      p.flight=windowed(u,.15,.28,.84,.95);
      const ph=(t*3.35)%1,stroke=ph<.42?55-67*ease(ph/.42):-12+67*ease((ph-.42)/.58);
      const powered=windowed(u,.16,.27,.59,.7),glide=windowed(u,.58,.67,.78,.87);
      p.wingL=stroke*powered+33*glide;p.wingR=-p.wingL;
      p.y-=Math.sin(t*3.35*Math.PI*2-.4)*.8*powered;
      p.footL=5*windowed(u,.25,.43,.7,.82)-3*windowed(u,.76,.84,.89,.95);p.footR=-p.footL;
      if(id.startsWith('glide')){p.x=dir*24*e;const facing=1-2*ramp(u,.44,.61);p.roll=dir*5*facing*windowed(u,.3,.48,.74,.9);p.eyeX=dir*.65*facing*windowed(u,.02,.15,.83,.98);p.headYaw=dir*.4*facing*peek;}
      else if(id==='hover'){p.x=Math.sin(t*1.35)*3*lift;p.roll=Math.sin(t*1.1)*1.6*lift;}
      else if(id==='land'||id==='land-from-above'){p.headPitch=.32*windowed(u,.62,.76,.88,.98);p.eyeY=.5*windowed(u,.5,.7,.85,.98);}
      if(id==='land'||id==='land-from-above'){
        const high=id==='land-from-above'?38:26,raised=windowed(u,.02,.25,.38,.87);
        p.y=-high*raised;p.x=id==='land'?-15*windowed(u,.08,.28,.43,.84):0;
        p.flight=windowed(u,.02,.18,.85,.94);p.crouch=1.8*pulse((u-.87)/.13);
        const beats=windowed(u,.02,.13,.24,.34),brake=windowed(u,.52,.69,.86,.94);
        p.wingL=stroke*beats+42*brake;p.wingR=-p.wingL;
        p.footL=3*windowed(u,.18,.3,.56,.68)-3*windowed(u,.65,.8,.88,.96);p.footR=-p.footL;
      }
      p.pulse=p.flight*.5;
    } else if(id==='hop') {
      p.crouch=2.7*windowed(u,0,.16,.23,.31)+2*pulse((u-.71)/.29);
      p.y=-12*pulse((u-.25)/.5);p.wingL=21*windowed(u,.18,.3,.57,.75);p.wingR=-p.wingL;p.flight=.6*windowed(u,.25,.36,.57,.75);
      p.footL=4*windowed(u,.32,.42,.56,.69);p.footR=-p.footL;p.eyeY=-.3*windowed(u,.05,.2,.5,.8);
    } else if(id.startsWith('step-')) {
      const step=windowed(u,.12,.23,.86,.98),feet=Math.sin((u-.12)/.86*Math.PI*8)*step;
      p.x=dir*15*pulse((u-.12)/.86);p.y=-Math.abs(feet)*1.8;p.roll=feet*1.5;p.footL=feet*5;p.footR=-p.footL;
      p.eyeX=dir*.5*(1-2*ramp(u,.49,.61))*windowed(u,.02,.16,.84,.99);p.headYaw=p.eyeX*.6;
    } else if(id.startsWith('turn-')) {p.eyeX=dir*.8*windowed(u,0,.13,.72,.91);p.headYaw=dir*.65*windowed(u,.1,.32,.71,1);p.headTilt=dir*3*peek;}
    else if(id==='working-read'){const look=-.43+.86*ramp(u,.41,.59);p.eyeX=look*hold;p.eyeY=.4*hold;p.headPitch=.24*hold;p.headYaw=look*.5*hold;p.headTilt=-2*e;}
    else if(id==='working-write'){p.eyeX=Math.sin(t*2.2)*.13*hold;p.eyeY=.55*hold;p.headPitch=.3*hold;p.headTilt=Math.sin(t*2.2)*1.2*e;p.wingR=-9*hold;p.footL=Math.sin(t*2.2)*.7*e;}
    else if(id==='working-think'){p.eyeX=-.55*windowed(u,0,.22,.5,.75);p.eyeY=-.6*peek;p.headYaw=-.28*peek;p.headTilt=-5*peek;p.headPitch=-.25*peek;p.pulse=.28*e;}
    else if(id==='working-build'){const beat=pulse((u*3)%1)*e;p.eyeY=.3*hold;p.headPitch=.16*hold+beat*.12;p.wingL=12*beat;p.wingR=-7*hold;p.crouch=.7*beat;p.pulse=.45*beat;}
    else if(id==='working-review'){p.eyeX=(-.55+1.1*ramp(u,.24,.39)-.55*ramp(u,.57,.73))*hold;p.eyeY=.25*hold;p.headYaw=p.eyeX*.55;p.headTilt=2*e;p.headPitch=.12*hold+.18*pulse((u-.68)/.24);}
    else if(id==='listening'){p.headTilt=3.5*peek;p.headPitch=.16*pulse((u-.65)/.29);p.eyeClose=.18*pulse((u-.79)/.14);p.wingR=-3*hold;}
    else if(id==='speaking'){p.headTilt=Math.sin(t*1.7)*1.5*e;p.headPitch=Math.sin(t*2.1)*.12*e;p.wingR=-7*windowed(u,.2,.35,.55,.75);}
    else if(id.startsWith('explaining-')){p.eyeX=dir*.6*windowed(u,.02,.15,.45,.68);p.headYaw=dir*.38*windowed(u,.1,.27,.53,.77);p.headTilt=dir*2.2*e;if(dir<0)p.wingL=27*windowed(u,.18,.37,.62,.86);else p.wingR=-27*windowed(u,.18,.37,.62,.86);p.pulse=.3*e;}
    else if(id==='agree'){p.headPitch=Math.sin(u*Math.PI*4)*.3*e;p.eyeClose=.22*e;p.headTilt=-1.4*e;}
    else if(id==='disagree'){p.headYaw=Math.sin(u*Math.PI*4)*.32*e;p.headTilt=2*e;p.wingL=8*hold;p.wingR=-8*hold;}
    else if(id==='gentle-mentor'){p.headPitch=.23*pulse((u-.18)/.6);p.headTilt=-2*e;p.eyeClose=.12*e;p.wingL=13*windowed(u,.32,.5,.72,.93);p.wingR=-8*hold;p.y=-1.2*e;}
    else if(id==='curious'){p.eyeX=Math.sin(t*1.6)*.65*peek;p.eyeY=-.3*e;p.headTilt=6*peek;p.headYaw=p.eyeX*.45;p.y=-1.2*e;}
    else if(id==='bored'){p.eyeClose=.35*hold;p.eyeY=.38*hold;p.headTilt=4*hold;p.headPitch=.28*hold;p.wingL=-3*hold;p.wingR=3*hold;p.crouch=.8*e;}
    else if(id==='playful'){p.headTilt=Math.sin(t*3.3)*5*e;p.eyeX=Math.sin(t*2.4)*.65*hold;p.x=Math.sin(t*2.4)*3*e;p.wingL=10*pulse((u-.16)/.3);p.wingR=-10*pulse((u-.5)/.3);}
    else if(id==='preen'){const peck=Math.sin(t*6)**2*windowed(u,.28,.4,.62,.78);p.headTilt=-9*peek;p.headYaw=-.5*peek;p.headPitch=.65*peek+peck*.08;p.eyeY=.65*peek;p.eyeX=-.48*peek;p.wingL=16*peek;p.brow=1*e;}
    else if(id==='stretch'){p.crouch=1.5*windowed(u,0,.12,.16,.25);p.y=-3*windowed(u,.18,.37,.62,.88);p.wingL=35*windowed(u,.13,.36,.62,.9);p.wingR=-p.wingL;p.eyeClose=.4*e;p.headPitch=-.2*e;}
    else if(id==='nap'){p.eyeClose=.93*windowed(u,.02,.19,.77,.96);p.headPitch=.45*windowed(u,.12,.3,.82,1);p.headTilt=-4*e;p.crouch=1.2*hold;}
    else if(id==='wake'){p.eyeClose=.8*(1-ramp(u,0,.3))*(1-ramp(u,.7,1));p.headTilt=-3*(1-ramp(u,0,.6));p.headPitch=.3*(1-ramp(u,0,.65));p.wingL=16*windowed(u,.2,.42,.56,.82);p.wingR=-p.wingL;p.y=-2*e;}
    else if(id==='invite'){p.eyeY=-.18*peek;p.headPitch=.25*pulse((u-.22)/.57);p.wingR=-25*windowed(u,.2,.4,.64,.86);p.headTilt=-2*e;p.pulse=.45*e;}
    else if(id==='celebrate'){p.y=-3*e;p.eyeClose=.4*e;p.wingL=(14+Math.sin(t*4)*6)*hold;p.wingR=-p.wingL;p.headTilt=Math.sin(t*2.5)*2.5*e;p.pulse=.65*e;}
    else if(id==='oops'){p.headTilt=-7*peek;p.eyeY=.3*hold;p.eyeX=.25*hold;p.eyeClose=.22*e;p.wingL=12*windowed(u,.35,.5,.65,.85);}
    if(id.startsWith('step-')){p.footLiftL=Math.max(0,p.footL)*.6;p.footLiftR=Math.max(0,p.footR)*.6;}
    else{p.footLiftL=Math.max(0,p.footL)*.6;p.footLiftR=Math.max(0,-p.footR)*.6;}
    return p;
  }
  class MotionDirector {
    constructor(options={}){this.theme=options.theme||'natural';this.character='balanced';this.ambient=false;this.demo=false;this.activity=null;this.listening=false;this.listenAmount=0;this.listenAge=0;this.clock=0;this.elapsed=0;this.sequence=0;this.active=false;this.id=null;this.pose=neutral();this.from=neutral();this.age=0;this.stopping=false;this.wait=0;this.talk=0;this.configure(options);}
    configure(options={}){if(validThemes.has(options.theme))this.theme=options.theme;if(['calm','balanced','playful'].includes(options.character))this.character=options.character;if(typeof options.ambient==='boolean')this.ambient=options.ambient;if(typeof options.demo==='boolean')this.demo=options.demo;if('activity' in options)this.activity=typeof options.activity==='string'?options.activity:null;if(typeof options.listening==='boolean'){if(options.listening&&!this.listening)this.listenAge=0;this.listening=options.listening;}return this.read();}
    play(id,options={}){const scene=sceneMap.get(id);if(!scene)return false;this.id=id;this.scene=scene;this.elapsed=0;this.age=0;this.from={...this.pose};this.active=true;this.stopping=false;this.loop=options.loop===true&&scene.loopable;this.speed=clamp(options.speed??1,.5,1.5);this.intensity=clamp(options.intensity??1,.2,1);this.sequence++;return true;}
    stop(){if(this.stopping||!this.active)return;this.from={...this.pose};this.stopping=true;this.stopAge=0;this.active=true;}
    step(dt,input={},moving=true){
      if(validThemes.has(input.theme))this.theme=input.theme;
      if(input.reduced===true){this.pose=neutral();this.active=false;this.stopping=false;this.id=null;this.scene=null;this.elapsed=0;this.wait=0;this.talk=0;return {...this.pose};}
      if(!moving)return {...this.pose};
      dt=Number.isFinite(dt)&&dt>0?Math.min(dt,.05):0;if(!dt)return {...this.pose};
      this.clock+=dt;this.wait+=dt;this.talk=smooth(this.talk,clamp(input.talk,0,1),24,dt);
      const listening=input.listening===true||this.listening;this.listenAmount=smooth(this.listenAmount,listening?1:0,6,dt);if(listening)this.listenAge+=dt;
      const urgent=input.waiting===true||['alert','attention'].includes(input.mood),social=this.talk>.06||listening;
      if(!this.demo&&this.active&&!this.stopping&&(urgent||(social&&this.scene?.group!=='conversation')))this.stop();
      if(this.stopping){this.stopAge+=dt;const k=1-ease(this.stopAge/.45);this.pose=Object.fromEntries(Object.entries(this.from).map(([key,v])=>[key,v*k]));if(this.stopAge>=.45){this.active=false;this.stopping=false;this.id=null;this.scene=null;this.elapsed=0;this.wait=0;this.pose=neutral();}this.pose.talk=this.talk;return {...this.pose};}
      let p=neutral();
      if(this.active){
        this.age+=dt;this.elapsed+=dt*this.speed;const duration=this.scene.duration;
        if(this.elapsed>=duration){if(this.loop){this.elapsed%=duration;this.age=1;}else{this.elapsed=duration;this.active=false;}}
        p=sampleScene(this.id,Math.min(1,this.elapsed/duration),this.elapsed);
        const strength=this.intensity*({calm:.68,balanced:.86,playful:1}[this.character]),blend=ease(this.age/.22);
        for(const key of Object.keys(p))p[key]*=strength;
        if(!this.active){p=neutral();this.wait=0;}
      }else{
        const working=['working','thinking','reviewing'].includes(input.mood),t=this.clock;
        const observed={planning:'working-think',analysis:'working-read',coding:'working-build',architecture:'working-think',testing:'working-review',debugging:'working-review',review:'working-review',documentation:'working-write'}[this.activity];
        if(observed&&this.talk<.025&&!listening&&!['alert','attention','offline','resting'].includes(input.mood)&&input.waiting!==true){const small=sampleScene(observed,(t%7)/7,t*.7);for(const key of ['headYaw','headPitch','headTilt','eyeX','eyeY','wingL','wingR','pulse'])p[key]=small[key]*.2;}
        else if(working&&this.talk<.025&&!listening){const style=this.theme==='robot'?1:this.theme==='hologram'?.72:this.theme==='hologram-classic'?.55:.9;p.eyeY=.22;p.eyeX=Math.sin(t*.65)*.22;p.headPitch=.1;p.headTilt=Math.sin(t*.65)*1.2*style;p.pulse=.15*(.5+.5*Math.sin(t*1.4));if(this.theme==='natural')p.wingR=-3.5*(.5+.5*Math.sin(t*1.6));}
        if(this.listenAmount>.002){p.headTilt=3*this.listenAmount;p.eyeClose=.05*this.listenAmount;p.headPitch=.12*pulse((this.listenAge-.7)/.75)*this.listenAmount;p.wingL=0;p.wingR=0;}
        if(this.ambient&&this.wait>12&&!working&&!social&&this.talk<.02&&input.waiting!==true&&clamp(input.attention,0,1)<.25&&!['alert','attention','offline','resting'].includes(input.mood)){const choices=this.character==='playful'?['curious','playful','preen','stretch']:['curious','turn-left','turn-right','stretch'];this.play(choices[this.sequence%choices.length],{intensity:.45});this.wait=0;}
      }
      const shape=this.theme,tempo=shape==='robot'?.7:shape==='hologram'?.85:shape==='hologram-classic'?.72:1;
      p.headTilt*=tempo;p.roll*=tempo;
      if(shape==='robot'){p.y=Math.max(-9,p.y*.24);p.flight=0;p.pulse=Math.max(p.pulse,Math.max(Math.abs(p.wingL),Math.abs(p.wingR))/90);p.headPitch+=Math.abs(p.wingL+p.wingR)*.003;p.wingL=0;p.wingR=0;p.footL*=.75;p.footR*=.75;}
      if(shape==='hologram'){p.wingL*=.8;p.wingR*=.8;p.headYaw*=.85;}
      if(shape==='hologram-classic'){p.y*=.8;p.pulse=Math.max(p.pulse,Math.max(Math.abs(p.wingL),Math.abs(p.wingR))/80);p.wingL=0;p.wingR=0;p.footL=0;p.footR=0;p.footLiftL=0;p.footLiftR=0;p.crouch*=.2;}
      if(this.active&&this.scene){const blend=ease(this.age/.22);for(const key of Object.keys(p))p[key]=this.from[key]*(1-blend)+p[key]*blend;}
      // Live audio supplies the mouth envelope; body gestures never invent speech.
      p.talk=this.talk;
      if(this.talk>.025){p.headPitch+=Math.sin(this.clock*2.1)*.11*this.talk;p.headTilt+=Math.sin(this.clock*1.35)*1.4*this.talk;p.pulse=Math.max(p.pulse,this.talk*.35);if(shape==='natural'||shape==='hologram')p.wingR-=Math.max(0,Math.sin(this.clock*1.8))*5*this.talk;}
      for(const [key,limit] of Object.entries(channelLimits))p[key]=clamp(p[key],key==='footLiftL'||key==='footLiftR'||key==='eyeClose'||key==='talk'||key==='pulse'||key==='flight'||key==='crouch'?0:-limit,limit);
      this.pose=p;return {...p};
    }
    read(){const progress=this.scene?clamp(this.elapsed/this.scene.duration,0,1):0;let phase=this.stopping?'recover':this.active?'prepare':this.id?'complete':'idle';if(this.active&&!this.stopping)for(const entry of this.scene.phases)if(progress+1e-9>=entry.at)phase=entry.id;return {id:this.id,phase,progress,elapsed:this.elapsed,active:this.active,sequence:this.sequence,pose:{...this.pose}};}
  }
  function createMotionRoot(svg){
    const doc=svg.ownerDocument;if(!doc?.createElementNS)return {setAttribute(){},remove(){}};
    const root=doc.createElementNS('http://www.w3.org/2000/svg','g');root.setAttribute('data-vmt-motion-root','');
    for(const node of [...svg.children])if(!['defs','style','title','desc'].includes(node.localName)&&!['shadow','anchor-light'].includes(node.getAttribute?.('data-part')))root.append(node);
    svg.append(root);return root;
  }
  const rootTransform=(p,cx,cy,scale=1)=>`translate(${(p.x*scale).toFixed(3)} ${(p.y*scale).toFixed(3)}) rotate(${p.roll.toFixed(3)} ${cx} ${cy})`;
  class Pose {
    constructor(seed=0){this.seed=Number.isFinite(seed)?seed:0;this.x=0;this.y=0;this.eyeX=0;this.eyeY=0;this.tilt=0;this.breath=0;this.talk=0;this.initial=true;this.motionTime=0;this.eventAge=Infinity;this.eventMood=null;this.eventWaiting=false;this.eventRevision=0;this.seenLive=false;this.hover=0;this.segmentShift=0;this.glide=0;}
    step(time,dt,input={},moving=true) {
      dt=clamp(dt,.001,.08);time=Number.isFinite(Number(time))?Number(time):0;
      const mood=input.mood||'calm',rest=mood==='resting',joy=mood==='happy',question=mood==='attention'||input.waiting===true;
      const targetX=clamp(input.x,-1,1),targetY=clamp(input.y,-1,1);
      const base={thinking:-6,attention:5,alert:2,bored:8,offline:-5,happy:-3,resting:-2}[mood]||0;
      const staticMode=input.reduced===true;
      const aimX=staticMode?0:targetX,aimY=staticMode?0:targetY;
      const clock=this.motionTime;
      const tilt=clamp(base+aimX*3+(moving?Math.sin(clock*(rest?.35:.65)+this.seed)*(rest?.35:.75):0),-12,12);
      if(this.initial||staticMode){this.x=aimX*.4;this.y=aimY*.4;this.eyeX=aimX;this.eyeY=aimY;this.tilt=base;this.initial=false;}
      else if(moving){this.eyeX=smooth(this.eyeX,aimX,13,dt);this.eyeY=smooth(this.eyeY,aimY,13,dt);this.x=smooth(this.x,aimX,3.1,dt);this.y=smooth(this.y,aimY,3.1,dt);this.tilt=smooth(this.tilt,tilt,3.5,dt);}
      const cycle=(clock+this.seed)%(4.5+(this.seed%1)),blink=moving&&!staticMode?Math.pow(Math.max(0,1-Math.abs(cycle-.11)/.11),.7):0;
      const closed=rest?.84:joy?.48:0;
      const eyeOpen=clamp(1-Math.max(blink,closed),.025,1);
      const live=moving&&!staticMode;
      this.breath=live?Math.sin(clock*(rest?.65:1.2))*(rest?.45:.7):0;
      this.talk=live?smooth(this.talk,clamp(input.talk,0,1),28,dt):0;
      const hologram=globalThis.VabesThemeArt?.capabilities(input.theme)?.hover===true,revision=Number(input.eventRevision)||0;
      const changed=this.eventMood!==mood||(input.waiting===true&&!this.eventWaiting);
      if(hologram&&((this.seenLive&&changed&&(['attention','happy','alert','thinking'].includes(mood)||input.waiting===true))||revision!==this.eventRevision))this.eventAge=0;
      this.eventMood=mood;this.eventWaiting=input.waiting===true;this.eventRevision=revision;
      if(live){this.motionTime+=dt;this.eventAge+=dt;this.seenLive=true;}
      const lightPulse=hologram&&live&&this.eventAge<1.65?Math.pow(Math.sin(Math.PI*this.eventAge/1.65),2):0;
      if(staticMode){this.hover=0;this.segmentShift=0;this.glide=0;this.eventAge=Infinity;}
      else if(hologram&&live){
        this.glide=smooth(this.glide,clamp(input.flight,0,1),4,dt);
        this.hover=Math.sin(this.motionTime*.66+this.seed)*.9-lightPulse*(joy?2.2:1.4)-this.glide*.7;
        this.segmentShift=Math.sin(this.motionTime*(mood==='thinking'?.9:.55)+this.seed)*(mood==='thinking'?.85:.35);
      }
      const lightStrength=hologram?clamp(.82+(joy?.06:mood==='alert'?.03:0)+(live?Math.sin(this.motionTime*.8)*.035:0)+lightPulse*.1,.7,1):1;
      return {hover:hologram?this.hover:0,lightPulse,lightStrength,segmentShift:hologram?this.segmentShift:0,glide:hologram?this.glide:0,talk:this.talk,x:this.x,y:this.y,eyeX:this.eyeX,eyeY:this.eyeY,tilt:this.tilt,eyeOpen,
        lift:Math.min(0,this.y)*3.6,breath:this.breath,
        nod:live&&question?Math.sin(clock*1.55)*.8:0,
        core:live?.83+.17*Math.sin(clock*(question?2.5:1.3)):1,
        shimmer:live?.58+.15*Math.sin(clock*1.1):.68,
        foot:live&&question?Math.sin(clock*1.55)*.45:0,
        plume:live?Math.sin(clock*.85)*(question?2.2:.65):0,
        flow:live?Math.sin(clock*.65)*7:0,joy,mood};
    }
  }
  const rigPoint=(point,x,y)=>({x:Number.isFinite(point?.x)?point.x:x,y:Number.isFinite(point?.y)?point.y:y});
  class Renderer {
    constructor(container,theme,options={}) {
      this.container=container;this.document=container.ownerDocument;this.options=options;this.pose=new Pose(++serial*.271);this.frames=0;
      const markup=globalThis.VabesThemeArt?.svg(theme,'vmt-'+serial);
      if(!markup)throw new Error('Unsupported mascot theme');
      const template=this.document.createElement('template');template.innerHTML=markup;this.svg=template.content.firstElementChild;
      if(!this.svg)throw new Error('Missing mascot art');
      this.parts=Object.fromEntries([...this.svg.querySelectorAll('[data-part]')].map(el=>[el.dataset.part,el]));
      this.capabilities=globalThis.VabesThemeArt?.capabilities(theme);
      if(!this.capabilities)throw new Error('Missing mascot capabilities');
      for(const name of this.capabilities.requiredParts)if(!this.parts[name])throw new Error('Incomplete mascot rig');
      const cap=this.capabilities;
      // Optional artwork geometry keeps shared motion attached to each rig's joints.
      this.rig={head:rigPoint(cap.headPivot,160,158),yaw:rigPoint(cap.headYawPivot,160,140),torso:rigPoint(cap.torsoPivot,160,257),torsoScene:rigPoint(cap.torsoScenePivot||cap.torsoPivot,160,267),root:rigPoint(cap.rootPivot,160,266),beak:rigPoint(cap.beakPivot,160,132),eyes:{},feet:{},feetScene:{},wings:{}};
      for(const side of ['left','right']){
        const left=side==='left';
        this.rig.eyes[side]=rigPoint(cap.eyes?.[side],theme==='robot'?(left?111:209):(left?113:207),119);
        this.rig.feet[side]=rigPoint(cap.footPivots?.[side],left?114:207,274);
        this.rig.feetScene[side]=rigPoint(cap.footScenePivots?.[side],theme==='robot'?(left?114:207):(left?131:189),265);
        this.rig.wings[side]=rigPoint(cap.wingPivots?.[side],left?119:201,170);
      }
      this.eventRevision=0;this.motionRoot=createMotionRoot(this.svg);
      this.theme=theme;container.append(this.svg);this.draw(0,1,{},false);
    }
    attr(name,key,value){const part=this.parts[name];if(part&&part.getAttribute(key)!==String(value))part.setAttribute(key,String(value));}
    transform(name,value){this.attr(name,'transform',value);}
    draw(time,dt,input,moving,scene=neutral()) {
      const p=this.pose.step(time,dt,{...input,theme:this.theme,eventRevision:this.eventRevision},moving),f=n=>Number(n).toFixed(3),rig=this.rig;this.frames++;
      this.transform('head-lift',`translate(0 ${f(p.lift+p.breath-p.nod)})`);
      this.transform('head-yaw',`translate(${f(p.x*4)} 0) translate(${rig.yaw.x} ${rig.yaw.y}) scale(${f(1-Math.abs(p.x)*.12)} ${f(1-Math.max(0,-p.y)*.025)}) translate(${-rig.yaw.x} ${-rig.yaw.y})`);
      this.transform('head',`rotate(${f(p.tilt)} ${rig.head.x} ${rig.head.y})`);
      this.transform('torso',`translate(0 ${f(p.breath*.45)}) translate(${rig.torso.x} ${rig.torso.y}) scale(${f(1-p.breath*.0014)} ${f(1+p.breath*.0025)}) translate(${-rig.torso.x} ${-rig.torso.y})`);
      if(this.capabilities.feet)for(const side of ['left','right']){const pivot=rig.feet[side];this.transform('feet-'+side,`rotate(${f(side==='left'?p.foot:-p.foot)} ${pivot.x} ${pivot.y})`);}
      const eyeScale=f(p.eyeOpen),gaze=`translate(${f(p.eyeX*5.5)} ${f(p.eyeY*6.2)})`;
      for(const side of ['left','right']){
        const {x,y}=rig.eyes[side];
        this.transform('eye-'+side,`translate(${x} ${y}) scale(1 ${eyeScale}) translate(${-x} ${-y})`);
        this.transform('gaze-'+side,gaze);this.attr('lid-'+side,'opacity',p.eyeOpen<.14?'1':p.joy?'.22':'0');
        const brow=(p.mood==='alert'?-2:p.mood==='thinking'?(side==='left'?-2:1):0);
        this.transform('brow-'+side,`translate(0 ${brow})`);
      }
      this.transform('jaw',`translate(0 ${f(p.talk*4)})`);this.attr('mouth','opacity',f(p.talk*.75));
      this.transform('beak',`translate(${rig.beak.x} ${rig.beak.y}) scale(1 ${f(1+p.talk*.05)}) translate(${-rig.beak.x} ${-rig.beak.y})`);
      this.attr('core','opacity',f(p.core));this.attr('core-halo','opacity',f(p.core*.32));
      this.attr('light-flow','opacity',f(p.shimmer));this.transform('light-flow',`translate(0 ${f(p.flow)})`);
      this.attr('sparkle','opacity',f(p.shimmer));this.attr('aura','opacity',f(.65+p.core*.25));
      if(this.capabilities.hover){
        this.transform('hover',`translate(0 ${f(p.hover)}) rotate(${f(p.glide*1.6)} 160 213)`);
        this.transform('head-lift',`translate(0 ${f(p.lift+p.breath*.25-p.lightPulse*.6)})`);
        this.transform('torso',`translate(0 ${f(p.breath*.08)})`);
        this.transform('segment-upper',`translate(0 ${f(p.segmentShift)})`);
        this.transform('segment-lower',`translate(0 ${f(-p.segmentShift*.65)})`);
        this.transform('light-flow',`translate(0 ${f(p.segmentShift*.5)})`);
        this.attr('light-flow','opacity',f(.8+p.lightPulse*.18));
        this.attr('light-segments','opacity',f(p.lightStrength));
        this.attr('body-core','opacity',f(.94+p.lightPulse*.06));
        this.attr('signal-light','opacity',f(p.lightPulse*.7));
        this.attr('signal-light','stroke',p.mood==='alert'?'#f5c4be':'#b6f8ff');
        this.attr('anchor-light','opacity',f(.38+p.lightPulse*.22+p.glide*.12));
      }
      // Scene deltas are composed over freshly generated rig transforms each frame.
      const c={...scene},gazeWeight=1-clamp(input.attention,0,1)*.85;for(const key of ['eyeX','eyeY','headYaw','headTilt'])c[key]*=gazeWeight;
      const append=(name,value)=>{const part=this.parts[name];if(part)part.setAttribute('transform',(part.getAttribute('transform')||'')+' '+value);};
      this.motionRoot.setAttribute('transform',rootTransform(c,rig.root.x,rig.root.y));
      append('head-lift',`translate(0 ${f(c.headPitch*4+c.crouch)})`);
      append('torso',`translate(${rig.torsoScene.x} ${rig.torsoScene.y}) scale(1 ${f(1-c.crouch*.008)}) translate(${-rig.torsoScene.x} ${-rig.torsoScene.y})`);
      append('head-yaw',`translate(${f(c.headYaw*4)} 0)`);
      append('head',`rotate(${f(c.headTilt+c.headYaw*2)} ${rig.head.x} ${rig.head.y})`);
      for(const side of ['left','right']){
        const {x,y}=rig.eyes[side];
        append('eye-'+side,`translate(${x} ${y}) scale(1 ${f(1-c.eyeClose)}) translate(${-x} ${-y})`);
        append('gaze-'+side,`translate(${f(c.eyeX*5.5)} ${f(c.eyeY*6.2)})`);
        append('brow-'+side,`translate(0 ${f(c.brow)})`);
      }
      if(this.capabilities.wings===true||this.theme==='hologram'){
        for(const side of ['left','right']){const pivot=rig.wings[side];this.transform('wing-'+side,`rotate(${f(side==='left'?c.wingL:c.wingR)} ${pivot.x} ${pivot.y})`);}
      }
      if(this.capabilities.feet)for(const side of ['left','right']){const pivot=rig.feetScene[side],left=side==='left';append('feet-'+side,`translate(0 ${f(-(left?c.footLiftL:c.footLiftR))}) rotate(${f(left?c.footL:c.footR)} ${pivot.x} ${pivot.y})`);}
      if(this.capabilities.hover){append('segment-upper',`translate(0 ${f(-c.pulse*.8)})`);append('segment-lower',`translate(0 ${f(c.pulse*.8)})`);this.attr('signal-light','opacity',f(Math.min(.8,p.lightPulse*.7+c.pulse*.4)));}
      if(this.theme==='robot'){this.attr('core','opacity',f(Math.min(1,p.core+c.pulse*.18)));this.attr('core-halo','opacity',f(p.core*.32+c.pulse*.15));}
      this.svg.dataset.mood=p.mood;return p;
    }
    pulse(){if(this.capabilities.hover)this.eventRevision++;}
    get anchors(){return {head:{x:160,y:112,top:35,left:60,right:255},hoverOffset:this.capabilities.hover?this.pose.hover:0,viewBox:320};}
    destroy(){this.svg.remove();}
  }
  function naturalRig(owl){
    const svg=owl.svg,parts=owl.parts||{},root=createMotionRoot(svg),bodyBase=parts.body?.getAttribute('transform')||'',feet=[];
    let footOriginal=null,footVisibility=null;
    const source=parts.body?.querySelector?.('path:last-child');
    if(source&&source.getAttribute('d')?.includes('M142')){
      footOriginal=source;footVisibility=source.getAttribute('visibility');
      const outlines=source.getAttribute('d').split(/ (?=M142)/);
      if(outlines.length===2)for(const d of outlines){const clone=source.cloneNode(true);clone.removeAttribute('id');clone.setAttribute('d',d);parts.body.append(clone);feet.push(clone);}
      if(feet.length===2)source.setAttribute('visibility','hidden');
    }
    const append=(name,value)=>{const part=parts[name];if(part)part.setAttribute('transform',(part.getAttribute('transform')||'')+' '+value);};
    return {
      apply(p,attention=0){
        const gazeWeight=1-clamp(attention,0,1)*.85;
        root.setAttribute('transform',rootTransform(p,128,235,.95));
        append('head',`translate(${(p.headYaw*3*gazeWeight).toFixed(3)} ${(p.headPitch*4+p.crouch*.95).toFixed(3)}) rotate(${((p.headTilt+p.headYaw*2)*gazeWeight).toFixed(3)} 128 150)`);
        append('left-wing',`translate(0 ${(p.crouch*.95).toFixed(3)}) rotate(${p.wingL.toFixed(3)} 78 133)`);append('right-wing',`translate(0 ${(p.crouch*.95).toFixed(3)}) rotate(${p.wingR.toFixed(3)} 178 133)`);
        append('pupils',`translate(${(p.eyeX*5.4*gazeWeight).toFixed(3)} ${(p.eyeY*4.2*gazeWeight).toFixed(3)})`);
        append('eyes',`translate(0 100) scale(1 ${(1-p.eyeClose).toFixed(3)}) translate(0 -100)`);
        append('brows',`translate(0 ${p.brow.toFixed(3)})`);
        if(p.eyeClose>.75)parts.lids?.setAttribute('opacity','1');
        parts.body?.setAttribute('transform',bodyBase+` translate(128 232) scale(1 ${(1-p.crouch*.003).toFixed(4)}) translate(-128 -232)`);
        for(let i=0;i<feet.length;i++){const f=i===0?p.footL:p.footR,lift=i===0?p.footLiftL:p.footLiftR;feet[i].setAttribute('transform',`translate(0 ${(-lift*.95).toFixed(3)}) rotate(${f.toFixed(3)} ${i===0?104:153} 233)`);}
      },
      destroy(){
        for(const foot of feet)foot.remove();if(footOriginal){if(footVisibility===null)footOriginal.removeAttribute('visibility');else footOriginal.setAttribute('visibility',footVisibility);}
        if(parts.body){if(bodyBase)parts.body.setAttribute('transform',bodyBase);else parts.body.removeAttribute('transform');}
        if(root.parentNode){for(const child of [...root.childNodes])root.parentNode.insertBefore(child,root);root.remove();}
      }
    };
  }
  function applyConsolePress(parts,theme,cue){
    const amount=clamp(cue.amount,0,1);if(!amount)return;
    if(cue.hands){for(const side of ['left','right'])if(cue.hands[side]?.amount>0)applyConsolePress(parts,theme,{side,...cue.hands[side]});return;}
    const left=cue.side==='left',part=parts[theme==='natural'?(left?'left-wing':'right-wing'):(left?'wing-left':'wing-right')];
    const append=(node,value)=>{if(node)node.setAttribute('transform',(node.getAttribute('transform')||'')+' '+value);};
    if(part){
      const pivot=theme==='natural'?{x:left?78:178,y:133}:{x:left?119:201,y:170};
      const tip=theme==='natural'?{x:left?36:220,y:217}:{x:left?123:197,y:258};
      let angle=left?-7:7,extension=1.04;
      try{
        const matrix=part.getScreenCTM?.();
        if(matrix&&cue.point){const inverse=matrix.inverse(),target={x:inverse.a*cue.point.x+inverse.c*cue.point.y+inverse.e,y:inverse.b*cue.point.x+inverse.d*cue.point.y+inverse.f},ax=tip.x-pivot.x,ay=tip.y-pivot.y,bx=target.x-pivot.x,by=target.y-pivot.y;angle=(Math.atan2(by,bx)-Math.atan2(ay,ax))*180/Math.PI;angle=(angle+540)%360-180;angle=clamp(angle,-42,42);extension=clamp(Math.hypot(bx,by)/Math.hypot(ax,ay),.94,1.24);}
      }catch{}
      append(part,`translate(${pivot.x} ${pivot.y}) rotate(${(angle*amount).toFixed(3)}) scale(${(1+(extension-1)*amount).toFixed(4)}) translate(${-pivot.x} ${-pivot.y})`);
    }
    const hx=theme==='natural'?128:160,hy=theme==='natural'?150:158;
    append(parts.head,`rotate(${((left?-.8:.8)*amount).toFixed(3)} ${hx} ${hy})`);
    for(const name of ['core','signal-light']){const node=parts[name];if(node){const base=Number(node.getAttribute('opacity'))||0;node.setAttribute('opacity',String(Math.min(1,base+amount*.2)));}}
  }
  function attach(owl,options={}) {
    if(adapters.has(owl))return adapters.get(owl);
    if(!owl?.shadowRoot||typeof owl.draw!=='function'||!owl.svg||!owl.button)return null;
    watchPointer();
    const natural=owl.svg,originalDraw=owl.draw,director=new MotionDirector(),naturalScene=naturalRig(owl);
    let renderer=null,theme='natural',destroyed=false,rendered=false,lastResult,consoleRequest={side:'left',amount:0},consoleApplied={side:'left',amount:0,allowed:false};
    const style=owl.ownerDocument.createElement('style');style.textContent='.owl{position:relative}.vmt-art{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}:host([data-mascot-theme="hologram"]),:host([data-mascot-theme="hologram-classic"]){--vfh-hop:0px!important}:host([data-mascot-theme]) .owl>svg:not(.vmt-art){visibility:hidden}';
    owl.shadowRoot.append(style);
    function input() {
      const rect=owl.getBoundingClientRect();let x=0,y=0;
      if(options.getGaze){const target=options.getGaze();x=target?.x||0;y=target?.y||0;}
      else if(owl.extPointer&&performance.now()-owl.extPointer.at<180){x=owl.extPointer.x;y=owl.extPointer.y;}
      else if(pointer.inside&&rect.width){x=Math.tanh((pointer.x-rect.left-rect.width*.5)/Math.max(140,rect.width*1.5));y=Math.tanh((pointer.y-rect.top-rect.height*.4)/Math.max(140,rect.height*1.3));}
      return {x,y,mood:owl.mood,waiting:owl.waitingForOwner,attention:Math.max(owl.attn||0,pointer.inside&&performance.now()-pointer.at<1300?1:0),talk:owl.talkTarget??owl.talkLevel??0,flight:owl.flight||0,reduced:owl.reduced?.matches===true};
    }
    const wrapper=function(time,dt,moving){
      const visible=!this.hidden&&!this.ownerDocument.hidden&&this.onScreen!==false;
      const state=input(),live=moving===true&&visible&&!options.isPaused?.(),scene=director.step(dt,{...state,theme},live);
      const consoleAllowed=live&&!state.reduced&&!director.active&&!director.listening&&state.talk<.025&&state.flight<.03&&!this.liftInfo;
      consoleApplied={...consoleRequest,amount:consoleAllowed?consoleRequest.amount:0,allowed:consoleAllowed};
      if(director.demo&&!live&&!state.reduced&&rendered)return lastResult;
      if(theme==='natural'||!renderer){
        const competing=director.active?{idle:this.idle,liftInfo:this.liftInfo,waveUntil:this.waveUntil,walkX:this.walkX}:null;
        if(competing){this.idle=null;this.liftInfo=null;this.waveUntil=0;this.walkX=0;}
        let result;try{result=originalDraw.call(this,time,dt,live&&!state.reduced);}finally{if(competing)Object.assign(this,competing);}
        naturalScene.apply(scene,this.attn);applyConsolePress(this.parts||{},'natural',consoleApplied);rendered=true;lastResult=result;return result;
      }
      rendered=true;lastResult=renderer.draw(time,dt,state,live,scene);applyConsolePress(renderer.parts,theme,consoleApplied);return lastResult;
    };
    owl.draw=wrapper;
    function wake(seconds){if(owl.getAttribute('motion')==='off'||owl.reduced?.matches)return;owl.activeUntil=Math.max(owl.activeUntil||0,performance.now()/1000+seconds);if(!owl.raf)owl.syncAnimation?.();}
    const api={
      director,
      setConsolePress(cue={}){if(destroyed)return;const clean=entry=>{const point=entry?.point;return {amount:clamp(entry?.amount,0,1),point:point&&Number.isFinite(point.x)&&Number.isFinite(point.y)?{x:point.x,y:point.y}:null};};consoleRequest={side:cue.side==='left'?'left':'right',...clean(cue)};if(cue.hands)consoleRequest.hands={left:clean(cue.hands.left),right:clean(cue.hands.right)};},
      get consoleCue(){return {...consoleApplied,point:consoleApplied.point?{...consoleApplied.point}:null};},
      play(id,settings={}){if(destroyed)return false;const played=director.play(id,settings);if(played)wake(sceneMap.get(id).duration/(director.speed||1)+.6);return played;},
      stop(){if(destroyed)return;director.stop();wake(.6);},
      configure(settings={}){if(destroyed)return;const was=director.listening,result=director.configure(settings);if(was!==director.listening)wake(1.2);return result;},
      setTheme(next){
        if(destroyed)return false;
        if(!validThemes.has(next))next='natural';
        if(next===theme)return true;
        let candidate=null;
        if(next!=='natural')try{candidate=new Renderer(owl.button,next);}catch{next='natural';}
        renderer?.destroy();renderer=candidate;theme=next;rendered=false;director.configure({theme});
        if(theme==='natural')owl.removeAttribute('data-mascot-theme');else owl.setAttribute('data-mascot-theme',theme);
        owl.draw(performance.now()/1000,.016,false);
        options.onChange?.(theme);return theme===arguments[0];
      },
      get theme(){return theme;},get renderer(){return renderer;},
      destroy(){if(destroyed)return;destroyed=true;const owned=owl.draw===wrapper;if(owned)owl.draw=originalDraw;renderer?.destroy();naturalScene.destroy();style.remove();if(owned)owl.removeAttribute('data-mascot-theme');adapters.delete(owl);attachmentCount--;unwatchPointer();if(owned&&owl.isConnected)originalDraw.call(owl,performance.now()/1000,1,false);}
    };
    adapters.set(owl,api);attachmentCount++;return api;
  }
  globalThis.VabesMascotMotion=Object.freeze({Pose,Renderer,MotionDirector,scenes,channelLimits,attach,validThemes:[...validThemes],version:3});
})();
