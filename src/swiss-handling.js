import {Vector3,Matrix4,InstancedMesh} from 'three';
import {finishedTurn} from './turning-metal.js';
import {metals} from './ops.mjs';
import {handLoading} from './handling.mjs';
import {carriageX} from './rail.mjs';
import {swissArm} from './swiss-arm.js';
import {person} from './people.js';
import {workerFor} from './shift-roster.mjs';
import {cartCrew} from './materials.mjs';
import {machineSize} from './sizes.mjs';
import {seat,features} from './probing.mjs';
import {ease,interpolate,walkProgress} from './transfer.mjs';
import {exchangeSeconds,returnSeconds,seatingSeconds,shelfOffset,rollerOffset,pickupSlots,gripStart,gripEnd} from './outfeed.mjs';

// The short pickup rack keeps cutoffs apart while the rail is away.
function pickupRack(x,z,m,b,add,single,manualBin){
 b.at(x,z);
 const cx=single?0:manualBin?-.24:-.235,cy=seat+(single?features(m).base:.12);
 b.fold(cx,cy-.025,-.12,.106,.035,.30,0x374657);
 for(const dz of [manualBin?-.139:-.218,-.022])b.fold(cx,(seat+cy-.042)/2,dz,.064,cy-.042-seat,.064,0x546476);
 b.box(cx,seat+.006,-.12,.104,.012,.298,0x243442);
 b.box(cx+.054,cy-.024,-.12,.004,.009,.28,0xea9c22);
 const part=finishedTurn(m,metals[m.material].metal);
 const pins=new InstancedMesh(part.geometry,part.material,pickupSlots);
 pins.userData.own=true;
 for(let i=0;i<pickupSlots;i++){
   const dz=-i*.048;
   b.tube(cx,cy-.008,dz,.046,.014,0x9fafbb);
   b.tube(cx,cy-.001,dz,.041,.002,0x243442);
   pins.setMatrixAt(i,new Matrix4().makeRotationZ(Math.PI/2).setPosition(x+cx,cy,z+dz))
 }
 // The first frame can have an empty rack. Cache bounds for every
 // occupied slot now so a close camera will still draw later cutoffs.
 pins.computeBoundingSphere();
 add(pins);pins.count=0;return pins
}

// Drive the jaws from the actual pocket pose. Stay clear of the work
// until the door and the inspection bridge have moved out of the way.
const tcp=new Vector3();
function reach(arm,z,tray,inward,closed,down){
 const point=tray.partCenter(tcp,undefined,.80);
 if(!point||!inward){arm.pose(null);return}
 point.x=interpolate(arm.carriage.position.x,point.x,inward);
 point.z=interpolate(z+.83,point.z,inward);
 point.y=interpolate(1.30,interpolate(1.30,point.y,down),inward);
 arm.pose(point,closed,interpolate(.03,tray.gripRadius,inward))
}

// Work is collected on the operator side, clear of the machine control.
// The two grips and the receiving cup are level with the existing belt.
function sideBench(b,x,z,wall,id){
 b.at(x,z);
 b.fold(.006,seat-.023,shelfOffset,.557,.046,.364,0x395067);
 b.box(.006,seat-.004,shelfOffset,.543,.008,.357,0xa0b4c3);
 for(const d of [-1,1]){
   b.fold(.226*d,.445,.741,.049,.876,.049,0x435263);
   b.fold(.226*d,.019,.741,.084,.038,.084,0x1a2938);
   b.box(.226*d,.807,.547,.056,.054,.431,0x435263)
 }
 b.box(0,.259,.741,.455,.042,.043,0x435263);
 wall(x,z+shelfOffset,.56,.37,1.05,id)
}

