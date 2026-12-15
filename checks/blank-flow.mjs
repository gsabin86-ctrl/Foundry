import assert from 'node:assert/strict';
import {initial,unit,insert,readPlan,mx} from '../src/shop.mjs';
import {sizes} from '../src/sizes.mjs';
import {emptyFloor} from '../src/shops.mjs';
import {advance,work} from '../src/ops.mjs';
import {orderMaterial,requestStock,freeStock,dispatch,shuttleSeconds} from '../src/materials.mjs';
import {stockPath,sawStation,millDock,sawBay,sawHead,sawX,rackZ} from '../src/drive.mjs';
import {gap,bayZ,doorZ,home,pickupRate} from '../src/handling.mjs';
import {blankFlow,sawDemand} from '../src/saw.mjs';
import {blankPallet,blankSeat} from '../src/blank-pallet.js';
import {sawPlacement} from '../src/saw-rack.js';
import {placeMillStock} from '../src/mill-dock.js';
import {pickTime,tendAt} from '../src/transfer.mjs';
import {drawing,lengthYield} from '../src/workpieces.mjs';
import {Box3,Matrix4,Vector3} from 'three';

const copy=p=>readPlan(JSON.parse(JSON.stringify(p)));
const close=(a,b)=>assert(Math.abs(a-b)<1e-7,a+' != '+b);
function shop(...kinds){
 const p=emptyFloor(initial());
 p.shop.line.saw=true;
 for(const kind of kinds)assert(insert(p,unit(kind,p.next)));
 return copy(p)
}

// The reserved pickup is still on the floor. A queued request is a
// claim on the stack, never another physical copy of the material.
function balance(p){
 let cuts=0;
 for(const m of p.bays){
   const a=m.stock,f=blankFlow(p,m);
   assert.equal(f.stack+f.pickup,f.ready);
   assert.equal(f.available,freeStock(p,m));
   assert.equal(f.available+f.queued,f.stack);
   for(const n of Object.values(f))assert(Number.isInteger(n)&&n>=0);
   assert(f.dock<=12&&f.forks<=12&&f.local<=12);
   assert(!(f.dock&&(f.forks||f.pickup)));
   if(a.transfer>0)assert(f.dock>0&&!f.local);
   const pieces=f.stack+f.pickup+f.forks+f.dock+f.local+a.used;
   assert.equal(a.received,pieces+a.remnant+a.square*lengthYield(m),work(p.shop,m));
   if(a.method==='saw')cuts+=pieces
 }
 assert.equal(p.shop.line.cutCount,cuts)
}
function step(p,minutes){
 assert(minutes>0);
 advance(p,minutes);
 balance(p)
}
function trip(p,m,qty){
 dispatch(p);
 const h=p.shop.line.haul;
 assert.equal(h.id,m.id);
 assert.equal(h.qty,qty);
 assert.equal(h.source,m.stock.method==='saw'?'cut':'bought');
 balance(p);
 const path=stockPath(p,h);
 // Match the actual pallet centre to both stops, including the offset
 // from the carriage. The lift faces west to pick and east to unload.
 const pickup=sawStation(p,m);
 for(const [at,x,y,z] of [[path.pick,pickup.x,pickup.pick,pickup.z],
    [path.drop,millDock.x,millDock.y,bayZ(p,p.bays.indexOf(m))+millDock.z]]){
   const pose=path.at(at);
   close(pose.x+gap*Math.cos(pose.a),x);
   close(pose.z+gap*Math.sin(pose.a),z);
   close(pose.l,y)
 }
 return path
}

