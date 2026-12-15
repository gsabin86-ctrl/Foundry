import {mx} from './shop.mjs';
import {ease,interpolate,beltTime,millTime,sites} from './transfer.mjs';
import {isQC,finishStaffed} from './ops.mjs';

// Keep both fingers, the workpiece and the carriage in view
// during handoff. Move closer once the robot leaves the inspection area.
export function processShot(m,sample,j,time){
 const v=sample.times[j],manual=finishStaffed(m,j);
 if(manual){
   const side=sample.times.some((next,k)=>k>j&&next.pass?.robot)?-1:1;
   return [1.283,.633*side,2.295,.302,side<0?Math.PI+.69:.865]
 }
 const target=isQC(m.route[j])?[1.271,0,m.tray?.size>1?.46:.83,.328,.267]:[1.283,0,2.58,.289,.432];
 if(v.pass?.robot==null)return target;
 const stroke=Math.min(time-v.begin,v.stop-time);
 const wide=[1.25,.759,2.465,.463,.877],u=ease(stroke,-.26,.67);
 return wide.map((a,i)=>interpolate(a,target[i],u))
}

// Camera follow uses the same absolute time as the vise, tool and conveyor.
// These are framing targets, not a second set of transforms for the part.
export function track(v,seconds){
 const {m,sample}=v,auto=m.auto,five=m.kind==='five',z=v.z;
 const time=millTime(m,seconds);
 const manual=!auto;
 const stock=[-3.67,auto?1.355:1.21,auto?1.36:.82,auto?2.92:2.28,auto?.37:.27,auto?.83:1.017];
 const aisle=[-2.197,1.315,1.891,auto?3.39:1.977,.253,auto?.721:.833];
 const vise=[-.133,auto?1.371:1.219,five?.979:.884,auto?1.83:1.515,.435,auto?.319:1.049];
 const mill=[-.133,1.224,.024,1.19,five?.463:.424,five?.575:.373];
 const wide=[-.42,1.397,1.118,3.96,.293,.477];
 const carry=[.802,1.389,1.723,auto?3.624:2.64,.331,.456];
 const deposit=[sites(m).belt[0],1.277,.862,auto?2.13:1.995,.446,manual?1.01:.92];
 const shots=[[0,stock],[1.92,stock],[3.35,[-3.52,1.36,1.935,auto?3.43:2.55,.32,.66]],
   [5.06,aisle],[6.8,[-.156,1.412,1.764,auto?3.42:2.4,.307,.634]],[8.1,vise],[9.85,vise],[11.9,wide],[12.99,wide],
   [13.02,mill],[22.81,mill],[22.84,wide],[23.91,wide],[25.49,vise],[26.99,vise],
   [28.14,[-.041,1.41,1.687,auto?3.39:2.4,.34,.629]],[29.27,carry],[30.41,[deposit[0],1.473,1.708,auto?3.37:2.54,.428,.722]],
   [31.45,deposit],[32.9,deposit],[beltTime,[deposit[0],1.244,.14,2.28,.522,.418]]];
 const flow=time-beltTime;
 let state;
 if(flow>=0){
   let last=shots.at(-1)[1],end=0;
   for(const [j,step] of sample.times.entries()){
     const current=[step.x-mx,...processShot(m,sample,j,Math.min(flow,step.stop))];
     if(flow<=step.stop){
       const u=ease(flow,end,step.begin);
       state=current.map((v,i)=>interpolate(last[i],v,u));break
     }
     last=current;end=step.stop
   }
   if(!state&&sample.delivery){
     const pass=sample.delivery,u=pass.transit(flow),rear=pass.rear;
     state=[interpolate(pass.fromX,pass.toX,u)-mx,1.16,rear?1.58*u:.36,2.74,.51,.44]
   }
   if(!state)state=[last[0]+Math.min(outSpan(last[0]),(flow-end)*1.22),1.26,0,2.084,.5,.257]
 }else{
   let i=1;
   while(time>shots[i][0])i++;
   const [t,a]=shots[i-1],[end,b]=shots[i];
   state=a.map((val,k)=>interpolate(val,b[k],ease(time,t,end)))
 }
 const reverse=manual&&time>24.38&&time<27.84;
 if(reverse)state=[-.133,1.302,five?1.022:.927,1.35,.155,Math.PI+.342];
 const cross=manual&&time>7.19&&time<10.67;
 const [x,y,localZ,height,tilt,yaw]=state;
 v.target.set(mx+x,y,z+localZ);
 return {height,tilt,yaw,reverse,cross,inside:time>=13.008&&time<22.825}
}
const outSpan=x=>Math.max(0,7.83-x);
