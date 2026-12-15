import {climateReady} from './climate.mjs';
import {timeAtPost} from './conveyor.mjs';
export {nextInspection,inspectionQueue} from './conveyor.mjs';
import {checkSeconds} from './shipping.mjs';
import {workerFor} from './shift-roster.mjs';
import {sampleSeconds} from './quality-rounds.mjs';

function remaining(p,key,startedOnly=false){
 if(typeof key!=='string')return Infinity;
 const s=p.shop;
 if(key==='qc:0'){
   if(!climateReady(s))return Infinity;
   const c=s.shipping,lot=c.lots.find(v=>v.check);
   const check=lot&&(!startedOnly||c.time>1e-8)?checkSeconds[lot.inspection]-c.time:Infinity;
   return Math.min(check,timeAtPost(p,key,startedOnly))
 }
 if(key.startsWith('round:')){
   const id=+key.slice(6);
   const sample=s.qc.lanes.find(r=>r.id===id&&p.bays.some(m=>m.id===id&&m.batch===r.batch))?.pending;
   if(sample&&(!startedOnly||sample.elapsed>1e-8))return sampleSeconds-sample.elapsed
 }
 if(key.startsWith('finish:'))return timeAtPost(p,key,startedOnly);
 return Infinity
}
export const inspectionDemand=(p,key)=>remaining(p,key)<Infinity;
export const inspectionBusy=(p,key)=>remaining(p,key,true)<Infinity;
export const inspectionBoundary=(p,key)=>remaining(p,key);

export function advanceInspections(p,seconds){
 const s=p.shop,q=s.qc;
 if(!s.personnel?.flex||seconds<=0)return;
 for(const r of q.lanes){
   const a=r.pending,worker=a&&workerFor(p,'round:'+r.id);
   if(!worker)continue;
   const i=p.bays.findIndex(m=>m.id===r.id&&m.batch===r.batch);
   if(i<0)continue;
   const consumed=Math.min(seconds,sampleSeconds-a.elapsed);
   a.elapsed+=consumed;
   if(a.elapsed<sampleSeconds-1e-8)continue;
   const stamp=q.elapsed+consumed/60;
   q.samples++;r.checked++;
   if(a.fail){q.findings++;r.findings++}
   q.history.unshift({id:r.id,batch:r.batch,part:a.part,person:i+1,employee:worker.id,visit:Math.floor(stamp/10),
     stamp,minute:Math.floor(s.minutes+consumed/60),fail:a.fail});
   q.history.length=Math.min(q.history.length,20);
   delete r.pending
 }
}