{
 const p=shop('mill','five'),[a,b]=p.bays;
 b.batch=7;
 assert.notEqual(a.material,b.material);
 assert.notEqual(work(p.shop,a),work(p.shop,b));
 a.target=9;b.target=11;
 for(const m of p.bays)orderMaterial(p,m,1,'saw');
 step(p,90);
 assert.equal(a.stock.cut,9);assert.equal(b.stock.cut,11);
 assert.notEqual(sawStation(p,a).tier,sawStation(p,b).tier);
 const untouched=structuredClone(b.stock);
 requestStock(p,a,5);
 const path=trip(p,a,5);
 step(p,path.pick-.001);
 assert.deepEqual(blankFlow(p,a),{ready:9,stack:4,pickup:5,forks:0,dock:0,local:0,queued:0,available:4});
 assert.throws(()=>requestStock(p,a,5));
 step(p,.002);
 assert.deepEqual(blankFlow(p,a),{ready:4,stack:4,pickup:0,forks:5,dock:0,local:0,queued:0,available:4});
 assert.equal(sawDemand(p,a).blanks,0);
 const onForks=copy(p);
 for(const q of [p,onForks]){
   const [m,n]=q.bays;
   step(q,path.drop-q.shop.line.haul.time+.001);
   assert.equal(m.stock.staged,5);
   assert.equal(m.stock.local,0);
   assert.equal(blankFlow(q,m).forks,0);
   step(q,path.duration-q.shop.line.haul.time);
   assert.equal(m.stock.transfer,0);
   step(q,shuttleSeconds/120);
   assert(Math.abs(m.stock.transfer-.5)<1e-7);
   assert.equal(m.stock.staged,5);
   assert.deepEqual(n.stock,untouched)
 }
 assert.deepEqual(a.stock,onForks.bays[0].stock);
 const shuttle=copy(p);
 assert.equal(shuttle.bays[0].stock.transfer,a.stock.transfer);
 for(const q of [p,shuttle]){
   step(q,shuttleSeconds/120);
   assert.equal(q.bays[0].stock.local,5);
   assert.equal(q.bays[0].stock.staged,0);
   assert.equal(q.bays[0].stock.transfer,0)
 }
 requestStock(p,b,11);
 const next=trip(p,b,11);
 step(p,next.pick+.001);
 assert.equal(b.stock.cut,0);
 assert.equal(blankFlow(p,b).forks,11);
 assert.equal(blankFlow(p,a).forks,0);
 assert.equal(a.stock.cut,4);
 step(p,100);
 assert.equal(b.done,11);assert.equal(a.done,5);
 delete a.stock.transfer;
 assert.equal(copy(p).bays[0].stock.transfer,0)
}

{
 const p=shop('mill'),[m]=p.bays,a=m.stock,l=p.shop.line;
 m.target=132;
 orderMaterial(p,m,7,'saw');
 step(p,120);
 assert.equal(a.cut,120);assert.equal(l.sawId,0);
 assert.equal(a.remnant,13);
 requestStock(p,m,31);
 const first=trip(p,m,12);
 assert.equal(a.want,19);
 step(p,first.pick-.001);
 assert.equal(a.cut,120);assert.equal(l.cutCount,120);
 step(p,.002);
 assert.equal(a.cut,108);assert.equal(l.sawId,m.id);
 step(p,first.duration-l.haul.time+shuttleSeconds/60);
 assert.equal(a.local,12);
 const second=trip(p,m,12);
 step(p,second.duration+.01);
 assert(a.local>0);assert.equal(a.staged,12);assert.equal(a.want,7);
 assert.equal(a.transfer,0);assert.equal(l.haul,null);
 const invalid=structuredClone(p);
 invalid.bays[0].stock.transfer=.5;
 assert.throws(()=>copy(invalid));
 // The last piece on the working tray must finish before the reserve
 // can move. A third load cannot be dispatched into the occupied dock.
 step(p,(m.cycle*a.local-m.seconds)/60-.001);
 assert.equal(a.local,1);assert.equal(a.staged,12);assert.equal(a.transfer,0);
 assert.equal(l.haul,null);
 step(p,.001+shuttleSeconds/60);
 assert.equal(a.local,12);assert.equal(a.staged,0);
 const last=trip(p,m,7);
 step(p,last.duration+.01);
 assert.equal(a.staged,7);
 step(p,120);
 assert.equal(m.done,31);assert.equal(l.cutCount,132);assert.equal(a.cut,101);
 assert.equal(a.remnant,1);assert.equal(a.staged+a.local+a.want,0)
}

