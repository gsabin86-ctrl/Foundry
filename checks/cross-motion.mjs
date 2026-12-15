import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {productionLayout,unit,insert} from '../src/shop.mjs';
import {sharedCrewFloor} from '../src/shops.mjs';
import {onePerson,newWorker,reconcile} from '../src/task-catalog.mjs';
import {crewPose,crewPath,walkTime} from '../src/crew-path.mjs';
import {labEntry} from '../src/floor.mjs';
import {packZ} from '../src/pack-layout.mjs';
import {stockPath} from '../src/drive.mjs';
import {advance} from '../src/ops.mjs';
import {floor} from './people-floor.mjs';

// Hand off between the walking actor and every idle post in a small shop.
const p=sharedCrewFloor(),s=p.shop,[mill,swiss]=p.bays;
mill.route=['grind'];mill.finishing=[{staffed:true,assigned:true,wage:23}];
swiss.tray.settle=0;swiss.tray.loads=[];
s.shipping.sorter.manual=true;
const [w]=onePerson(p).workers;
const loader=newWorker(p,'Evan Armstrong');
loader.tasks=['bar:'+swiss.id];
reconcile(p);
const scene=floor(p),seen=()=>{
 const actors=scene.draw();
 assert.deepEqual([...actors.keys()].sort(),[w.id,loader.id]);
 return actors
};
function place(at,to=null){
 Object.assign(w,{at,to,walk:0,travel:0});
 s.line.attendant=at==='saw'&&to==null;
 for(const m of p.bays)m.stock.operator=at===m.id&&to==null;
 if(to!=null)w.travel=walkTime(p,w)
}
for(const task of w.tasks){
 place(task);
 const pos=seen().get(w.id).getWorldPosition(new Vector3()),a=crewPose(p,w);
 assert(Math.hypot(pos.x-a.x,pos.z-a.z)<.06,'Walking endpoint at '+task);
 place(task,task==='qc:0'?'pack:1':'qc:0');
 w.walk=.43*w.travel;
 assert.equal(seen().get(w.id),scene.crewWalkers[0])
}

// The tender stays present while a second employee pushes the cart
// or picks up a bar at the manual magazine.
place(swiss.id);
loader.at=loader.tasks[0];
const station=scene.engines.get(swiss.id).worker;
const magazine=scene.barStages.get(swiss.id).operator;
const h=s.line.haul={source:'round',id:swiss.id,qty:1,picked:true,crew:'operator',time:0};
h.time=stockPath(p,h).pick+.05;
assert.equal(seen().get(w.id),station);
assert.equal(seen().get(loader.id),magazine);
s.line.haul=null;
Object.assign(swiss.stock,{staged:1,transfer:.42});
assert.equal(seen().get(w.id),station);
assert.equal(seen().get(loader.id),magazine);
swiss.stock.transfer=0;
assert.equal(seen().get(loader.id),scene.crewWalkers[1]);

// A held bar is real work. Starting the next cut must not interrupt its
// transfer or charge the bar loader's time to the machine operator.
swiss.target=250;swiss.seconds=swiss.cycle-3;
w.all=false;w.tasks=[swiss.id];
reconcile(p);
for(let i=0;i<42;i++){
 advance(p,.5/60);
 const actors=seen();
 assert.equal(actors.get(w.id),station);
 if(swiss.stock.transfer)assert.equal(actors.get(loader.id),magazine)
}
assert(swiss.seconds>0,'Swiss tender did not resume production after handling the bin');
assert.equal(swiss.stock.staged,0);
assert(Math.abs(loader.time.by[loader.at]-20)<1e-6);
Object.assign(s,{minutes:480,shifts:1,shiftHours:8});
assert.equal(scene.draw().size,0);

// Exercise dispatch, not just the isolated poses. A short Swiss job
// releases a tray, then the same person inspects and packs it.
{
 const live=sharedCrewFloor();
 live.bays[1].target=8;
 live.shop.shipping.sorter.manual=true;
 const [only]=onePerson(live).workers,world=floor(live);
 for(let second=0;second<2700;second++){
   advance(live,1/60);
   const actors=world.draw();
   assert(actors.size===1&&actors.has(only.id),'Employee missing at second '+second)
 }
 for(const key of ['driver','saw','qc:0','pack:2'])assert(only.time.by[key]>0,key)
}

// Both sides of the rail, overflow and vendor desks and the QC doorway.
const shop=productionLayout();
shop.width=80;
for(let i=0;i<3;i++)assert(insert(shop,unit('mill',shop.next)));
shop.shop.shipping.sorter.manual=true;
const worker=onePerson(shop).workers[0];
for(const from of worker.tasks)for(const to of worker.tasks){
 if(from===to)continue;
 const path=crewPath(shop,from,to,worker);
 assert.deepEqual(path,crewPath(shop,to,from,worker).reverse());
 assert(path.every(([x,z])=>Number.isFinite(x+z)&&Math.abs(z)<shop.depth*.1524));
 const trip={at:from,to,walk:0};
 trip.travel=walkTime(shop,trip);
 assert(trip.travel>.24&&trip.travel<1000);
 const start=crewPose(shop,trip);
 trip.walk=trip.travel;
 const end=crewPose(shop,trip),goal=crewPose(shop,{at:to});
 assert(Math.hypot(end.x-goal.x,end.z-goal.z)<1e-6);
 assert(Math.hypot(end.x-start.x,end.z-start.z)<=trip.travel*1.35);
 if(from==='qc:0')assert(path.some(([x,z])=>x===labEntry(true)&&z>packZ(shop)+3.838))
}
delete globalThis.document;
console.log('PASS · cross-trained crew travel, seated and standing posts, QC access and independent Swiss loader')
