import assert from 'node:assert/strict';
import {Box3,Matrix4,Vector3} from 'three';
import {initial,insert,unit,readPlan,center,report,mx} from '../src/shop.mjs';
import {machineSize} from '../src/sizes.mjs';
import {emptyFloor,barDeliveryFloor,swissTrayFloor} from '../src/shops.mjs';
import {advance,capacity,metals,finishDefaults} from '../src/ops.mjs';
import {advanceTraffic} from '../src/conveyor.mjs';
import {magazineKit,barRobot} from '../src/handling.mjs';
import {cartCrew,canLoadBar,perBar,magazine,loadSeconds} from '../src/materials.mjs';
import {barStation,stockPath} from '../src/drive.mjs';
import {barLength,barDiameter,barSlot} from '../src/round-bar.js';
import {placeBarStage,feederSeat,handBar} from '../src/bar-stage.js';
import {syncShift} from '../src/shift-roster.mjs';
import {gripAt,seatAt} from '../src/bar-gantry.js';
import {startCareer,bookChange,machinePrice} from '../src/career.mjs';
import {seatingSeconds} from '../src/outfeed.mjs';

const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' differs from '+b);
const tick=(p,seconds)=>advance(p,seconds/60);
const reopen=p=>readPlan(JSON.parse(JSON.stringify(p)));
function floor(kind='swiss',job=0,n=3){
 const p=emptyFloor(initial());insert(p,unit(kind,1,job));
 const m=p.bays[0];
 m.barRobot=true;
 Object.assign(m.stock,{operator:false,staged:n,received:n*perBar(m)});
 Object.assign(p.shop,{shifts:1,shiftHours:8,support:0});
 return p
}
function model(p){
 const m=p.bays[0],scene={barStages:new Map()};
 let draw;
 placeBarStage(p,m,0,scene,()=>{},(o,f)=>{draw=()=>f(o,0)},()=>{});
 return {...scene.barStages.get(m.id),draw}
}
function bar(group,m,count){
 const bars=group.getObjectByName('Round stock');
 assert.equal(bars.count,count);
 assert.equal(group.userData.barCount,count);
 assert.equal(bars.material.color.getHex(),metals[m.material].metal);
 if(!count)return;
 const matrix=new Matrix4();
 bars.getMatrixAt(count-1,matrix);
 const size=new Vector3().setFromMatrixScale(matrix);
 near(size.x,barLength);near(size.y,barDiameter(m));near(size.z,barDiameter(m));
 return bars.localToWorld(new Vector3().setFromMatrixPosition(matrix))
}

// In world space the last staged bar becomes the bar between the six
// fingers and then the bar in the first vacant feeder channel.
for(const [kind,size] of [['swiss'],['turn'],['turn','tcTwin']])for(let j=0;j<3;j++){
 const p=floor(kind,j,36),m=p.bays[0],a=m.stock;
 if(size)m.size=size;
 const slots=magazine(m)-1;
 a.local=slots*perBar(m);a.received+=a.local;
 const {stock,magazine:bed,hand,operator,gantry,draw}=model(p);
 const z=center(p,0),[cross,y]=barSlot(m,35);
 const stand=barStation(m),pick=new Vector3(stand.x,stand.y+y,z+stand.z+cross);
 const seat=new Vector3(...feederSeat(m,slots));seat.z+=z;
 p.shop.minutes=540;
 for(const t of [0,gripAt-.001,gripAt,.36,.5,.63,seatAt-.001,seatAt,.86,.99]){
   a.transfer=t;draw();
   assert(!operator.visible&&gantry.root.visible);
   const staged=bar(stock,m,36-Number(t>=gripAt));
   const moving=bar(hand,m,Number(t>=gripAt&&t<seatAt));
   const seated=bar(bed,m,slots+Number(t>=seatAt));
   assert.equal(hand.visible,!!moving);
   if(t<gripAt)near(staged.distanceTo(pick),0);
   if(moving){
     near(gantry.head.getWorldPosition(new Vector3()).distanceTo(moving),0);
     assert.equal(gantry.jaws.length,6);
     if(t<=.63)for(const {finger,d} of gantry.jaws)near(finger.position.z,d*barDiameter(m)/2);
     if(t===gripAt)near(moving.distanceTo(pick),0);
     if(t>=.36&&t<=.63)assert(moving.y>seat.y+.25);
     if(t>seatAt-.01)near(moving.distanceTo(seat),0)
   }
   if(t>=seatAt)near(seated.distanceTo(seat),0)
 }
 if(size==='tcTwin'){
   const {w,d}=machineSize(m),edge=mx-w/2,front=z+d/2+.129;
   near(seat.x,mx-3.725);
   const box=new Box3();
   for(let i=0;i<=200;i++){
     a.transfer=i/200;draw();gantry.root.updateMatrixWorld(true);
     box.setFromObject(gantry.head,true);
     assert(box.max.x<edge-.025||box.min.z>front,'Spreader crosses twin cabinet');
     if(hand.visible)assert(hand.position.x+barLength/2<edge-.07||hand.position.z>front+.05)
   }
 }
}

