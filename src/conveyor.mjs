// Route clocks are in shop seconds. A carrier owns its clock from release
// to handoff, independent of the next cycle, visibility and camera previews.
import {handCall,setHandCall} from './cell-pass.mjs';
import {freeCut,tendingBoundary} from './tending.mjs';
import {walkTime} from './crew-path.mjs';
import {cycleSecond,depositTime} from './transfer.mjs';
import {walkSaving,handRemaining} from './carry.mjs';
import {dry} from './fluids.mjs';
import {stockFits} from './workpieces.mjs';
import {cartFull,advanceCart,cartOwns,onGauge,cartAway} from './carts.mjs';
import {localItems,advanceCutoffs,lastStroke,transferAt} from './local-flow.mjs';
import {advanceRail,railReleased,riding,backSeconds,returnHome} from './rail.mjs';
import {routePlan} from './process-route.mjs';
import {gateHold,handLoading,handPost} from './handling.mjs';
import {hasOperator,cartCrew} from './materials.mjs';
import {finishReady,finishStaffed,warming} from './shift.mjs';
import {millDockBusy,roundStock} from './drive.mjs';
import {workerFor} from './shift-roster.mjs';
import {coversPost} from './presence.mjs';
import {floorPlan} from './quality-rounds.mjs';
import {rackFull,seatingSeconds,returnSeconds} from './outfeed.mjs';
import {credit,trayGood} from './trays.mjs';
import {sumLots} from './shipping.mjs';
const liveBelts=new WeakMap(),plans=new WeakMap();
const spacing=.73,eps=1e-8;
// A separately assigned loader can top up the magazine while the
// machinist seats a part or transfers a bin at the other end.
const tenderAway=(s,m)=>!hasOperator(s,m)||!s.personnel?.flex&&(handLoading(m)||cartCrew(s,m)==='operator');
const count=n=>Number.isSafeInteger(n)&&n>=0&&n<=1e7;
export function readPhases(phases){
 if(!Array.isArray(phases))return [];
 const result=[];
 for(const pair of phases.slice(0,20)){
   if(!Array.isArray(pair)||!Number.isInteger(pair[0]))continue;
   const [id,v]=pair;
   // Older shops stored just the phase of a single carrier.
   if(Number.isFinite(v)&&v>=0&&v<=1){result.push([id,v]);continue}
   if(!v||typeof v.key!=='string'||v.key.length>200||!count(v.done)||!count(v.held)||v.held>v.done||
      !count(v.sent)||v.sent>v.done+1||!Number.isFinite(v.seconds)||v.seconds<0||v.seconds>86400||
      !Array.isArray(v.items)||v.items.length>300||!Array.isArray(v.exceptions)||v.exceptions.length>10000)continue;
   let previous=0;
   const items=[];
   for(const a of v.items){
     if(!a||!count(a.n)||a.n<=previous||a.n>v.sent||!Number.isFinite(a.t)||a.t<0||a.t>600||typeof a.h!=='boolean')break;
     previous=a.n;items.push({n:a.n,t:a.t,h:a.h})
   }
   const b=v.back;
   const back=b&&Number.isFinite(b.from)&&b.from>=0&&b.from<=7&&Number.isFinite(b.t)&&b.t>=0&&b.t<5?{from:b.from,t:b.t}:null;
   if(items.length===v.items.length)result.push([id,{key:v.key,done:v.done,held:v.held,sent:v.sent,seconds:v.seconds,items,...(back?{back}:{}),
     exceptions:v.exceptions.filter(n=>count(n)&&n>v.sent&&n<=v.done)}])
 }
 return result
}

