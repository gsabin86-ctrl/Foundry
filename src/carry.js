import {features,top} from './probing.mjs';
import {walkFrom,walkSaving} from './carry.mjs';
import {beltTime,cycleSecond,ease,interpolate as mix,walkProgress} from './transfer.mjs';

// Input and destination reference the underside of the drawing. The TCP
// is halfway up a plate, or on the narrow end of the turned part.
function robotPose(pass,t,from,to,gripY){
 const {close,release,across,align,arrive,clear,rear}=pass;
 const z=from[2],u=pass.transit(t);
 const carriage=mix(pass.fromDock??pass.fromX-.28,pass.toDock??pass.toX-.28,u);
 const point=(x,y,z,yaw=0)=>({x,y,z,yaw,carriage});
 const carriedX=rear?pass.toX-.446:to[0];
 if(t<close||t>release&&!rear){
   // Move the open gripper above the part, descend, then close. Run
   // this in reverse after a delivery, clear of the door and the probe.
   const source=t<close,end=source?from:to,s=source?t-arrive:clear-t;
   const inward=ease(s,.346,.774),down=ease(s,.774,.979);
   const y=end[1]+gripY;
   return point(mix(carriage,end[0],ease(s,0,.448)),
     mix(1.30,y+.056,inward)-.056*down,mix(z+.83,end[2],inward))
 }
 if(t<across){
   const y=from[1]+gripY,withdraw=ease(t,close+.19,across);
   return point(from[0],mix(y+.056*ease(t,close,close+.19),1.30,withdraw),mix(z,z+.83,withdraw))
 }
 if(t<align)return point(mix(from[0],carriedX,u),1.30,z+.83);
 const y=to[1]+gripY;
 if(!rear){
   const s=release-t,inward=ease(s,.19,.87);
   return point(to[0],mix(y+.056*ease(s,0,.19),1.30,inward),mix(to[2],z+.83,inward))
 }
 // Rotate outside the workstation and round the side of the upright.
 // The last approach through the loading window ends square to the
 // long side of the cart. Retrace this path with the jaws open.
 const s=t<release?t-align:clear-t;
 const turn=ease(s,0,.586),cross=ease(s,.55,1.562),over=ease(s,1.493,2.025);
 const down=ease(s,2.025,2.46),off=ease(s,0,.272);
 const x=mix(mix(carriage,carriedX,t<=release?1:off),to[0],over);
 const lift=1.30+.096*turn-.15*over;
 return point(x,mix(lift,y,down),mix(z+.83,to[2],cross),(to[3]??-Math.PI/2)*turn)
}

