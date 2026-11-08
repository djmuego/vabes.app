/* Shared vector companion. No automatic network requests or process controls. */
(() => {
  const moods=['calm','working','happy','attention','alert','thinking','resting','offline','bored'];
  const labels={ru:['Всё спокойно','Сосредоточен','Доволен','Нужен твой ответ','Хозяин, нужна помощь!','Проверим ситуацию','Отдыхаю','Жду связи','Скучаю. Я здесь'],en:['All calm','Focused','Happy','Your input is needed','Hey, I need your help!','Let’s check this','Resting','Waiting for connection','A little bored. Still here']};
  class VabesOwl extends HTMLElement {
    static get observedAttributes(){return ['lang','size','motion','sound','event-only','placement'];}
    constructor(){
      super();this.attachShadow({mode:'open'});this.mood='calm';this.state=null;this.raf=0;this.frameCount=0;this.moodSince=0;this.activeUntil=0;this.eventBaseline=false;this.happyUntil=0;this.flight=0;this.lastNotification=null;this.waveUntil=0;this.lastSound=-100000;this.blinkStart=-10;this.nextBlink=3.8;this.headVelocity={x:0,y:0};this.pose={headX:0,headY:0,tilt:0,left:0,right:0,eye:1,gaze:0,brow:0,followX:0,followY:0,gazeY:0};const ext={x:0,y:0,at:-1e9};this.extPointer=ext;this.pointer={get x(){return ext.x;},set x(v){ext.x=Number(v)||0;ext.at=performance.now();},get y(){return ext.y;},set y(v){ext.y=Number(v)||0;ext.at=performance.now();}};this.mouse={tx:0,ty:0,lastMove:-1e9,speed:0,px:null,py:null,pt:0};this.attn=0;this.look={x:0,y:0,vx:0,vy:0};this.eyeAim={x:0,y:0,vx:0,vy:0};this.curious={start:0,until:0,dir:1};this.surpriseAt=-1e9;this.sacc={x:0,y:0,tx:0,ty:0,next:0};this.talkLevel=0;this.talkTarget=0;this.flapPhase=0;this.lastDrawT=null;this.noticeAt=-10;this.idle=null;this.liftInfo=null;this.walkX=0;this.lastDrawAt=-10;this.idleTimer=0;this.idleTick=this.idleTick.bind(this);this.onScreen=true;this.lastEventId=null;this.clickTimer=null;this.messageTimer=null;
      this.reduced=matchMedia('(prefers-reduced-motion: reduce)');
      this.shadowRoot.innerHTML=`<style>
        :host{display:inline-block;position:relative;width:var(--vabes-size,96px);height:var(--vabes-size,96px);background:transparent;color:#f1efea;font:13px/1.55 Inter,'Segoe UI',sans-serif;vertical-align:middle}:host([hidden]){display:none!important}*{box-sizing:border-box}.owl{width:100%;height:100%;padding:0;border:0;background:transparent;display:block;cursor:pointer;touch-action:manipulation;border-radius:12px}.owl svg{width:100%;height:100%;display:block;overflow:visible;pointer-events:none}.owl:focus-visible,button:focus-visible{outline:2px solid #d6c4a5;outline-offset:4px} .bubble{position:absolute;z-index:20;bottom:calc(100% + 5px);right:0;width:204px;max-width:calc(100vw - 32px);padding:11px 23px 11px 13px;background:#f5f0e5;color:#363229;border:1px solid #cabb9f;border-radius:17px 17px 7px 17px;box-shadow:0 5px 18px #0002;text-align:left}.bubble:after{content:'';position:absolute;right:24px;bottom:-6px;width:11px;height:11px;background:#f5f0e5;border-right:1px solid #cabb9f;border-bottom:1px solid #cabb9f;transform:rotate(45deg);border-radius:0 0 3px 0}:host([placement=bottom]) .bubble{bottom:auto;top:calc(100% + 4px);right:auto;left:0}:host([placement=bottom]) .bubble:after{top:-6px;bottom:auto;left:24px;right:auto;transform:rotate(225deg)}.bubble[hidden]{display:none}.top{display:flex;justify-content:space-between;gap:6px}.top b{font-size:10px;font-weight:600;color:#8a7650}.close{position:absolute;right:5px;top:3px;border:0;background:none;color:#8c826e;font-size:16px;cursor:pointer;padding:2px 4px}.text{margin:3px 0 0;white-space:pre-line;font-size:11.5px;line-height:1.5;color:#363229}

      </style><button class="owl" type="button">${globalThis.VabesOwlArt||''}</button><div class="bubble" hidden><div class="top"><b>Vabes</b><button class="close" type="button">×</button></div><div class="text" role="status"></div></div>`;
      this.button=this.shadowRoot.querySelector('.owl');this.bubble=this.shadowRoot.querySelector('.bubble');this.svg=this.shadowRoot.querySelector('svg');this.parts={};this.shadowRoot.querySelectorAll('svg [id]').forEach(e=>this.parts[e.id]=e);this.faceDisc=this.parts.head?.children?.[1];this.eyeRings=Array.from(this.parts.eyes?.children||[]).slice(0,6);this.pupilShapes=Array.from(this.parts.pupils?.children||[]).slice(0,6);this.lidShapes=Array.from(this.parts.lids?.children||[]).slice(0,2);this.glowShapes=Array.from(this.parts['eye-glow']?.children||[]).slice(0,4);
      this.button.addEventListener('pointerenter',()=>{if(!this.hasAttribute('event-only'))this.wave();});
      this.button.addEventListener('click',event=>{if(event.detail>1)return;clearTimeout(this.clickTimer);this.clickTimer=setTimeout(()=>{this.unlockAudio();this.acknowledge();if(this.bubble.hidden)this.showMessage();else this.close();},550);});
      this.button.addEventListener('dblclick',()=>{clearTimeout(this.clickTimer);this.close();this.dispatchEvent(new CustomEvent('vabes-toggle-dashboard',{bubbles:true}));});
      this.shadowRoot.querySelector('.close').onclick=()=>this.close();this.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();this.close();}});
      this.glitchStart=-10;this.waitingForOwner=false;
      // Pointer coordinates only update the visible rig; they are never stored or transmitted.
      this.followPointer=event=>{if(this.hidden||document.hidden||this.reduced.matches||event.pointerType==='touch')return;const r=this.getBoundingClientRect();if(!r.width||!this.onScreen)return;const now=performance.now(),m=this.mouse,cx=r.left+r.width/2,cy=r.top+r.height*.42,dx=event.clientX-cx,dy=event.clientY-cy;if(m.px!=null){const span=Math.max(8,now-m.pt),sp=Math.hypot(event.clientX-m.px,event.clientY-m.py)/span*1000;m.speed=m.speed*.6+sp*.4;}m.px=event.clientX;m.py=event.clientY;m.pt=now;const R=Math.max(170,r.width*2.3);m.tx=Math.tanh(dx/R);m.ty=Math.tanh(dy/(R*.85));const woke=now-m.lastMove>1700;m.lastMove=now;if(woke){const t=now/1000;this.noticeAt=t;this.nextBlink=Math.min(this.nextBlink,t+.05);if(Math.random()<.42)this.curious={start:t+.25,until:t+1.75,dir:dx<0?-1:1};}if(m.speed>2800&&now-this.surpriseAt>5000&&Math.hypot(dx,dy)<Math.max(260,r.width*3))this.surpriseAt=now;if(this.hasAttribute('event-only')&&this.getAttribute('motion')!=='off'){const until=now/1000+3.4;if(this.raf&&this.moving)this.activeUntil=Math.max(this.activeUntil,until);else{this.activeUntil=Math.max(this.activeUntil,until);this.syncAnimation();}}};
      this.resetPointer=()=>{this.mouse.lastMove=-1e9;};
      this.motionChanged=()=>this.syncAnimation();this.visibleChanged=()=>this.syncAnimation();this.tick=this.tick.bind(this);
    }
    t(ru,en){return this.getAttribute('lang')==='ru'?ru:en;}
    connectedCallback(){this.ready=true;clearTimeout(this.idleTimer);this.idleTimer=setTimeout(this.idleTick,6000+Math.random()*5000);this.reduced.addEventListener('change',this.motionChanged);document.addEventListener('visibilitychange',this.visibleChanged);document.addEventListener('pointermove',this.followPointer,{passive:true});document.addEventListener('pointerleave',this.resetPointer);globalThis.addEventListener?.('blur',this.resetPointer);this.observer=new IntersectionObserver(entries=>{this.onScreen=entries[0].isIntersecting;this.syncAnimation();});this.observer.observe(this);this.labels();this.syncAnimation();}
    connectedMoveCallback(){this.labels();this.syncAnimation();}
    disconnectedCallback(){cancelAnimationFrame(this.raf);this.raf=0;clearTimeout(this.idleTimer);clearTimeout(this.successTimer);clearTimeout(this.clickTimer);clearTimeout(this.messageTimer);this.observer?.disconnect();this.reduced.removeEventListener('change',this.motionChanged);document.removeEventListener('visibilitychange',this.visibleChanged);document.removeEventListener('pointermove',this.followPointer);document.removeEventListener('pointerleave',this.resetPointer);globalThis.removeEventListener?.('blur',this.resetPointer);if(this.audio){this.audio.close().catch(()=>{});this.audio=null;}}
    attributeChangedCallback(){if(this.ready){this.labels();this.syncAnimation();}}
    labels(){const size=Math.max(64,Math.min(320,Number(this.getAttribute('size'))||96));this.style.setProperty('--vabes-size',size+'px');this.button.setAttribute('aria-label',this.t('Vabes — краткая сводка','Vabes — brief status'));this.button.setAttribute('aria-expanded',String(!this.bubble.hidden));this.shadowRoot.querySelector('.close').setAttribute('aria-label',this.t('Закрыть подсказку','Close message'));this.renderStatus();}
    renderStatus(){const lang=this.getAttribute('lang')==='ru'?'ru':'en';this.shadowRoot.querySelector('.top b').textContent='Vabes';let text=this.t('Всё спокойно. Я рядом.','All calm. I’m here.');if(this.state){const s=this.state;text=s.connected===false?this.t('Табло не отвечает. Жду связи.','Dashboard disconnected. Waiting for connection.'):s.alerts>0?this.t('Есть проблема. Загляни в табло.','An issue needs checking. Open the dashboard.'):s.bored?this.t('Скучаю. Нажми на меня или вернись в табло — я рядом.','A little bored. Tap me or return to the dashboard — I’m here.'):s.decisions>0?this.t('Агент ждёт твоего ответа.','An agent needs your answer.'):s.working>0?this.t('Агенты за делом. Всё под наблюдением.','Agents are working. I’m keeping an eye out.'):this.t('Сейчас всё спокойно.','All calm for now.');}this.shadowRoot.querySelector('.text').textContent=text;this.button.title=labels[lang][moods.indexOf(this.mood)];}
    showMessage(){this.renderStatus();this.bubble.hidden=false;this.button.setAttribute('aria-expanded','true');clearTimeout(this.messageTimer);this.messageTimer=setTimeout(()=>this.close(),5000);}
    setStatus(status){this.state=status&&typeof status==='object'?{...status}:null;const s=this.state||{},now=performance.now();if(!this.state||s.connected===false)this.setWaiting(false);else if(typeof s.waiting==='boolean')this.setWaiting(s.waiting);if(!this.state){this.happyUntil=0;clearTimeout(this.successTimer);}let mood=s.connected===false?'offline':s.alerts>0?'alert':s.bored?'bored':s.decisions>0?'attention':s.warnings>0?'thinking':s.working>0?'working':'calm';if(s.event==='success'&&s.eventId&&s.eventId!==this.lastEventId&&!['alert','attention','offline'].includes(mood)){this.lastEventId=s.eventId;this.happyUntil=now+4000;clearTimeout(this.successTimer);this.successTimer=setTimeout(()=>{if(this.isConnected)this.setStatus({...this.state,event:null});},4010);}if(now<this.happyUntil&&['calm','working'].includes(mood))mood='happy';this.setEmotion(mood);if(s.notificationId&&s.notificationId!==this.lastNotification){this.lastNotification=s.notificationId;if(['alert','attention'].includes(mood)){this.moodSince=now/1000;this.pulse();this.chirp(mood);}}this.renderStatus();}
    acknowledge(){this.waitingForOwner=false;this.moodSince=performance.now()/1000-10;this.activeUntil=0;this.syncAnimation();}
    pulse(seconds=8){this.activeUntil=performance.now()/1000+Math.max(0,Math.min(8,seconds));this.syncAnimation();}
    setWaiting(value){const next=value===true;if(this.waitingForOwner===next)return;this.waitingForOwner=next;this.syncAnimation();}
    setFlight(amount){this.flight=Math.max(0,Math.min(1,Number(amount)||0));}
    setEmotion(mood){if(!moods.includes(mood))return;const changed=this.mood!==mood;this.mood=mood;if(changed){this.moodSince=performance.now()/1000;if(mood==='alert'||mood==='attention')this.chirp(mood);this.dispatchEvent(new CustomEvent('vabes-emotion',{detail:{emotion:mood},bubbles:true}));}this.renderStatus();if(changed&&this.eventBaseline)this.activeUntil=performance.now()/1000+8;this.eventBaseline=true;this.syncAnimation();}
    syncAnimation(){cancelAnimationFrame(this.raf);this.raf=0;this.moving=!this.reduced.matches&&this.getAttribute('motion')!=='off'&&!this.hidden&&!document.hidden&&(this.onScreen||this.vabesPresentationVisible===true)&&(!this.hasAttribute('event-only')||this.vabesPresentationVisible===true||this.waitingForOwner||performance.now()/1000<this.activeUntil);if(this.moving&&this.isConnected){this.previous=performance.now();this.raf=requestAnimationFrame(this.tick);}else this.draw(performance.now()/1000,1,false);}
    tick(now){if(!this.isConnected||this.reduced.matches||this.getAttribute('motion')==='off'||this.hidden||document.hidden||(!this.onScreen&&this.vabesPresentationVisible!==true)){this.raf=0;this.moving=false;this.draw(now/1000,1,false);return;}const dt=Math.min((now-this.previous)/1000,0.1);this.previous=now;this.draw(now/1000,dt,true);this.frameCount++;if(this.hasAttribute('event-only')&&this.vabesPresentationVisible!==true&&!this.waitingForOwner&&now/1000>=this.activeUntil){this.raf=0;this.moving=false;this.draw(now/1000,1,false);}else this.raf=requestAnimationFrame(this.tick);}
    draw(t,dt,moving){if(!this.svg)return;const s=this.mood,p=this.pose,a=moving?1-Math.exp(-dt*10):1;
      if(moving&&t>=this.nextBlink){this.blinkStart=t;this.nextBlink=t+2.8+Math.random()*3.8;if(Math.random()<.16)this.nextBlink=t+.3;}
      const blink=moving?Math.max(0,1-Math.abs(t-this.blinkStart-0.075)/0.075):0;
      // Mood pose, kept small: the owl is flat art, big rotations read as distortion.
      let tilt=s==='thinking'?-6:s==='attention'?5:s==='offline'?-4:s==='bored'?7:s==='resting'?-3:s==='happy'?-3:0,left=s==='happy'?12:s==='alert'?4:s==='bored'?-5:0,right=s==='happy'?-12:s==='attention'?-12:s==='alert'?-16:s==='bored'?5:0,bob=0;
      if(moving){tilt+=Math.sin(t*(s==='resting'?0.28:0.8))*(s==='resting'?0.5:s==='bored'?1.5:0.9);
        if(s==='alert'){const burst=t-this.moodSince<8;left=burst?18+Math.sin(t*7)*14:4;right=burst?-18-Math.sin(t*7)*14:-16;tilt=burst?Math.sin(t*4)*2.5:2.5;}
        else if(s==='attention')right=t-this.moodSince<8?-26-Math.sin(t*3)*12:-12;
        else if(s==='happy'){left=12+Math.sin(t*3)*5;right=-left;}
        if(this.waitingForOwner&&this.flight<0.03)right=s==='bored'?-24-Math.sin(t*1.7)*6:-32-Math.sin(t*2.2)*10;
        left+=Math.sin(t*.47)*.8;
        if(t<this.waveUntil)right=-48-Math.sin(t*9)*14;
        // Real flapping: fast powered downstroke, slower recovery, body lifts on each stroke.
        let liftEnv=0;if(this.liftInfo){const k=(t-this.liftInfo.start)/this.liftInfo.dur;if(k>=1||k<0)this.liftInfo=null;else liftEnv=Math.sin(Math.PI*k);}
        const fly=Math.max(this.flight,liftEnv*.92);if(fly>0.03){const f=fly;this.flapPhase+=Math.min(dt,.05)*(2.7+1.1*f)*Math.PI*2;const ph=this.flapPhase%(Math.PI*2),split=Math.PI*.86,down=ph<split,k=down?ph/split:(ph-split)/(Math.PI*2-split),e=k*k*(3-2*k),top=60,bottom=-16,ang=down?top+(bottom-top)*e:bottom+(top-bottom)*e;left=ang*f;right=-ang*f;tilt=-1.2*f;bob=(down?-Math.sin(Math.PI*k):Math.sin(Math.PI*k)*.55)*1.1*f-liftEnv*liftEnv*(this.liftInfo?this.liftInfo.height:0);}
      }
      // Idle life: rare, small behaviours when nobody needs her — look around, walk along the perch, stretch, ruffle, peek, yawn, doze.
      this.lastDrawAt=t;let iLook=0,iLookY=0,iX=this.walkX,iY=0,iTilt=0,iL=0,iR=0,iEye=0,iTalk=0,iShake=0;const I=this.idle;
      if(I&&moving){const k=(t-I.start)/I.dur;if(k>=1||this.attn>.25||this.flight>.03||s==='alert'||s==='attention'){if(I.kind==='walk')this.walkX=k>=1?I.to:this.walkX;this.idle=null;}else{const env=Math.sin(Math.PI*Math.min(1,Math.max(0,k)));switch(I.kind){
        case 'look':iLook=Math.sin(Math.PI*2*k)*.75*I.dir;iLookY=-.12*env;break;
        case 'walk':{const e=k*k*(3-2*k),steps=4,st=Math.sin(Math.PI*steps*k);iX=I.from+(I.to-I.from)*e;this.walkX=iX;iY=-Math.abs(st)*1.1;iTilt=st*2.2;iLook=Math.sign(I.to-I.from)*.35*env;break;}
        case 'stretch':{const w=Math.pow(env,1.6);iL=36*w;iR=-36*w;iY=-1.4*w;iEye=-.25*w;break;}
        case 'ruffle':iShake=Math.sin(t*40)*2.4*env;iL=Math.sin(t*34)*7*env;iR=-iL;iY=-.4*env;break;
        case 'peek':iLook=.55*I.dir*env;iLookY=.35*env;iTilt=3*I.dir*env;break;
        case 'yawn':{const y=Math.pow(env,1.4);iTalk=.95*y;iEye=-.55*y;iTilt=-2.5*y;iY=-.5*y;break;}
        case 'doze':{const close=k<.12?k/.12:k<.82?1:Math.max(0,1-(k-.82)/.05);iEye=-.82*close;iY=1.1*close;iTilt=-3*close;if(k>.82&&!I.woke){I.woke=true;this.surpriseAt=t*1000;this.nextBlink=t+.25;}break;}
      }}}
      left+=iL;right+=iR;
      // Attention: the owl watches the cursor only while it moves; ~1.3 s after it stops she calmly looks ahead again.
      const nowMs=t*1000,idle=nowMs-this.mouse.lastMove,HOLD=1300,FADE=900;
      let attn=idle<HOLD?1:Math.max(0,1-(idle-HOLD)/FADE);attn=attn*attn*(3-2*attn);
      this.attn+=((moving?attn:0)-this.attn)*(moving?1-Math.exp(-dt*(attn>this.attn?9:3.5)):1);
      const weight=(s==='resting'?.35:s==='bored'?.6:s==='offline'?.3:1)*(1-.6*this.flight),ext=this.extPointer,extFresh=nowMs-ext.at<260;
      let tx=this.mouse.tx*this.attn+iLook*(1-this.attn),ty=this.mouse.ty*this.attn+iLookY*(1-this.attn);
      if(extFresh&&this.attn<.4){const k=1-this.attn/.4;tx=tx*(1-k)+Math.max(-1,Math.min(1,ext.x))*k;ty=ty*(1-k)+Math.max(-1,Math.min(1,ext.y))*k;}
      tx*=weight;ty*=weight;
      // Eyes lead (fast spring), the head follows softly with a small overshoot.
      const spring=(o,x,y,w,z)=>{if(!moving){o.x=0;o.y=0;o.vx=0;o.vy=0;return;}const h0=Math.min(dt,.1),n=Math.max(1,Math.ceil(h0/.012)),h=h0/n;for(let i=0;i<n;i++){o.vx+=(-2*z*w*o.vx-w*w*(o.x-x))*h;o.vy+=(-2*z*w*o.vy-w*w*(o.y-y))*h;o.x+=o.vx*h;o.y+=o.vy*h;}};
      spring(this.eyeAim,tx,ty,15,.9);spring(this.look,tx*.85,ty*.8,5.2,.72);
      if(moving&&this.attn>.55&&t>this.sacc.next){this.sacc.tx=(Math.random()-.5)*.7;this.sacc.ty=(Math.random()-.5)*.5;this.sacc.next=t+.35+Math.random()*.6;}
      if(this.attn<.3){this.sacc.tx=0;this.sacc.ty=0;}
      const sk=moving?1-Math.exp(-dt*22):1;this.sacc.x+=(this.sacc.tx-this.sacc.x)*sk;this.sacc.y+=(this.sacc.ty-this.sacc.y)*sk;
      const surprise=moving?Math.max(0,1-(nowMs-this.surpriseAt)/650):0;
      let curious=0;if(moving&&t>this.curious.start&&t<this.curious.until){const k=(t-this.curious.start)/(this.curious.until-this.curious.start);curious=this.curious.dir*4*Math.sin(Math.PI*k)*Math.min(1,this.attn*2);}
      const perk=moving?Math.max(0,1-(t-this.noticeAt)/.38):0;
      // Voice: the beak opens with the audio level from the chat (talk()).
      this.talkLevel+=(this.talkTarget-this.talkLevel)*(moving?1-Math.exp(-dt*28):1);const talking=Math.max(this.talkLevel,iTalk,moving&&s==='alert'&&t-this.moodSince<8?(Math.sin(t*7)+1)*.35:0);
      const hx=this.look.x,hy=this.look.y,ex=this.eyeAim.x,ey=this.eyeAim.y,mix=(key,to)=>p[key]+=(to-p[key])*a;
      mix('tilt',Math.max(-10,Math.min(10,tilt+iTilt+Math.max(-6,Math.min(6,hx*1.8+curious)))));mix('left',left);mix('right',right);
      mix('eye',Math.max(.1,(s==='resting'?0.15:s==='happy'?0.12:s==='alert'?1.07:s==='offline'?0.75:s==='bored'?0.65:1)+surprise*.1+perk*.06+iEye));
      mix('brow',(s==='alert'?-3:s==='attention'?-1:s==='resting'||s==='bored'?3:0)-surprise*2.4);
      p.headX=hx;p.headY=hy;p.followX=tx;p.followY=ty;p.gaze=ex*5.4+(s==='thinking'?-1:0)+this.sacc.x;p.gazeY=ey*4.2+(s==='thinking'?-1:0)+this.sacc.y;
      if(!moving&&s==='thinking'){p.gaze=-4;p.gazeY=-2.5;}
      const transform=(id,v)=>this.parts[id]?.setAttribute('transform',v),f2=v=>v.toFixed(2),turn=moving?Math.max(0,Math.min(1,(t-this.glitchStart)/1.35)):1,spin=turn<1?360*(turn*turn*(3-2*turn)):0;
      const sway=moving&&!this.hasAttribute('grounded')?Math.sin(t*(s==='resting'?0.75:1.7))*(this.flight>0?.08:s==='resting'?.18:.35):0;
      this.svg.style.transform=`translate(${iX.toFixed(3)}%,${(sway+bob+iY).toFixed(3)}%)`;
      // 2D-safe head turn: small shift + rotation about the neck, features slide a little more (parallax), no squash.
      transform('head',`translate(${f2(hx*3)} ${f2(hy*2.2+Math.min(0,hy)*1.4-Math.sin(Math.PI*Math.min(1,perk))*2.4)}) rotate(${f2(p.tilt+spin+iShake)} 128 150)`);
      transform('left-wing',`rotate(${f2(p.left)} 78 133)`);transform('right-wing',`rotate(${f2(p.right)} 178 133)`);
      const ox=hx*2.4,oy=hy*1.5;
      transform('eyes',`translate(${f2(ox)} ${f2(100+oy)}) scale(1 ${Math.max(0.02,p.eye*(1-blink)).toFixed(3)}) translate(0 -100)`);
      transform('pupils',`translate(${f2(p.gaze)} ${f2(p.gazeY)})`);
      transform('brows',`translate(${f2(hx*3.2)} ${f2(p.brow+hy*1.1)})`);
      transform('lids',`translate(${f2(ox)} ${f2(oy)})`);transform('eye-glow',`translate(${f2(ox)} ${f2(oy)})`);
      transform('mouth',`translate(${f2(hx*4.3)} ${f2(hy*1.9)}) translate(128 131) scale(1 ${(0.7+talking*0.5).toFixed(3)}) translate(-128 -131)`);
      this.faceDisc?.setAttribute('transform',`translate(${f2(hx*2)} ${f2(hy)})`);
      for(const group of [this.eyeRings,this.pupilShapes,this.lidShapes,this.glowShapes])for(const [i,part] of (group||[]).entries()){const cx=i%2?171:85,scale=1-.035*Math.max(0,i%2?-hx:hx);part.setAttribute('transform',`translate(${cx} 100) scale(${scale.toFixed(4)} 1) translate(${-cx} -100)`);}
      this.parts.lids?.setAttribute('opacity',s==='happy'||s==='resting'||blink>0.75?'1':'0');
      transform('beak',`translate(${f2(hx*4.4)} ${f2(113+hy*2)}) scale(1 ${(1-talking*0.28).toFixed(3)}) translate(0 -113)`);
      this.parts.mouth?.setAttribute('opacity',talking>.06?Math.min(.92,.35+talking*1.1).toFixed(2):s==='alert'?'0.8':'0');
      this.parts['eye-glow']?.setAttribute('opacity',['alert','attention'].includes(s)?String(moving?0.35+0.2*(Math.sin(t*1.8)+1):0.5):'0');
    }
    talk(level){const v=Math.max(0,Math.min(1,Number(level)||0));this.talkTarget=v;if(v>0.02&&this.getAttribute('motion')!=='off'&&!this.reduced.matches){const until=performance.now()/1000+0.6;this.activeUntil=Math.max(this.activeUntil,until);if(!this.raf)this.syncAnimation();}}
    idleTick(){clearTimeout(this.idleTimer);if(!this.isConnected)return;const big=(this.getBoundingClientRect().width||0)>150,now=performance.now()/1000,s=this.mood,external=this.getAttribute('motion')==='off'&&now-this.lastDrawAt<.6,canMove=!this.reduced.matches&&(this.getAttribute('motion')!=='off'||external);
      const quiet=!this.hidden&&!document.hidden&&this.onScreen&&canMove&&this.flight<.03&&!['alert','attention','offline'].includes(s)&&now*1000-this.mouse.lastMove>2600&&!this.idle&&now-this.moodSince>3;
      if(quiet){const pool=s==='bored'?['yawn','doze','look','walk','ruffle','yawn']:s==='resting'?['doze','stretch','yawn']:s==='working'?['look','look','walk','stretch','ruffle','peek']:['look','walk','stretch','ruffle','peek','walk','yawn'];this.play(pool[Math.floor(Math.random()*pool.length)]);}
      const base=big?7:13,spread=big?8:12;this.idleTimer=setTimeout(this.idleTick,(base+Math.random()*spread)*1000*(s==='bored'?.7:1));}
    lift(seconds=1.5,height=7){if(this.reduced.matches)return false;const now=performance.now()/1000;this.liftInfo={start:now,dur:Math.max(.6,Math.min(3,Number(seconds)||1.5)),height:Math.max(2,Math.min(12,Number(height)||7))};this.idle=null;if(this.getAttribute('motion')!=='off'){this.activeUntil=Math.max(this.activeUntil,now+this.liftInfo.dur+.3);if(!this.raf)this.syncAnimation();}return true;}
    play(kind){const dur={look:3.2,walk:2.4,stretch:2.2,ruffle:1.1,peek:1.6,yawn:2.0,doze:4.6}[kind];if(!dur||this.reduced.matches)return false;const now=performance.now()/1000,big=(this.getBoundingClientRect().width||0)>150,limit=big?9:6;let to=this.walkX;if(kind==='walk'){const dir=Math.abs(this.walkX)>limit*.45?-Math.sign(this.walkX):(Math.random()<.5?-1:1);to=Math.max(-limit,Math.min(limit,this.walkX+dir*(limit*(.55+Math.random()*.45))));}this.idle={kind,start:now,dur,dir:Math.random()<.5?-1:1,from:this.walkX,to};if(this.getAttribute('motion')!=='off'){this.activeUntil=Math.max(this.activeUntil,now+dur+.4);if(!this.raf)this.syncAnimation();}return true;}
    glitch(){if(this.getAttribute('motion')==='off'||this.reduced.matches)return;this.glitchStart=performance.now()/1000;this.pulse(1.5);}
    wave(){if(this.getAttribute('motion')==='off'||this.reduced.matches)return;this.waveUntil=performance.now()/1000+1.5;this.pulse(1.5);}
    unlockAudio(){if(this.getAttribute('sound')!=='on')return;const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;if(!Audio)return;try{this.audio||=new Audio();this.audio.resume().catch(()=>{});}catch{}}
    chirp(kind){if(this.getAttribute('sound')!=='on'||!this.audio||this.audio.state!=='running'||this.hidden||document.hidden)return;const now=performance.now();if(now-this.lastSound<90000)return;this.lastSound=now;for(let i=0;i<2;i++){const start=this.audio.currentTime+i*0.21,osc=this.audio.createOscillator(),gain=this.audio.createGain();osc.type='sine';osc.frequency.setValueAtTime(kind==='alert'?740:540,start);osc.frequency.exponentialRampToValueAtTime(kind==='alert'?600:400,start+0.16);gain.gain.setValueAtTime(0,start);gain.gain.linearRampToValueAtTime(0.045,start+0.025);gain.gain.exponentialRampToValueAtTime(0.001,start+0.16);osc.connect(gain);gain.connect(this.audio.destination);osc.start(start);osc.stop(start+0.17);}}
    close(){clearTimeout(this.messageTimer);this.bubble.hidden=true;this.button.setAttribute('aria-expanded','false');}
    hide(){this.close();this.hidden=true;this.syncAnimation();this.dispatchEvent(new CustomEvent('vabes-hide',{bubbles:true}));}
    show(){this.hidden=false;this.syncAnimation();this.wave();}
  }
  if(!customElements.get('vabes-owl'))customElements.define('vabes-owl',VabesOwl);
})();
