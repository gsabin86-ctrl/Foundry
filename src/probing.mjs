import {drawing} from './workpieces.mjs';
import {millScale} from './mill-path.mjs';
// Local axes use scene coordinates. Positions are sphere centres relative
// to the moving pallet. The body, seat and inspection use the same dimensions.
export const seat=.908,top=.358,ruby=.011,side=.298,land=.223;
export function features(m){
 const job=drawing(m),g=job.geometry;
 if(!job.round){
   return {round:false,job,x:g.width*millScale/2,z:g.height*millScale/2,bore:0,
     scale:millScale,base:top-g.thickness*millScale,measure:g.width,depth:.041,
     datums:g.datums.map(([x,y])=>[x*millScale,-y*millScale])}
 }
 // Keep small turning work legible without changing the dimensional readout.
 const scale=Math.min(.195/g.lengthMM,.273/g.diameterMM);
 const x=g.diameterMM*scale/2,bore=g.boreMM*scale/2,face=g.form[0][1]*g.mm*scale/2;
 const depth=g.lengthMM*scale*(g.form[1][0]+g.form[2][0])*.5;
 const datums=[0,1,2].map(j=>{
   const theta=2*Math.PI*j/3+Math.PI/6,r=(bore+face)*.5;
   return [r*Math.cos(theta),r*Math.sin(theta)]
 });
 return {round:true,job,x,z:x,bore,scale,datums,depth,base:top-g.lengthMM*scale,
   measure:g.form[1][1]*g.mm}
}
// The park position lets the roller transfer move through the bridge.
// Rise before lateral travel across stock, except when centred in a bore.
export const park={x:0,y:.516,z:-.351};
const up=.438;
export function inspectionProgram(m,kind,final=false){
 const {round,x,z,bore,scale,datums,depth,measure,job}=features(m),optical=kind==='optical',seq=[];
 const home=final?{x:park.z,y:park.y,z:0}:park;
 let t=0,at=home,point=0;
 function line(seconds,target,stage,contact=false){
   seq.push({start:t,end:t+seconds,from:at,to:target,stage,point,contact});at=target;t+=seconds
 }
 const travel=(x,z,y=up)=>line(.17+Math.hypot(at.x-x,at.z-z,at.y-y)*.55,{x,y,z},'Position');
 const lift=()=>line(.17,{...at,y:up},'Retract');
 // Contact is approached along the surface normal. Only move laterally
 // over a feature after pulling off along the same normal.
 function touch(pos,dx,dy,dz,label){
   const h=label==='Bore diameter'?Math.min(.018,(bore-ruby)*.82):.018;
   const before={x:pos.x+dx*h,y:pos.y+dy*h,z:pos.z+dz*h};
   line(.17,before,'Approach');
   line(.235,pos,label);
   line(.155,pos,label,true);
   line(.14,before,'Back off')
 }
 if(optical){
   // Optical stations use a non-contact camera and coaxial ring light.
   for(const [i,[a,b]] of [[-1,-1],[1,-1],[1,1],[-1,1]].entries()){
     point=i+1;
     const pos={x:a*x*(round?.55:.8),y:.472,z:b*z*(round?.55:.8)};
     line(i===0?.55:.395,pos,'Index camera');
     line(.29,pos,'Capture image',true)
   }
 }else{
   for(let j=0;j<3;j++){
     point++;
     const [a,b]=datums[j];travel(a,b);
     touch({x:a,y:top+ruby,z:b},0,1,0,'Datum plane');
     lift()
   }
   if(bore){
     travel(0,0);
     line(.295,{x:0,y:top-depth,z:0},'Enter bore')
   }
   for(const [a,b] of [[1,0],[0,1],[-1,0],[0,-1]]){
     point++;
     if(bore){
       const r=bore-ruby;
       touch({x:a*r,y:top-depth,z:b*r},-a,0,-b,'Bore diameter');
       line(.145,{x:0,y:top-depth,z:0},'Centre in bore')
     }else{
       const pos={x:a*((round?measure*scale/2:x)+ruby),y:round?top-depth:top-.04,z:b*((round?measure*scale/2:z)+ruby)};
       travel(pos.x+a*.04,pos.z+b*.04);
       line(.22,{...at,y:pos.y},'Lower past edge');
       touch(pos,a,0,b,round?'Outer diameter':a?'X faces':'Y faces');
       lift()
     }
   }
   if(bore)line(.3,{x:0,y:up,z:0},'Clear bore');
   if(!round){
     // A depth touch on a machined floor, clear of both sidewalls.
     for(const path of job.geometry.paths){
       const [px,py]=path.trace(.126);
       const a=px*scale,b=-py*scale;
       point++;travel(a,b);
       touch({x:a,y:top-path.depth*scale+ruby,z:b},0,1,0,'Check '+path.type+' depth');
       lift()
     }
   }
 }
 line(.54,home,'Park bridge');
 const total=point;
 const feature=i=>{
   if(optical||!i)return '';
   if(i<=3)return 'Top datum · Z 0 mm';
   if(i>7){
     const cut=job.geometry.paths[i-8];
     return 'Nominal '+cut.type+' depth · '+cut.depth+' mm'
   }
   if(round)return bore?'Through bore · Ø'+job.geometry.boreMM+' mm':'Nose · Ø'+Number(measure.toFixed(3))+' mm';
   return i%2?'Y faces · '+job.geometry.height+' mm':'X faces · '+job.geometry.width+' mm'
 };
 return {kind,total,duration:t,seq,at(time){
   const v=seq.find(q=>time<q.end)||seq.at(-1);
   const u=Math.min(1,Math.max(0,(time-v.start)/(v.end-v.start)));
   const f=u*u*(3-2*u);
   const lerp=k=>v.from[k]+(v.to[k]-v.from[k])*f;
   const x=lerp('x'),y=lerp('y'),z=lerp('z');
   const axes={X:x/scale,Y:-z/scale,Z:(y-top)/scale};
   return {x,y,z,axes,feature:feature(v.point),stage:v.stage,point:v.point,total,contact:v.contact}
 }}
}