export function swissOutfeed(plan,p,b,add,wall,engine){
 const {start:x,z,m}=plan;
 const rackOnly=!plan.single&&m.tray.size===1&&!m.tray.loads.some(a=>a.size>1);
 const manualBin=!m.auto&&!plan.single&&!rackOnly;
 const rack=pickupRack(x,z+(manualBin?shelfOffset:0),m,b,add,plan.single,manualBin);
 function queue(flow,preview,front){
   const {picks,buffer}=m.tray;
   // Only the serial under the calipers is absent. Keep all later
   // cutoffs on the rack behind the one drawn in the hand or gripper.
   const waiting=buffer?.reduce((n,a)=>n+Number(!a.sampled),0)??0;
   const taken=plan.single?picks.length>0:front;
   rack.position.z=taken?-.048:0;
   rack.count=flow&&preview==null?waiting+Math.max(0,picks.length-Number(taken)):0
 }
 if(rackOnly)return {rack,pose(o,t,exchange,clock,task,flow=true,preview){queue(flow,preview,false)}};
 if(m.auto){
   const {rail}=plan,arm=swissArm(x,z,add,rail.end,'route:'+m.id);
   wall((rail.home+rail.end)/2,z+1.72,rail.end-rail.home+.76,.62,.39,'route:'+m.id,'Transfer robot rail');
   return {arm,rack,pose(o,t,exchange,clock,task,flow=true,preview){
     queue(flow,preview,!!o&&t!=null);
     if(task){
       const {carriage,tcp,grip,radius,turn}=task.motion;
       arm.move(carriage);arm.pose(tcp,grip,radius,turn);
       return
     }
     const at=preview==null?carriageX(rail,m.tray):rail.position(preview);
     arm.move(at);
     if(o&&t!=null&&t>0){
       reach(arm,z,o,ease(t,.06,.81)-ease(t,1.95,2.4),
         ease(t,.99,gripStart)-ease(t,gripEnd,1.89),ease(t,.81,.99)-ease(t,1.89,1.95))
     }else arm.pose(null)
   }}
 }
 if(!plan.single)sideBench(b,x,z,wall,m.id);
 const operator=person(m.id),root=operator.root;
 const X=x-.765,Z=z+machineSize(m).d/2+.902;
 add(root);if(engine)engine.worker=root;
 wall(X,Z,.471,.413,1.622,m.id);
 return {root,rack,pose(o,t,exchange,clock,task,flow=true,preview){
   queue(flow,preview,!!o&&t!=null);
   const worker=workerFor(p,m.id);
   root.visible=!!worker&&(p.shop.personnel?.flex||!handLoading(m)&&cartCrew(p.shop,m)!=='operator');
   if(!root.visible)return;
   operator.dress(worker);
   const carry=exchange!=null,active=carry||t!=null;
   const phase=carry?exchange:t??0;
   const arrive=carry?1:walkProgress(phase,0,.91);
   const back=carry?walkProgress(phase,2.21,exchangeSeconds):
     walkProgress(phase,seatingSeconds,seatingSeconds+returnSeconds);
   const step=arrive-back;
   // Step beside the shelf before reaching forward. Leave by the aisle.
   const across=carry?ease(phase,.48,1.26):0;
   const push=carry?ease(phase,1.07,1.85)-ease(phase,2.09,2.65):0;
   const walking=Math.sin(Math.PI*step);
   root.position.set(interpolate(X,x-.104+.104*(carry?ease(phase,0,.39):0)+rollerOffset*across,step),0,
     interpolate(Z,z+1.117-.44*push,step)+.078*walking);
   let left,right,packing,bend=.02;
   if(carry){
     const hold=ease(phase,.04,.42)-ease(phase,2.01,2.25);
     const hand=d=>[d*interpolate(.25,.12,hold),interpolate(.887,o.position.y+.060,hold),
       interpolate(-.099,o.position.z-root.position.z,hold)];
     left=hand(-1);right=hand(1);bend=hold*(.34+.23*push)
   }else if(active&&o&&t>.59&&t<2.37){
     const point=o.partCenter(tcp,undefined,.76);
     if(point){
       const u=ease(t,.59,1.02)-ease(t,1.92,2.37);
       const pinch=ease(t,1.02,gripStart)-ease(t,gripEnd,1.92);
       const above=.101*(ease(t,.6,.87)-ease(t,.87,1.02)+ease(t,1.92,2.05)-ease(t,2.05,2.36));
       left=[-.239,.884,-.108];
       right=[interpolate(.238,point.x-root.position.x,u),interpolate(.876,point.y,u)+above,
         interpolate(-.133,point.z-root.position.z,u)];
       packing={pinch:2*o.gripRadius+.016*(1-pinch),tilt:0,elbow:-.65};
       bend=.46*u
     }
   }
   operator.pose({time:clock,walk:(arrive+back)*1.04+across*.77+push*.43,stepX:back?-.96:.96,stepZ:-.43,
     stride:walking*.75+Math.sin(Math.PI*across)*.55+Math.sin(Math.PI*push)*.37,bend,left,right,packing,
     look:.2+.47*step,turn:.36*(1-step)+.13*step})
 }}
}

export function loadPocket(o,qty,size,t){
 o.fill(qty,-1,0,t==null?1:ease(t,gripStart,gripEnd),size)
}
export const binLift=t=>.127*(ease(t,.39,.72)-ease(t,1.74,2.01));
