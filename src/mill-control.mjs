import {millFeatures,millPose,millProgram,millScale} from './mill-path.mjs';

const turn=2*Math.PI;
const radians=(rpm,seconds)=>-turn*rpm*seconds/60;

// A practice cycle owns its clock and stock progress. Nothing here advances
// the shop, edits a work order or writes into the shared compiled program.
export function millControl(m){
 if(m.kind!=='mill')throw new RangeError('Practice requires a vertical mill');
 const program=millProgram(m),{blocks,duration,motors}=program;
 const {width,height,paths}=millFeatures(m),diameter=paths[0].diameter;
 const origin=blocks[0].from;
 // Keep the entire end mill over the blank and above the top surface.
 const x=(width-diameter)/2,y=(height-diameter)/2;
 const limits={X:[-x,x],Y:[-y,y],Z:[2,Math.min(150,program.zHome)]};
 let elapsed=0,index=0,mode='auto',state='Ready',override=1;
 let axes,manualSpin,spindleOn;
 const correction=motors.map(()=>0);
 function park(){
   if(state!=='Ready')return false;
   axes={X:origin.X,Y:origin.Y,Z:origin.Z};
   manualSpin=0;spindleOn=false;
   return true
 }
 function reset(){
   elapsed=index=0;mode='auto';state='Ready';
   correction.fill(0);
   return park()
 }
 function setMode(next){
   if(state!=='Ready'||(next!=='auto'&&next!=='jog'))return false;
   if(mode!==next){park();mode=next}
   return true
 }
 function jog(axis,mm){
   if(mode!=='jog'||!Object.hasOwn(limits,axis)||!Number.isFinite(mm))return false;
   const [lo,hi]=limits[axis],at=axes[axis];
   axes[axis]=Math.min(hi,Math.max(lo,at+mm));
   return axes[axis]!==at
 }
 function spindle(){
   if(mode!=='jog')return false;
   spindleOn=!spindleOn;
   return true
 }
 function start(){
   if(mode!=='auto'||state==='Complete'||state==='Running')return false;
   if(state==='Block stop')index++;
   state='Running';
   return true
 }
 function hold(){
   if(state!=='Running')return false;
   state='Feed hold';
   return true
 }
 function tick(dt=0){
   if(!Number.isFinite(dt)||dt<0)dt=0;
   // Spend actual seconds one block at a time. Only programmed feeds
   // change speed. Rapiding, tool exchange and spindle ramps stay at 1x.
   while(state==='Running'&&dt>0){
     const b=blocks[index],ratio=b.rate?override:1;
     const seconds=(b.end-elapsed)/ratio,used=Math.min(dt,seconds);
     if(b.rate){
       // millPose integrates spindle rotation in program seconds. Preserve
       // real rpm by adding the turns gained or lost to the feed override.
       correction[b.tool]+=radians(motors[b.tool].rpm,used*(1-ratio))
     }
     dt-=used;
     // Avoid an extra frame on a block boundary after rounding many feeds.
     if(seconds-used>1e-10){elapsed+=used*ratio;break}
     elapsed=b.end;
     if(index===blocks.length-1)state='Complete';
     else if(control.single)state='Block stop';
     else index++
   }
   // At a shared endpoint choose the outgoing block on single-block stop,
   // and the incoming one on restart, even across phase roundoff.
   const b=blocks[index],t=elapsed===b.end&&elapsed<duration?elapsed-1e-10:
     index&&elapsed===b.start?elapsed+1e-10:elapsed;
   const pose=millPose(t/duration,m);
   if(state!=='Running'){
     pose.contact=pose.rapid=false;pose.pressure=null;
     pose.ipm=pose.feedRate=pose.mrr=0
   }else if(b.rate){
     pose.feedRate*=override;pose.ipm*=override;pose.mrr*=override
   }
   if(mode==='jog'){
     const {X,Y,Z}=axes;
     pose.axes={X,Y,Z};pose.table=[-X*millScale,0,Y*millScale];pose.tip=Z*millScale;
     pose.stage='Dry jog';pose.rpm=spindleOn?1000:0;
     manualSpin=(manualSpin+radians(pose.rpm,dt))%turn;
     pose.spin=manualSpin
   }else if(pose.rpm){
     // Held axes and a stopped stock sweep can still have a turning tool.
     // dt here is the unspent part of a tick crossing a block stop.
     correction[pose.toolIndex]+=radians(pose.rpm,dt);
     pose.spin+=correction[pose.toolIndex]
   }
   return pose
 }
 const control={
   program,limits,single:false,start,hold,reset,setMode,jog,spindle,park,tick,
   get elapsed(){return elapsed},get index(){return index},
   get mode(){return mode},get state(){return state},
   get spindleOn(){return spindleOn},
   get parked(){return state==='Ready'&&!spindleOn&&Object.keys(axes).every(a=>axes[a]===origin[a])},
   get override(){return override},
   set override(value){if(Number.isFinite(value))override=Math.min(2,Math.max(.1,value))}
 };
 reset();
 return control
}
