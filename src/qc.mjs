import {climateDefaults,lab,inBand} from './climate.mjs';
import {roundBay,floorPlan,floorWalker,sampleSeconds} from './quality-rounds.mjs';
import {coversPost} from './shift-roster.mjs';

// The first inspector is reserved for the release bench. Floor inspectors
// get a separate production-based sample budget for each work order.
export const qcActive=p=>p.bays.some(m=>!m.outside)||p.shop.shipping.lots.some(v=>v.check);
export const qcDefaults=()=>({...climateDefaults(),people:1,wage:32,elapsed:0,samples:0,findings:0,lanes:[],history:[]});
const roundMinutes=10;
export function readQC(src,p,n){
 const q=p.shop.qc=qcDefaults(),v=src.qc;
 if(v==null)return;
 const invalid=()=>{throw Error('Invalid final QC department')};
 if(v.hvac!==undefined){
   if(typeof v.hvac!=='boolean')invalid();
   for(const [key,max] of [['temperature',60],['humidity',100],['stable',lab.stable]]){
     n(v[key],0,max);q[key]=v[key]
   }
   q.hvac=v.hvac;if(!q.hvac||!inBand(q))q.stable=0
 }
 q.people=Math.min(p.bays.length+1,n(v.people,1,21,true));
 q.wage=n(v.wage,1,150,true);
 n(v.elapsed,0,1e12);q.elapsed=v.elapsed;
 q.samples=n(v.samples,0,1e12,true);q.findings=n(v.findings,0,q.samples,true);
 if(!Array.isArray(v.history)||v.history.length>20||v.history.length>v.samples)invalid();
 q.history=v.history.map(row=>{
   if(typeof row.fail!=='boolean')invalid();
   const visit=n(row.visit,0,1e12,true);
   const stamp=row.stamp??visit*roundMinutes;
   n(stamp,0,q.elapsed+1e-6);
   return {id:n(row.id,1,1e8,true),batch:n(row.batch,1,1e9,true),part:n(row.part,1,1e7,true),
     person:n(row.person,1,20,true),...(row.employee!=null?{employee:n(row.employee,1,1e9,true)}:{}),
     visit,stamp,minute:n(row.minute,0,1e12,true),fail:row.fail}
 });
 if(v.lanes===undefined){
   // Legacy saves retain only the most recent twenty sample results.
   for(const m of p.bays){
     const logs=q.history.filter(r=>r.id===m.id&&r.batch===m.batch&&r.part<=m.done);
     if(logs.length)q.lanes.push({id:m.id,batch:m.batch,checked:logs.length,findings:logs.filter(r=>r.fail).length})
   }
   return
 }
 if(!Array.isArray(v.lanes)||v.lanes.length>20)invalid();
 for(const row of v.lanes){
   const id=n(row.id,1,1e8,true),batch=n(row.batch,1,1e9,true);
   const m=p.bays.find(b=>b.id===id&&b.batch===batch);
   if(!m)continue;
   if(q.lanes.some(r=>r.id===id))invalid();
   const checked=n(row.checked,0,Math.min(q.samples,m.done),true);
   const record={id,batch,checked,findings:n(row.findings,0,Math.min(checked,q.findings),true)};
   if(row.pending&&src.personnel?.flex){
     const a=row.pending;
     if(typeof a.fail!=='boolean')invalid();
     n(a.elapsed,0,sampleSeconds);
     record.pending={part:n(a.part,1,m.done,true),fail:a.fail,elapsed:a.elapsed}
   }
   q.lanes.push(record)
 }
}
export function currentSample(p,j){
 const q=p.shop.qc;
 const log=q.history.find(v=>v.person===j+1);
 if(!log||q.elapsed-log.stamp>roundMinutes)return null;
 const m=p.bays.find(b=>b.id===log.id&&b.batch===log.batch);
 return m&&floorWalker(p,m)===j?log:null
}
export function assigned(p,j){
 const log=currentSample(p,j);
 if(log)return p.bays.find(m=>m.id===log.id);
 return p.bays[roundBay(p,j,Math.floor(p.shop.qc.elapsed/roundMinutes))]||null
}
export function samplePart(p,m,first,count=1){
 const s=p.shop,q=s.qc;
 if(s.personnel?.flex?!coversPost(s,'round:'+m.id):q.people<2)return null;
 const {next}=floorPlan(p,m);
 if(!next||next>m.done+count)return null;
 let record=q.lanes.find(r=>r.id===m.id&&r.batch===m.batch);
 if(!record){
   q.lanes=q.lanes.filter(r=>p.bays.some(b=>b.id===r.id&&b.batch===r.batch));
   record={id:m.id,batch:m.batch,checked:0,findings:0};q.lanes.push(record)
 }
 if(s.personnel?.flex){
   // A nest holds one piece. Record the check only after the worker has
   // walked to this bay and spent the full measurement time there.
   if(record.pending)return null;
   const fail=!!(m.force&&next===m.done+1||m.every&&next%m.every===0);
   return record.pending={part:next,fail,elapsed:0}
 }
 const person=floorWalker(p,m)+1;
 if(!person)return null;
 // Allow 25 simulated seconds to gauge and five to walk each bay.
 // A tick covers at most 15 seconds. If a worker is still occupied,
 // select the next available piece instead of logging a missed check.
 const last=q.history.find(v=>v.person===person);
 const from=last?p.bays.findIndex(b=>b.id===last.id):-1;
 const walk=from===-1?0:5*Math.abs(p.bays.indexOf(m)-from);
 const wait=last?(last.stamp-q.elapsed+s.minutes-first)*60+25+walk:0;
 const part=Math.max(next,m.done+1+Math.ceil((wait-1e-7)/m.cycle));
 if(part>m.done+count)return null;
 const time=first+(part-m.done-1)*m.cycle/60,stamp=q.elapsed+(time-s.minutes);
 const visit=Math.floor(stamp/roundMinutes),fail=!!(m.force&&part===m.done+1||m.every&&part%m.every===0);
 q.samples++;record.checked++;
 if(fail){q.findings++;record.findings++}
 const log={id:m.id,batch:m.batch,part,person,visit,stamp,minute:Math.floor(time),fail};
 q.history.unshift(log);q.history.length=Math.min(q.history.length,20);
 return log
}
