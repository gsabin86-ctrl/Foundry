import assert from 'node:assert/strict';
import {initial,readPlan,insert,unit} from '../src/shop.mjs';
import {emptyFloor} from '../src/shops.mjs';
import {setupMode} from '../src/management.js';
import {bookChange,careerStatus,machinePrice,moveQuote} from '../src/career.mjs';
import {transportCost,cartPrice,mainBeltPrice,branchPrice} from '../src/transport-cost.mjs';
import {capacity} from '../src/ops.mjs';
import {switchTransport,cartStatus} from '../src/carts.mjs';
import {shiftTotals} from '../src/shift-roster.mjs';

function start(mode){
 const p=emptyFloor(initial());
 p.shop.phase3=280;
 assert(setupMode(p,mode).ok);
 return readPlan(p)
}
function buy(p,edit,expected){
 const draft=structuredClone(p);
 edit(draft);
 const verified=readPlan(draft);
 const bill=bookChange(p,verified);
 assert(bill.ok);assert.equal(bill.cost,expected);
 assert.equal(bill.cash,careerStatus(verified).cash);
 return readPlan(verified)
}
for(const mode of ['hard','medium','easy']){
 const p=start(mode);
 assert.equal(p.shop.transport,'cart');
 assert.equal(p.shop.personnel.workers.length,1);
 assert.equal(transportCost(p),0);
 const m=unit('mill',1);
 assert.equal(machinePrice(m,p),machinePrice(m)+cartPrice);
 const cart=buy(p,q=>assert(insert(q,m)),machinePrice(m,p));
 const worker=cart.shop.personnel.workers[0];
 assert(worker.tasks.includes('cart:1'));
 assert.equal(shiftTotals(cart).pay,worker.wage);
 const info=cartStatus(cart,cart.bays[0]);
 assert(info.target>=1&&info.target<=info.capacity);
 const size=buy(cart,q=>{q.bays[0].cartBatch=1},0);
 assert.equal(cartStatus(size,size.bays[0]).target,1);
 const quote=mainBeltPrice+branchPrice;
 const belt=buy(size,q=>switchTransport(q,'belt'),quote-.6*cartPrice);
 assert.equal(belt.shop.transport,'belt');
 assert.equal(transportCost(belt),quote);
 assert.equal(capacity(belt).equipment-capacity(cart).equipment,quote-cartPrice);
 assert.deepEqual(shiftTotals(belt),shiftTotals(cart));
 assert(!belt.shop.personnel.workers[0].tasks.includes('cart:1'));
 // The shop pays only for the new branch when adding another cell.
 const both=buy(belt,q=>assert(insert(q,m)),machinePrice(m)+branchPrice);
 const smaller=buy(both,q=>q.bays.pop(),-.6*(machinePrice(m)+branchPrice));
 const relocated=structuredClone(smaller);
 relocated.depth+=20;
 const move=moveQuote(smaller,relocated.width,relocated.depth);
 assert.equal(bookChange(smaller,relocated,{relocate:true}).cost,move.cost);
 assert.equal(transportCost(relocated),quote);
 const back=buy(smaller,q=>switchTransport(q,'cart'),cartPrice-.6*quote);
 assert.deepEqual(shiftTotals(back),shiftTotals(cart));
 assert(back.shop.personnel.workers[0].tasks.includes('cart:1'));
 const repeat=buy(back,()=>{},0);
 assert.equal(careerStatus(repeat).cash,careerStatus(back).cash)
}
{
 const p=start('hard'),cash=careerStatus(p).cash;
 p.shop.career.supplies=cash-mainBeltPrice+1;
 const next=structuredClone(p);
 switchTransport(next,'belt');
 const before=structuredClone(next);
 const denied=bookChange(p,next);
 assert.equal(denied.ok,false);assert.equal(denied.shortfall,1);
 assert.deepEqual(next,before);
 assert.equal(p.shop.transport,'cart')
}
{
 // Existing floors keep the old installation without a retroactive
 // purchase or a free resale payout. Creative purchases are always free.
 const p=start('medium');
 delete p.shop.transport;
 const old=readPlan(p);
 assert.equal(transportCost(old),0);
 const cell=unit('turn',1);
 const legacy=buy(old,q=>assert(insert(q,cell)),machinePrice(cell));
 buy(legacy,q=>switchTransport(q,'cart'),cartPrice);
 const creative=readPlan(initial());
 const pay=shiftTotals(creative);
 const cart=buy(creative,q=>switchTransport(q,'cart'),0);
 assert.deepEqual(shiftTotals(cart),pay);
 const belt=buy(cart,q=>switchTransport(q,'belt'),0);
 assert.deepEqual(shiftTotals(belt),pay)
}
console.log('PASS · cart-first careers, cost per cell, funded and refused upgrades, payroll, moves and legacy saves')
