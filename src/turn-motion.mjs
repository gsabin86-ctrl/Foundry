// Axis travel is programmed in physical millimetres, including radial X.
// Diameter readouts and the magnification used by the renderer come later.
const inch=25.4;
export function travel(limits,distances,swiss){
 let seconds=0,ramp=0,axis,mm=0;
 for(const [name,value] of Object.entries(distances)){
   const distance=Math.abs(value);
   if(!distance)continue;
   const accel=swiss?6200:4400,limit=limits.axes[name]*inch/60;
   const peak=Math.min(limit,Math.sqrt(accel*distance)),dt=peak/accel;
   const time=distance/peak+dt;
   if(time>seconds){seconds=time;ramp=dt;axis=name;mm=distance}
 }
 return {axis,mm,ramp,seconds}
}
export function position(t,b){
 if(t<b.start)return 0;
 if(t>=b.end)return 1;
 const x=t-b.start;
 if(!b.axis){
   const f=x/b.seconds;
   return f*f*(3-2*f)
 }
 const {seconds,ramp}=b;
 const s=x<ramp?x*x/(2*ramp):seconds-x<ramp?seconds-ramp-(seconds-x)**2/(2*ramp):x-ramp/2;
 return s/(seconds-ramp)
}
export function velocity(t,b){
 const {mm,ramp,seconds,start,end}=b;
 return mm*60/(seconds-ramp)/inch*Math.max(0,Math.min(1,(t-start)/ramp,(end-t)/ramp))
}

// Integrate each linear spindle ramp. On a stop, ease down over the
// remaining fractional turn so the next loop starts at the same angle.
export function spindle(track,t){
 let i=track.length-1;
 while(i>=0&&track[i].start>t)i--;
 if(i<0)return {rpm:0,angle:0};
 const {start,seconds,from,to,angle}=track[i];
 const dt=t-start,ramp=Math.min(dt,seconds);
 const rpm=from+(to-from)*ramp/seconds;
 return {rpm,angle:angle+Math.PI/30*(ramp*(from+rpm)/2+(dt-ramp)*to)}
}
export function shiftSpeed(track,start,to,accel){
 const {rpm:from,angle}=spindle(track,start);
 if(from===to)return start;
 let seconds=Math.abs(to-from)/accel;
 if(!to){
   const turns=angle/(2*Math.PI);
   seconds=(Math.ceil(turns+from*seconds/120)-turns)*120/from
 }
 track.push({start,from,to,seconds,angle});
 return start+seconds
}

// Example revolving guide. At least 9 mm of the 19 mm land must remain
// on full stock, even conservatively ignoring tool-to-guide clearance.
export const landMM=19,returnLimitMM=10;
const radialLimitMM=[1.7,.75,1.85,.5]; // 6061, 303, C360, Ti-6Al-4V
export function turnRanges(q,grade){
 const {swiss,mm,form,lengthMM}=q;
 const deepest=(1-Math.min(...form.map(p=>p[1])))*mm/2;
 const onePass=radialLimitMM[grade];
 if(!swiss||deepest<=onePass)return [[0,1]];
 const ranges=[];
 let left=0;
 while(left<lengthMM){
   const right=Math.min(left+returnLimitMM,lengthMM);
   // Prefer a shoulder on a long shaft. Split a plain land evenly.
   let end=right;
   if(right<lengthMM){
     const feature=form.filter(([u],i)=>i+1<form.length&&form[i+1][1]!==form[i][1]&&
       u*lengthMM>=left+returnLimitMM*.6&&u*lengthMM<=right).at(-1);
     end=feature?feature[0]*lengthMM:left+(lengthMM-left)/Math.ceil((lengthMM-left)/returnLimitMM)
   }
   ranges.push([left/lengthMM,end/lengthMM]);left=end
 }
 return ranges
}
export function profileCuts(q,grade,sample){
 const {form,mm,lengthMM:L,swiss}=q;
 const ranges=turnRanges(q,grade),result=[];
 const allowance=swiss?.12:.22;
 for(const [section,[lo,hi]] of ranges.entries()){
   const shape=[[lo,sample(lo)],...form.filter(([u])=>lo<u&&u<hi),[hi,sample(hi)]];
   const deepest=(1-Math.min(...shape.map(p=>p[1])))*mm/2;
   // The Swiss insert either reaches size directly, or leaves a single
   // finish allowance in this supported section. Only the fixed-head
   // lathe divides the full profile into successive 2.05 mm roughs.
   const rough=swiss?Number(deepest>radialLimitMM[grade]):Math.max(1,Math.ceil((deepest-allowance)/2.05));
   for(let p=1;p<=rough+1;p++){
     const finish=p>rough;
     const path=shape.map(([u,k])=>[u,finish?k:1-(1-Math.min(1,k+allowance*2/mm))*p/rough]);
     const distance=[0];
     for(let j=1;j<path.length;j++){
       const [a,b]=path[j-1],[x,y]=path[j];
       distance.push(distance.at(-1)+Math.hypot((x-a)*L,(y-b)*mm/2))
     }
     result.push({form:path,distance,lo,hi,section,sections:ranges.length,finish,
       direct:rough===0,rough,number:p,previous:p===1?-1:result.length-1})
   }
 }
 return result
}
