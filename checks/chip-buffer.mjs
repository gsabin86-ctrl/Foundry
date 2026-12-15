import assert from 'node:assert/strict';
import {initial,readPlan,unit,insert} from '../src/shop.mjs';
import {advance,active,getJob} from '../src/ops.mjs';
import {stockFor,dispatch} from '../src/materials.mjs';
import {emptyFloor} from '../src/shops.mjs';
import {addChips,changeover,conveyorPaused,conveyorKgPerSecond,pendingBag,pathFor,mass,yardBalance,sealBag} from '../src/handling.mjs';
import {machineState} from '../src/machine-state.mjs';

const tick=(p,seconds)=>advance(p,seconds/60);
const reload=p=>readPlan(JSON.parse(JSON.stringify(p)));
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' vs '+b);
const running=(s,m)=>{
 assert(active(s,m));
 assert.equal(machineState(s,m).state,'production')
};
function floor(){
 const p=emptyFloor(initial());insert(p,unit('mill',p.next));
 const [m]=p.bays;
 m.stock=stockFor(m,false,true);
 p.shop.truck='auto';p.shop.shipping.auto=false;
 return p
}

// The starter Swiss has only 5 g of sack space left, with the lift
// busy for several minutes elsewhere. Every cutoff must keep its pace.
{
 const p=initial(),s=p.shop,m=p.bays[0],g=m.material;
 const before=yardBalance(p,g).total,first=m.cycle-m.seconds,kg=getJob(m)[4];
 tick(p,first);
 running(s,m);assert(pendingBag(s,m)&&conveyorPaused(s,m));
 assert.equal(m.sack,0);near(m.chipBuffer,kg-.005);
 tick(p,m.cycle*5+.25);
 assert.equal(m.done,6);near(m.seconds,.25);running(s,m);
 assert.equal(m.chipBuffer,mass(6*kg-.005));
 near(yardBalance(p,g).total,before+6*kg);
 const restored=reload(p),q=restored.bays[0];
 assert.equal(q.chipBuffer,m.chipBuffer);assert(pendingBag(restored.shop,q));
 for(let i=0;i<2000&&pendingBag(restored.shop,q);i++)tick(restored,.1);
 assert(!pendingBag(restored.shop,q));running(restored.shop,q);
 assert(q.sack<kg&&q.chipBuffer>0);
 tick(restored,3);
 assert.equal(q.chipBuffer,0);near(q.sack,q.done*kg-.005);
 near(yardBalance(restored,g).total,before+q.done*kg)
}

// A mill cuts through hopper withdrawal, dumping and reinstallation.
// The lift takes only its original load. Later chips stay in the machine.
{
 const p=floor(),s=p.shop,m=p.bays[0],g=m.material;
 m.hopper=m.boxLimit;m.seconds=m.cycle-10;
 dispatch(p);
 const trip=pathFor(p,s.run);
 assert(trip.pick*60<10&&trip.place*60>10);
 tick(p,11);
 assert(s.run.picked&&!s.run.placed);running(s,m);
 near(m.seconds,1);assert.equal(m.done,1);
 const kg=getJob(m)[4];
 assert.equal(s.run.kg,m.boxLimit);assert.equal(m.hopper,0);
 assert.equal(m.chipBuffer,kg);
 near(yardBalance(p,g).total,m.boxLimit+kg);
 advance(p,trip.place-s.run.time);assert(!conveyorPaused(s,m));
 const one=reload(p);
 tick(one,.5);
 for(let i=0;i<30;i++)tick(p,1/60);
 near(m.chipBuffer,kg-.5*conveyorKgPerSecond);
 assert.equal(m.chipBuffer,one.bays[0].chipBuffer);near(m.hopper,one.bays[0].hopper);
 tick(p,1/60);
 const saved=reload(p);
 assert(saved.bays[0].chipCarry>0);
 tick(saved,1);
 assert.equal(saved.bays[0].chipBuffer,0);
 assert.equal(saved.bays[0].hopper,kg);near(yardBalance(saved,g).total,m.boxLimit+kg)
}

// A full outdoor bin and no driver leave loose chips inside, even when
// a cutoff makes more than a hopper can take. Empty the backlog after
// the order closes. The spindle is already done when the lift returns.
{
 const p=floor(),s=p.shop,m=p.bays[0],g=m.material,b=s.bins[g];
 b.kg=b.cap=1;s.truck='staffed';s.line.driver=false;
 m.boxLimit=1;m.hopper=.995;m.target=4;const kg=getJob(m)[4];
 tick(p,3*m.cycle+1);
 assert.equal(m.done,3);running(s,m);assert.equal(m.hopper,1);
 near(m.chipBuffer,3*kg-.005);
 tick(p,m.cycle);assert.equal(m.done,4);
 assert.equal(machineState(s,m).reason,'Complete');
 s.line.driver=true;
 tick(p,900);
 assert.equal(m.chipBuffer,0);assert.equal(m.hopper,0);assert(b.kg<=b.cap);
 assert.equal(b.trips,2);near(yardBalance(p,g).total,1.995+4*kg)
}

// Manually sealing a sack leaves loose material in the cell. On alloy
// change, old chips leave as separate, hopper-sized loads of that grade.
{
 const p=floor(),s=p.shop,m=p.bays[0],g=m.material;
 m.press=true;m.boxLimit=1;m.sack=2;m.chipBuffer=2.5;s.bins[g].cap=1.25;
 sealBag(s,m);assert.equal(m.chipBuffer,2.5);assert(pendingBag(s,m));
 addChips(s,m,.1);
 changeover(s,m);m.material=1;m.press=false;
 assert.equal(m.chipBuffer,0);assert.equal(m.hopper,0);
 const q=reload(p);addChips(q.shop,q.bays[0],.12);
 tick(q,900);
 near(yardBalance(q,g).total,4.6);assert.equal(q.shop.bins[g].trips,3);
 near(yardBalance(q,1).total,.12+q.bays[0].done*getJob(q.bays[0])[4])
}

// A copied cell starts clean. Legacy shops gain an empty sump and
// oversized old hoppers can unload without exceeding outdoor capacity.
{
 const p=floor(),m=p.bays[0];
 m.chipBuffer=.53;m.chipCarry=.0006;
 insert(p,m);
 const clone=p.bays.find(q=>q.id!==m.id);
 assert.equal(clone.chipBuffer,0);assert.equal(clone.chipCarry,0);
 delete m.chipBuffer;delete m.chipCarry;
 m.hopper=1.15;p.shop.bins[m.material].cap=1;
 const q=reload(p).bays[0];
 assert.equal(q.hopper,1);assert.equal(q.chipBuffer,.15);
 m.chipBuffer=-1;assert.throws(()=>reload(p))
}
console.log('PASS · continuous cutting during chip pickup, timed drain, reload, blocked bins, grade changes and mass balance')
