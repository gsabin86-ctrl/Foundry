// Machine coordinates are in millimetres. +Y goes away from the operator.
// In the viewer Y is up, so machine +Y is scene -Z. The tool path is
// expressed relative to the stock. Both table slides move against it.
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=t=>{t=clamp(t);return t*t*(3-2*t)};
const blend=(a,b,t)=>a+(b-a)*ease(t);
const rad=Math.PI/180;
export const cutterRadius=15,channelDepth=15;
const r=34,hx=119,hy=65,sx=2*(hx-r),sy=2*(hy-r),bend=r*Math.PI/2;
export const pathLength=2*(sx+sy)+4*bend;
export function trace(progress,offset=0){
 let v=clamp(progress)*pathLength;
 // Straight sections and tangent arcs, measured by distance along centreline.
 for(let side=0;side<4;side++){
   const sign=side<2?1:-1,len=side%2?sy:sx;
   if(v<len)return side%2?[sign*(hx+offset),sign*(v-sy/2)]:[sign*(v-sx/2),-sign*(hy+offset)];
   v-=len;
   if(v<bend||side===3){
     const a=(side-1)*Math.PI/2+v/r;
     return [(side<2?1:-1)*sx/2+(r+offset)*Math.cos(a),
       (side===1||side===2?1:-1)*sy/2+(r+offset)*Math.sin(a)]
   }
   v-=bend
 }
}
export function millPose(phase,five=false){
 const u=clamp(phase),end=five?.65:.795,progress=clamp((u-.18)/(end-.18));
 const [x,y]=trace(progress),entry=ease(u/.105),leave=ease((u-end-.05)/.105);
 const cut=u>=.165&&u<=end+.016;
 const X=x*entry*(1-leave),Y=y*entry*(1-leave);
 const Z=u<.11?blend(225,54,u/.11):u<.165?blend(54,0,(u-.11)/.055):
   u<.18?blend(0,-channelDepth,(u-.165)/.015):u<end?-channelDepth:blend(-channelDepth,225,(u-end)/.106);
 const index=five?ease((u-.77)/.092)-ease((u-.894)/.104):0;
 const B=-24*index,C=90*index;
 const axes=five?{X,Y,Z,B,C}:{X,Y,Z};
 return {axes,table:[-X*.001,0,Y*.001],tip:Z*.001,tilt:-B*rad,rotate:C*rad,
   contact:cut&&Z<=.00001,progress,depth:clamp((u-.165)/.015),
   stage:u<.11?'Position table':u<.165?'Approach stock':u<.18?'Plunge':u<end?'Contour mill':u<end+.106?'Retract spindle':five&&u>.77?(u<.894?'Index trunnion':'Return to datum'):'Return table'}
}