// A short aisle used to make the lift enter backwards and drive through
// the load on its way out. Test both shelf pairs and purchased blanks.
{
 const p=shop('mill','mill','five','five');
 for(const source of ['cut','bought']){
   for(const m of p.bays)m.stock.method=source==='cut'?'saw':'buy';
   for(let width=80;width<=200;width++)for(const [i,m] of p.bays.entries())for(const side of [false,true]){
     p.width=width;
     const path=stockPath(p,{source,id:m.id,side}),pick=path.at(path.pick),drop=path.at(path.drop),end=path.at(path.duration);
     close(pick.a,Math.PI);close(drop.a,0);
     if(source==='cut'){
       const shelf=sawStation(p,m);
       close(pick.x-gap,shelf.x);close(pick.z,shelf.z);close(pick.l,shelf.pick);
       const raised=path.at(path.pick+pickupRate).l,lowerTier=sawStation(p,p.bays[shelf.shelf]);
       assert(raised>pick.l&&raised+.135+drawing(m).geometry.thickness*.001<lowerTier.y-.123)
     }
     close(drop.x+gap,millDock.x);close(drop.z,bayZ(p,i)+millDock.z);close(drop.l,millDock.y);
     close(end.x,home);close(end.z,doorZ(p));close(end.a,0);
     // A straight withdrawal must clear the 1.90 m tines plus half the skid.
     for(const [start,label,dir] of [[path.pick,'Backing out',1],[path.drop,'Withdrawing forks',-1]]){
       const stop=path.at(start);
       let clearance=0;
       for(let t=start;t<path.duration;t+=.1*pickupRate){
         const pose=path.at(t);
         if(pose.label===label)clearance=dir*(pose.x-stop.x);
         else if(clearance)break
       }
       assert(clearance>=1.90+.48-gap,`${width} ft · ${label} · ${clearance} m`)
     }
     if(width>90&&width!==120&&width!==200)continue;
     let sideways=false;
     for(let t=0;t<path.duration;t+=.1*pickupRate){
       const a=path.at(t),b=path.at(t+1e-5*pickupRate);
       if(a.label!==b.label)continue;
       const dx=b.x-a.x,dz=b.z-a.z,angle=(a.a+b.a+a.wheel+b.wheel)/2;
       close(dx*Math.sin(angle)-dz*Math.cos(angle),0);
       const forward=dx*Math.cos(angle)+dz*Math.sin(angle);
       if(['Entering pickup','Approaching empty dock'].includes(a.label))assert(forward>=0);
       if(['Backing out','Withdrawing forks','Returning empty'].includes(a.label))assert(forward<=0);
       if(a.wheel&&Math.abs(forward)>1e-8){close(a.wheel,Math.PI/2);sideways=true}
     }
     assert.equal(sideways,side)
   }
 }
}

// Check draw calls too. The pick removes exactly one piece and leaves
// each remaining blank in its own pocket at its original dimensions.
{
 const p=shop('mill','five'),pallet=blankPallet();
 const parts=pallet.getObjectByName('Machined blanks'),matrix=new Matrix4(),scale=new Vector3();
 for(const m of p.bays){
   const {width,height,thickness}=drawing(m).geometry;
   for(const n of [0,1,5,12,19,37,95,120]){
     pallet.update(m,n);
     assert.equal(parts.count,n)
   }
   pallet.update(m,12,{picked:true});
   assert.equal(parts.count,11);
   for(let i=0;i<parts.count;i++){
     parts.getMatrixAt(i,matrix);scale.setFromMatrixScale(matrix);
     close(scale.x,width/1000);close(scale.y,thickness/1000);close(scale.z,height/1000)
   }
 }
}
// A short job must not reserve a full pallet from an oversized order.
{
 const p=shop('mill'),[m]=p.bays;
 m.target=5;orderMaterial(p,m,25,'buy');advance(p,30);
 m.stock.autoStage=true;dispatch(p);
 assert.equal(p.shop.line.haul.qty,5);
 advance(p,120);
 assert.equal(m.stock.bought,0);assert.equal(m.stock.used,5);
 assert.equal(p.shop.warehouse.reduce((n,r)=>n+r.qty,0),20);
 assert.equal(m.stock.staged+m.stock.local,0)
}

// A completed takeoff must land in the next empty pocket on the right
// lot, whether the first bay has transverse or inline outfeed.
for(const p of [shop('mill','five'),initial()]){
 const i=sawBay(p),x=sawX(p),z=rackZ(p,i)+sawHead(i);
 for(const m of p.bays.slice(i,i+2)){
   const rack=sawStation(p,m);
   for(const n of [0,1,11,12,19,119]){
     m.stock.cut=n;
     const [dx,dy,dz]=blankSeat(m,n);
     const end=sawPlacement(p,m,1,x,z);
     close(end.x,rack.x-dx);close(end.y,rack.y+dy);close(end.z,rack.z-dz)
   }
 }
}

