import {packLanes,robotPacking,stationLot,lotCapacity,packSeconds,sealSeconds,sendAt,checkSeconds,outsourceActive,outsourceLot} from './shipping.mjs';
import {staffed,onShift} from './materials.mjs';
import {climateReady} from './climate.mjs';
import {packingSpot} from './pack-layout.mjs';
import {active} from './ops.mjs';

// The floor clock uses minutes. The motion clock uses playback seconds.
// Follow the actual pick, including the first frame after inspection or
// a fresh cut. At the end of sealing, hand the next pick a fresh frame.
export function packingTime(p,minutes,delta,eye,radius){
 const s=p.shop,l=s.line,c=s.shipping,lanes=packLanes(p);
 let seconds=minutes*60;
 const staffedNow=staffed(s,'packer');
 const nextCheck=onShift(s)&&climateReady(s)&&c.lots.find(v=>v.check);
 for(let i=outsourceActive(p)?-1:0;i<lanes.length;i++){
   const {x,z}=packingSpot(p,i);
   if(Math.hypot(eye.x-x,eye.z-z)>radius)continue;
   const outside=i<0,m=lanes[i],robot=robotPacking(m);
   const v=outside?outsourceLot(c):stationLot(c,lanes,i);
   const travelling=v?.close>=sendAt&&(outside||v.pad>=0);
   if(!robot&&!staffedNow&&!travelling)continue;
   const cap=v?lotCapacity(c,v,outside?v:m):0;
   const close=v?.filled&&(v.filled===cap||v.seal&&v.filled>=v.seal||
     v.closed&&!v.check&&!v.hold&&v.ready===v.filled);
   if(v?.close||close){
     if(!outside&&v.pad<0&&v.close>=sendAt)continue;
     const duration=sealSeconds(l,robot);
     seconds=Math.min(seconds,delta*Math.min(3,duration/4),(1-v.close)*duration);
   }else if(v&&cap&&(l.cartons||v.open)&&(v.pick||v.ready>v.filled)){
     seconds=Math.min(seconds,delta*packSeconds(l,robot)/(robot?2.8:4));
   }else if(outside){
     for(const cell of p.bays)if(cell.outside&&active(s,cell)){
       const until=cell.cycle-cell.seconds;
       if(until>1e-6)seconds=Math.min(seconds,until)
     }
   }else if(nextCheck&&!nextCheck.assembly){
     const until=checkSeconds[nextCheck.inspection]-c.time;
     if(until>1e-6)seconds=Math.min(seconds,until)
   }
 }
 return seconds/60
}

// At overview speed several pieces can be booked in one frame. Sample
// a complete stroke instead of scrubbing the arm through every receipt.
// Never queue up visual debt. Only the inventory owns the carton count.
export function packingMotion(robot){
 const duration=robot?2.8:4;
 let stroke=null,last=null,open,index,phase;
 return (time,enabled,v,box)=>{
   const first=last===null;
   let step=first?0:Math.max(0,Math.min(.36,time-last))/duration;
   const following=v?.open===open&&v?.filled===index&&v?.pick-phase<=step+1e-7;
   open=v?.open;index=v?.filled;phase=v?.pick;
   last=time;
   if(!enabled)return null;
   if(stroke){
     const same=v?.open===stroke.open&&v?.filled===stroke.index&&v.pick;
     const end=stroke.u+step;
     stroke.u=same&&v.pick>=stroke.u&&v.pick<=end+1e-7?v.pick:end;
     if(stroke.u>=1-1e-7){step=Math.max(0,end-1);stroke=null}
   }
   if(!stroke&&v?.pick&&box){
     // After zooming in mid-stroke, rejoin the next real part at its
     // nest. Starting another sampled swing here would stay out of phase.
     if(following&&v.pick>step+1e-7)return null;
     const u=first?v.pick:Math.min(step,v.pick);
     stroke={u,index:v.filled,open:v.open,target:box.target(v.filled),pieceSize:box.pieceSize,clearance:box.clearance}
   }
   return stroke
 }
}
