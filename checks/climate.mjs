import assert from 'node:assert/strict';
import {initial,readPlan,insert,unit} from '../src/shop.mjs';
import {emptyFloor} from '../src/shops.mjs';
import {advance,capacity} from '../src/ops.mjs';
import {climateReady,inBand,lab,climateDefaults,climateLabel} from '../src/climate.mjs';
import {accept,serveDock,sumLots} from '../src/shipping.mjs';

const p=emptyFloor(initial()),s=p.shop,c=s.shipping,q=s.qc;
assert.equal(capacity(p).power[0][1],s.base3+s.airAmps+lab.amps);
insert(p,unit('mill',1));const m=p.bays[0];
assert(climateReady(s));
for(const [temperature,humidity,ok] of [[19,35,true],[21,55,true],[18.99,45,false],[20,55.01,false],[20,34,false]]){
 assert.equal(inBand({temperature,humidity}),ok)
}
c.carton.pieces=1; // Check an individual release during an environmental hold.
m.inspection='cmm';accept(s,m,3);s.processed+=3;
serveDock(s,90);assert.equal(c.inspected,1);assert.equal(c.time,15);
q.hvac=false;assert(!climateReady(s));
advance(p,60);
assert(q.temperature>26&&q.humidity>60);assert.equal(q.stable,0);
assert.equal(s.line.packed,1);assert.equal(sumLots(c,'check'),2);assert.equal(c.time,15);
assert(capacity(p).alerts.some(([k])=>k==='qc'));
const copy=readPlan(p);assert.deepEqual(copy.shop.qc,q);
q.hvac=true;assert.match(climateLabel(s),/Recovering/);
for(let i=0;!inBand(q)&&i<240;i++)advance(p,.25);
assert.match(climateLabel(s),/Stabilizing/);
advance(p,9.75);assert(!climateReady(s));assert.equal(c.time,15);
advance(p,.25);assert(climateReady(s));advance(p,1);
assert.equal(c.inspected,2);assert.equal(sumLots(c,'check'),1);
assert(!capacity(p).alerts.some(([k])=>k==='qc'));
for(const k of Object.keys(climateDefaults()))delete q[k];
assert(climateReady(readPlan(p).shop));
Object.assign(q,climateDefaults());q.humidity=101;assert.throws(()=>readPlan(p));
q.humidity=70;assert.equal(readPlan(p).shop.qc.stable,0);
console.log('PASS · climate capacity, inspection hold, packing continuity, recovery, reload and legacy defaults')
