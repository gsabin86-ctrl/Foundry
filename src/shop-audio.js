import idle1 from './sounds/idle-1.wav';
import idle2 from './sounds/idle-2.wav';
import light from './sounds/turning-light.wav';
import turning from './sounds/turning.wav';
import heavy from './sounds/turning-heavy.wav';
import exchange from './sounds/mill-tool-change.wav';
import start from './sounds/air-knife-start.wav';
import loop from './sounds/air-knife-loop.wav';
import stop from './sounds/air-knife-stop.wav';
import {mx} from './floor.mjs';
import {magazineBed} from './cabinetry.js';
import {listener,spatial,createMixer,readSounds} from './sound-mix.mjs';
import {soundState} from './sound-state.mjs';

const bank={'idle-1':idle1,'idle-2':idle2,'turning-light':light,turning,'turning-heavy':heavy,
  'mill-tool-change':exchange,'air-knife-start':start,'air-knife-loop':loop,'air-knife-stop':stop};

export function shopAudio(){
 let ctx,mixer,lesson=false,failed=false,level=.45,muted=false;
 const tabs=()=>document.querySelectorAll('[data-sound]');
 const panel=document.getElementById('soundSettings'),slider=document.getElementById('soundLevel');
 const mute=document.getElementById('soundMute'),status=document.getElementById('soundStatus');
 let owner=null,scene,previous=new WeakMap();
 const identities=new Map();
 function identity(m){
   const key=m.kind+'/'+m.id;
   if(!identities.has(key))identities.set(key,{idle:Math.random()<.5?'idle-1':'idle-2',phase:Math.random()});
   return identities.get(key)
 }
 try{
   const p=JSON.parse(localStorage.getItem('foundry-audio'));
   if(p&&Number.isFinite(p.level)&&p.level>=0&&p.level<=1){level=p.level;muted=!!p.muted}
 }catch{}
 function refresh(){
   const off=muted||!level;
   document.body.classList.toggle('soundOff',off);
   slider.value=Math.round(level*100);
   document.getElementById('soundPercent').textContent=slider.value+'%';
   mute.textContent=off?'Unmute':'Mute';
   mute.setAttribute('aria-pressed',String(off));
   status.textContent=failed?'Audio unavailable in this browser.':off?'Shop muted':'Closer machines sound louder.';
   for(const el of tabs()){
     el.title=off?'Shop sound muted (M)':'Shop volume (M to mute)';
     el.setAttribute('aria-label',el.title);el.setAttribute('aria-expanded',el===owner);
   }
   mixer?.level(off||lesson||document.hidden?0:level)
 }
 function silence(){
   previous=new WeakMap();scene=null;mixer?.update([]);mixer?.rotors(null)
 }
 function fail(err){
   failed=true;console.warn('Shop audio unavailable',err);
   ctx?.close().catch(()=>{});mixer=null;refresh()
 }
 function unlock(){
   if(failed)return false;
   try{
     if(!ctx){
       const Context=window.AudioContext||window.webkitAudioContext;
       // The recordings and film encoder share a 48 kHz clock. Some
       // speakers default to 96 kHz, which can prevent AAC from starting.
       try{ctx=new Context({latencyHint:'interactive',sampleRate:48000})}
       catch{ctx=new Context({latencyHint:'interactive'})}
       mixer=createMixer(ctx,readSounds(ctx,bank));refresh()
     }
     if(ctx.state!=='running')ctx.resume().catch(fail);
     return true
   }catch(e){fail(e);return false}
 }
 function save(){
   if(!muted&&level)unlock();else silence();
   refresh();
   try{localStorage.setItem('foundry-audio',JSON.stringify({level,muted}))}catch{}
 }
 function toggle(){
   muted=!!level&&!muted;if(!level)level=.45;
   save()
 }
 function dismiss(){
   if(!owner)return;
   owner.setAttribute('aria-expanded','false');owner=null;panel.hidden=true
 }
 function settings(el){
   const close=owner===el;dismiss();
   if(close)return;
   owner=el;panel.hidden=false;refresh();
   const r=el.getBoundingClientRect();
   panel.style.left=Math.max(6,Math.min(innerWidth-panel.offsetWidth-6,r.right-panel.offsetWidth))+'px';
   panel.style.top=(r.bottom+9)+'px';
   slider.focus({preventScroll:true})
 }
 function activate(e){
   if(e.isTrusted&&!document.hidden&&!muted&&level&&(!ctx||ctx.state!=='running'))unlock()
 }
 // Wait for a user gesture. The listener can also wake a suspended mobile context.
 addEventListener('pointerdown',activate,true);
 addEventListener('click',activate,true);
 addEventListener('keydown',e=>{
   activate(e);
   if(!e.target?.closest||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||document.querySelector('dialog[open]'))return;
   if(e.code==='KeyM'&&!e.target.closest('input:not([type=range]),select,textarea,[contenteditable]')){
     if(!e.repeat)toggle();
     e.preventDefault();e.stopImmediatePropagation();return
   }
   if(owner&&e.key==='Escape'){
     owner.focus();dismiss();e.preventDefault();e.stopImmediatePropagation()
   }else if(panel.contains(e.target)||e.target.closest('[data-sound]')){
     if(e.code==='Space'||e.key.startsWith('Arrow'))e.stopImmediatePropagation()
   }else if(e.code==='KeyH')dismiss()
 },true);
 document.addEventListener('click',e=>{
   const el=e.target.closest('[data-sound]');
   if(el)settings(el);
   else if(!panel.contains(e.target))dismiss()
 });
 document.addEventListener('focusin',e=>{
   if(owner&&!panel.contains(e.target)&&!owner.contains(e.target))dismiss()
 });
 addEventListener('resize',dismiss);
 slider.oninput=()=>{level=+slider.value/100;muted=!level;save()};
 mute.onclick=toggle;
 function sleep(){
   dismiss();mixer?.level(0);mixer?.demo.stop();mixer?.demo.idle(null);silence()
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)sleep();else refresh()});
 addEventListener('pagehide',sleep);addEventListener('pageshow',refresh);
 refresh();

 const airAudio={
   begin(){
     lesson=true;silence();
     if(!unlock())return false;
     refresh();mixer.demo.level(.5);return true
   },
   level:n=>mixer?.demo.level(n),
   idle:m=>mixer?.demo.idle(m?identity(m):null),
   feed:on=>mixer?.demo.feed(on),
   cycle:()=>mixer?.demo.cycle(),
   stop:()=>mixer?.demo.stop(),
   end(){mixer?.demo.stop();mixer?.demo.idle(null);lesson=false;refresh()}
 };
 function frame(view,camera,dt,focus,span){
   if(!mixer||failed||document.hidden||lesson||muted||!level)return;
   try{
     const v=view.study;
     // Scene changes must not carry an old lathe phase or an exchange cue
     // into a new shop, preview, or practice controller.
     const next=v||view.engines;
     if(scene!==next){silence();scene=next;refresh()}
     mixer.rotors(view.fpv?.pose)
     if(v?v.practice?.online||(!v.playing&&!v.practice):!view.speed){
       if(previous){previous=null;mixer.update([])}
       return
     }
     previous??=new WeakMap();
     const ear=listener(camera,focus,span),rows=[];
     for(const engine of v?[v.engine]:view.engines.values()){
       const {m}=engine,z=v?v.z:engine.cut.root.position.z;
       const position=spatial(ear,mx,z);
       if(position.gain<.008){previous.delete(engine);continue}
       const state=soundState(m,{shop:view.plan.shop,study:v,pose:v?.soundPose,dt},previous.get(engine));
       previous.set(engine,state);
       if(!state.powered)continue;
       const nose=m.kind==='turn'||m.kind==='swiss'?spatial(ear,mx+magazineBed(m).x+1.871,z):null;
       rows.push({engine,position,nose,state,...identity(m)})
     }
     mixer.update(rows)
   }catch(err){fail(err)}
 }
 function record(){
   if(muted||!level||lesson||!unlock())return null;
   return mixer?.record()
 }
 return {frame,airAudio,record,toggle}
}
