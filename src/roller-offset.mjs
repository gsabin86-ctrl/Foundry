// Full-radius grooving tip for the cable roller. Coordinates are in mm
// from the front of the work, positive towards the chuck.
export const noseRadius=1.5;
const R=noseRadius;

// At a given axial position, roll the circle along the complete pass.
// For each flank the steepest permissible infeed is either tangent to
// the slope or touching an endpoint. The highest constraint wins, even
// if a shallow rough pass bridges two adjacent segments of the drawing.
function contact(edges,z){
 let x=-Infinity,at;
 for(const {a,b,y,slope,shift} of edges){
   if(a>z+R)break;
   if(b<z-R)continue;
   const p=Math.max(a,Math.min(b,z+shift));
   const level=y+(p-a)*slope+Math.sqrt(Math.max(0,R*R-(p-z)**2))-R;
   if(level>x){x=level;at=p}
 }
 return {z,x,at}
}

// Tabulate travel along the compensated path once. Refine the curved
// shoulders and the transitions between their wall and floor tangents.
// The actual centre motion sets feed time. The contact sets the chip
// origin and how far the profile has been turned.
export function rollerPath(q,pass){
 const edges=pass.form.slice(1).map(([u,k],j)=>{
   const [v,h]=pass.form[j],a=v*q.lengthMM,b=u*q.lengthMM,y=h*q.mm/2;
   const slope=(k*q.mm/2-y)/(b-a);
   return {a,b,y,slope,shift:R*slope/Math.hypot(1,slope)}
 });
 const first=contact(edges,-edges[0].shift),last=contact(edges,q.lengthMM-edges.at(-1).shift);
 first.at=0;last.at=q.lengthMM;
 first.d=0;
 const points=[first];
 function section(a,b){
   const mid=contact(edges,(a.z+b.z)/2);
   if(b.z-a.z>.4||Math.abs(mid.x-(a.x+b.x)/2)>.0005){
     section(a,mid);section(mid,b)
   }else{
     b.d=a.d+Math.hypot(b.z-a.z,b.x-a.x);
     points.push(b)
   }
 }
 section(first,last);
 return {points,edges,length:last.d,entry:R+.25+first.z,first,last}
}

export function rollerPosition(path,u){
 const {points,length}=path,d=u*length;
 let lo=0,hi=points.length-1;
 while(lo+1<hi){
   const mid=(lo+hi)>>1;
   if(points[mid].d<d)lo=mid;else hi=mid
 }
 const a=points[lo],b=points[hi],t=(d-a.d)/(b.d-a.d);
 // Contact can jump between flanks while the holder moves continuously.
 // Re-evaluate that contact on the actual drawing between travel samples.
 const z=a.z+(b.z-a.z)*t;
 const at=u===0?a.at:u===1?b.at:contact(path.edges,z).at;
 return {z,x:a.x+(b.x-a.x)*t,at}
}

// Continue the freshly cut surface around the leading half of the
// insert until it meets the previous pass or runs off the stock.
export function leadingArc(q,state,prior,push){
 const r=R*q.scale,z=q.front-state.toolZ,x=state.toolX+r;
 const first=Math.atan2(state.toolZ-state.z,x-state.x);
 const last=Math.asin(Math.min(1,(q.length-z)/r));
 const depth=a=>(z+r*Math.sin(a))/q.length;
 const radius=a=>x-r*Math.cos(a);
 let prev=first;
 for(let j=1;j<=10;j++){
   const angle=first+(last-first)*j/10;
   if(radius(angle)>=prior(depth(angle))){
     let hi=angle;
     for(let i=0;i<10;i++){
       const mid=(prev+hi)/2;
       if(radius(mid)<prior(depth(mid)))prev=mid;else hi=mid
     }
     return depth(prev)
   }
   push(-depth(angle)*q.length,radius(angle));
   prev=angle
 }
 return Math.min(1,depth(last))
}