// The manual loader leaves the bar on the cart at shift end. Both
// inventory summaries use the same in-hand count as the 3D view.
{
 const p=floor(),s=p.shop,m=p.bays[0];
 m.barRobot=false;m.stock.transfer=.45;s.support=1;syncShift(p);
 const {hand,stock,draw,operator}=model(p);
 for(const minutes of [460,510,1440]){
   s.minutes=minutes;draw();
   assert.equal(handBar(m,p),minutes!==510);
   assert.equal(hand.visible,handBar(m,p));
   assert.equal(operator.visible,hand.visible);
   bar(stock,m,3-Number(hand.visible))
 }
 s.support=0;syncShift(p);draw();
 assert(!handBar(m,p)&&!operator.visible&&!hand.visible);
 bar(stock,m,3)
}

// A powered cart parks under the gantry only after the lift lets go.
{
 const p=barDeliveryFloor(),s=p.shop,m=p.bays[0],l=s.line;
 m.barRobot=true;
 const h=l.haul;advance(p,stockPath(p,h).duration-h.time+.001);
 const trip=l.haul,path=stockPath(p,trip);
 advance(p,path.pick-trip.time+.001);
 assert.equal(trip.crew,'powered');assert.equal(cartCrew(s,m),'powered');
 advance(p,path.drop-trip.time+.001);
 assert.equal(m.stock.staged,10);assert(!canLoadBar(s,m));
 advance(p,path.duration-trip.time+loadSeconds(m)/120);
 near(m.stock.transfer,.5);assert.equal(m.stock.local,0);
 tick(p,loadSeconds(m)/2);
 assert.equal(m.stock.staged,9);assert.equal(m.stock.local,perBar(m))
}

// Both a cell hold and the separate Swiss headstock cover stop the load.
// Save while the bar is suspended, release the hold and credit it once.
for(const key of ['guard','headDoor']){
 let p=floor(),m=p.bays[0];
 const dt=loadSeconds(m);near(dt,10);
 tick(p,dt/2);near(m.stock.transfer,.5);
 m[key]='open';tick(p,30);
 p=reopen(p);m=p.bays[0];assert(barRobot(m));
 m[key]='reset';tick(p,30);near(m.stock.transfer,.5);
 const scene=model(p);scene.draw();assert(scene.hand.visible);
 if(key==='guard')m.guard='run';else delete m.headDoor;
 tick(p,dt*.4);scene.draw();
 assert(!scene.hand.visible);assert.equal(scene.magazine.userData.barCount,1);
 assert.equal(m.stock.staged,3);assert.equal(m.stock.local,0);
 p=reopen(p);m=p.bays[0];tick(p,dt*.1);
 assert.equal(m.stock.staged,2);assert.equal(m.stock.local,perBar(m));near(m.stock.transfer,0)
}

for(const kind of ['swiss','turn']){
 const p=floor(kind,1,30),m=p.bays[0],a=m.stock,n=perBar(m),cap=magazine(m);
 m.target=(cap+2)*n;
 p.shop.minutes=540;
 m.barRobot=false;p.shop.support=3;tick(p,45);assert.equal(a.local,0);
 m.barRobot=true;p.shop.support=0;m.lights=false;tick(p,20);assert.equal(a.local,0);
 m.lights=true;m.route=['wash'];m.finishing=[{...finishDefaults('wash'),staffed:true}];
 tick(p,20);assert.equal(a.local,0);
 m.finishing[0].staffed=false;tick(p,loadSeconds(m)*(cap+1));
 assert.equal(a.staged,30-cap);assert.equal(a.local+a.used,n*cap);
 assert.equal(a.transfer,0);assert(!canLoadBar(p.shop,m));
 m.target=(cap+1)*n;
 a.local=n*(cap-1);a.used=n;
 tick(p,loadSeconds(m)*3);
 assert.equal(a.staged,29-cap);assert.equal(a.local+a.used,n*(cap+1));
 assert.equal(a.local+a.used+n*a.staged,a.received)
}
{
 const p=floor(),m=p.bays[0],n=perBar(m);
 m.target=n+1;tick(p,loadSeconds(m)*4);
 assert.equal(m.stock.local+m.stock.used,2*n);assert.equal(m.stock.staged,1);
 assert(!canLoadBar(p.shop,m))
}

// An employee can carry a cutoff while the separate bar loader is working.
{
 const p=swissTrayFloor(false),m=p.bays[0];
 tick(p,2+seatingSeconds+.33);
 const item=m.tray.picks[0],t=item.t;
 m.stock.staged=1;m.stock.transfer=.5;
 advanceTraffic(p,.5,true);near(item.t,t);
 m.barRobot=true;advanceTraffic(p,.5,true);near(item.t,t+.5)
}

// Utility demand follows the installed package even if it is idle.
{
 const p=emptyFloor(initial());assert(startCareer(p,'medium').ok);
 const shop=reopen(p);insert(shop,unit('swiss',1));assert(bookChange(p,shop).ok);
 const next=reopen(shop);next.bays[0].barRobot=true;
 const before=capacity(shop),after=capacity(next);
 near(report(next).load-report(shop).load,magazineKit.air);
 near(after.power[0][1]-before.power[0][1],magazineKit.amps);
 near(after.equipment-before.equipment,magazineKit.cost);
 near(machinePrice(next.bays[0])-machinePrice(shop.bays[0]),magazineKit.cost);
 const purchase=bookChange(shop,next);assert(purchase.ok);near(purchase.cost,magazineKit.cost);
 const sold=reopen(next);sold.bays[0].barRobot=false;
 const sale=bookChange(next,sold);assert(sale.ok);near(sale.cost,-.6*magazineKit.cost)
}
console.log('PASS · magazine gantry, bar handoffs, lights-out limits, utility loads, sale and restart');