const flowKey=m=>[m.kind,m.batch,m.job,m.material].join('/');
const newFlow=m=>({key:flowKey(m),done:m.done,held:m.held,sent:m.done,seconds:m.seconds,items:[],exceptions:[],pending:0});
// In a shared crew, a cut piece can wait for the person who just made it.
// Keep the real belt queue in the shop save, independent of camera state.
export function readTraffic(raw,p){
 if(!raw.shop?.personnel?.flex)return;
 for(const [i,m] of p.bays.entries()){
   if(m.tray)continue;
   const saved=raw.bays[i]?.conveyor;
   if(saved?.key!==flowKey(m)){m.conveyor=newFlow(m);continue}
   const flow=readPhases([[m.id,saved]])[0]?.[1];
   if(!flow||flow.done!==m.done||flow.held!==m.held||!count(saved.pending)||
     saved.pending>m.done-m.held||saved.pending>m.done-flow.sent+flow.items.length)
     throw Error('Invalid production conveyor');
   flow.pending=saved.pending;m.conveyor=flow
 }
}
export function creditCut(s,m,good,total=good){
 if(!s.personnel?.flex)return credit(s,m,good);
 m.conveyor??=newFlow({...m,done:m.done-total,held:m.held-total+good,seconds:0});
 m.conveyor.pending+=good
}
export function laneState(scene,m,offset,period){
 const key=flowKey(m),old=scene.armPhases.get(m.id);
 if(scene.plan?.shop?.personnel?.flex){
   // Older camera-only carriers were already counted as delivered.
   scene.armPhases.delete(m.id);
   if(m.tray)return newFlow(m);
   return m.conveyor??=newFlow(m)
 }
 if(m.tray){
   // V saves may have already-credited one-piece animations in flight.
   // Keep those as visual-only fixtures. New loads live in the shop plan.
   const legacy=old?.key===key?old.items.filter(a=>a.n<=m.done-m.tray.count):[];
   const state={key,done:m.done,held:m.held,sent:m.done,seconds:m.seconds,items:legacy,exceptions:[]};
   if(legacy.length)scene.armPhases.set(m.id,state);else scene.armPhases.delete(m.id);
   return state
 }
 if(old?.key===key&&old.done<=m.done&&old.held<=m.held&&old.sent<=m.done+Number(offset>0&&m.seconds>=offset))return old;
 const state={key,done:m.done,held:m.held,sent:m.done,seconds:m.seconds,items:[],exceptions:[]};
 const time=typeof old==='number'?old*(period+offset)-offset:0;
 if(m.done&&time>0&&time<period)state.items.push({n:m.done,t:time,h:false});
 scene.armPhases.set(m.id,state);
 return state
}

export function directHandoff(p,lane){
 const {m,state:s}=lane,first=lane.times[0]?.pass;
 if(!first?.pickup||!p.shop.personnel?.flex||m.done>=m.target||s.sent!==m.done)return false;
 const handoff=cycleSecond(m,depositTime);
 if(m.seconds<handoff-2||m.seconds>handoff+1e-7)return false;
 // A floor sample belongs to the inspector. An older part on the
 // landing or at the first station keeps the usual buffer in service.
 if(p.shop.qc.lanes.some(v=>v.id===m.id&&v.batch===m.batch&&v.pending)||
    coversPost(p.shop,'round:'+m.id)&&floorPlan(p,m).next===m.done+1)return false;
 return openFixture(lane,first,s.items,p)&&!s.items.some(a=>a.t<first.end-eps)
}
// Account for every release inside a long frame, including the last
// piece, when production resets the clock to zero.
function arrivals(p,lane,delta){
 const {m,state:s}=lane;
 lane.direct=lane.tender&&directHandoff(p,lane);
 const offset=lane.direct?cycleSecond(m,depositTime):lane.offset;
 const count=m.done-s.done,early=offset?m.cycle-offset:0;
 const tail=count&&m.seconds===0?Math.max(0,delta-count*m.cycle+s.seconds):m.seconds;
 // A floor sample has a single owner. Reserve its serial at discharge
 // even during the mill tender's return, before the cycle is counted.
 const sample=p.shop.personnel?.flex&&p.shop.qc.lanes.find(v=>v.id===m.id&&v.batch===m.batch)?.pending;
 const earlyRelease=offset>0&&m.seconds>=offset-1e-7&&m.done<m.target;
 const due=earlyRelease&&p.shop.personnel?.flex&&coversPost(p.shop,'round:'+m.id)&&floorPlan(p,m).next===m.done+1;
 lane.last=sample?sample.part-1:m.done+Number(earlyRelease&&!due);
 lane.due=delta-tail-early+(s.sent+1-m.done)*m.cycle;
 if(count>0){
   const periodic=lane.inspect&&m.every?Math.floor(m.done/m.every)-Math.floor(s.done/m.every):0;
   const forced=m.held-s.held>periodic;
   // A forced reject belongs to the first part in the interval. A mill
   // may already have deposited it before the counter was incremented.
   const serial=!lane.inspect&&sample?.fail?sample.part:s.done+1;
   if(forced&&s.sent<serial)s.exceptions.push(serial);
   for(const a of s.items)if(a.n>s.done&&a.n<=m.done)a.h=forced&&a.n===serial||!!(periodic&&a.n%m.every===0)
 }
 s.done=m.done;s.held=m.held;s.seconds=m.seconds
}

