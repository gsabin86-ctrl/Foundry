import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {initial} from '../src/shop.mjs';
import {syncShift} from '../src/shift-roster.mjs';
import {routeLine} from '../src/routes.js';
import {finishDefaults} from '../src/ops.mjs';
import {Parts} from '../src/models.js';
import {features,seat} from '../src/probing.mjs';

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
 const railName=kind==='swiss'?'Swiss tray transfer rail':'Mill post-process rail';
 assert.equal(objects.filter(o=>o.name===railName).length,Number(!!plan.rail));
 return {sample,plan,m}
}
for(const cell of [build('mill',true,false,['deburr']),build('five',true,true,['wash'],0),
  build('five',true,true,[]),build('mill',false,undefined,['optical'])]){
 assert(!cell.sample.work);
 assert(!cell.plan.rail)
}
// Follow actual transforms on both the running shop floor and preview.
// A person may tend the machining centre while a robot handles finishing.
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
 const preview=t=>sample.preview(-3,(t+plan.offset)/sample.total);
 let dock=rail.home;
 for(const [j,pass] of [...times.map(v=>v.pass),plan.delivery].entries()){
   const v=times[j];
   assert(pass.robot);
   close(pass.fromDock,dock);
   dock=pass.toDock;
   const o=sample.inspection(-3)[0];
   assert(!o.getObjectByName('Process locator')&&!o.getObjectByName('Pallet forks'));
   let previous,contacts=0;
   for(let t=pass.start+.001;t<pass.end;t+=.02){
     preview(t);
     const l=point(left),r=point(right);
     if(previous)assert(previous.distanceTo(l)<.075,'Jaw continuity across transfer');
     previous=l;
     if(t>=pass.close&&t<=pass.release){
       contacts++;
       const center=o.partCenter(new Vector3());
       close(l.distanceTo(r),2*part.x);
       close(l.clone().lerp(r,.5).distanceTo(center),0);
       close(o.payload.position.length(),0);
       if(contacts===33){
         live(t);
         close(point(left).distanceTo(l),0);
         const piece=sample.pallets.find(o=>o.visible&&o.serial===1);
         close(piece.partCenter(new Vector3()).distanceTo(center),0)
       }
     }
     const station=t<pass.across?times[j-1]:v;
     if(station?.finish&&l.z-z<.71){
       const [door,head]=station.finish.objects;
       assert(door.position.y>.75&&head.position.y>.13,'Withdraw tool and open before entering');
       if(l.z-z>.32)assert(l.x-station.x>-.35&&r.x-station.x<.25,'Clear the upright and controls')
     }
   }
   assert(contacts>75);
   if(!v)continue;
   // A stationary locator supports the loose workpiece until pickup.
   preview(v.begin+v.duration/2);
   assert.equal(v.current.o,o);
   close(o.partCenter(new Vector3(),0,0).distanceTo(new Vector3(v.x,seat+part.base,z)),0);
   close(point(left).z,z+.83);
   close(arm.carriage.position.x,dock);
   if(v.finish){
     close(v.finish.objects[0].position.y,0);
     const locator=v.finish.objects.at(-1);
     assert.equal(locator.name,'Process locator');
     close(point(locator).distanceTo(new Vector3(v.x,seat,z)),0);
     if(m.finishing[j].staffed){
       const operator=v.finish.objects[2];
       assert(operator.visible&&operator.position.z<z)
     }
   }
   if(v.program){
     let contact=false;
     for(let t=0;t<v.duration;t+=.08){
       preview(v.begin+t);
       if(sample.probe?.contact){contact=true;close(point(left).z,z+.83)}
     }
     assert(contact)
   }
 }
 close(dock,rail.end)
}
// A rejected serial is placed once, on the drawer beside the locator.
// Its support moves back under it while the empty jaws withdraw.
for(const kind of ['mill','five','swiss']){
 const {sample,plan,m}=build(kind,true,true,['cmm']);
 const {state,reject:pass,z}=plan,drawer=sample.rejects;
 const slots=m.tray?.size??3;
 for(const count of [0,slots-1,slots]){
   state.sent=m.done=m.held=count+1;
   const item={t:pass.release,h:true,n:count+1};
   if(m.tray){m.tray.picks=[item];m.tray.rejects=count}
   else state.items=[item];
   const [dx,dz]=drawer.pocket(count%slots);
   for(const dt of [.001,.34,.72,pass.end-pass.release-.001]){
     item.t=pass.release+dt;plan.render();
     const o=sample.pallets.find(o=>o.visible&&o.serial===item.n);
     assert(o);
     const position=drawer.position.clone().add(new Vector3(dx,drawer.bed,dz));
     close(o.partCenter(new Vector3(),0,0).distanceTo(position),0);
     close(drawer.filled,count%slots);
     if(dt>.6)assert(drawer.position.z<z-.2)
   }
   if(m.tray){m.tray.picks=[];m.tray.rejects++}
   else state.items=[];
   plan.render();
   assert(!sample.pallets.some(o=>o.visible&&o.serial===item.n));
   close(drawer.position.z,z-1.032);
   close(drawer.filled,1+count%slots)
 }
}
console.log('PASS · mill and five-axis rail, loose parts, jaw contact, door clearance, probing and Swiss and mill reject drawers');
