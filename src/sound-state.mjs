import {machineState,spindleStart} from './machine-state.mjs';
import {turningSpec,pathAt} from './turning-path.mjs';
import {spindle} from './turn-motion.mjs';
import {millProgram} from './mill-path.mjs';
import {millTime,tendAt} from './transfer.mjs';
import {turned} from './workpieces.mjs';

// Use the programmed move boundaries, even when the renderer samples a
// distant lathe less often. No audio state goes into the saved work order.
const lathePrograms=new WeakMap();
function program(m){
 if(!turned(m))return millProgram(m);
 const key=[m.kind,m.size,m.job,m.material,!!m.highPressure].join('/');
 if(lathePrograms.get(m)?.key!==key){
   const q=turningSpec(m);
   // A Swiss moves the stock on approach, axial feeds and OD contours.
   // Radial entry, parting, the Z1 return and pickup moves are excluded.
   // On a fixed headstock the only feed of new stock is between the jaws.
   const feeds=q.swiss?[
     ...q.strokes.flatMap(s=>[s.approach,s.entry,s.cut]),
     ...q.passes.map(p=>p.cut)
   ]:[q.cross];
   lathePrograms.set(m,{key,...q,feeds})
 }
 return lathePrograms.get(m)
}

function turningCut(q,a){
 if(!a.contact)return '';
 if(a.direct)return 'turning';
 if(a.finish||a.back)return 'turning-light';
 const type=q.ops[a.toolIndex].type;
 if(type==='cutoff')return 'turning';
 if(type!=='od'&&type!=='bore')return '';
 // Pick once per roughing pass so a shoulder never toggles the sample.
 const depth=a.axial?a.docMM:q.passes[a.pass].docMM;
 return depth>=1?'turning-heavy':'turning-light'
}

// dt is elapsed shop seconds on the floor, wall seconds in a study.
// Retain the previous result per machine to detect crossings, not just
// poses. A paused seek, a jump to a chapter or opening a machine halfway
// through an exchange must not replay any missed events.
export function soundState(m,{shop,study:v,pose,dt},previous){
 const c=v?.practice?.control;
 const s={powered:true,spindle:false,cut:'',feed:false,change:false,changeOffset:0,halt:true};
 if(!v){
   const signal=machineState(shop,m);
   s.powered=signal.state!=='off';
   s.spindle=signal===spindleStart&&dt>0;
   if(signal.state!=='production')return s
 }else if(v.practice?.online||!(v.machine||v.enclosure||v.robot||c)){
   s.powered=false;
   return s
 }

 // A waterjet has a pump motor but no spindle, bar feed or tool changer.
 if(m.kind==='jet')return s;
 if(c){
   s.spindle=!!pose?.rpm;
   if(c.mode!=='auto'){
     // Practice Z1 decreases as the head advances. Use actual incremental
     // jog motion, or the current MDI block, never turret Z or pickup Z2.
     s.mode=c.mode;s.z1=pose?.axes?.Z1;
     if(m.kind==='swiss'&&dt>0){
       const advanced=previous?.mode===c.mode&&s.z1<previous.z1;
       if(c.mode==='jog')s.feed=advanced;
       else{
         // A short MDI rapid can end between frames. Pulse once if we
         // missed its advance, and never extend an already audible feed.
         const feeding=c.state==='Running'&&c.active.to.Z1<c.active.from.Z1;
         s.feed=feeding||!!pose?.advancedZ1&&!previous?.feed
       }
     }
     return s
   }
 }
 const q=program(m);
 const clock=c?c.elapsed:v?v.phase*v.duration:m.seconds;
 const part=v?v.part||0:m.done;
 const time=turned(m)?(v?clock:clock/m.cycle*q.duration):
   !v||v.robot?tendAt(m,millTime(m,clock)).cut*q.duration:clock;
 Object.assign(s,{clock,time,part,program:q});
 if(!(dt>0)||(c?c.state!=='Running':v&&!v.playing))return s;

 const elapsed=clock-previous?.clock;
 const same=previous?.program===q&&part===previous.part;
 const step=c?dt*2:v?dt*(v.speed??1):dt;
 const played=same&&elapsed>0&&elapsed<=step+1e-6;
 const from=played?previous.time:time;
 if(turned(m)){
   const a=c&&pose?pose:pathAt(q,time/q.duration);
   s.spindle=!!a.rpm||a.detached&&spindle(q.main,time).rpm>0;
   s.cut=turningCut(q,a);
   // A 48 ms approach can fit entirely between two rendered frames.
   // Give it one pulse, without extending a feed already heard on-screen.
   s.feed=q.feeds.some(b=>time>=b.start&&(time<b.end||
     !previous?.feed&&from<b.start&&time-b.end<.15))
 }else{
   s.spindle=q.motors.some(motor=>time>motor.start&&time<motor.stop);
   // At normal speed the holder seats 1.06 s into the recording at
   // 1.82 s on the changer clock. Let the tail play out at accelerated
   // shop speeds. A pause, seek or feed hold still cuts the one-shot.
   s.halt=!played;
   for(const b of [q.first,q.last]){
     const cue=b.start+.76;
     if(from<cue&&time>=cue&&time<b.end){
       s.change=true;s.changeOffset=Math.min(.20,time-cue);
       break
     }
   }
 }
 return s
}
