import {jetProgram} from './jet-path.mjs';
import {availableWater} from './fluids.mjs';
import {cutStart as start} from './transfer.mjs';

// Gameplay assumptions for one cutting head. The table arrives filled.
// The supply is metered at the nozzle, independent of the catcher bath.
export const garnetCapacity=100,garnetPrice=.55,waterGpm=1,garnetLpm=.75;
export const jetService=()=>({garnet:garnetCapacity,used:0,water:0,offcuts:0});
export function readJet(m,raw,n){
 const record=m.jet=jetService();
 for(const key in record){
   n(raw?.[key],0,key==='garnet'?garnetCapacity:1e12);
   record[key]=raw[key]
 }
 if(m.auto||m.oil||m.press||m.phase!==3||m.highPressure||m.tank.auto)throw Error('Invalid 55100 package')
}
const windows=new WeakMap();
// Coalesce contiguous segments. A wheel may have hundreds of line moves
// but only a handful of on/off intervals.
function spans(m){
 const q=jetProgram(m);
 if(!windows.has(q)){
   const result=[];
   for(const b of q.moves){
     if(!b.jet)continue;
     if(result.at(-1)?.[1]===b.start)result.at(-1)[1]=b.end;
     else result.push([b.start,b.end])
   }
   windows.set(q,result)
 }
 return windows.get(q)
}
export function jetStop(s,m){
 if(m.kind!=='jet'||m.done>=m.target||m.seconds>=start+spans(m).at(-1)[1]-1e-8)return '';
 if(!s.water)return 'Water disconnected';
 if(availableWater(s)<1e-8)return 'Daily water limit';
 return m.jet.garnet<1e-8?'Refill garnet':''
}
// Stop at the exact exhaustion point. Do not charge idle, handling,
// rapid positioning or time in the separate simulator.
export function runJet(s,m,seconds){
 let budget=60*Math.min(availableWater(s)/waterGpm,m.jet.garnet/garnetLpm);
 let spent=0,until=m.seconds+seconds;
 const ranges=spans(m);
 outer:for(let offset=start;offset<until;offset+=m.cycle){
   for(const [a,b] of ranges){
     const from=Math.max(m.seconds,offset+a),to=Math.min(until,offset+b);
     if(to<=from)continue;
     if(to-from>=budget){
       until=from+budget;spent+=budget;break outer
     }
     spent+=to-from;budget-=to-from
   }
 }
 const water=waterGpm*spent/60,abrasive=garnetLpm*spent/60;
 s.fluids.waterToday+=water;s.fluids.waterUsed+=water;
 m.jet.water+=water;m.jet.used+=abrasive;
 m.jet.garnet=Math.max(0,m.jet.garnet-abrasive);
 m.tank.hours+=spent/3600;
 return Math.max(0,until-m.seconds)
}