// A mill fixture is not part of the conveyor queue. Only reserve a
// belt position once the operator commits to loading that belt.
const inCell=u=>u?.lane.delivery?.windowWalk&&u.item.t<u.lane.exit-eps;
function obstructed(fleet,self,[x,z]){
 for(const other of fleet){
   if(other===self||cartOwns(other.lane,other.item)||Math.abs(other.pos[1]-z)>=spacing-eps)continue;
   if(inCell(self)&&!inCell(other))continue;
   if(inCell(other)&&self&&!inCell(self)){
     const l=other.lane;
     if(l.collectAt==null&&other.item.t>l.delivery.start+eps&&!(other.item.h&&l.first>=0)&&
        Math.abs(x-l.exitX)<spacing-eps&&Math.abs(self.pos[1]-l.z)>=spacing-eps)return true;
     continue
   }
   // At minimum shop width, the two parallel tracks by the packing
   // desks have 631 mm centres. The pallets are 590 mm wide.
   const gap=Math.max(x,other.pos[0])>other.lane.out+.6 ? .63 : spacing;
   // A retrofit can put several stationary fixtures at one release
   // point. Let the oldest serial clear first, then restore spacing.
   if(self?.lane===other.lane&&self.item.n<other.item.n&&
      Math.abs(other.pos[0]-self.pos[0])<gap-eps&&Math.abs(other.pos[1]-self.pos[1])<spacing-eps)continue;
   if(Math.abs(other.pos[0]-x)<gap-eps)return true
 }
 return false
}
// The carrier clock includes a legacy empty return. On a staffed mill,
// end the handoff once the hands clear the station. The employee's own
// walk clock takes them from that location to the next actual job.
function handoffEnd(lane,pass){
 return pass===lane.delivery||pass===lane.reject?pass.back:pass.clear
}
function move(fleet,unit,dt,ready){
 const {lane,item}=unit,{gate,dwell,rail,state}=lane;
 if(lane.blocked&&item.t<lane.exchange-eps)return false;
 // Once a load has left the guarded stations the highway runs independently.
 if(lane.hold&&item.t<rail.finish(item))return false;
 if(rail?.mill&&!item.t&&(state.back||state.items.some(a=>riding(rail,a))))return false;
 if(cartOwns(lane,item))return false;
 let time=item.t+dt;
 const call=lane.tender&&handCall(lane.m);
 let landed;
 if(call?.a===item&&dt>0){
   const pass=call.pass,skip=walkSaving(lane.m,pass);
   if(item.t<=pass.start+eps)time+=skip;
   const clear=handoffEnd(lane,pass);
   if(lane.machinist&&item.t<clear-eps&&time>=clear-eps){
     landed=landing(lane,pass);
     time=pass.end
   }else if(skip&&time>=pass.end-skip-eps){
     time=pass.end
   }
 }
 if(lane.collectAt!=null&&!(item.h&&lane.first>=0))time=Math.min(time,lane.collectAt);
 // Do not roll a fixture into the next station without its handler.
 for(const v of lane.times)if(v.pass&&!v.pass.robot&&item.t<v.begin-eps){
   const attending=handCall(lane.m);
   if(item.h&&lane.first>=0&&v.pass.start>=lane.times[lane.first].stop-eps)break;
   if(attending?.a!==item||!lane.tender)time=Math.min(time,Math.max(item.t,v.pass.start));
   else time=Math.min(time,v.begin);
   break
 }
 const finish=lastStroke(lane,item);
 if(finish&&time>=finish.start-eps&&item.t<finish.end-eps){
   const blocked=lane.collectAt!=null&&finish===lane.delivery&&cartAway(lane.m);
   if(blocked||!finish.robot&&(handCall(lane.m)?.a!==item||!lane.tender))
     time=Math.min(time,Math.max(item.t,finish.start))
 }
 // Roll up to the next unstaffed station, or hold the current operation
 // at its exact progress if the shift ended partway through it.
 for(const stage of lane.unstaffed)if(item.t<stage.stop-eps){
   time=Math.min(time,Math.max(item.t,stage.begin));break
 }
 if(!ready&&item.t<gate+dwell-eps)time=Math.min(time,Math.max(item.t,lane.staffedQC?gate:gate-.58));
 // Keep the tray on the transfer for one physical check per pocket.
 // Each return to the belt is a safe handoff for a shared inspector.
 let checks=0;
 if(lane.staffedQC&&item.qty&&time>=gate+dwell-eps){
   const remaining=item.qty-(lane.first>=0?item.bad:0)-(item.checked||0);
   checks=Math.max(0,Math.min(remaining-1,Math.floor((time-gate+eps)/dwell)));
   if(checks)time=Math.max(gate,time-checks*dwell)
 }
 const end=lane.end(item.h);
 let pos=lane.position(Math.min(time,end),item.h);
 // Never let a follower overtake a pallet stopped for a probe, a
 // secondary operation, a merge or a ninety-degree turn. Substeps keep
 // it from jumping across a stopped pallet at accelerated playback.
 if(obstructed(fleet,unit,pos)){
   if(dt<eps||obstructed(fleet,unit,lane.position(item.t+1e-5,item.h)))return false;
   let lo=item.t,hi=time;
   for(let i=0;i<15;i++){
     const mid=(lo+hi)/2;
     if(obstructed(fleet,unit,lane.position(mid,item.h)))hi=mid;else lo=mid
   }
   time=lo;pos=lane.position(time,item.h)
 }
 const old=item.t;
 if(checks)item.checked=(item.checked||0)+checks;
 if(landed&&time>=call.pass.end-eps)lane.machinist.stop=landed;
 unit.pos=pos;item.t=time;
 railReleased(lane,item,old);
 return time>=end-eps
}

