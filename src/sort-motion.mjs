import {cartonSeat,cartonSize} from './carton-fit.mjs';

// Dock-local metres. The clerk walks the inside aisle, then enters the
// gap nearest the target row. The lift approaches from the other side.
export const padZ=i=>-1.65+1.96*i;
export const sortX=1.086,sortZ=padZ(0)-.98,stopZ=sortZ-.605,palletX=2.86,palletBase=.055;
const pi=Math.PI,half=pi/2,turn=.66,acc=.21,loaded=1.1,empty=1.36;
const clamp=v=>Math.max(0,Math.min(1,v));
function ease(t){t=clamp(t);return t*t*(3-2*t)}
function walk(t,len,speed){
 if(!len)return 0;
 const end=len/speed+acc;
 if(t<=0)return 0;
 if(t>=end)return len;
 if(t<acc)return t*t*speed/(2*acc);
 if(t>end-acc)return len-(end-t)**2*speed/(2*acc);
 return (t-acc/2)*speed
}
// One clock for the ledger, box, hands and footsteps. Retain the empty
// return even when the last carton closes the lot and the pallet leaves.
export function sortRoute({pad,seat,belt}){
 const [dx,,dz]=cartonSeat(null,seat),side=Math.sign(dz);
 const x=palletX+dx,z=padZ(pad)+side*.98,L=x-sortX,D=Math.max(0,z-sortZ);
 const north=D>.01;
 const lift=belt+.69,carry=lift+.65;
 const aisle=carry+(north?2*turn:0);
 const across=aisle+(north?D/loaded+acc:0)+turn;
 const face=across+L/loaded+acc,bend=face+turn,place=bend+1.18;
 const leave=place+.97,back=leave+turn;
 const out=back+L/empty+acc,home=out+turn,end=home+(north?D/empty+acc:0);
 return {x,z,side,D,L,north,lift,carry,aisle,across,face,bend,place,leave,back,out,home,end}
}
export function sortPose(trip){
 const idle={x:sortX,z:sortZ,yaw:0,pose:{look:.18}};
 if(!trip||trip.time<=trip.belt)return idle;
 const {time:t,belt,size,base}=trip;
 const {side,D,L,north,lift,carry,aisle,across,face,bend,place,leave,back,out,home}=sortRoute(trip);
 const dx=walk(t-across,L,loaded),dz=walk(t-aisle,D,loaded);
 const rx=walk(t-back,L,empty),rz=walk(t-home,D,empty);
 const angle=side>0?0:-pi,exit=angle+side*half;
 const heading=north?-pi:0;
 const yaw=heading*ease((t-carry)/(2*turn))+(-half-heading)*ease((t-across+turn)/turn)
   +(angle+half)*ease((t-face)/turn)+(exit-angle)*ease((t-leave)/turn)-half*ease((t-out)/turn);
 const stride=Math.max(...[[dx,L],[dz,D],[rx,L],[rz,D]].map(([d,l])=>clamp(Math.min(d,l-d)/.112)));
 const pose={stride,walk:(dx+dz+rx+rz)/1.23,look:.14};
 const body={x:sortX+dx-rx,z:sortZ+dz-rz,yaw,pose};
 if(t>=leave)return body;
 const reachIn=ease((t-belt)/.65),up=ease((t-lift)/.65),down=ease((t-bend)/1.18),release=ease((t-place)/.97);
 const [,h,width]=cartonSize(size);
 const target=palletBase+base;
 const far=.98-.282,near=sortZ-stopZ;
 const forward=near+(.414-near)*up+(far-.414)*down;
 // Keep the carton clear of the skid edge until its final descent.
 const y=.94+(.103-.46*h)*up+(target-1.043+.46*h)*ease((t-bend-.34)/.84);
 const close=reachIn-release;
 const drop=clamp((.92-target-.46*h)/.6)*down;
 pose.bend=.39*reachIn*(1-up)+(.68*down+.32*drop)*(1-release);
 pose.squat=drop*.39*(1-release);
 pose.look=.18+.36*pose.bend;
 const hand=s=>[s*(.247+(width/2-.232)*close+.054*Math.sin(close*pi)),
   .769+(y+.46*h-.787)*close,-.081-(forward-.081)*close];
 pose.left=hand(-1);pose.right=hand(1);pose.packing={tilt:-1.32*(1-close),elbow:-.63};
 if(t<place)body.carton={x:body.x-Math.sin(yaw)*forward,y,z:body.z-Math.cos(yaw)*forward,yaw:yaw+half};
 return body
}
