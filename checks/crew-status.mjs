import assert from 'node:assert/strict';
import {productionLayout,insert,unit,initial} from '../src/shop.mjs';
import {defaultDemo,emptyFloor} from '../src/shops.mjs';
import {onePerson,newWorker} from '../src/task-catalog.mjs';
import {dispatch,serve,orderMaterial} from '../src/materials.mjs';
import {sawCycle} from '../src/saw.mjs';
import {accept} from '../src/shipping.mjs';
import {shiftRoster} from '../src/shift-roster.mjs';
import {crewStatus} from '../src/crew-status.mjs';
import {finishDefaults} from '../src/ops.mjs';
import {laneFor,prepareHands} from '../src/conveyor.mjs';
import {millUnloadSeconds} from '../src/transfer.mjs';

function floor(...kinds){
 const p=emptyFloor(productionLayout());
 p.shop.support=0;
 for(const kind of kinds)insert(p,unit(kind,p.next),p.bays.length);
 return p
}
function read(p){
 const before=structuredClone(p),result=crewStatus(p);
 assert.deepEqual(p,before,'Opening the crew overview cannot change work or assignments');
 const {workers,waits}=result;
 assert.deepEqual(workers.map(w=>w.id),shiftRoster(p).map(w=>w.id));
 assert(workers.every(w=>w.name&&w.activity&&['working','walking','idle','off'].includes(w.state)));
 assert.equal(new Set(waits.map(t=>t.key)).size,waits.length);
 for(const t of waits){
   assert(t.title&&t.detail);
   assert.equal(t.cell,t.cells[0]??null);
   assert(t.cells.every(id=>Number.isInteger(id)));
   assert(t.people.every(w=>workers.includes(w)))
 }
 return result
}
const wait=(p,k)=>read(p).waits.find(t=>t.key===k);

{
 const p=floor('mill'),m=p.bays[0];
 p.shop.line.saw=true;
 m.route=['cmm','wash'];m.finishing=m.route.map(finishDefaults);
 m.stock.local=3;m.stock.operator=true;
 const w=onePerson(p).workers[0];
 w.at=m.id;
 const worker=()=>read(p).workers[0];
 m.seconds=5;
 assert.match(worker().activity,/Carrying blank to mill/);
 m.seconds=20;
 assert.equal(worker().state,'idle');
 assert(worker().watching);
 assert.match(worker().activity,/Watching VM-/);
 assert(!wait(p,m.id));

 // The prior part is ready for its second process while the next cuts.
 const lane=laneFor(p,m,0),pass=lane.times[1].pass,a={n:1,h:false,t:pass.start};
 m.done=1;m.conveyor={done:1,held:0,sent:1,pending:1,items:[a]};
 prepareHands(p);
 assert.equal(worker().state,'working');
 assert(!worker().watching);
 assert.match(worker().activity,/Picking up part/);
 a.t=(pass.close+pass.release)/2;
 assert.match(worker().activity,/Carrying part to parts washing/);
 m.seconds=m.cycle-millUnloadSeconds;
 prepareHands(p);
 assert.equal(wait(p,m.id).state,'busy');
 assert.match(wait(p,m.id).title,/Unload mill/);
 assert.deepEqual(wait(p,m.id).cells,[m.id]);
 m.seconds=20;
 a.t=pass.clear+.05;
 assert.match(worker().activity,/Returning to machine/);
 a.t=pass.end;
 prepareHands(p);
 assert(worker().watching);

 // A shared operator can be busy elsewhere when the doors need to open.
 w.at='saw';m.stock.operator=false;
 Object.assign(p.shop.line,{attendant:true,sawId:m.id});
 assert(!wait(p,m.id));
 m.seconds=m.cycle-millUnloadSeconds;
 const call=wait(p,m.id);
 assert.equal(call.state,'busy');
 assert.match(call.title,/Unload mill/);
 assert.match(call.people[0].activity,/Cutting blanks/);
 Object.assign(w,{to:m.id,travel:6,walk:2});
 assert.match(worker().activity,/Walking to VM-.*Unload mill/);
 assert.equal(wait(p,m.id).state,'walking');
}

