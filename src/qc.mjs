import {climateDefaults,lab,inBand} from './climate.mjs';
import {roundBay} from './quality-rounds.mjs';

// The first inspector is reserved for the release bench. Further positions
// cover contiguous groups of bays and sample new work during a ten-minute visit.
export const qcActive=p=>p.bays.some(m=>!m.outside)||p.shop.shipping.lots.some(v=>v.check);
export const qcDefaults=()=>({...climateDefaults(),people:1,wage:32,elapsed:0,samples:0,findings:0,history:[]});
export const roundMinutes=10;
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
   return {id:n(row.id,1,1e8,true),batch:n(row.batch,1,1e9,true),part:n(row.part,1,1e7,true),
     person:n(row.person,1,20,true),visit:n(row.visit,0,1e12,true),minute:n(row.minute,0,1e12,true),fail:row.fail}
 })
}
export function assigned(p,j,visit=Math.floor(p.shop.qc.elapsed/roundMinutes)){
 const q=p.shop.qc;
 if(j>=q.people-1)return null;
 return p.bays[roundBay(p,j,visit)]||null
}
export function samplePart(p,m,minute){
 const q=p.shop.qc,visit=Math.floor(q.elapsed/roundMinutes);
 if(q.people<2)return null;
 for(let j=0;j<q.people-1;j++){
   if(assigned(p,j,visit)!==m)continue;
   if(q.history.some(v=>v.visit===visit&&v.person===j+1))break;
   const part=m.done+1,fail=!!(m.force||m.every&&part%m.every===0);
   q.samples++;if(fail)q.findings++;
   q.history.unshift({id:m.id,batch:m.batch,part,person:j+1,visit,minute:Math.floor(minute),fail});
   q.history.length=Math.min(q.history.length,20);
   return {fail}
 }
 return null
}
