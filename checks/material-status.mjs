import assert from 'node:assert/strict';
import {productionLayout,insert,unit} from '../src/shop.mjs';
import {emptyFloor} from '../src/shops.mjs';
import {onePerson} from '../src/task-catalog.mjs';
import {dispatch,orderMaterial,requestStock,runHaul,serve,perBar} from '../src/materials.mjs';
import {stockPath} from '../src/drive.mjs';
import {sawCycle} from '../src/saw.mjs';
import {deposit,requestReturn} from '../src/warehouse.mjs';
import {materialStatus} from '../src/material-status.mjs';

function floor(...kinds){
 const p=emptyFloor(productionLayout());
 p.shop.support=0;
 for(const kind of kinds)insert(p,unit(kind,p.next),p.bays.length);
 return p
}
function expect(p,m,title,action,tone,detail){
 const before=structuredClone(p);
 const {focus,...result}=materialStatus(p,m);
 assert.deepEqual(p,before,'Reading a status must not change the floor');
 assert.deepEqual(result,{title,detail:result.detail,action,tone});
 const duty=title.includes('forklift')?'driver':title.includes('saw')?'saw':title.includes('bar loader')?'bar:'+m.id:m.id;
 assert.equal(focus,action==='personnel'?duty:undefined);
 if(detail)assert.match(result.detail,detail)
}
function haul(p,event){
 const h=p.shop.line.haul;
 runHaul(p,stockPath(p,h)[event]-h.time)
}
{
 const p=floor('swiss'),s=p.shop,m=p.bays[0],a=m.stock;
 expect(p,m,'Round bar needed','stock','blocked',/round bars/);
 orderMaterial(p,m,3);
 expect(p,m,'Vendor delivery due','stock','moving',/120 s/);
 s.minutes=a.due;s.line.driver=false;
 expect(p,m,'No forklift driver assigned','personnel','blocked');
 s.line.driver=true;dispatch(p);haul(p,'pick');
 expect(p,m,'Receiving material','stock','moving',/flatbed/);
 assert.equal(a.round,0);
 haul(p,'duration');
 expect(p,m,'Ready to stage','stage','wait',/3 round bars/);
 requestStock(p,m,2);
 expect(p,m,'Staging queued','stage','wait',/2 round bars/);
 dispatch(p);
 expect(p,m,'Collecting material','stage','moving',/waist rack/);
 haul(p,'pick');
 expect(p,m,'Material in transit','stage','moving',/2 round bars/);
 haul(p,'drop');
 expect(p,m,'Clearing the dock','none','moving');
 haul(p,'duration');
 expect(p,m,'No bar loader assigned','personnel','blocked',/magazine/);
 const w=onePerson(p).workers[0];
 w.at='driver';
 expect(p,m,'Waiting for bar loader','personnel','wait',/busy/);
 w.at='bar:'+m.id;
 expect(p,m,'Loading magazine','none','moving',/operator/);
 w.at=null;m.barRobot=true;
 expect(p,m,'Loading magazine','none','moving',/gantry/);
 m.headDoor='open';
 expect(p,m,'Cell on hold','none','blocked',/headstock/);
 delete m.headDoor;
 a.staged=0;a.local=perBar(m);a.autoStage=true;
 expect(p,m,'Material loaded','stage','ok',/Auto-staging/);
 a.diameter=.25;
 expect(p,m,'Stock mismatch','none','blocked');
 m.done=m.target;
 expect(p,m,'Work order complete','none','ok')
}
{
 const p=floor('mill','five'),[m,b]=p.bays,s=p.shop,l=s.line,a=m.stock;
 m.target=22;a.method='saw';
 expect(p,m,'Bandsaw required','stock','blocked');
 l.saw=true;
 expect(p,m,'Flat stock needed','stock','blocked',/2 lengths/);
 a.square=1;l.attendant=false;
 expect(p,m,'No saw operator assigned','personnel','blocked');
 const w=onePerson(p).workers[0];
 w.at=m.id;
 expect(p,m,'Waiting for saw operator','personnel','wait',/busy/);
 w.to='saw';w.travel=6.8;w.walk=2;
 expect(p,m,'Waiting for saw operator','personnel','moving',/walking.*5 s/);
 w.to=null;w.at='saw';l.attendant=true;l.sawId=b.id;
 expect(p,m,'Saw busy','stock','wait');
 l.sawId=0;dispatch(p);
 expect(p,m,'Cutting blanks','stock','moving',/1 more length/);
 assert.equal(a.square,0);
 serve(p,sawCycle(l,m));
 expect(p,m,'Ready to stage','stage','wait',/1 cut blank/);
 a.autoStage=true;
 expect(p,m,'Waiting for forklift driver','personnel','wait',/busy/);
 w.all=false;w.tasks=['saw'];
 expect(p,m,'No forklift driver assigned','personnel','blocked');
 s.truck='auto';s.run={id:b.id};
 expect(p,m,'Forklift busy','none','wait');
 s.run=null;
 expect(p,m,'Auto-staging queued','stage','wait');
 s.shipping.limits.forks=1;
 expect(p,m,'Forklift limit exceeded','none','blocked')
}
{
 const p=floor('mill','five'),s=p.shop,[m,other]=p.bays,a=m.stock;
 a.method='machined';a.cut=2;
 expect(p,m,'Blanks needed','stock','blocked',/pre-machined/);
 a.cut=0;
 deposit(p,other,0,5);
 expect(p,m,'Blanks needed','stock','blocked');
 deposit(p,m,1,4);
 expect(p,m,'Matching blanks in reserve','stock','wait');
 requestReturn(p,m,1,4);
 expect(p,m,'Staging queued','stage','wait',/reserve/);
 dispatch(p);haul(p,'pick');
 expect(p,m,'Material in transit','stage','moving',/reserve/);
 haul(p,'duration');
 a.operator=false;
 expect(p,m,'No machine operator assigned','personnel','blocked');
 a.operator=true;a.transfer=.5;
 expect(p,m,'Indexing pallet','none','moving',/5 s/);
 s.line.haul={source:'putaway',id:m.id,origin:'bought',qty:1};
 expect(p,m,'Indexing pallet','none','moving',/5 s/);
 s.line.haul=null;
 a.transfer=0;a.local=3;
 expect(p,m,'Pallet staged','none','ok');
 a.staged=0;a.local=0;a.bought=4;
 expect(p,m,'Ready to stage','stage','wait',/4 pre-machined blanks/);
 requestStock(p,m,4);
 s.shifts=1;s.shiftHours=8;s.minutes=600;
 expect(p,m,'Off shift','none','wait');
 a.local=m.target;
 expect(p,m,'Lot supplied','none','ok')
}
{
 const p=floor('mill','mill','mill'),s=p.shop,m=p.bays[2];
 s.line.saw=true;
 for(const v of p.bays)v.stock.method='saw';
 m.stock.square=2;
 expect(p,m,'Saw feed queued','stock','wait');
 const max=s.shipping.limits.forks;
 s.shipping.limits.forks=s.shipping.limits.pallet+5;
 expect(p,m,'Forklift limit exceeded','none','blocked',/full length/);
 s.shipping.limits.forks=max;
 dispatch(p);
 expect(p,m,'Collecting material','stock','moving',/rack to the saw/);
 haul(p,'duration');dispatch(p);
 expect(p,m,'Cutting blanks','stock','moving');
 serve(p,sawCycle(s.line,m));
 m.stock.autoStage=true;m.stock.ordered=2;m.stock.due=0;
 expect(p,m,'Auto-staging queued','stage','wait',/1 cut blank/);
 dispatch(p);
 assert.equal(s.line.haul.source,'cut');
 expect(p,m,'Collecting material','stage','moving',/saw to the mill dock/)
}
console.log('PASS · material status, lot reservations, shared staff, saw, warehouse, bar magazine and dock');
