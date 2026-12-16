import {toolbox,holderCart,gaugeTable} from './tool-furniture.js';
import {cribModule,receivingBench,receivingHeader} from './crib-models.js';
import {cellSpots,cribSpots,cribBay,receivingCounter} from './tool-layout.mjs';
import {toolPlan,cribName,storageTypes} from './tooling.mjs';
import {tag,mx,center} from './shop.mjs';
import {pumpBounds} from './pump-layout.mjs';
import {pickBox} from './picking.js';

const models={box:toolbox,cart:holderCart,table:gaugeTable};
export const fixtureNames={box:'Toolbox',cart:'Holder cart',table:'Inspection table',pump:'High-pressure coolant pump'};

export function placeTools(p,add,wall){
 const plan=toolPlan(p),vending=p.shop.toolCrib==='vending';
 function place(o,spot,id,title){
   const {x,z,w,h,d,yaw}=spot;
   o.position.set(x,0,z);o.rotation.y=yaw;add(o);
   wall(x,z,w,d,h,id,title);
   return {...spot,root:o,title}
 }
 const cabinets=cribSpots(p).map((spot,i)=>{
   const items=plan.entries.filter(t=>t.unit===i);
   const root=cribModule(vending,i,plan.count,items.length,plan.size,items);
   root.scale.x=spot.w/1.5;
   return {...place(root,spot,'crib:'+i,cribName(i)+' · '+storageTypes[p.shop.toolCrib].title),type:'crib',unit:i}
 });
 const sign=receivingHeader();
 sign.position.set(cribBay.left+1.582,0,cabinets[0].z-cribBay.inset+.35);
 pickBox(sign,'intake','Receiving',-.753,2.443,0,1.658,.367,.09);
 pickBox(sign,'crib','Tool crib',.829,2.443,0,1.506,.367,.09);
 add(sign);
 const checkIn={...place(receivingBench(),receivingCounter(p),'crib','Receiving · Tool check-in'),type:'receiving'};
 const machines=new Map();
 p.bays.forEach((m,i)=>{
   const fixtures=cellSpots(p,i).map(spot=>
     place(models[spot.type](m),spot,(spot.type==='table'?'sample:':'tools:')+m.id,tag(m)+' · '+fixtureNames[spot.type])
   );
   // The pump and its Walk barrier are already part of the machine.
   if(m.highPressure){
     const bounds=pumpBounds(m);
     fixtures.push({...bounds,type:'pump',title:tag(m)+' · '+fixtureNames.pump,
       x:mx+bounds.x,z:center(p,i)+bounds.z,yaw:Math.PI,press:!!m.press})
   }
   machines.set(m.id,fixtures)
 });
 return {cabinets,machines,checkIn}
}

// One camera for each physical position. Focus and drawer motion are
// independent of the production clock, including a paused career.
export function showTools(view,id,type='crib',unit=0,keepView=false){
 const {machines,cabinets,checkIn}=view.tooling;
 const list=[...cabinets,...(machines.get(id)||[]),checkIn];
 const spot=list.find(a=>a.type===type&&(type!=='crib'||a.unit===unit))||(keepView?null:list[0]);
 if(!spot)return;
 if(!keepView){
   const [height,angle,span,turn,min]={
     receiving:[.726,.587,1.85,-.312,2.16],
     crib:[1.063,view.plan.shop.toolCrib==='vending'?.24:.473,3.445,.151,2.37],
     table:[.746,.445,2.22,-.337,1.44],
     cart:[.663,.605,1.52,-.462,1.44],
     box:[.614,.56,1.59,.375,1.44],
     pump:[.605,.54,1.96,.38,2.12]
   }[spot.type];
   view.frameArea(spot.x,height,spot.z,Math.max(min,span*view.width/view.height),angle,spot.yaw+turn)
 }
 view.toolShot={spot,id,slot:-1,time:0};
 const ui=document.getElementById('toolNav');
 ui.hidden=false;document.getElementById('toolPlace').textContent=spot.title;
 const details=document.getElementById('toolDetails');
 if(details)details.title=details.querySelector('span').textContent=spot.type==='pump'?'Open machine':'Open inventory';
 for(const [name,step] of [['toolPrev',-1],['toolNext',1]]){
   const button=document.getElementById(name);button.disabled=list.length<2;
   button.onclick=()=>{
     const next=list[(list.indexOf(spot)+step+list.length)%list.length];
     showTools(view,id,next.type,next.unit)
   }
 }
 view.renderer.shadowMap.needsUpdate=true
}
export function closeTools(view){
 const shot=view.toolShot;
 if(!shot)return;
 if(shot.slot>=0)shot.spot.root.userData.issue(1,shot.slot);
 view.toolShot=null;document.getElementById('toolNav').hidden=true
}
export function toolMotion(view,dt){
 const shot=view.toolShot;
 if(!shot)return;
 const {spot,slot}=shot;
 if(view.following||view.walk||Math.hypot(view.target.x-spot.x,view.target.z-spot.z)>1.18){
   closeTools(view);return
 }
 if(slot<0||shot.time>=4)return;
 shot.time=Math.min(4,shot.time+dt);
 spot.root.userData.issue(shot.time/4,slot);
 view.renderer.shadowMap.needsUpdate=true
}
