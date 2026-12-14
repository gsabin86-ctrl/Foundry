import {toolbox,holderCart,gaugeTable} from './tool-furniture.js';
import {cribModule,receivingBench,receivingHeader} from './crib-models.js';
import {cellSpots,cribSpots,cribBay,receivingCounter} from './tool-layout.mjs';
import {toolPlan,cribName,storageTypes} from './tooling.mjs';
import {tag} from './shop.mjs';

const models={box:toolbox,cart:holderCart,table:gaugeTable};
export const fixtureNames={box:'Toolbox',cart:'Holder cart',table:'Inspection table'};

export function placeTools(p,add,wall){
 const plan=toolPlan(p),vending=p.shop.toolCrib==='vending';
 function place(o,spot,id){
   const {x,z,w,h,d,yaw}=spot;
   o.position.set(x,0,z);o.rotation.y=yaw;add(o);
   wall(x,z,w,d,h,id);
   return {...spot,root:o}
 }
 const cabinets=cribSpots(p).map((spot,i)=>{
   const items=plan.entries.filter(t=>t.unit===i);
   const root=cribModule(vending,i,plan.count,items.length,plan.size,items);
   root.scale.x=spot.w/1.5;
   return {...place(root,spot,'crib:'+i),title:cribName(i)+' · '+storageTypes[p.shop.toolCrib].title,type:'crib',unit:i}
 });
 const sign=receivingHeader();
 sign.position.set(cribBay.left+1.582,0,cabinets[0].z-cribBay.inset+.35);
 add(sign);
 const checkIn={...place(receivingBench(),receivingCounter(p),'crib'),type:'receiving',title:'Receiving · Tool check-in'};
 const machines=new Map();
 p.bays.forEach((m,i)=>{
   const fixtures=cellSpots(p,i).map(spot=>({
     ...place(models[spot.type](m),spot,'tools:'+m.id),title:tag(m)+' · '+fixtureNames[spot.type]
   }));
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
 const counter=spot.type==='receiving',crib=spot.type==='crib',table=spot.type==='table',cart=spot.type==='cart';
 const height=counter?.726:crib?1.063:table?.909:cart?.663:.614;
 const angle=counter?.587:crib?(view.plan.shop.toolCrib==='vending'?.24:.473):table?.996:cart?.605:.56;
 const span=counter?1.85:crib?3.445:table?1.26:cart?1.52:1.59;
 const turn=counter?-.312:crib?.151:table?.156:cart?-.462:.375;
 if(!keepView)view.frameArea(spot.x,height,spot.z,Math.max(crib?2.37:counter?2.16:1.44,span*view.width/view.height),angle,spot.yaw+turn);
 view.toolShot={spot,id,slot:-1,time:0};
 const ui=document.getElementById('toolNav');
 ui.hidden=false;document.getElementById('toolPlace').textContent=spot.title;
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