function openFixture(lane,pass,list,p){
 if(pass===lane.delivery&&lane.mill&&pass.windowWalk&&lane.collectAt==null){
   // Long routes end beside the main belt. Check traffic from the
   // other cells as well as this one before lifting the last plate.
   const occupied=(line,b)=>{
     if(b.waiting||b.t<line.exit-eps)return false;
     const [x,z]=line.position(b.t,b.h);
     return Math.abs(z-lane.z)<spacing-eps&&Math.abs(x-lane.exitX)<spacing-eps
   };
   if(list.some(b=>occupied(lane,b)))return false;
   if(lane.exitX>lane.out-spacing)for(const [i,m] of p.bays.entries()){
     if(m===lane.m)continue;
     const other=laneFor(p,m,i);
     if(localItems(m).some(b=>occupied(other,b)))return false
   }
   return true
 }
 const target=lane.times.find(v=>v.pass===pass);
 return !target||!list.some(b=>!b.waiting&&!b.routed&&b.t>=target.begin-eps&&b.t<=target.stop+eps)
}

function step(p,lanes,delta,ready){
 if(p.shop.personnel?.flex)ready=ready&&!!workerFor(p,'qc:0')&&!p.shop.shipping.lots.some(v=>v.check);
 const fleet=[];
 for(const lane of lanes){
   const {m,state}=lane;
   lane.hold=lane.rail&&gateHold(m);
   lane.tender=handPost(m)?!!workerFor(p,m.id):!tenderAway(p.shop,m);
   lane.machinist=lane.mill&&!m.auto&&p.shop.personnel?.flex&&workerFor(p,m.id);
   lane.unstaffed=lane.times.filter((_,j)=>!finishReady(p.shop,m,j));
   if(lane.collectAt!=null)advanceCart(p,lane,delta);
   if(!m.tray)arrivals(p,lane,delta);
   for(const item of state.items)if(!cartOwns(lane,item))fleet.push({lane,item,pos:lane.position(item.t,item.h)});
   if(m.tray){
     lane.blocked=lane.hold||lane.exchange>0&&tenderAway(p.shop,m);
     lane.pending=[];
     for(const item of m.tray.loads){
       if(item.routed&&item.t<lane.exit)item.t=lane.exit;
       if(item.waiting)lane.pending.push(item);
       else if(!cartOwns(lane,item))fleet.push({lane,item,pos:lane.position(item.t,item.h)})
     }
     lane.due=!lane.blocked&&lane.pending.length?-lane.pending[0].t:Infinity
   }
 }
 // Leading carriers move first. Downstream progress takes precedence
 // over new launches when a full belt backs up into a machine lane.
 fleet.sort((a,b)=>a.pos[1]-b.pos[1]||b.pos[0]-a.pos[0]);
 const robots=lanes.filter(l=>l.rail&&!l.single&&!l.hold&&!l.mill&&(l.m.tray.loads.length||l.m.tray.picks.length||l.m.tray.back));
 const mills=lanes.filter(l=>l.rail&&!l.hold&&l.mill&&(l.state.back||l.state.items.length||l.state.sent<l.last));
 let elapsed=0;
 do{
   const due=Math.min(...lanes.map(l=>l.m.tray||l.state.sent<l.last?l.due:Infinity));
   if(!robots.length&&!fleet.length&&!mills.some(l=>l.state.back))elapsed=Math.min(delta,Math.max(elapsed,due));
   let dt=Math.min(!robots.length&&fleet.length<=1&&due>delta?Infinity:.16,delta-elapsed);
   // Release the next pallet at the instant the carriage reaches home,
   // even when several complete transfers occur in one display frame.
   for(const l of mills)dt=Math.min(dt,backSeconds(l.rail,l.state));
   elapsed+=dt;
   for(let i=0;i<fleet.length;){
     const u=fleet[i],{lane,item}=u;
     if(!move(fleet,u,dt,ready)){i++;continue}
     const batch=item.qty!=null;
     const items=batch?lane.m.tray.loads:lane.state.items;
     items.splice(items.indexOf(item),1);fleet.splice(i,1);
     if(batch){
       const good=item.qty-item.bad;
       credit(p.shop,{...lane.m,auto:!item.bin},good,item.size,lane.staffedQC?good:0)
     }
     else if(!item.h&&lane.state.pending>0){
       lane.state.pending--;credit(p.shop,lane.m,1,1,lane.staffedQC?1:0)
     }
   }
   for(const lane of robots)lane.due=advanceRail(lane,elapsed,dt);
   for(const lane of lanes){
     const {m,state:s}=lane;
     if(lane.hold||(!m.tray&&s.sent>=lane.last)||lane.due>elapsed+eps)continue;
     const pos=lane.position(0,false);
     if(obstructed(fleet,null,pos))continue;
     let item;
     const age=Math.min(dt,Math.max(0,elapsed-lane.due));
     if(m.tray){
       item=lane.pending.shift();item.waiting=false;item.t=0;
       lane.due=lane.pending.length?-lane.pending[0].t:Infinity
     }else{
       // The serial difference keeps extra individual parts off a full belt.
       const n=++s.sent,forced=s.exceptions[0]===n;
       if(forced)s.exceptions.shift();
       lane.due+=m.cycle;
       // An IPQC failure on an outside-only order was quarantined at
       // the sample table. It cannot be loaded onto the vendor cart.
       if(forced&&!lane.inspect)continue;
       const h=!!(lane.inspect&&(forced||m.every&&n%m.every===0||n>m.done&&m.force));
       item={n,t:0,h};
       // On a clear first stop, continue straight from the unloading
       // stance. A reserved sample or a blocked landing must wait for
       // its own later pickup. Keep this serial through the counter tick.
       const first=lane.times[0]?.pass??lane.delivery;
       if(lane.direct&&n>m.done)item.t=first.across;
       else if(p.shop.personnel?.flex&&n>m.done&&first?.pickup&&lane.tender&&Math.abs(m.seconds-lane.offset)<1e-6&&
          (first!==lane.delivery||!cartAway(m))&&openFixture(lane,first,s.items,p))
         item.t=first.pickup.start;
       s.items.push(item)
     }
     const unit={lane,item,pos};fleet.push(unit);
     move(fleet,unit,age,ready)
   }
   for(const l of mills)returnHome(l.rail,l.state,dt)
 }while(elapsed<delta-eps);
 for(const lane of robots)for(const pick of lane.m.tray.picks)if(pick.t<0)pick.t=0;
 for(const lane of lanes)if(lane.single)advanceCutoffs(p,lane,delta);
 for(const lane of lanes)if(lane.m.tray)for(const item of lane.pending){
   item.t=lane.blocked?Math.max(-seatingSeconds,item.t):Math.min(0,item.t+delta)
 }
}

