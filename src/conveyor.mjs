// Route clocks are in shop seconds. A carrier owns its clock from release
// to handoff, independent of the next cycle, visibility and camera previews.
import {advanceRail,railReleased,riding,backSeconds,returnHome} from './rail.mjs';
import {routePlan} from './process-route.mjs';
import {gateHold,handLoading} from './handling.mjs';
import {hasOperator,cartCrew} from './materials.mjs';
import {finishReady} from './shift.mjs';
import {seatingSeconds,returnSeconds} from './outfeed.mjs';
import {credit} from './trays.mjs';
const liveBelts=new WeakMap(),plans=new WeakMap();
const spacing=.73,eps=1e-8;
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

export function laneState(scene,m,offset,period){
 const key=[m.kind,m.batch,m.job,m.material].join('/'),old=scene.armPhases.get(m.id);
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

// A mill releases the pallet before the gripper returns home. A turned
// part leaves on cutoff. Account for every release inside a long frame,
// including the last piece, when production resets the clock to zero.
function arrivals(lane,delta){
 const {m,state:s,offset}=lane;
 const count=m.done-s.done,early=offset?m.cycle-offset:0;
 const tail=count&&m.seconds===0?Math.max(0,delta-count*m.cycle+s.seconds):m.seconds;
 lane.last=m.done+Number(offset>0&&m.seconds>=offset&&m.done<m.target);
 lane.due=delta-tail-early+(s.sent+1-m.done)*m.cycle;
 if(count>0){
   const periodic=lane.inspect&&m.every?Math.floor(m.done/m.every)-Math.floor(s.done/m.every):0;
   const forced=m.held-s.held>periodic;
   // A forced reject belongs to the first part in the interval. A mill
   // may already have deposited it before the counter was incremented.
   if(forced&&s.sent<=s.done)s.exceptions.push(s.done+1);
   for(const a of s.items)if(a.n===s.done+1)a.h=forced||!!(periodic&&a.n%m.every===0)
 }
 s.done=m.done;s.held=m.held;s.seconds=m.seconds
}

function obstructed(fleet,self,[x,z]){
 for(const other of fleet){
   if(other===self||Math.abs(other.pos[1]-z)>=spacing-eps)continue;
   // At minimum shop width, the two parallel tracks by the packing
   // desks have 631 mm centres. The pallets are 590 mm wide.
   const gap=Math.max(x,other.pos[0])>other.lane.out+.6 ? .63 : spacing;
   if(Math.abs(other.pos[0]-x)<gap-eps)return true
 }
 return false
}
function move(fleet,unit,dt,ready){
 const {lane,item}=unit,{gate,dwell,rail,state}=lane;
 if(lane.blocked&&item.t<lane.exchange)return false;
 // Once a load has left the guarded stations the highway runs independently.
 if(lane.hold&&item.t<rail.finish(item))return false;
 if(rail?.mill&&!item.t&&(state.back||state.items.some(a=>riding(rail,a))))return false;
 let time=item.t+dt;
 // Roll up to the next unstaffed station, or hold the current operation
 // at its exact progress if the shift ended partway through it.
 for(const stage of lane.unstaffed)if(item.t<stage.stop){
   time=Math.min(time,Math.max(item.t,stage.begin));break
 }
 if(!ready&&item.t<gate+dwell)time=Math.min(time,Math.max(item.t,gate-.58));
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
 unit.pos=pos;item.t=time;
 railReleased(lane,item,old);
 return time>=end-eps
}

function step(p,lanes,delta,ready){
 const fleet=[];
 for(const lane of lanes){
   const {m,state}=lane;
   lane.hold=lane.rail&&gateHold(m);
   lane.unstaffed=lane.times.filter((_,j)=>!finishReady(p.shop,m,j));
   if(!m.tray)arrivals(lane,delta);
   for(const item of state.items)fleet.push({lane,item,pos:lane.position(item.t,item.h)});
   if(m.tray){
     lane.blocked=lane.hold||lane.exchange>0&&(!hasOperator(p.shop,m)||handLoading(m)||cartCrew(p.shop,m)==='operator');
     lane.pending=[];
     for(const item of m.tray.loads){
       if(item.waiting)lane.pending.push(item);
       else fleet.push({lane,item,pos:lane.position(item.t,item.h)})
     }
     lane.due=!lane.blocked&&lane.pending.length?-lane.pending[0].t:Infinity
   }
 }
 // Leading carriers move first. Downstream progress takes precedence
 // over new launches when a full belt backs up into a machine lane.
 fleet.sort((a,b)=>a.pos[1]-b.pos[1]||b.pos[0]-a.pos[0]);
 const robots=lanes.filter(l=>l.rail&&!l.hold&&!l.mill&&(l.m.tray.loads.length||l.m.tray.picks.length||l.m.tray.back));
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
     if(batch)credit(p.shop,item.bin?{...lane.m,auto:false}:{...lane.m,auto:true},item.qty-item.bad,item.size)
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
       const h=!!(lane.inspect&&(forced||m.every&&n%m.every===0||n>m.done&&m.force));
       item={n,t:0,h};s.items.push(item);lane.due+=m.cycle
     }
     const unit={lane,item,pos};fleet.push(unit);
     move(fleet,unit,age,ready)
   }
   for(const l of mills)returnHome(l.rail,l.state,dt)
 }while(elapsed<delta-eps);
 for(const lane of robots)for(const pick of lane.m.tray.picks)if(pick.t<0)pick.t=0;
 for(const lane of lanes)if(lane.m.tray)for(const item of lane.pending){
   item.t=lane.blocked?Math.max(-seatingSeconds,item.t):Math.min(0,item.t+delta)
 }
}

// Production drives the same carriers that the renderer draws. A shop
// advanced without a renderer uses the same distances and stage durations.
export function advanceTraffic(p,delta,ready){
 const view=liveBelts.get(p);
 const lines=view?view.conveyors.slice():[];
 for(const [i,m] of p.bays.entries()){
   if(!m.tray)continue;
   if(m.tray.settle>0){
     const wait=!m.auto&&(!hasOperator(p.shop,m)||handLoading(m)||cartCrew(p.shop,m)==='operator');
     m.tray.settle=wait?Math.min(seatingSeconds+returnSeconds,m.tray.settle):Math.max(0,m.tray.settle-delta)
   }
   if(!(m.tray.loads.length||m.tray.picks.length||m.tray.back)||lines.some(l=>l.m===m))continue;
   let plan=plans.get(m);
   const key=[i,p.width,p.depth,p.bays.length,m.auto,m.tray.size,m.size,m.job,m.material,m.outside,m.inspection,
     m.assembly,m.route,m.finishing.map(v=>v?.staffed),p.bays.map(v=>v.outside)].join('/');
   if(plan?.key!==key){
     plan={...routePlan(p,m,i),key,state:{items:[]}};
     plans.set(m,plan)
   }
   lines.push(plan)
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
   if(state.back&&!lane.times.some(v=>v.handle&&v.dock===state.back.from))state.back=null;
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
