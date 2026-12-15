import assert from 'node:assert/strict';
import {machineState} from '../src/machine-state.mjs';
import {active,advance} from '../src/ops.mjs';
import {barDeliveryFloor,workpieceFloor} from '../src/shops.mjs';
import {initial,readPlan} from '../src/shop.mjs';
import {fill} from '../src/fluids.mjs';

function check(s,m,state,reason){
 const result=machineState(s,m);
 assert.equal(result.state,state,m.kind+' · '+result.reason);
 assert.equal(result.state==='production',active(s,m));
 if(reason)assert.match(result.reason,reason)
}

{
 const p=workpieceFloor(),s=p.shop;
 for(const m of p.bays){
   check(s,m,'production');
   m.stock.local=0;check(s,m,'idle',/stock/);
   m.stock.staged=2;check(s,m,'idle',/tray|bar/);
   m.stock.local=1;check(s,m,'production');
   m.done=m.target;check(s,m,'idle',/Complete/)
 }
}
{
 const p=initial(),s=p.shop,[swiss,,mill,five]=p.bays;
 const now=swiss.seconds;
 swiss.headDoor='open';check(s,swiss,'alarm',/Headstock/);
 advance(p,1/60);assert.equal(swiss.seconds,now);assert(mill.seconds>0);
 const opened=readPlan(structuredClone(p));check(opened.shop,opened.bays[0],'alarm',/Headstock/);
 swiss.headDoor='reset';advance(p,1/60);assert.equal(swiss.seconds,now);check(s,swiss,'alarm',/Restart/);
 delete swiss.headDoor;check(s,swiss,'production');
 // Changing an interlock while the shop clock is stopped still updates the lamp.
 five.guard='open';check(s,five,'alarm',/Gate/);
 five.guard='reset';check(s,five,'alarm',/Restart/);
 const saved=readPlan(structuredClone(p));
 check(saved.shop,saved.bays[3],'alarm',/Restart/);
 five.guard='run';check(s,five,'production');
 swiss.stock.diameter*=2;check(s,swiss,'alarm',/stock/);
 swiss.stock.diameter/=2;
 swiss.tank.oil=.85*swiss.tank.size;check(s,swiss,'production');
 swiss.tank.oil=.75*swiss.tank.size;check(s,swiss,'alarm',/Coolant/);
 assert(fill(s,swiss));check(s,swiss,'production');
 mill.stock.operator=false;check(s,mill,'idle',/Operator/);
 mill.stock.operator=true;mill.finishing[1].assigned=false;
 check(s,mill,'idle',/Finishing/);
 s.shifts=1;s.minutes=60*s.shiftHours;
 check(s,mill,'idle',/Off shift/);check(s,swiss,'production',/Lights out/);
 swiss.lights=false;check(s,swiss,'idle',/Off shift/)
}
{
 const p=initial(),s=p.shop,[press,m]=p.bays;
 m.hopper=.9*m.boxLimit;check(s,m,'production');
 s.run={id:m.id,placed:false};check(s,m,'idle',/service/);
 m.hopper=m.boxLimit;check(s,m,'alarm',/full/);
 m.hopper=0;check(s,m,'idle',/service/);
 s.run.placed=true;check(s,m,'production');
 s.freight.jobs.push({id:press.id});check(s,press,'idle',/Sack/)
}
{
 // An empty magazine goes idle until the first bar is seated. Loading
 // additional bars must never switch a cutting machine back to yellow.
 const p=barDeliveryFloor(),s=p.shop,[m]=p.bays;
 check(s,m,'idle',/delivery/);
 let topOff=false;
 for(let i=0;i<1200&&!topOff;i++){
   advance(p,.05);
   check(s,m,m.stock.local?'production':'idle');
   topOff=m.stock.local>0&&m.stock.transfer>0
 }
 assert(topOff)
}
console.log('Machine states · production, idle, alarm, lamp recovery and live magazine top-off passed');
