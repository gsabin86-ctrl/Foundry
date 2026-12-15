import {steps} from './ops.mjs';
import {finishSeconds} from './process-route.mjs';
import {finishStaffed,onShift} from './shift.mjs';
import {coversPost,workerFor} from './shift-roster.mjs';
import {person} from './people.js';
import {Parts} from './models.js';
import {finishingStation} from './finishing.js';
import {ease,interpolate} from './transfer.mjs';

// Manual handling is by the pallet handles. The same locating fixture
// remains with the part through inspection and all secondary operations.
export function finishStage(p,m,j,x,z,b,add,wall,flag,opposite=false){
 const k=m.route[j],staff=finishStaffed(m,j),post='finish:'+m.id+':'+j;
 const side=opposite&&staff?-1:1;
 // A rail crossing a staffed station leaves its loading face on the far side.
 const frame=side<0?new Parts():b;
 const tool=finishingStation(frame,k,side<0?0:x,side<0?0:z,j,staff,add);
 if(side<0){
   const base=frame.done();add(base);
   for(const o of [base,tool.leaf,tool.head]){
     o.rotation.y=Math.PI;o.position.set(x,0,z)
   }
 }
 const staffer=staff?person(m.id+j+1):null;
 const item=new Parts();
 if(staff){
   staffer.root.visible=false;
   add(staffer.root);
   for(const d of [-1,1]){
     item.box(.211*d,.112,.306,.036,.044,.101,0x293341);
     item.tube(.211*d,.146,.35,.026,.137,0xc6cfd6);
     item.tube(.211*d,.168,.35,.034,.079,0x262e32)
   }
   wall(x,z+side*1.197,.625,.554,1.79,m.id);
   flag(x,2.59,z+side*.74,steps[k].abbr+' operator',p.shop.personnel?.flex?'personnel':'crew',
     ()=>onShift(p.shop)&&!(p.shop.personnel?.flex?coversPost(p.shop,post):workerFor(p,post)))
 }
 const handles=item.done();add(handles);
 if(side<0){handles.rotation.y=Math.PI;staffer.root.rotation.y=Math.PI}
 const length=finishSeconds(staff);
 return {length,objects:[tool.leaf,tool.head,...(staff?[staffer.root,handles]:[])],
   update(u,pallet,access=0){
     // A preview uses the same assigned worker as the live route.
     const worker=staff&&workerFor(p,post);
     if(staff&&!worker)u=null;
     const active=u!=null,t=active?u:0,e=(a,b)=>ease(t,a,b);
     const open=staff?e(0,.082)-e(.282,.354)+e(.643,.73)-e(.932,1):0;
     const press=staff?e(.368,.446)-e(.563,.628):e(.093,.274)-e(.713,.92);
     const distance=staff?.466*(e(.079,.172)-e(.189,.28)+e(.732,.827)-e(.848,.93)):0;
     const lift=press*(k==='grind'?.055:k==='deburr'?.087:.031);
     tool.update(open||access,lift-.19*access,staff?e(.347,.65):e(0,1),!!pallet?.fill);
     handles.visible=staff&&active;
     handles.position.set(x,.908,z+side*distance);
     if(active){
       pallet.position.z=z+side*distance;
       if(k==='grind'||k==='deburr')pallet.position.x=x+.061*press*Math.sin((t-.5)*Math.PI*(staff?10:4))
     }
     if(staff){
       const operator=staffer.root;operator.visible=!!worker;
       if(!worker)return {stage:!onShift(p.shop)?'Off shift':coversPost(p.shop,post)?'Awaiting operator':'Operator needed',caption:'Staffed',contact:false,axes:{}};
       staffer.dress(worker);
       const grasp=e(.045,.087)-e(.28,.31)+e(.698,.735)-e(.93,.964);
       const start=e(.327,.375)-e(.405,.456);
       const reach=.679-distance*.26;
       operator.position.set(x,0,z+side*(1.066+distance*.74+.106*(1-grasp)));
       const hand=side=>{
         const hold=side>0?start:0;
         if(!grasp&&!hold)return;
         const target=grasp?[side*.211,1.076,-reach]:[.382,1.62,-.555];
         return [side*.261,.843,-.096].map((a,i)=>interpolate(a,target[i],grasp||hold))
       };
       staffer.pose({left:hand(-1),right:hand(1),bend:grasp*(.629-distance*.684),walk:distance/.97,
         stride:Math.sin(Math.PI*distance/.466)*.58,stepZ:1,look:.24+.217*grasp,time:t*length})
     }
     const caption=staff?'Staffed':'Automated';
     const stage=!staff?steps[k].name:t<.08?'Open station':t<.185?'Draw pallet forward':t<.31?'Load fixture':
       t<.36?'Close station':t<.652?steps[k].name:t<.733?'Open station':t<.84?'Withdraw pallet':'Release to rollers';
     return {stage,caption,contact:press>.87,axes:{}}
   }
 }
}