function modelLane(p,m,i){
 let plan=plans.get(m);
 const key=[i,p.width,p.depth,p.bays.length,p.shop.personnel?.flex,p.shop.transport,m.auto,m.postRobot,m.tray?.size,m.tray?.picks[0]?.h!=null,m.size,m.job,m.material,m.outside,m.inspection,
   m.assembly,m.route,m.finishing.map(v=>v?.staffed),p.bays.map(v=>v.outside)].join('/');
 if(plan?.key!==key){
   plan={...routePlan(p,m,i),key,state:{items:[]}};
   plans.set(m,plan)
 }
 if(m.conveyor)plan.state=m.conveyor;
 return plan
}
export const laneFor=(p,m,i)=>liveBelts.get(p)?.conveyors.find(l=>l.m===m)??modelLane(p,m,i);
// Yield is scheduled at cutoff. A future rejection is still a physical
// workpiece until it actually reaches the hold drawer or quarantine.
export function routeCounts(p,m,i=p.bays.indexOf(m)){
 const t=m.tray,f=m.conveyor;
 const good=t?trayGood(t):f?.pending??0;
 let flagged=0;
 if(m.held&&(t||f)){
   const lane=laneFor(p,m,i),end=lane.first<0?lane.gate+lane.dwell:lane.times[lane.first].stop;
   if(t){
     flagged=t.held+t.picks.filter(a=>a.h).length+(t.buffer?.filter(a=>a.h).length??0);
     for(const a of t.loads)if(a.waiting||a.t<end-eps)flagged+=a.bad
   }else{
     if(lane.inspect&&m.every&&m.done>f.sent)
       flagged=Math.floor(m.done/m.every)-Math.floor(f.sent/m.every);
     flagged+=f.exceptions.length;
     for(const a of f.items)if(a.h&&a.n<=m.done&&(lane.first>=0||a.t<end-eps))flagged++
   }
 }
 return {pending:good+flagged,held:m.held-flagged,released:m.done-m.held-good}
}
// Stop at the exact gripper return or placement, including at night
// and during long skips. A loaded pickup rack can wait for a slow CMM.
export function cutoffBoundary(p,m,i){
 const t=m.tray,a=t.picks[0];
 if(a?.h==null&&!t.back)return Infinity;
 const lane=laneFor(p,m,i);
 if(!lane.single||gateHold(m))return Infinity;
 if(t.back&&lane.rail)return backSeconds(lane.rail,t);
 if(!a)return Infinity;
 const pass=transferAt(lane,a);
 if(pass)return pass.end-a.t;
 const stage=lane.times.find(v=>a.t<v.stop-eps);
 return stage&&finishReady(p.shop,m,lane.times.indexOf(stage))?stage.stop-a.t:Infinity
}
export function readyToLoad(s,m){
 if(m.auto||roundStock(m)||m.seconds>eps||m.done>=m.target)return false;
 const stocked=m.stock.local||m.stock.staged&&!millDockBusy(s.line.haul,m);
 return !!stocked&&!dry(m)&&!warming(s,m)&&!gateHold(m)&&stockFits(m)&&!cartFull(s,m)&&!rackFull(m)
}
function landing(lane,pass){
 return {id:lane.m.id,x:handoffEnd(lane,pass)===pass.clear?pass.toX:pass.fromX}
}
// Only start an optional transfer if there is time to clear the fixture
// AND get back to the mill. Use the actual return path around the guard.
function fitsCut(p,lane,pass,w,delay=0){
 const m=lane.m;
 if(!pass.windowWalk||!freeCut(m)||!p.shop.personnel?.flex)return true;
 const pick={id:m.id,x:pass.fromX};
 let walk=pass.windowWalk.seconds;
 if(w?.pick)walk=w.travel-w.walk;
 else if(w?.stop?.id===m.id)walk=w.stop.x===pick.x?0:walkTime(p,{at:null,to:m.id,stop:w.stop,pick});
 const carry=handoffEnd(lane,pass)-pass.arrive;
 const back=walkTime(p,{at:null,to:m.id,stop:landing(lane,pass)});
 return Math.max(delay,walk)+carry+back<=tendingBoundary(m)+eps
}
// A short automatic process can finish during the walk to its pickup.
// Head there from the last handoff instead of visiting the mill twice.
export function nearbyPickup(p,m,w){
 if(!freeCut(m))return;
 const lane=laneFor(p,m,p.bays.indexOf(m));
 const list=m.conveyor.items,back=walkTime(p,{at:null,to:m.id,stop:w.stop});
 let best;
 for(const a of list){
   const j=lane.times.findIndex(v=>a.t>=v.begin-eps&&a.t<v.stop-eps);
   if(j<0||finishStaffed(m,j))continue;
   const stage=lane.times[j],left=stage.stop-a.t;
   if(left>2*back||best&&left>=best.left)continue;
   const next=transferAt(lane,{...a,t:stage.stop});
   if(!next||next.robot||next===lane.delivery&&cartAway(m)||!openFixture(lane,next,list,p))continue;
   if(fitsCut(p,lane,next,w,left))best={id:m.id,x:next.fromX,left}
 }
 return best
}
// Take an available part to the next open station, including while a
// closed machine cuts. Never preempt a carry when the spindle stops.
export function prepareHands(p){
 for(const [i,m] of p.bays.entries()){
   setHandCall(m,null);
   if(m.auto&&!handPost(m)||gateHold(m))continue;
   const list=localItems(m);
   if(!list?.length)continue;
   const lane=laneFor(p,m,i);
   if(lane.rail||lane.mill&&!m.auto&&m.stock.transfer>eps)continue;
   const canStart=m.auto||m.seconds<=eps||p.shop.personnel&&freeCut(m);
   // Finish a carry already in hand, then load from the tray or index
   // the adjacent pallet before starting another trip into the line.
   const restart=readyToLoad(p.shop,m);
   const worker=lane.mill&&!m.auto&&p.shop.personnel?.workers.find(w=>(w.to??w.at)===m.id);
   let next;
   for(const a of list){
     if(a.waiting||a.n>m.done&&a.t<=eps||a.routed||cartOwns(lane,a))continue;
     const pass=transferAt(lane,a);
     if(!pass||pass.robot||pass===lane.delivery&&cartAway(m))continue;
     if(a.t>pass.start+eps){next={a,pass};break}
     if(!canStart||restart)continue;
     // Do not pick up a second part for a fixture that is still occupied.
     if(!openFixture(lane,pass,list,p)||!fitsCut(p,lane,pass,worker))continue;
     if(!next||!m.seconds&&a.n===m.done&&pass.start===0)next={a,pass}
   }
   if(next)setHandCall(m,next)
 }
}
export function inspectionQueue(p){
 let count=sumLots(p.shop.shipping,'check');
 if(!p.shop.personnel?.flex)return count;
 for(const [i,m] of p.bays.entries()){
   const items=m.tray?.loads??m.conveyor?.items;
   if(m.outside||!items?.length)continue;
   const lane=laneFor(p,m,i),after=lane.times.at(-1)?.stop??lane.exchange;
   for(const a of items){
     if(a.waiting||a.t<after||a.t>=lane.gate+lane.dwell-eps||a.h&&lane.first>=0)continue;
     if(lane.collectAt!=null&&!(m.cart?.from===m.route.length&&m.cart.ids.includes(a.n)))continue;
     count+=a.qty?a.qty-(lane.first>=0?a.bad:0)-(a.checked||0):1
   }
 }
 return count
}
// Call for a worker only when a real carrier has reached the stop.
export function timeAtPost(p,key,startedOnly=false){
 const final=key==='qc:0',plus=final?null:key.split(':'),j=plus&&+plus[2];
 let left=Infinity;
 for(const [i,m] of p.bays.entries()){
   if(final?m.outside:m.id!==+plus[1]||!finishStaffed(m,j))continue;
   const items=localItems(m);
   if(!items?.length)continue;
   const lane=laneFor(p,m,i);
   const {begin,stop}=final?{begin:lane.gate,stop:lane.gate+lane.dwell}:lane.times[j];
   for(const a of items){
     if(a.waiting||a.h&&lane.first>=0&&(final||j>lane.first))continue;
     if(cartOwns(lane,a)&&!(final&&onGauge(m,a)))continue;
     if((startedOnly?a.t>begin+eps:a.t>=begin-eps)&&a.t<stop-eps)left=Math.min(left,stop-a.t)
   }
 }
 return left
}
// Split a long tick when a carrier reaches a call point. This prevents
// a waiting worker being logged as idle during a short finishing cycle.
export function nextInspection(p){
 let next=Infinity;
 for(const [i,m] of p.bays.entries()){
   const items=localItems(m);
   // A mill deposits the next fixture while its gripper is returning,
   // just before the production counter increments.
   const early=m.done<m.target&&m.conveyor?.sent===m.done&&m.seconds>m.cycle-15;
   if(!items?.length&&!early)continue;
   const lane=laneFor(p,m,i);
   if(early&&lane.offset&&finishStaffed(m,0)){
     const arrival=lane.offset+lane.times[0].begin-m.seconds;
     if(arrival>eps)next=Math.min(next,arrival)
   }
   for(const a of items){
     if(a.waiting||cartOwns(lane,a))continue;
     const held=a.h&&lane.first>=0;
     const pass=transferAt(lane,a);
     if(pass){
       if(pass.robot||handCall(m)?.a===a&&workerFor(p,m.id)){
         const clear=handoffEnd(lane,pass);
         const remaining=handRemaining(m,pass,a.t);
         const early=lane.mill&&!m.auto&&p.shop.personnel?.flex&&a.t<clear-eps;
         next=Math.min(next,early?clear-a.t-(a.t<=pass.start+eps?walkSaving(m,pass):0):remaining)
       }
       continue
     }
     for(const [j,v] of lane.times.entries()){
       if(held&&j>lane.first)break;
       if(v.pass&&a.t<v.stop-eps){
         if(a.t<v.pass.start-eps)next=Math.min(next,v.pass.start-a.t);
         else if(a.t<v.begin-eps){
           if(handCall(m)?.a===a&&workerFor(p,m.id))next=Math.min(next,v.begin-a.t)
         }else next=Math.min(next,v.stop-a.t);
         break
       }
       if(!finishStaffed(m,j)||a.t>=v.stop-eps)continue;
       if(a.t<v.begin-eps)next=Math.min(next,v.begin-a.t);
       break
     }
     if(!held&&a.t<lane.gate-eps)next=Math.min(next,lane.gate-a.t)
   }
 }
 return next
}
// Production drives the same carriers that the renderer draws. A shop
// advanced without a renderer uses the same distances and stage durations.
export function advanceTraffic(p,delta,ready){
 const view=liveBelts.get(p);
 const lines=view?view.conveyors.slice():[];
 for(const [i,m] of p.bays.entries()){
   if(!m.tray){
     if(p.shop.personnel?.flex&&!lines.some(l=>l.m===m)){
       m.conveyor??=newFlow(m);
       lines.push(modelLane(p,m,i))
     }
     continue
   }
   if(m.tray.settle>0){
     const wait=!m.auto&&tenderAway(p.shop,m);
     m.tray.settle=wait?Math.min(seatingSeconds+returnSeconds,m.tray.settle):Math.max(0,m.tray.settle-delta)
   }
   if(!(m.tray.loads.length||m.tray.picks.length||m.tray.back||m.cart?.from>=0)||lines.some(l=>l.m===m))continue;
   lines.push(modelLane(p,m,i))
 }
 if(lines.length)step(p,lines,delta,ready);
 if(view)view.trafficAdvanced=true
}

