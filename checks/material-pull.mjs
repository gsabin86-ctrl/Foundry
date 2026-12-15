import assert from 'node:assert/strict';
import {insert,productionLayout,readPlan,unit} from '../src/shop.mjs';
import {emptyFloor} from '../src/shops.mjs';
import {advance} from '../src/ops.mjs';
import {canTransfer,dispatch,freeStock,limit,orderMaterial,perBar,requestStock,shuttleSeconds,wantsStock} from '../src/materials.mjs';
import {stockPath} from '../src/drive.mjs';
import {sawCycle,sawDemand} from '../src/saw.mjs';
import {drawing,lengthYield} from '../src/workpieces.mjs';
import {onePerson} from '../src/task-catalog.mjs';
import {taskDemand} from '../src/task-dispatch.mjs';

function floor(...kinds){
 const p=emptyFloor(productionLayout());
 p.shop.line.saw=true;
 p.shop.shipping.auto=false;
 for(const kind of kinds)assert(insert(p,unit(kind,p.next)));
 return readPlan(p)
}
function trip(p,m,source,qty){
 dispatch(p);
 const h=p.shop.line.haul;
 assert.deepEqual([h?.id,h?.source,h?.qty],[m.id,source,qty]);
 return stockPath(p,h)
}
function receive(p,m,qty,method){
 orderMaterial(p,m,qty,method);
 advance(p,2);
 const path=trip(p,m,'inbound',qty);
 advance(p,path.duration);
 assert.equal(p.shop.line.haul,null)
}
const reload=p=>readPlan(JSON.parse(JSON.stringify(p)));

// A second flatbed for the very same lot must not swallow an explicit
// request for stock on the shelf. The other machine has the same drawing.
{
 const p=floor('mill','mill'),[m,other]=p.bays,a=m.stock;
 m.target=10;
 receive(p,m,3,'machined');
 orderMaterial(p,m,4);advance(p,2);
 assert.throws(()=>requestStock(p,other,1));
 assert.throws(()=>requestStock(p,m,4));
 requestStock(p,m,2);
 const path=trip(p,m,'bought',2);
 assert.equal(freeStock(p,m),1);
 assert.equal(a.want,0);
 advance(p,path.pick-.001);
 assert.equal(a.bought,3);assert.equal(a.staged,0);
 advance(p,.001);
 assert.equal(a.bought,1);assert.equal(a.ordered,4);
 for(const q of [p,reload(p)]){
   const [cell,twin]=q.bays,h=q.shop.line.haul,v=cell.stock;
   assert(h.picked&&!h.placed);
   advance(q,path.drop-h.time);
   assert.equal(v.staged,2);assert.equal(v.local,0);
   advance(q,path.duration-h.time);
   trip(q,cell,'inbound',4);advance(q,12);
   assert.equal(v.used,2);assert.equal(v.bought,5);
   assert.equal(v.received,7);assert.equal(v.ordered,0);
   assert.equal(twin.stock.received,0);
   assert.equal(v.method,'machined')
 }
}

// Pull a short pallet ahead of an unrelated delivery. The remaining
// shelf stock and surplus still belong to the original work order.
{
 const p=floor('mill','five'),[a,b]=p.bays;
 a.target=2;
 orderMaterial(p,a,9,'buy');advance(p,2);
 const first=trip(p,a,'inbound',9);
 orderMaterial(p,b,3,'buy');
 advance(p,first.duration);
 p.shop.line.driver=false;advance(p,2);
 a.stock.autoStage=true;
 assert(wantsStock(p,a));dispatch(p);assert(!p.shop.line.haul);
 p.shop.line.driver=true;
 trip(p,a,'bought',2);advance(p,20);
 assert.equal(a.stock.used,2);
 assert.equal(a.stock.returned,7);
 assert.equal(a.stock.received,9);
 assert.equal(b.stock.bought,3);assert.equal(b.stock.used,0)
}

// The fork must back away before the shuttle starts. Returning surplus
// from the same lot's shelf to reserve must not keep locking that dock.
{
 const p=floor('mill'),s=p.shop,[m]=p.bays;
 m.target=2;m.stock.autoStage=true;
 receive(p,m,144,'buy');
 const path=trip(p,m,'bought',2);
 advance(p,path.drop);
 assert.equal(m.stock.staged,2);
 assert(!canTransfer(s,m));assert(!taskDemand(p,m.id));
 advance(p,path.duration-path.drop);
 trip(p,m,'putaway',12);
 assert.equal(s.line.haul.origin,'bought');
 assert(canTransfer(s,m));assert(taskDemand(p,m.id));
 advance(p,shuttleSeconds/60);
 assert.equal(m.stock.local,2);assert.equal(m.stock.staged,0);
 assert.equal(s.line.haul.source,'putaway');
 advance(p,10);
 assert.equal(m.done,2);assert.equal(m.stock.returned,142);
 assert.equal(m.stock.used+m.stock.returned,m.stock.received)
}