// A worker reaches into the stationary nest, steps back with the part
// and walks it down the operator side of the line. The return is empty.
function humanPose(pass,t,from,to,gripY,m){
 const {arrive,close,across,align,release,clear,back,rear}=pass;
 const skip=walkSaving(m,pass),walk=walkFrom(m,pass);
 const start=pass.start+skip,end=pass.end-skip;
 const u=pass.transit(t),z=from[2],x=mix(from[0],to[0],u);
 const pickup=ease(t,close+.226,across),place=ease(t,align,release-.317);
 const taking=ease(t,close,close+.226),setting=ease(t,release-.317,release);
 const turn=rear?ease(t,align,release-.426):0;
 // Step in with the far row of the reject drawer so the wrist stays
 // within the same reach as the nest, even on a low tray.
 const dz=to[2]-z;
 const reach=rear?Math.max(1.18,dz-.595):Math.max(.794+Math.min(0,dz),.47+dz);
 const move=mix(.794,1.157,pickup);
 const face=rear?-Math.PI+Math.atan2(.104,to[2]-z-reach):0;
 const destX=to[0]-(rear?.104:0);
 const grip=mix(z,z+.716,pickup);
 const pos=mix(grip,to[2],place);
 const source=from[1]+gripY+.068*taking;
 const y=mix(mix(source,1.185,pickup),to[1]+gripY+.068*(1-setting),place);
 const touch=ease(t,arrive,close-.156)-ease(t,release+.154,clear);
 const returning=walkProgress(t,clear,back);
 const leaving=ease(t,release+.152,clear);
 let hx=mix(x,destX,place),hz=mix(move,reach,place),angle=face*turn;
 let steps=walk.length+pickup*.364+u*Math.abs(to[0]-from[0])+place*.364;
 let stride=ease(t,close+.226,close+.452)-ease(t,release-.571,release-.317);
 let stepX=1,stepZ=0;
 if(t<arrive&&pass.pickup&&m.seconds>=cycleSecond(m,beltTime)-1e-7){
   const {start,z}=pass.pickup;
   const u=walkProgress(t,start,arrive);
   hx=from[0];hz=mix(z,.794,u);
   steps=u*(z-.794);stepX=0;stepZ=-1;
   stride=ease(t,start,start+.21)-ease(t,arrive-.21,arrive)
 }else if(t<arrive||t>=back){
   const inbound=t<arrive;
   const phase=inbound?walkProgress(t,start,arrive):1-walkProgress(t,back,end);
   const a=walk.point(phase,!inbound);
   const ts=inbound?start:back,te=inbound?arrive:end;
   const turnSeconds=Math.min(.89,(te-ts)*.46);
   stride=ease(t,ts,ts+turnSeconds)-ease(t,te-turnSeconds,te);
   const home=inbound?1-ease(t,start,start+turnSeconds):ease(t,end-turnSeconds,end);
   angle=a.yaw*stride+walk.yaw*home;
   hx=a.x;hz=a.z;stepX=0;stepZ=-1;
   steps=inbound?phase*walk.length:steps+Math.abs(destX-from[0])+(1-phase)*walk.length
 }else if(t>=release){
   angle*=1-leaving;
   hx=mix(destX,from[0],returning);
   hz=mix(reach,.794,leaving);
   stride=ease(t,clear,clear+.19)-ease(t,back-.19,back);
   stepX=-1;
   steps+=returning*Math.abs(destX-from[0])
 }
 // Walk around to the cart holding the part in front of the chest.
 // Lerp the reach instead of the part, which would cut through the body.
 const pivot=rear&&t>=align;
 const reachOut=mix(.441,Math.hypot(.104,to[2]-z-reach),place);
 const tx=pivot?hx-Math.sin(angle)*reachOut:x;
 const tz=pivot?hz+z-Math.cos(angle)*reachOut:pos;
 const yaw=pivot?angle/face*(to[3]??-Math.PI/2):0;
 return {x:tx,y,z:tz,yaw,hx,hz:hz+z,angle,touch,
   walk:steps/1.23,stride,stepX,stepZ}
}

function dressHands(person,pose,time,radius,round,grip){
 const {x,y,z,yaw,hx,hz,angle,touch,walk,stride,stepX,stepZ}=pose;
 const s=Math.sin(angle),c=Math.cos(angle),dx=x-hx,dz=z-hz;
 const fore=s*dx+c*dz,across=c*dx-s*dz,twist=yaw-angle;
 const bend=touch*Math.min(.84,.166+Math.max(0,-fore-.42)*1.376+Math.max(0,1.126-y)*1.29);
 person.root.position.set(hx,0,hz);person.root.rotation.y=angle;
 const hand=side=>{
   if(!touch||round&&side<0)return;
   const span=side*(radius+.021+.028*(1-grip));
   return [mix(side*.248,across+(round?0:span*Math.cos(twist)),touch),
     mix(.768,y+.035*(1-grip),touch),
     mix(-.08,fore-(round?0:span*Math.sin(twist)),touch)]
 };
 const packing=touch?{pinch:round?2*radius+.018*(1-grip):0,tilt:-1.32*(1-touch),twist:twist*touch,elbow:-.76}:null;
 person.pose({left:hand(-1),right:hand(1),packing,bend,look:.216+.318*touch,
   time,walk,stride,stepX,stepZ});
}

export function carryPose(m,pass,t,from,to,o){
 const {round,base}=features(m),gripY=(top-base)*(round?.80:.5);
 const pose=(pass.robot?robotPose:humanPose)(pass,t,from,to,gripY,m);
 const a=pass.at(t);
 const part=t<pass.close?from:t>=pass.release?to:null;
 const yaw=part?(part[3]??(part===to&&pass.rear?-Math.PI/2:0)):pose.yaw;
 if(part)o.position.set(part[0],part[1]-base,part[2]);
 else o.position.set(pose.x,pose.y-gripY-base,pose.z);
 o.rotation.y=yaw;
 o.payload.position.set(0,0,0);
 const approach=round&&pass.robot?ease(t,pass.start,pass.close-.5)-ease(t,pass.release+.5,pass.clear):1;
 const radius=mix(.03,o.gripRadius,approach);
 const motion={...a,carry:true,carriage:pose.carriage,turn:pose.yaw,
   tcp:pose,radius,taking:t<pass.across,returning:t>=pass.align};
 return {motion,object:o,operator:pass.robot?null:
   (person,time)=>dressHands(person,pose,time,radius,round,a.grip)}
}
