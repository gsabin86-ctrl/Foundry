import {tag} from './shop.mjs';
import {airDemoFeeds} from './sound-mix.mjs';

// A separate dialog keeps any partially edited staging request intact.
export function showAirDemo(ctx,m){
 if(!m||document.getElementById('airDemo'))return;
 const {icon,view,airAudio:audio}=ctx,swiss=m.kind==='swiss';
 const dialog=document.createElement('dialog');
 dialog.id='airDemo';dialog.setAttribute('aria-labelledby','airTitle');
 dialog.innerHTML=`<div class="between">
   <div><div class="kicker">${tag(m)} · ${swiss?'Swiss lathe':'Turning center'}</div><h2 id="airTitle">Bar feeder air knife</h2></div>
   <button type="button" id="airClose" aria-label="Close air knife demo">${icon('X')}</button>
  </div>
  <p>At the feeder nose, a thin sheet of compressed air blows oil off the bar just before it enters the spindle.</p>
  <div class="airWindow">
   <div class="between airReadout"><span id="airState" role="status">Stopped · Air off</span><span id="airTime">0.00 s</span></div>
   ${cutaway}
  </div>
  <div class="airButtons">
   <button type="button" id="airFeed" aria-pressed="false" aria-keyshortcuts="Space" aria-describedby="airHint" autofocus>${icon('ChevronsRight')}Hold to feed</button>
   <button type="button" id="airCycle" aria-pressed="false">${icon('CirclePlay')}Test cycle</button>
  </div>
  <p id="airHint">Hold <kbd>Space</kbd> or the feed button to advance. Release to stop.</p>
  <div class="airLevels">
    <button type="button" id="airIdle" aria-pressed="false" title="Play this machine’s idle under the air knife">Machine idle</button>
    <label for="airLevel">Demo volume</label>
    <input type="range" id="airLevel" min="0" max="100" value="50">
    <span id="airLevelText">50%</span>
  </div>
  <h3>When does the air come on?</h3>
  <p>${swiss?'The sliding headstock carries the bar back and forth along Z. Each advance into the machine opens the air valve. A pause or return closes it.':'The valve opens while the feeder pushes the next length of bar into the machine. It closes as soon as the bar stops. Moving the turret along Z leaves the air off.'}</p>`;
 document.body.append(dialog);
 dialog.showModal();
 const speed=view.speed;
 view.speed=0;
 const find=id=>dialog.querySelector('#'+id);
 const feed=find('airFeed'),cycle=find('airCycle'),state=find('airState'),timer=find('airTime');
 const level=find('airLevel'),label=find('airLevelText');
 const grain=dialog.querySelector('.grain'),reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const idle=find('airIdle'),available=audio.begin();
 const withIdle=on=>{
   idle.setAttribute('aria-pressed',String(on));
   if(available)audio.idle(on?m:null)
 };
 idle.disabled=!available;
 idle.onclick=()=>withIdle(idle.getAttribute('aria-pressed')!=='true');
 if(!available){
   level.disabled=true;label.textContent='Unavailable'
 }
 level.oninput=()=>{audio.level(+level.value/100);label.textContent=level.value+'%'};

 let frame,owner=null,clock=null,elapsed=0,offset=0,last=0;
 function paint(on,returning=false){
   const text=on?'Advancing · Air on':returning?'Returning · Air off':'Stopped · Air off';
   if(text!==state.textContent){
     state.textContent=text;
     dialog.classList.toggle('feeding',on);
     feed.setAttribute('aria-pressed',on)
   }
   timer.textContent=elapsed.toFixed(2)+' s';
   const now=performance.now(),dt=Math.min(.08,(now-last)/1000);
   if(!reduce.matches&&(on||returning)){
     offset=(offset+dt*(on?100:-76)+85)%85;
     grain.setAttribute('transform','translate('+offset+' 0)')
   }
   last=now
 }
 function reset(){
   cancelAnimationFrame(frame);
   if(clock){
     clock=null;
     cycle.innerHTML=icon('CirclePlay')+'Test cycle';
     cycle.setAttribute('aria-pressed','false')
   }
   owner=null;paint(false)
 }
 function stop(){
   if(!clock&&owner===null)return;
   if(available)audio.stop();
   reset()
 }
 function tick(){
   const t=clock();
   if(owner!==null){elapsed=t;paint(true)}
   else{
     // Follow the audio clock so the short jog does not depend on frame rate.
     const step=airDemoFeeds.findLast(([start])=>start<=t);
     if(step){
       const [start,end]=step;
       elapsed=Math.min(t,end)-start;
       if(t>=airDemoFeeds.at(-1)[1]+.48){reset();return}
       paint(t<end,swiss&&t>=end&&t<end+.4)
     }
   }
   frame=requestAnimationFrame(tick)
 }
 const wallClock=()=>{const start=performance.now();return ()=>(performance.now()-start)/1000};
 function start(id){
   if(owner!==null)return;
   stop();last=performance.now();owner=id;
   if(available)audio.feed(true);
   clock=wallClock();tick()
 }
 function release(id){
   if(owner!==id)return;
   elapsed=clock();
   if(available)audio.feed(false);
   reset()
 }
 cycle.onclick=()=>{
   if(clock){stop();return}
   elapsed=0;last=performance.now();paint(false);
   clock=(available&&audio.cycle())||wallClock();
   cycle.setAttribute('aria-pressed','true');
   cycle.innerHTML=icon('Square')+'Stop cycle';
   tick()
 };
 feed.onpointerdown=e=>{
   if(!e.isPrimary||e.button!==0)return;
   e.preventDefault();feed.setPointerCapture(e.pointerId);start(e.pointerId)
 };
 feed.onpointerup=feed.onpointercancel=feed.onlostpointercapture=e=>release(e.pointerId);
 feed.oncontextmenu=e=>e.preventDefault();
 // A click from assistive technology has no physical release event.
 feed.onclick=e=>{
   if(!e.detail&&!clock){start('tap');setTimeout(()=>release('tap'),680)}
 };
 const shortcut=e=>e.code==='Space'||(e.target===feed&&e.key==='Enter');
 dialog.onkeydown=e=>{
   e.stopPropagation();
   if(!shortcut(e)||e.altKey||e.ctrlKey||e.metaKey)return;
   e.preventDefault();if(!e.repeat)start(e.code)
 };
 dialog.onkeyup=e=>{
   if(owner===e.code){e.preventDefault();release(e.code)}
 };
 find('airClose').onclick=()=>dialog.close();
 const quiet=()=>{stop();withIdle(false)};
 const hidden=()=>{if(document.hidden)quiet()};
 window.addEventListener('blur',quiet);
 document.addEventListener('visibilitychange',hidden);
 dialog.onclose=()=>{
   window.removeEventListener('blur',quiet);
   document.removeEventListener('visibilitychange',hidden);
   cancelAnimationFrame(frame);owner=null;clock=null;
   audio.end();dialog.remove();
   if(speed){view.clock=null;view.speed=speed}
 }
}