{
 const p=floor('mill','swiss'),[m,b]=p.bays,r=onePerson(p),w=r.workers[0];
 assert.equal(read(p).workers[0].state,'idle');
 assert.deepEqual(read(p).waits.map(t=>[t.cell,t.action,t.state]),[[m.id,'stock','supply'],[b.id,'stock','supply']]);
 m.stock.bought=5;
 assert.equal(wait(p,'material:'+m.id).action,'stage');
 m.stock.bought=0;m.stock.staged=5;m.stock.operator=false;
 b.stock.staged=2;
 const bar='bar:'+b.id;
 Object.assign(w,{all:false,tasks:[m.id]});
 assert.equal(wait(p,bar).state,'uncovered');
 assert.equal(wait(p,m.id).state,'waiting');
 w.at=m.id;m.stock.operator=true;w.tasks.push(bar);
 const task=wait(p,bar);
 assert.equal(task.state,'busy');
 assert.equal(task.people[0].key,m.id);
 assert.match(task.people[0].activity,/Loading blanks/);
 assert(!wait(p,m.id));
 Object.assign(w,{to:bar,travel:7.9,walk:2.5});
 m.stock.operator=false;r.wait[bar]=5.25;
 const walking=wait(p,bar);
 assert.equal(walking.state,'walking');assert.equal(walking.seconds,5.25);
 assert.equal(walking.people[0].eta,6);
 assert.match(walking.people[0].activity,/Walking to SL-/);
 assert.equal(wait(p,m.id).state,'busy');
 Object.assign(w,{at:bar,to:null,travel:0,walk:0});
 assert.equal(read(p).workers[0].state,'working');
 assert.match(read(p).workers[0].activity,/magazine/);
 assert(!wait(p,bar));
 b.barRobot=true;m.done=m.target;
 assert.equal(wait(p,'driver').cell,m.id,'Surplus blanks need a ride back to reserve');
 m.stock.staged=0;
 assert.equal(read(p).waits.length,0)
}
{
 const p=floor('mill','five'),[m,b]=p.bays,s=p.shop,l=s.line;
 l.saw=true;l.attendant=false;
 for(const cell of [m,b])Object.assign(cell.stock,{method:'saw',square:2});
 const w=onePerson(p).workers[0];
 Object.assign(w,{all:false,tasks:[]});
 const saw=wait(p,'saw');
 assert.equal(saw.state,'uncovered');
 assert.deepEqual(saw.cells,[m.id,b.id]);
 assert(!wait(p,m.id));
 w.tasks=['saw','driver'];w.at='saw';l.attendant=true;
 dispatch(p);
 const cutting=wait(p,'saw');
 assert.equal(cutting.state,'busy');
 assert.equal(cutting.people[0].cell,l.sawId);
 assert.match(cutting.people[0].activity,/Cutting blanks/);
 const job=p.bays.find(v=>v.id===l.sawId);
 serve(p,sawCycle(l,job));
 assert.equal(wait(p,'material:'+job.id).action,'stage');
 job.stock.autoStage=true;
 assert.equal(wait(p,'driver').cell,job.id)
}
{
 const p=floor('swiss'),s=p.shop,m=p.bays[0];
 const w=onePerson(p).workers[0];
 orderMaterial(p,m,3);
 assert.equal(wait(p,'material:'+m.id).state,'supply');
 assert(!wait(p,'driver'));
 s.minutes=m.stock.due;
 Object.assign(w,{all:false,tasks:[]});
 assert.equal(wait(p,'driver').state,'uncovered');
 w.tasks=['driver'];w.at='driver';dispatch(p);
 assert.equal(wait(p,'driver').people[0].state,'working');
 assert.match(wait(p,'driver').people[0].activity,/vendor/);
 s.shifts=1;s.shiftHours=8;s.minutes=540;
 assert.equal(read(p).workers[0].state,'off')
}
{
 const p=floor('mill'),s=p.shop,m=p.bays[0];
 onePerson(p);m.stock.local=3;
 Object.assign(s,{shifts:1,shiftHours:8,minutes:540});
 assert(!wait(p,m.id),'A shut-down machine should not call for a tender');
 s.minutes=10;
 assert(wait(p,m.id));
 m.tank.water=0;
 assert(!wait(p,m.id),'Dry equipment has to be serviced first');
 assert(wait(p,'coolant:'+m.id))
}
{
 const p=floor('mill','mill'),[m,b]=p.bays,s=p.shop;
 s.transport='cart';
 const w=onePerson(p).workers[0];
 m.done=m.target;b.done=b.target;
 m.cart={ids:[1],from:-1,to:m.route.length,qty:1,elapsed:0};
 accept(s,b,1);
 assert.deepEqual(wait(p,'qc:0').cells,[b.id]);
 w.at='qc:0';
 const push=wait(p,'cart:'+m.id);
 assert.equal(push.state,'busy');assert.equal(push.people[0].cell,b.id);
 assert(!wait(p,'qc:0'));
 const second=newWorker(p);
 Object.assign(second,{at:push.key,tasks:[push.key]});
 assert.match(read(p).workers[1].activity,/cart to final QC/);
 assert(!wait(p,push.key));
 accept(s,m,1,1,1);
 assert.equal(wait(p,'pack:'+m.id).state,'busy');
 s.line.cartons=0;
 assert(!wait(p,'pack:'+m.id));
 s.shipping.sorter.trip={time:3,belt:5,pad:0};
 s.shipping.lots.find(v=>v.id===m.id).pad=0;
 assert(!wait(p,'sort'));
 s.shipping.sorter.trip.time=5;
 assert.equal(wait(p,'sort').cell,m.id)
}
{
 const p=initial(),legacy=read(p);
 assert(legacy.workers.some(w=>w.key==='driver'));
 assert.equal(legacy.workers.length,5);
 assert(!p.shop.personnel.flex);
 const demo=read(defaultDemo());
 assert(demo.workers.some(w=>w.state==='working'));
 assert(demo.workers.some(w=>w.state==='idle'))
}
console.log('Live crew activity, material calls, travel, QC, carts, packing and legacy shifts passed.');