// A single received bar can run while replenishment is on order.
// The forklift leaves it at waist height for a separate magazine load.
for(const kind of ['swiss','turn']){
 const p=floor(kind),[m]=p.bays,a=m.stock;
 m.target=3*perBar(m);
 receive(p,m,1,'buy');
 orderMaterial(p,m,2);advance(p,2);
 a.autoStage=true;
 assert(!wantsStock(p,{...m,stock:{...a,diameter:a.diameter+.125}}));
 const path=trip(p,m,'round',1);
 advance(p,path.duration);
 assert.equal(a.staged,1);assert.equal(a.local,0);
 assert.equal(a.ordered,2);assert.equal(a.received,perBar(m));
 advance(p,5);
 assert.equal(a.received,3*perBar(m));
 assert.equal(a.local+a.used,perBar(m));
 assert.equal(a.round,2);assert.equal(a.staged,0)
}

// Only a completed cut is available. Allow the first blank to go to
// a starving mill as soon as its driver returns, ahead of the next length.
{
 const p=floor('mill'),[m]=p.bays,a=m.stock,l=p.shop.line;
 a.autoStage=true;m.target=22;l.attendant=false;
 receive(p,m,1,'saw');
 assert.equal(sawDemand(p,m).order,1);
 orderMaterial(p,m,1);l.driver=false;advance(p,2);
 assert.equal(l.sawId,0);assert.equal(a.square,1);
 l.attendant=true;dispatch(p);
 const cycle=sawCycle(l,m);
 advance(p,(cycle-.01)/60);
 assert.equal(a.cut,0);assert(!wantsStock(p,m));
 advance(p,.01/60);
 assert.equal(a.cut,1);assert(wantsStock(p,m));
 l.driver=true;
 const path=trip(p,m,'cut',1);
 advance(p,path.duration);
 assert.equal(a.staged,1);assert.equal(a.ordered,1);
 assert.equal(a.staged+a.cut+a.remnant,a.received);
 trip(p,m,'inbound',1);advance(p,90);
 assert.equal(m.done,22);assert.equal(l.cutCount,22);
 assert.equal(a.used+a.remnant,2*lengthYield(m));
 assert.equal(a.received,a.used+a.remnant);
 assert.equal(a.square+a.cut+a.local+a.staged,0)
}

// Additional lots are delivered to separate racks. That unloading trip
// leaves the saw's own infeed clear. Later the single-length transfer
// uses the forklift's rating, even if the flatbed limit has been lowered.
{
 const p=floor('mill','mill','mill'),[m,,remote]=p.bays;
 const l=p.shop.line,limits=p.shop.shipping.limits;
 l.attendant=false;m.target=1;remote.target=2;
 receive(p,m,1,'saw');
 orderMaterial(p,remote,1,'saw');advance(p,2);
 const path=trip(p,remote,'inbound',1);
 l.attendant=true;dispatch(p);
 assert.equal(l.sawId,m.id);
 advance(p,path.duration);
 const lb=drawing(remote).lengthLb+limits.pallet;
 limits.deck=limits.forks=Math.floor(lb)-1;
 advance(p,2);
 assert(!l.haul);assert.equal(remote.stock.square,1);
 limits.forks=Math.ceil(lb);
 assert.equal(limit(p,remote,true),0);
 const move=trip(p,remote,'feed',1);
 advance(p,move.drop);
 assert(!l.sawId);assert.equal(l.sawReady,remote.id);
 advance(p,3);
 assert.equal(l.cutCount,3);
 assert.equal(remote.stock.cut,2);assert.equal(m.stock.cut,1)
}

// A single cross-trained worker must finish the saw stroke before they
// can drive that pallet, and finish the trip before tending the machine.
{
 const p=floor('mill'),[m]=p.bays,l=p.shop.line;
 m.target=2;m.stock.autoStage=true;onePerson(p);
 orderMaterial(p,m,1,'saw');advance(p,20);
 const {by}=p.shop.personnel.workers[0].time;
 assert(by.driver>0&&by[m.id]>0);
 assert(Math.abs(by.saw-sawCycle(l,m)-sawCycle({...l,sawLoad:true},m))<1e-5);
 assert.equal(l.cutCount,2);assert.equal(m.done,2);
 assert.equal(m.stock.received,m.stock.used+m.stock.remnant);
 reload(p)
}
console.log('PASS · short and manual stock pulls, vendor priority, bar staging, saw staffing, transfer limits and lot balances');
