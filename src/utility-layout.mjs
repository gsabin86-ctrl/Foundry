import {pressureKit,pumpDrop} from './pump-layout.mjs';
import {machineSize} from './sizes.mjs';
import {center,ft,pitch,mx,out,tag,stageX} from './shop.mjs';
import {steps} from './ops.mjs';
import {lab} from './climate.mjs';
import {qcActive} from './qc.mjs';
import {pickup,extraKit,barRobot} from './handling.mjs';
import {sawBay,sawLayout} from './drive.mjs';
import {cribSpots} from './tool-layout.mjs';
import {storageTypes,cribName} from './tooling.mjs';
import {robotPacking,packLanes,packRobotAmps} from './shipping.mjs';
import {packingSpot} from './pack-layout.mjs';

export const airX=1.665,airZ=2.322;
// Relative to the panel's centerline and the outside of the north wall.
export const servicePole={x:3.392,z:-6.847};
export const servicePanel=p=>({x:4.697,z:-p.depth*ft/2+.49,w:1.52,d:.39,h:2.16});

// Follow the installed-load budgets in capacity() and report(). Building
// allowances (base1, base3 and other air) are not individual service drops.
// Locations are the fixed connection on each machine, never its moving head.
export function utilityPlan(p){
 const s=p.shop,north=-p.depth*ft/2;
 const plan={three:[],single:[],air:[]};
 function drop(net,name,load,x,y,z,bay=null){
   if(net!=='air'||load>0)plan[net].push({name,load,x,y,z,bay})
 }
 drop('three','Air compressor',s.airAmps,airX+.61,1.958,north+airZ-.53);
 if(s.line.saw){
   const i=sawBay(p);
   if(i>=0){
     const {x,z}=sawLayout(p);
     drop('three','CNC bandsaw',s.line.sawAmps,x-.531,.717,z-.3,i)
   }else{
     // A purchased saw stays in the load budget before it has a rack.
     plan.three.push({name:'CNC bandsaw · reserved',load:s.line.sawAmps,reserved:true})
   }
 }
 if(s.toolCrib==='vending')cribSpots(p).forEach(({x,h,z},i)=>
   drop('single',cribName(i)+' · Tool vending',storageTypes.vending.amps,x+.49,h,z-.194));
 // The back wall of final QC stays in place when its roof cuts away.
 const full=qcActive(p),qcZ=north+pitch/2+2.19-.794;
 drop('three','Final QC · Climate',lab.amps,(full?.647:3.396)+.664,3.036,qcZ);
 if(full){
   drop('single','Final QC · CMM',steps.cmm.amps,out-4.129,3.036,qcZ);
   drop('single','Final QC · Optical',steps.optical.amps,out-2.804,3.036,qcZ)
 }
 packLanes(p).forEach((m,i)=>{
   if(!robotPacking(m))return;
   const {x,z,yaw,overflow}=packingSpot(p,i),sn=Math.sin(yaw),cs=Math.cos(yaw);
   // Rear post on the fixed guard, including reversed and return benches.
   drop('three',tag(m)+' · Packing robot',packRobotAmps,
     x+.891*cs+.913*sn,1.71,z-.891*sn+.913*cs,overflow?'return':null)
 });
 p.bays.forEach((m,i)=>{
   const z=center(p,i),name=tag(m),{w,d,h}=machineSize(m),left=mx-w/2,rear=z-.402*d;
   drop(m.phase===3?'three':'single',name,m.amps,left+.185,h+.026,rear,i);
   drop('air',name,m.flow+(m.auto?m.extra:0),left+.393,h+.026,rear,i);
   const kit=extraKit(m);
   if(kit){
     const point=barRobot(m)?[-5.94,2.62,z-.59]:[mx+w/2+.73,2.14,z+2.30];
     drop('three',name+' · '+kit.name,kit.amps,...point,i);
     drop('air',name+' · '+kit.name,kit.air,point[0]+.08,point[1],point[2],i)
   }
   if(m.highPressure){
     const [dx,y,dz]=pumpDrop(m);
     drop('three',name+' · '+pressureKit.name,pressureKit.amps,mx+dx,y,z+dz,i)
   }
   if(m.press)drop('three',name+' · Briquetter',m.pressAmps,pickup-.997,2.017,z-2.41,i);
   m.route.forEach((key,j)=>{
     const step=steps[key],label=name+' · '+(j+1)+' '+step.name,x=stageX(j,m.route.length,m);
     if(step.qc){
       // Keep the cable on the rear edge of the table, off the bridge rails.
       drop('single',label,step.amps,x+.272,.886,z-.593,i)
     }else{
       drop(step.one?'single':'three',label,step.amps,x-.411,2.141,z-.46,i);
       drop('air',label,m.finish,x+.411,2.141,z-.46,i)
     }
   })
 });
 return plan
}