// Follow every blank into the hands or robot jaws. A staffed
// mill has a docked cart beside the door, a robot picks at the lift.
{
 const p=shop('mill','five');
 for(const [i,m] of p.bays.entries())for(const spec of sizes[m.kind])for(const auto of [false,true]){
   Object.assign(m,{size:spec.id,auto});
   const scene={trays:new Map()};
   placeMillStock(p,m,i,scene,()=>{});
   const tray=scene.trays.get(m.id);
   const incoming=tray.getObjectByName('Receiving pallet');
   const working=tray.getObjectByName('Pick pallet');
   const cart=tray.getObjectByName('Blank cart');
   assert.equal(!!cart,!auto);
   const origin=new Vector3(mx,0,bayZ(p,i));
   if(cart){
     tray.updateMatrixWorld(true);
     const bounds=new Box3().setFromObject(cart);
     assert(bounds.max.x<mx-spec.w/2-.038,'Cart must clear '+spec.label);
     assert(bounds.max.z<origin.z+1.51,'Leave room to stand at the front seat')
   }
   const shown=o=>o.visible?o.getObjectByName('Machined blanks').count:0;
   const seats=()=>[shown(incoming),shown(working)];
   const a=m.stock;a.staged=12;a.transfer=0;
   const blocks=working.getObjectByName('Machined blanks'),matrix=new Matrix4();
   const snapshot=()=>Array.from({length:blocks.count},(_,j)=>{
     blocks.getMatrixAt(j,matrix);
     return blocks.localToWorld(new Vector3().setFromMatrixPosition(matrix))
   });
   tray.update(0,12);
   const original=snapshot();
   assert.equal(new Set(original.map(v=>v.toArray().join())).size,12);
   for(let n=12;n>=1;n--){
     m.stock.local=n;
     tray.update(pickTime-.01,n);
     assert.deepEqual(seats(),[12,n]);
     assert.deepEqual(snapshot(),original.slice(0,n));
     const picked=new Vector3(...tendAt(m,pickTime).tcp).add(origin);
     close(original[n-1].distanceTo(picked),0);
     for(const t of [pickTime,2,4.5,6.7,10,14,39.9,2]){
       tray.update(t,n);
       assert.deepEqual(seats(),[12,n-1]);
       assert.deepEqual(snapshot(),original.slice(0,n-1),'Only the gripped blank may move')
     }
   }
   tray.update(0,1);
   const target=working.position.clone();
   if(cart)close(cart.position.x,target.x);
   close(incoming.position.z,millDock.z);
   assert(working.position.z-incoming.position.z>.86);
   // Neither the empty skid nor its replacement can teleport between
   // the cart, cross transfer and the original forklift drop.
   const prev=target.clone();
   for(let t=pickTime;t<=20;t+=.05){
     tray.update(t,1);
     assert(working.position.distanceTo(prev)<.08);
     prev.copy(working.position)
   }
   assert.deepEqual(seats(),[12,0]);
   assert(working.position.y<incoming.position.y-.5);
   a.used=12;prev.copy(incoming.position);
   for(let j=0;j<=100;j++){
     a.transfer=j/100;tray.update(0,0);
     assert.deepEqual(seats(),[12,0]);
     assert(incoming.position.distanceTo(prev)<.08);
     prev.copy(incoming.position);
     if(j===50){
       if(auto)close(incoming.position.z,(millDock.z+target.z)/2);
       else{
         close(incoming.position.z,.094);
         assert(incoming.position.x>0&&incoming.position.x<target.x)
       }
     }
   }
   close(incoming.position.distanceTo(target),0);
   a.transfer=0;a.staged=0;tray.update(0,12);
   close(working.position.distanceTo(target),0);
   assert.deepEqual(seats(),[0,12])
 }
}
console.log('PASS · two saw lots, exact pickup, cart and shuttle reload across all mill sizes, 120-blank buffer, 12/12/7 split, dock interlock and 80–200 ft lift paths');
