import assert from 'node:assert/strict';
import {Box3,Matrix4,Vector3} from 'three';
import './people-floor.mjs'; // Floor labels in a headless scene.
import {initial,unit,insert} from '../src/shop.mjs';
import {emptyFloor} from '../src/shops.mjs';
import {onePerson} from '../src/task-catalog.mjs';
import {cartCapacity,prepareCarts,cartStatus,cartDisplay,onGauge,cartLayout,deckSlot} from '../src/carts.mjs';
import {laneFor} from '../src/conveyor.mjs';
import {cartTrip,cartStop,cartHome} from '../src/cart-path.mjs';
import {cartPickupX,cartBayZ} from '../src/cart-floor.mjs';
import {bayZ} from '../src/handling.mjs';
import {packZ,vendor} from '../src/pack-layout.mjs';
import {gateZ,holdZ} from '../src/floor.mjs';
import {workCart} from '../src/work-cart.js';

const near=(a,b,eps=1e-6)=>assert(Math.abs(a-b)<eps,`${a} != ${b}`);
function stop(pose,expected){
 for(const k of ['x','z','yaw'])near(pose[k],expected[k]);
 near(pose.turn,0);near(pose.stride,0);
 assert(!pose.loaded)
}
function route(p,m,from,to){
 const leg=cartTrip(p,m,from,to);
 stop(leg.at(0),cartStop(p,m,from));
 stop(leg.at(leg.duration),cartStop(p,m,to));
 let a=leg.at(0);
 const tick=1/30;
 for(let t=tick;t<leg.duration;t+=tick){
   const b=leg.at(t);
   near(Math.hypot(b.hx-b.x,b.hz-b.z),1.05);
   assert(Math.hypot(b.hx-a.hx,b.hz-a.hz)<1.19*tick);
   assert(Math.hypot(b.x-a.x,b.z-a.z)<1.13*tick);
   assert(Math.abs(b.yaw-a.yaw)<2*tick);
   assert(b.stride>=0&&b.stride<=1.00001);
   // The swept deck must fit the last bay, even at minimum depth.
   const edge=b.z+.321*Math.abs(Math.sin(b.yaw))+.497*Math.abs(Math.cos(b.yaw));
   assert(edge<p.depth*.1524);
   if(b.z<packZ(p)+4.66)near(b.x,6.99);
   a=b
 }
 return leg
}
function loadCheck(m,cargo,count){
 assert(cargo.visible);
 if(m.tray?.size>1){assert.equal(cargo.children[0].filled,count);return}
 const mat=new Matrix4(),box=new Box3();
 for(const mesh of cargo.children){
   assert.equal(mesh.count,count);
   mesh.geometry.computeBoundingBox();
   for(let i=0;i<count;i++){
     mesh.getMatrixAt(i,mat);
     box.copy(mesh.geometry.boundingBox).applyMatrix4(mat);
     assert(box.min.x>-.304&&box.max.x<.304);
     assert(box.min.z>-.478&&box.max.z<.222);
     assert(box.min.y>-.001)
   }
 }
}
function fixture(kind,job,auto,steps=0){
 const p=emptyFloor(initial()),s=p.shop;
 p.depth=40;s.transport='cart';
 insert(p,{...unit(kind,1,job),auto});
 const m=p.bays[0];
 if(steps){
   m.size='vf6';m.route=Array(steps).fill('wash');
   m.finishing=m.route.map(()=>({staffed:!auto}))
 }
 const w=onePerson(p).workers[0],key='cart:'+m.id;
 Object.assign(w,{at:key,to:null,tasks:[key],all:false});
 prepareCarts(p);
 const n=m.route.length,c=m.cart,qty=cartCapacity(m);
 assert.equal(cartStop(p,m,-1).x,cartPickupX(m,p));
 near(cartStop(p,m,-1).z,bayZ(p,0)+cartBayZ(m));
 near(cartStop(p,m,n).z,packZ(p)+gateZ);
 const outbound=route(p,m,-1,n);
 route(p,m,n,-1);route(p,m,n,n+1);
 const back=route(p,m,n+1,-1);
 const scene={layers:{flow:true}};
 let draw;
 const {root,handler,cargo}=workCart(p,m,0,null,scene,(o,f)=>draw=()=>f(o,c.elapsed),()=>{});
 const palm=i=>root.worldToLocal(handler.children[i].getWorldPosition(new Vector3()));
 function hands(){
   draw();
   assert(handler.visible);assert.equal(handler.userData.workerId,w.id);
   root.updateMatrixWorld(true);handler.updateMatrixWorld(true);
   const [x,z]=cartHome(p,m);near(handler.position.x,x);near(handler.position.z,z);
   for(const i of c.to===-1?[10]:[3,10]){
     const pt=palm(i);
     near(Math.abs(pt.x),.194);near(pt.y,1.014);near(pt.z,.665)
   }
 }
 draw();assert(!cargo.visible);
 Object.assign(c,{from:-1,to:n,qty,elapsed:outbound.pickup-.001});
 draw();assert(!cargo.visible);
 c.elapsed=outbound.launch+1;hands();loadCheck(m,cargo,qty);
 c.qty=1;draw();loadCheck(m,cargo,1);
 scene.layers.flow=false;draw();loadCheck(m,cargo,1);scene.layers.flow=true;
 w.to='qc:0';draw();assert(!handler.visible);w.to=null;
 Object.assign(c,{from:n+1,to:-1,qty:0,elapsed:back.launch+.44});
 hands();assert(!cargo.visible);
 assert(palm(3).y<.86);
 s.shifts=1;s.shiftHours=8;s.minutes=480;draw();assert(!handler.visible);
 m.assembly=true;
 near(cartStop(p,m,n+1).z,packZ(p)+holdZ);
 route(p,m,n,n+1);route(p,m,n+1,-1);
 m.outside=true;
 near(cartStop(p,m,n+1).z,packZ(p)+vendor);
 route(p,m,-1,n+1);route(p,m,n+1,-1)
}
fixture('swiss',1,false);fixture('swiss',0,true);
fixture('turn',0,false);fixture('five',1,true);
fixture('mill',0,false);fixture('mill',2,true,5);

