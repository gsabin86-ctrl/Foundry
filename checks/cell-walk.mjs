import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {defaultDemo} from '../src/shops.mjs';
import {readPlan} from '../src/shop.mjs';
import {advance} from '../src/ops.mjs';
import {handCall} from '../src/cell-pass.mjs';
import {millDock} from '../src/drive.mjs';
import {pickTime,cycleSecond} from '../src/transfer.mjs';
import {floor} from './people-floor.mjs';

// The second plate empties the pick pallet while the prior plate is
// waiting downstream. Twelve more blanks are already on the shuttle.
const p=defaultDemo(),m=p.bays[2],w=p.shop.personnel.workers.find(w=>w.at===m.id);
assert.equal(m.route[0],'cmm');
m.stock.received-=m.stock.local-2;
m.stock.local=2;
assert.equal(m.stock.staged,12);
const scene=floor(p),sample=scene.samples[m.id],cmm=sample.times[0];
const lane=scene.conveyors.find(l=>l.m===m);
const pallet=scene.trays.get(m.id).getObjectByName('Pick pallet');
const position=o=>o.getWorldPosition(new Vector3());
const dt=1/20;
let last,serial,placed,measuring,walking,atStock,indexed,picked,loaded,nearby,released;
// Skip the first cycle and its floor sample. Draw the actual outfeed
// handoff, inspection, walk to the pallet and next load at 20 Hz.
advance(p,(m.cycle+cycleSecond(m,30))/60);
for(let i=0;i<110/dt&&!released;i++){
 advance(p,dt/60);
 const person=scene.draw().get(w.id);
 assert(person,'The machinist must remain visible during the handoff');
 const here=position(person);
 if(last)assert(here.distanceTo(last)<.15,'The machinist jumped at '+p.shop.minutes*60+' s');
 last=here;
 const call=handCall(m);
 const parts=sample.pallets.filter(o=>o.serial===2&&o.visible&&o.payload.visible);
 if(call?.a.n===2&&call.a.t>=call.pass.close&&call.a.t<call.pass.release){
   assert.equal(parts.length,1);
   const grip=position(person.children[3]).lerp(position(person.children[10]),.5);
   assert(grip.distanceTo(parts[0].partCenter())<1e-6,'The plate must travel between the hands');
   serial=parts[0]
 }
 if(!serial)continue;
 assert(parts.length===1&&parts[0]===serial,'Exactly one copy of plate 2 must remain on the line');
 if(loaded){
   // After clearing deburr, collect the next plate from the CMM
   // without a detour back to the mill window or stock table.
   if(call?.pass===sample.delivery&&call.a.t>=call.pass.release){
     if(call.a.n===1)nearby=true;
     if(call.a.n===2)released=true
   }
   if(nearby)assert(here.x>=cmm.x-.1,'Walked past a ready CMM pickup');
   continue
 }
 const center=serial.partCenter();
 const onGauge=Math.abs(center.x-cmm.x)<1e-6&&Math.abs(center.z-lane.z)<1e-6;
 if(onGauge)placed=true;
 if(!placed)continue;
 assert(onGauge,'Plate left the CMM without a pickup');
 if(w.at==null&&w.to===m.id&&here.x<cmm.x-.2){
   walking=true;
   if(cmm.current?.o===serial){
     const probe=cmm.program.at(cmm.current.elapsed);
     assert(Math.abs(probe.z-cmm.update.bridge.position.z)<1e-6);
     if(probe.contact&&!measuring){
       const resumed=floor(readPlan(JSON.parse(JSON.stringify(p))));
       const next=position(resumed.draw().get(w.id));
       assert(next.distanceTo(here)<1e-6,'Reload changed the origin of the walk from the CMM');
       measuring=true
     }
   }
 }
 if(Math.abs(here.x-millDock.x)<.05)atStock=true;
 if(atStock&&!picked){
   assert(!call||call.a.n===2&&call.a.t>=call.pass.release,'The next job at the pallet must be feeding the mill');
   assert(Math.abs(here.x-millDock.x)<.10,'Walked away from the blanks empty-handed');
   if(m.stock.transfer>0)indexed=true;
   if(m.seconds>=pickTime&&m.stock.local===12){
     assert.equal(pallet.userData.blankCount,11);
     assert(sample.tending.held);
     picked=true
   }
 }
 if(picked&&sample.tending?.loaded)loaded=true
}
assert(placed&&walking&&measuring,'CMM must start after placement while the machinist is returning');
assert(indexed&&picked&&loaded,'Expected one pallet index and the next mill load');
assert(nearby&&released,'Both plates must continue down the line during the next cut');
console.log('PASS · VM-03 plate visibility, inspection during return, staged blanks and direct reload');