const cutaway=`<svg class="drawing" viewBox="0 0 620 302" aria-label="The air knife blows across the bar as it advances from the feeder into the lathe." role="img">
   <defs>
    <linearGradient id="ak-steel" x2="0" y2="1"><stop stop-color="#667986"/><stop offset=".1" stop-color="#acbbc1"/><stop offset=".24" stop-color="#6a7d87"/><stop offset=".47" stop-color="#495961"/><stop offset=".8" stop-color="#273339"/><stop offset=".97" stop-color="#46535b"/><stop offset="1" stop-color="#849199"/></linearGradient>
    <linearGradient id="ak-body" x2="0" y2="1"><stop stop-color="#53636d"/><stop offset=".2" stop-color="#36434c"/><stop offset=".7" stop-color="#273139"/><stop offset="1" stop-color="#1c252b"/></linearGradient>
    <linearGradient id="ak-rod" x2="0" y2="1"><stop stop-color="#a4b5bd"/><stop offset=".22" stop-color="#e7eeef"/><stop offset=".36" stop-color="#d2dde0"/><stop offset=".56" stop-color="#8899a2"/><stop offset=".84" stop-color="#4f606c"/><stop offset="1" stop-color="#89989d"/></linearGradient>
    <linearGradient id="ak-nozzle"><stop stop-color="#3f525a"/><stop offset=".1" stop-color="#85979e"/><stop offset=".27" stop-color="#50616b"/><stop offset=".9" stop-color="#26343d"/><stop offset="1" stop-color="#63747c"/></linearGradient>
    <linearGradient id="ak-air" x2="0" y2="1"><stop stop-color="#6affff" stop-opacity=".95"/><stop offset="1" stop-color="#64e6ee" stop-opacity=".08"/></linearGradient>
    <linearGradient id="ak-shade"><stop stop-color="#071317" stop-opacity=".7"/><stop offset=".08" stop-color="#071317" stop-opacity="0"/><stop offset=".9" stop-color="#071317" stop-opacity="0"/><stop offset="1" stop-color="#071317" stop-opacity=".7"/></linearGradient>
    <pattern id="ak-brush" width="85" height="30" patternUnits="userSpaceOnUse"><path d="M2 4h41m-29 3h8m11 2h25m-7 11h29M3 17h4m4 5h27M56 25h12" stroke="#fff" stroke-opacity=".36" stroke-width="1"/><path d="M8 2h5m27 4h12M25 13h28M6 27h6m52-15h12" stroke="#193039" stroke-opacity=".37"/></pattern>
    <pattern id="ak-section" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><path d="M0 0v7" stroke="#a4c3d4" stroke-opacity=".48" stroke-width="1.7"/></pattern>
    <g id="ak-bolt"><circle r="6.3" fill="#192329" stroke="#657881"/><circle r="4.5" fill="#73848d"/><path d="M-2.8 0-1.4-2.4H1.4L2.8 0 1.4 2.4H-1.4Z" fill="#1b262d"/></g>
    <g id="ak-flange" stroke="#72858f" stroke-linejoin="round">
     <path d="M-10 116H94L119 139V219L94 242H-10" fill="url(#ak-body)"/>
     <path d="M-10 126H89L108 145V213L89 232H-10" stroke="#24333a" fill="none" stroke-width="2"/>
     <path d="M-10 136H94V222H-10" fill="url(#ak-steel)" stroke="#1d292e"/>
     <path d="M-10 150H96V208H-10" fill="#1c282e"/>
     <rect x="78" y="111" width="26" height="136" rx="4" fill="url(#ak-steel)" stroke="#8698a0"/>
     <rect x="82" y="117" width="17" height="124" rx="2" fill="#28343b" stroke="#3a454a"/>
     <path d="M104 127H150L162 139V219L150 231H104Z" fill="url(#ak-body)"/>
     <path d="M108 132H147L157 142V216L147 226H108Z" fill="url(#ak-section)" stroke="#74858c"/>
     <path d="M104 146H170L185 157V201L170 212H104Z" fill="url(#ak-steel)" stroke="#192329" stroke-width="2"/>
     <path d="M104 157H178L185 162V196L178 201H104Z" fill="#19242a" stroke="#5d6d74"/>
     <path d="M116 152V206M126 152V206M161 152V206" stroke="#1c2b32" stroke-width="3"/>
     <path d="M118 153V205M128 153V205M163 153V205" stroke="#abb9bf" opacity=".6"/>
     <use href="#ak-bolt" x="91" y="130"/><use href="#ak-bolt" x="91" y="228"/>
    </g>
   </defs>
   <path d="M0 179H620" stroke="#9ebfce" stroke-opacity=".38" stroke-dasharray="8 6 2 6"/>
   <path d="M70 179H548" stroke="#091114" stroke-width="42"/>
   <use href="#ak-flange"/>
   <use href="#ak-flange" transform="translate(650 20.5) scale(-.9 .886)"/>
   <g stroke="#172228">
    <rect x="-10" y="165" width="640" height="28" fill="url(#ak-rod)"/>
    <rect class="grain" x="-100" y="165" width="730" height="28" fill="url(#ak-brush)"/>
    <rect x="185" y="165" width="299" height="28" fill="url(#ak-shade)" stroke="none"/>
   </g>
   <path d="M-10 166H185M-10 192H185M484 166H640M484 192H640" stroke="#93a1a8" stroke-width="1.2"/>
   <path d="M-10 166H185V192H-10M484 166H640V192H484Z" fill="#14222a" opacity=".32"/>
   <g fill="none" stroke-linejoin="round">
    <path d="M173 -10V24Q173 44 193 44H246Q264 44 264 62V73" stroke="#0e181f" stroke-width="18"/>
    <path d="M173 -10V24Q173 44 193 44H246Q264 44 264 62V73" stroke="#43525a" stroke-width="14"/>
    <path d="M170 -10V24Q170 47 193 47H246Q261 47 261 62V73" stroke="#768b94" stroke-width="2" opacity=".75"/>
   </g>
   <g stroke="#81949d" stroke-linejoin="round">
    <rect x="253" y="59" width="22" height="17" rx="2" fill="url(#ak-nozzle)"/>
    <path d="M252 66h24v6h-24z" fill="#222f36" stroke="#18242a"/>
    <path d="M249 75H279L284 79V89H244V79Z" fill="url(#ak-nozzle)"/>
    <path d="M254 75V88M274 75V88" fill="none"/>
    <path d="M230 91L235 86H293L298 91V115L282 128H246L230 115Z" fill="url(#ak-body)"/>
    <path d="M231 93H297V111H231Z" fill="#44535c" stroke="#29383e"/>
    <use href="#ak-bolt" x="242" y="102"/><use href="#ak-bolt" x="286" y="102"/>
    <path d="M251 98H277M251 103H277M251 108H277" fill="none" stroke="#1b262d" stroke-width="2"/>
    <path d="M235 116H293L281 126H247Z" fill="url(#ak-nozzle)" stroke="none"/>
    <rect x="245" y="127" width="38" height="6" rx="1" fill="#111c21"/>
   </g>
   <path d="M248 133h32" stroke="#80cfd1" stroke-width="2"/>
   <g class="jet">
    <path d="M248 134H280L285 165H243Z" fill="url(#ak-air)"/>
    <g class="air-lines" stroke="#97fcff" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="10 8" fill="none">
     <path d="M248 135L243 163Q239 165 226 161M254 135L251 163M261 135V163M267 135V163M274 135L277 163M280 135L285 163Q289 165 302 161"/>
    </g>
    <path d="M239 165H289" stroke="#74f5ff" stroke-width="2"/>
   </g>
   <path class="leader" d="M298 97H329L366 60H414M160 140L125 85H59M292 188L267 249H199"/>
   <g fill="#acbdc3"><circle cx="298" cy="97" r="2.5"/><circle cx="160" cy="140" r="2.5"/><circle cx="292" cy="188" r="2.5"/></g>
   <text x="366" y="48">Air knife</text><text x="33" y="73">Feeder nose</text><text x="192" y="272">Bar stock</text>
   <path class="direction" stroke="#869ba4" stroke-width="1.8" d="M359 228H456"/>
   <path class="pointer" fill="#869ba4" d="M452 222L465 228L452 234Z"/>
   <text x="412" y="254" text-anchor="middle">To spindle</text>
  </svg>`;
