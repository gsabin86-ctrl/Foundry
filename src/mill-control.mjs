import {millPractice} from './mill-practice.mjs';
import {turnPractice} from './turn-practice.mjs';
import {jetPractice} from './jet-practice.mjs';
import {compileMDI} from './mdi.mjs';

const turn=2*Math.PI;
const rotary=k=>k==='B'||k==='C';

// Practice uses the existing job paths for programmed cuts. Manual positioning
// and MDI share a separate set of registers on a fresh, uncut setup.
export function millControl(m){
 const turning=m.kind==='turn'||m.kind==='swiss';
 const jet=m.kind==='jet';
 const spec=jet?jetPractice(m):turning?turnPractice(m):millPractice(m);
 const {program,axes,limits,origin,home}=spec;
 const {blocks,duration}=program;
 const radians=(rpm,seconds)=>(turning?1:-1)*turn*rpm*seconds/60;
 let elapsed=0,index=0,mode='auto',state='Ready',override=1;
 let pos,spin,rpm,queue=[],remaining=0,error='',errorLine=null;
 const correction=new Map();
 const fail=(message,line=null)=>{error=message;errorLine=line;return false};
 function clear(){
   error='';errorLine=null;
   elapsed=index=remaining=0;state='Ready';queue=[]
 }
 function park(){
   if(state!=='Ready')return false;
   error='';errorLine=null;
   pos={...origin};spin=rpm=0;
   return true
 }
 function reset(){
   clear();rpm=0;correction.clear();
   if(mode!=='mdi'){mode='auto';park()}
   return true
 }
 function setMode(next){
   if(!['auto','jog','mdi'].includes(next))return false;
   if(state!=='Ready'&&!(mode==='mdi'&&state==='Complete'))return false;
   if(next===mode)return true;
   clear();
   if(mode==='auto'||next==='auto')park();
   mode=next;
   return true
 }
 function jog(axis,mm){
   if(mode!=='jog'||state!=='Ready'||!axes.includes(axis)||!Number.isFinite(mm))return false;
   const [lo,hi]=limits[axis],at=pos[axis];
   const to={...pos,[axis]:Math.max(lo,Math.min(hi,at+mm))};
   const reason=spec.validate?.(pos,to);
   if(reason)return fail(reason);
   error='';
   if(to[axis]===at)return false;
   pos=to;
   return true
 }
 function spindle(){
   if(jet||mode!=='jog'||state!=='Ready')return false;
   rpm=rpm?0:1000;
   return true
 }
 function reference(axis){
   if(mode!=='jog'||state!=='Ready'||axis&&!axes.includes(axis))return false;
   const order=axis?[axis]:spec.homeOrder||['Z','B','C','X','Y'].filter(k=>axes.includes(k));
   const steps=[];
   let from=pos;
   for(const k of order.flat()){
     const distance=Math.abs(from[k]-home[k]);
     if(!distance)continue;
     const to={...from,[k]:home[k]},reason=spec.validate?.(from,to);
     if(reason)return fail(reason);
     // The smooth reference motion peaks at 1.5 times its average speed.
     const speed=spec.pathIPM?spec.pathIPM*25.4/60/1.5:rotary(k)?75:200;
     steps.push({stage:'Home '+k,from,to,rpm:0,motion:true,axis:k,
       seconds:Math.max(.25,distance/speed)});
     from=to
   }
   clear();rpm=0;
   if(steps.length){queue=steps;remaining=queue[0].seconds;state='Homing'}
   return true
 }
 function prepare(source){
   try{
     const result=compileMDI(source,{...spec,origin:{...pos},rpm,rapidIPM:program.rapidIPM||program.limits?.rapidIPM});
     error='';errorLine=null;
     return result
   }catch(e){return fail(e.message,e.line)}
 }
 function start(source){
   if(mode==='jog'||state==='Running')return false;
   if(mode==='mdi'&&(state==='Complete'||state==='Ready')){
     const steps=prepare(source);
     if(!steps)return false;
     clear();queue=steps;remaining=steps[0].seconds
   }else if(state==='Complete')return false;
   if(state==='Block stop'){
     index++;
     if(mode==='mdi')remaining=queue[index].seconds
   }
   state='Running';
   return true
 }
 function hold(){
   if(state!=='Running')return false;
   state='Feed hold';
   return true
 }
 const manualRatio=b=>b.rate?Math.min(override,b.seconds/b.minSeconds):1;
 function manual(dt){
   const homing=state==='Homing';
   let advancedZ1=false;
   // Consume the interval across line boundaries, stopping at exactly the
   // programmed endpoint even on a slow frame or a single block stop.
   while((state==='Running'||state==='Homing')&&dt>0){
     const b=queue[index],ratio=manualRatio(b);
     const used=Math.min(dt,remaining/ratio);
     // A short out-and-back move can both start and end between renders.
     if(!homing&&used>0&&b.to.Z1<b.from.Z1)advancedZ1=true;
     rpm=b.rpm;spin+=radians(rpm,used);
     remaining-=used*ratio;dt-=used;elapsed+=used*ratio;
     if(remaining>1e-10){
       const u=1-remaining/b.seconds,f=homing?u*u*(3-2*u):u;
       for(const k of axes)pos[k]=b.from[k]+(b.to[k]-b.from[k])*f;
       break
     }
     pos={...b.to};
     if(index===queue.length-1){
       if(homing)clear();else state='Complete'
     }else if(!homing&&(b.stop||control.single))state='Block stop';
     else remaining=queue[++index].seconds
   }
   spin=(spin+radians(rpm,dt))%turn;
   const pose=spec.manual({...pos},rpm,spin),b=queue[index];
   pose.spin=spin;pose.rpm=rpm;
   if(advancedZ1)pose.advancedZ1=true;
   if(b){
     pose.stage=b.stage;
     if(state==='Running'||state==='Homing'){
       const distance=keys=>Math.hypot(...keys.map(k=>(b.to[k]-b.from[k])/(spec.diameterAxes?.includes(k)?2:1)));
       const mm=distance(axes.filter(k=>!rotary(k)));
       const velocity=manualRatio(b)*60/b.seconds;
       pose.ipm=mm*velocity/25.4;
       if(homing&&jet){
         const u=remaining/b.seconds;
         pose.ipm*=6*u*(1-u)
       }
       pose.rotaryDps=distance(axes.filter(rotary))*velocity/60;
       pose.rapid=!!b.motion
     }
   }
   return pose
 }
 const autoRatio=b=>!b.rate?1:jet?Math.min(override,spec.pathIPM*25.4/b.rate):override;
 function tick(dt=0){
   if(!Number.isFinite(dt)||dt<0)dt=0;
   if(mode!=='auto')return manual(dt);
   // Only programmed feeds use feed override. Correct spindle rotation
   // for the difference between program time and real elapsed time.
   while(state==='Running'&&dt>0){
     const b=blocks[index],ratio=autoRatio(b);
     const seconds=(b.end-elapsed)/ratio,used=Math.min(dt,seconds);
     if(!jet&&b.rate&&ratio!==1){
       const ref=spec.auto(elapsed+used*ratio/2,index);
       const k=turning?0:ref.toolIndex;
       correction.set(k,(correction.get(k)||0)+radians(ref.rpm,used*(1-ratio)))
     }
     dt-=used;
     if(seconds-used>1e-10){elapsed+=used*ratio;break}
     elapsed=b.end;
     if(index===blocks.length-1)state='Complete';
     else if(control.single)state='Block stop';
     else index++
   }
   const b=blocks[index];
   const t=elapsed===b.end&&elapsed<duration?elapsed-1e-10:index&&elapsed===b.start?elapsed+1e-10:elapsed;
   const pose=spec.auto(t,index);
   if(state!=='Running'){
     pose.contact=pose.rapid=false;pose.pressure=null;
     if(jet)pose.jet=false;
     pose.ipm=pose.feedRate=pose.mrr=pose.rotaryDps=0
   }else if(b.rate){
     const ratio=autoRatio(b);
     pose.feedRate*=ratio;pose.ipm*=ratio;
     if(!jet)pose.mrr*=ratio;
     if(turning)pose.ipr*=override
   }
   if(pose.rpm||turning){
     const k=turning?0:pose.toolIndex;
     correction.set(k,(correction.get(k)||0)+radians(pose.rpm,dt));
     pose.spin+=correction.get(k)
   }
   return pose
 }
 const control={
   program,limits,axes,origin,home,diameterAxes:spec.diameterAxes||[],
   single:false,start,hold,reset,setMode,jog,spindle,park,reference,tick,prepare,
   edit(){if(mode!=='auto'&&(state==='Ready'||state==='Complete'))clear()},
   get elapsed(){return elapsed},get index(){return index},
   get mode(){return mode},get state(){return state},
   get error(){return error},get errorLine(){return errorLine},
   get active(){return queue[index]},
   get spindleOn(){return rpm!==0},
   get parked(){return state==='Ready'&&!rpm&&axes.every(a=>pos[a]===origin[a])},
   get override(){return override},
   set override(value){if(Number.isFinite(value))override=Math.min(2,Math.max(.1,value))}
 };
 reset();
 return control
}
