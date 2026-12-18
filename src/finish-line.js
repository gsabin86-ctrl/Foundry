import {steps} from './ops.mjs';
import {finishSeconds} from './process-route.mjs';
import {finishStaffed,onShift} from './shift.mjs';
import {coversPost,workerFor} from './shift-roster.mjs';
import {person} from './people.js';
import {Parts} from './models.js';
import {finishingStation} from './finishing.js';
import {fixture} from './inspection.js';
import {seat,features} from './probing.mjs';
import {ease,interpolate} from './transfer.mjs';

// The incoming hand or gripper sets a loose piece on this station's
// dedicated nest. Only the process head moves during the cut.
export function finishStage(p,m,j,x,z,b,add,wall,flag,opposite=false){
 const k=m.route[j],staff=finishStaffed(m,j),post='finish:'+m.id+':'+j;
 const side=opposite&&staff?-1:1;
 // A rail crossing a staffed station leaves its loading face on the far side.
 const frame=side<0?new Parts():b;
 const tool=finishingStation(frame,k,side<0?0:x,side<0?0:z,j,staff,add,side<0);
 if(side<0){
   const base=frame.done();add(base);
   for(const o of [base,tool.leaf,tool.head]){
     o.rotation.y=Math.PI;o.position.set(x,0,z)
   }
 }
 const staffer=staff?person(m.id+j+1):null;
 const locator=fixture(m),width=features(m).x;
 locator.position.set(x,seat,z);
 add(locator);
 if(staff){
   staffer.root.visible=false;
   add(staffer.root);
   // Keep Walk clear of the stroke. Only the visible operator is selectable.
   wall(x,z+side*1.197,.625,.554,1.79);
   flag(x,2.59,z+side*.74,steps[k].abbr+' operator',p.shop.personnel?.flex?'personnel':'crew',
     ()=>onShift(p.shop)&&!(p.shop.personnel?.flex?coversPost(p.shop,post):workerFor(p,post)))
 }
 if(side<0)staffer.root.rotation.y=Math.PI;
 const length=finishSeconds(staff);
 return {length,objects:[tool.leaf,tool.head,...(staff?[staffer.root]:[]),locator],
   update(u,part,access=0){
     // Transfer strokes operate the door even while the finisher is
     // elsewhere. The machine cannot advance a staffed operation alone.
     const worker=staff&&workerFor(p,post);
     if(staff&&!worker)u=null;
     const t=u??0,e=(a,b)=>ease(t,a,b);
     const press=staff?e(.26,.38)-e(.72,.8):e(.093,.274)-e(.713,.92);
     const lift=press*(k==='grind'?.0555:k==='deburr'?.087:.031);
     const swing=press*Math.sin((t-.5)*Math.PI*4);
     const offset=k==='grind'?.063*press+width*.8*swing:k==='deburr'?width*.55*swing:0;
     tool.head.position.x=x+side*offset;
     tool.update(access,lift-.19*access,staff?e(.245,.8):e(0,1));
     if(staff){
       const operator=staffer.root;operator.visible=!!worker;
       if(!worker)return {stage:!onShift(p.shop)?'Off shift':coversPost(p.shop,post)?'Awaiting operator':'Operator needed',caption:'Staffed',contact:false,axes:{}};
       staffer.dress(worker);
       const start=e(.06,.156)-e(.2,.279);
       const inspect=e(.31,.422)-e(.72,.88);
       // Touch the cycle button, then look in through the window. Step
       // aside while an incoming or outgoing arm is using the access door.
       const dx=.134*start+.334*access;
       operator.position.set(x+side*dx,0,z+side*(1.172-.083*start-.08*inspect+.16*access));
       const right=start?[.261,.843,-.096].map((a,i)=>interpolate(a,[.459-dx,1.618,-.484][i],start)):undefined;
       staffer.pose({right,bend:.126*start+.19*inspect,walk:dx/.85,
         stride:.48*Math.sin(Math.PI*access),stepX:1,stepZ:0,look:.25+.19*inspect,time:t*length})
     }
     const caption=staff?'Staffed':'Automated';
     const stage=!staff?steps[k].name:t<.2?'Start station':t<.26?'Check setup':
       t<.8?steps[k].name:'Ready to unload';
     return {stage,caption,contact:press>.87,axes:{}}
   }
 }
}
