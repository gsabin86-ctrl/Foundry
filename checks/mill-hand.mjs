import assert from 'node:assert/strict';
import {Box3,Vector3} from 'three';
import {initial} from '../src/shop.mjs';
import {syncShift} from '../src/shift-roster.mjs';
import {routeLine} from '../src/routes.js';
import {finishDefaults} from '../src/ops.mjs';
import {Parts} from '../src/models.js';
import {features,seat,top} from '../src/probing.mjs';

const noop=()=>{},close=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' differs from '+b);
globalThis.document={documentElement:{dataset:{}},createElement:()=>({getContext:()=>({
 fillRect:noop,fillText:noop,createRadialGradient:()=>({addColorStop:noop})
})})};
function build(kind,auto,postRobot,route,staffed=-1){
 const p=initial(),i=p.bays.findIndex(m=>m.kind===kind),m=p.bays[i];
 Object.assign(m,{auto,postRobot,route,finishing:route.map(finishDefaults)});
 if(staffed>=0)m.finishing[staffed].staffed=true;
 syncShift(p);
 const scene={engines:new Map([[m.id,{run:noop}]]),layers:{flow:true},
   samples:{},sim:[],armPhases:new Map(),delta:0};
 const objects=[];
 routeLine(p,m,i,new Parts(),scene,noop,o=>objects.push(o),noop,noop);
 const sample=scene.samples[m.id],plan=scene.conveyors[0];
 assert.equal(objects.filter(o=>o.name==='Mill post-process rail').length,Number(!!plan.rail));
 return {sample,plan,m}
}
for(const cell of [build('mill',true,false,['deburr']),build('five',true,true,['wash'],0),
  build('five',true,true,[]),build('mill',false,undefined,['optical'])]){
 assert(!cell.sample.work);
 assert(!cell.plan.rail)
}
// Follow the actual jaw transforms, pallet and payload on the floor and
// in a chapter preview. A person can tend a mill feeding an automated line.
for(const {sample,plan,m} of [
 build('mill',true,undefined,['grind','deburr','cmm','optical','coat']),
 build('five',false,true,['blast','grind','wash','cmm'],1)
]){
 const {times,z,rail,state}=plan,{arm}=sample.work,part=features(m);
 const point=o=>o.getWorldPosition(new Vector3());
 const left=arm.root.getObjectByName('Left plate jaw'),right=arm.root.getObjectByName('Right plate jaw');
 const live=t=>{
   state.sent=m.done=1;
   state.items=[{t,n:1,h:false}];
   plan.render()
 };
 const preview=(j,t)=>sample.preview(j,(t+Math.min(times[j].begin,plan.lead))/sample.duration(j));
 let dock=rail.home;
 for(const [j,v] of times.entries()){
   if(!v.handle){
     assert(m.finishing[j].staffed);
     preview(j,v.duration/2);
     const operator=v.finish.objects[2];
     assert(operator.visible&&operator.position.z<z);
     close(point(left).z,z+.83);
     continue
   }
   assert(v.dock>=dock);
   dock=v.dock;
   for(const returning of [false,true]){
     let previous,lifts=0;
     for(let n=1;n<196;n++){
       const t=returning?v.stop-v.begin-n/80:n/80;
       preview(j,t);
       const pallet=v.current.o,payload=pallet.payload;
       const l=point(left),r=point(right),center=payload.localToWorld(new Vector3(0,(top+part.base)/2,0));
       if(previous)assert(previous.distanceTo(l)<.07,'Jaw continuity across the stroke');
       previous=l;
       assert(r.x-l.x>=part.x*2-1e-7);
       if(payload.position.y>1e-6){
         // Full face contact during the lift, carry and seating motions.
         lifts++;close(l.x,center.x-part.x);close(r.x,center.x+part.x);
         for(const p of [l,r]){close(p.z,center.z);close(p.y,center.y)}
       }
       if(v.finish&&l.z-z<.73){
         const [door,head]=v.finish.objects;
         assert(door.position.y>.75&&head.position.y>.13,'Withdraw tool and open before entering');
         if(l.z-z>.32){
           assert(l.x-v.x>-.35&&r.x-v.x<.25,'Clear the upright and controls')
         }
       }
       if(n===110){
         assert(payload.position.z>0&&payload.position.z<.286);
         close(payload.position.y,.076);close(arm.carriage.position.x,v.dock);
         live(v.begin+t);
         close(point(left).distanceTo(l),0);
         close(v.current.o.payload.position.distanceTo(payload.position),0)
       }
     }
     assert(lifts>50)
   }
   // Only the carrier fixture touches the part under the spindle or probe.
   preview(j,v.handle+v.duration/2);
   const o=v.current.o,datum=o.getObjectByName('Process locator');
   close(o.payload.position.length(),0);
   close(o.getObjectByName('Pallet forks').position.z,0);
   close(new Box3().setFromObject(datum).max.y,seat+part.base);
   close(point(left).z,z+.83);
   if(v.finish)close(v.finish.objects[0].position.y,0);
   if(v.program){
     let contact=false;
     for(let t=0;t<v.duration;t+=.08){
       preview(j,v.handle+t);
       if(sample.probe?.contact){contact=true;close(point(left).z,z+.83)}
     }
     assert(contact)
   }
   live(v.stop+.01);
   close(sample.pallets.find(o=>o.visible&&o.serial===1).payload.position.length(),0)
 }
 close(dock,rail.end)
}
console.log('PASS · mill and five-axis process rail, mixed tending, shuttle transfer, jaw contact, door clearance, probing and live release');