export function registerLane(p,scene,lane,ready){
 // Edited routes and older saves may have launched several pallets before
 // an arm was fitted. Keep the leader and re-queue the conflicting serials
 // at the mill with any recorded inspection holds intact.
 const {state,rail}=lane;
 if(rail?.mill){
   if(state.back&&state.back.from!==lane.delivery?.toDock&&!lane.times.some(v=>v.dock===state.back.from))state.back=null;
   let occupied=false;
   for(const [i,a] of state.items.entries()){
     if(!riding(rail,a))continue;
     if(occupied){
       state.sent=a.n-1;
       state.exceptions=state.items.splice(i).filter(item=>item.h).map(item=>item.n).concat(state.exceptions);
       break
     }
     occupied=true;state.back=null
   }
 }else if(state.back)state.back=null;
 if(!scene.conveyors){
   const lines=scene.conveyors=[];
   liveBelts.set(p,scene);
   scene.sim.push(()=>{
     if(scene.study)return;
     // Direct pose studies and isolated transfer tests can move a gripper
     // without ticking production. Never count a live frame twice.
     if(!scene.trafficAdvanced)step(p,lines,scene.delta||0,ready());
     scene.trafficAdvanced=false;
     const previous=scene.gateQC?.owner;
     if(scene.gateQC)scene.gateQC.owner=null;
     for(const line of lines)line.render();
     if(previous&&!scene.gateQC.owner)scene.gateQC.pose()
   })
 }
 scene.conveyors.push(lane)
}
