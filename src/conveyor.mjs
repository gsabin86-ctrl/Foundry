// Route clocks are in shop seconds. A carrier owns its clock from release
// to handoff, independent of the next cycle, visibility and camera previews.
export const beltSpeed=1.72;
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
   if(items.length===v.items.length)result.push([id,{key:v.key,done:v.done,held:v.held,sent:v.sent,seconds:v.seconds,items,
     exceptions:v.exceptions.filter(n=>count(n)&&n>v.sent&&n<=v.done)}])
 }
 return result
}

export function laneState(scene,m,offset,period){
 const key=[m.kind,m.batch,m.job,m.material].join('/'),old=scene.armPhases.get(m.id);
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
 const {lane,item}=unit,{gate,dwell}=lane;
 let time=item.t+dt;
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
 unit.pos=pos;item.t=time;
 return time>=end-eps
}

function step(lanes,delta,ready){
 const fleet=[];
 for(const lane of lanes){
   arrivals(lane,delta);
   for(const item of lane.state.items)fleet.push({lane,item,pos:lane.position(item.t,item.h)})
 }
 // Leading carriers move first. Downstream progress takes precedence
 // over new launches when a full belt backs up into a machine lane.
 fleet.sort((a,b)=>a.pos[1]-b.pos[1]||b.pos[0]-a.pos[0]);
 let elapsed=0;
 do{
   // Skip idle spans between releases in a long frame.
   if(!fleet.length)elapsed=Math.min(delta,...lanes.map(l=>l.state.sent<l.last?Math.max(elapsed,l.due):delta));
   const dt=Math.min(.16,delta-elapsed);
   elapsed+=dt;
   for(let i=0;i<fleet.length;){
     const u=fleet[i];
     if(!move(fleet,u,dt,ready)){i++;continue}
     const items=u.lane.state.items;
     items.splice(items.indexOf(u.item),1);fleet.splice(i,1)
   }
   for(const lane of lanes){
     const {m,state:s}=lane;
     if(s.sent>=lane.last||lane.due>elapsed+eps)continue;
     const pos=lane.position(0,false);
     // Backlog is the difference between the released and launched
     // serials. No extra meshes are allocated until a slot is available.
     if(obstructed(fleet,null,pos))continue;
     const n=++s.sent,forced=s.exceptions[0]===n;
     if(forced)s.exceptions.shift();
     const h=!!(lane.inspect&&(forced||m.every&&n%m.every===0||n>m.done&&m.force));
     const item={n,t:0,h},unit={lane,item,pos};
     s.items.push(item);fleet.push(unit);
     move(fleet,unit,Math.min(dt,Math.max(0,elapsed-lane.due)),ready);
     lane.due+=m.cycle
   }
 }while(elapsed<delta-eps)
}

export function registerLane(scene,lane,ready){
 if(!scene.conveyors){
   const lines=scene.conveyors=[];
   scene.sim.push(()=>{
     if(scene.study)return;
     step(lines,scene.delta||0,ready());
     // One locating stop on the shared belt, hence one QC owner. Reserve
     // that stop even while the transfer head draws the part sideways.
     const previous=scene.gateQC?.owner;
     if(scene.gateQC)scene.gateQC.owner=null;
     for(const line of lines)line.render();
     if(previous&&!scene.gateQC.owner)scene.gateQC.pose()
   })
 }
 scene.conveyors.push(lane)
}