// The second and fourth serials will fail final QC. Neither may leave
// the deck before being measured. Only one part can occupy the gauge.
for(const kind of ['mill','five','turn']){
 const p=emptyFloor(initial());
 p.shop.transport='cart';
 insert(p,{...unit(kind,1),auto:true,route:[],finishing:[],outside:false});
 onePerson(p);prepareCarts(p);
 const m=p.bays[0],c=m.cart,lane=laneFor(p,m,0),layout=cartLayout(m);
 const ids=[1,2,3,4,5],items=ids.map(n=>({n,t:lane.collectAt,h:n===2||n===4}));
 m.done=ids.length;m.conveyor={items};
 const scene={layers:{flow:true}};
 let draw;
 const {cargo}=workCart(p,m,0,null,scene,(o,f)=>draw=()=>f(o,c.elapsed),()=>{});
 function verify(slots,gauge){
   draw();
   const shown=cartDisplay(p,lane,items);
   assert.deepEqual(shown.map(a=>a.n),gauge?[gauge]:[]);
   assert(shown.every(a=>onGauge(m,a)));
   assert.equal(cartStatus(p,m).qty,slots.length);
   assert.equal(cargo.visible,!!slots.length);
   if(!slots.length)return;
   loadCheck(m,cargo,slots.length);
   near(cargo.position.x,0);near(cargo.position.y,.9);
   const matrix=new Matrix4();
   for(const mesh of cargo.children)slots.forEach((j,i)=>{
     mesh.getMatrixAt(i,matrix);
     const [x,z]=deckSlot(layout,j);
     near(matrix.elements[12],x);near(matrix.elements[14],z)
   })
 }
 Object.assign(c,{ids,from:-1,to:0,qty:5,elapsed:cartTrip(p,m,-1,0).duration-.01});
 verify([0,1,2,3,4]);
 Object.assign(c,{from:0,to:0,qty:0,elapsed:0});
 const expected=[[1,2,3,4],[0,2,3,4],[0,3,4],[0,1,4],[0,1]];
 for(const [i,slots] of expected.entries()){
   c.index=i;
   if(i)items[i-1].t=lane.gate+lane.dwell;
   items[i].t=lane.gate;
   verify(slots,ids[i])
 }
 Object.assign(c,{index:0,to:1,ids:[1,3,5],qty:3});
 items.splice(3,1);items.splice(1,1);
 verify([0,1,2]);
 Object.assign(c,{to:0,ids:[1],qty:0});
 items.length=1;
 verify([],1)
}
console.log('Cart motion, hand placement, payload bounds, QC slot ownership and staff visibility passed.');
