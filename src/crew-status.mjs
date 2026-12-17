import {tasksFor} from './task-catalog.mjs';
import {isOffice} from './office.mjs';
import {taskDemand} from './task-dispatch.mjs';
import {shiftRoster,workerFor} from './shift-roster.mjs';
import {onShift,poweredDown} from './shift.mjs';
import {eligible} from './personnel.mjs';
import {materialStatus} from './material-status.mjs';
import {barLoaders,freeStock,limit} from './materials.mjs';
import {barRobot,callDue,roomFor,stagedKg,mass} from './handling.mjs';
import {roundStock,sawing,sawOrders} from './drive.mjs';
import {pendingReturns} from './warehouse.mjs';
import {dueOrders,dueScrap,fleet,vacantPad} from './freight.mjs';
import {packerPost,packerWalk,outsourceLot,pounds,planLoad} from './shipping.mjs';
import {packerRoute} from './pack-layout.mjs';
import {assigned} from './qc.mjs';
import {laneFor,nearbyPickup} from './conveyor.mjs';
import {localItems,transferAt} from './local-flow.mjs';
import {cartOwns,onGauge} from './carts.mjs';
import {handCall} from './cell-pass.mjs';
import {binInHand} from './outfeed.mjs';
import {millTime,tendAt} from './transfer.mjs';
import {freeCut,needsUnload} from './tending.mjs';
import {active,steps} from './ops.mjs';
import {tag} from './shop.mjs';

// Only parts at the gauge require an inspector. A cart on the way still
// belongs to its pusher, even if its destination is final QC.
function inspectionCells(p){
 const ids=p.shop.shipping.lots.filter(v=>v.check).map(v=>v.id);
 for(const [i,m] of p.bays.entries()){
   const items=localItems(m);
   if(m.outside||!items.length)continue;
   const lane=laneFor(p,m,i);
   if(items.some(a=>!a.waiting&&!(a.h&&lane.first>=0)&&(!cartOwns(lane,a)||onGauge(m,a))&&
     a.t>=lane.gate-1e-8&&a.t<lane.gate+lane.dwell-1e-8))ids.push(m.id)
 }
 return ids
}

function stopName(p,m,stop){
 const lane=laneFor(p,m,p.bays.indexOf(m));
 const key=m.route[lane.times.findIndex(v=>v.x===stop.x)];
 return key==='cmm'?'CMM':key?steps[key].name.toLowerCase():'outfeed'
}

// Use the same pickup and release points as the hand animation.
function handActivity(p,m,{pass,a},waiting=false){
 const lane=laneFor(p,m,p.bays.indexOf(m));
 // A paused shop can switch from a saved route to a freshly drawn one.
 pass=transferAt(lane,a)??pass;
 const key=m.route[lane.times.findIndex(v=>v.pass===pass)];
 const dest=key?(key==='cmm'?'CMM':steps[key].name.toLowerCase()):
   pass===lane.reject?'hold tray':lane.single?'good tray':lane.collectAt!=null?'cart':'conveyor';
 if(waiting)return (pass.close==null?'Move tray to ':'Move part to ')+dest;
 if(pass.close==null)return 'Moving tray to '+dest;
 if(a.t<pass.close)return 'Picking up part for '+dest;
 if(a.t<pass.release)return 'Carrying part to '+dest;
 return a.t<pass.clear?'Placing part at '+dest:'Returning to machine'
}

function taskTitle(p,t,m){
 if(typeof t?.key!=='number')return t?.title||'station';
 if(needsUnload(m))return tag(m)+' · Unload mill';
 const call=handCall(m);
 if(call)return tag(m)+' · '+handActivity(p,m,call,true);
 return t.title
}

function activity(p,t,m){
 const s=p.shop,k=t.key,h=s.line.haul;
 const label=text=>m?tag(m)+' · '+text:text;
 if(k==='driver'){
   if(s.run)return label('Moving scrap');
   if(h)return label(({inbound:'Unloading vendor stock',feed:'Supplying the saw',
     putaway:'Storing spare blanks',reclaim:'Collecting spare blanks'})[h.source]||'Staging material');
   return s.freight.move?'Moving super sacks':'Loading a flatbed'
 }
 if(k==='saw')return label('Cutting blanks');
 if(k==='qc:0')return label('Final inspection');
 if(k==='sort')return label('Staging cartons');
 if(typeof k==='number'){
   const call=handCall(m);
   if(call)return label(handActivity(p,m,call));
   if(binInHand(m))return label(m.tray.settle?'Placing part in tray':'Moving parts tray');
   if(!m.stock.local&&m.stock.staged)return label(m.stock.transfer?'Indexing blank pallet':'Loading blanks');
   if(!m.auto&&!roundStock(m)){
     const pose=tendAt(m,millTime(m));
     if(pose.held)return label(pose.finished?'Carrying part to outfeed':'Carrying blank to mill');
     if(pose.deposit)return label('Returning to stock');
     if(pose.finished)return label('Unloading mill');
     if(!pose.milling)return label('Loading mill')
   }
   return label('Tending machine')
 }
 if(k.startsWith('bar:'))return label(h?.id===m.id&&h.source==='round'?'Moving the bar cart':'Loading the magazine');
 if(k.startsWith('cart:'))return label(m.cart.to<0?'Returning the cart':
   m.cart.to===m.route.length?'Pushing cart to final QC':'Pushing cart to packing');
 return t.title
}

// Fixed posts in older saves share the same live view. Read their duty
// assignments in place, without converting the roster or dispatching staff.
function legacy(p,jobs,calls){
 const s=p.shop,h=s.line.haul;
 const helpers=barLoaders(p).filter(m=>!barRobot(m)&&!workerFor(p,m.id)).map(m=>'bar:'+m.id);
 if(h?.crew==='support')helpers.unshift('bar:'+h.id);
 return w=>{
   const post=w.key,role=String(post).split(':')[0];
   let key=w.to??w.at??post,eta=w.to!=null?w.travel-w.walk:0;
   const tasks=jobs.filter(t=>{
     const k=t.key;
     if(post===k)return true;
     if(role==='pack'&&post==='pack')return String(k).startsWith('pack:');
     if(role==='qc'&&post!=='qc:0')return String(k).startsWith('round:');
     const bar=String(k).startsWith('bar:');
     if(bar&&(role==='support'||post===t.cell))return true;
     if(!w.skills)return false;
     if(k==='saw')return eligible(w,{id:k,skill:k});
     if(!bar&&typeof k!=='number')return false;
     return eligible(w,{id:t.cell,skill:p.bays.find(m=>m.id===t.cell).kind})
   }).map(t=>t.key);
   if(post==='pack'){
     key=packerPost(p);
     const walk=packerWalk(p);
     if(walk)eta=packerRoute(p,walk.from,walk.to).seconds*(1-walk.progress)
   }else if(role==='support')key=helpers[+post.split(':')[1]];
   else if(role==='qc'&&post!=='qc:0'){
     const m=assigned(p,+post.split(':')[1]-1);
     if(m){key='round:'+m.id;calls.add(key)}
   }else if(typeof key==='number'&&(!tasks.includes(key)||calls.has('bar:'+key)&&!helpers.includes('bar:'+key)))key='bar:'+key;
   return {key,eta,tasks}
 }
}

// A material call can block several machines even while its operator is
// actively helping another lot. Keep one entry per duty with all affected
// cells, and do not call a machinist for a machine with an empty dock.
function upstream(p,m,status){
 if(status.focus!=null)return status.focus;
 const s=p.shop,h=s.line.haul,a=m.stock;
 if(a.staged||status.tone==='blocked'||status.tone==='ok')return;
 if(h?.id===m.id&&!h.placed&&h.source!=='putaway')return 'driver';
 if(a.want||a.pull||freeStock(p,m)>0){
   if(a.want||a.pull||a.autoStage)return 'driver'
 }else if(sawing(p,m)&&(a.remnant||a.square)){
   if(s.line.sawId||a.remnant||s.line.sawReady===m.id||sawOrders(p).indexOf(m)<2)return 'saw';
   return 'driver'
 }else if(a.ordered&&a.due<=s.minutes)return 'driver'
}

// Without an assigned driver, dispatch cannot reserve the truck. Only flag
// pickups that have somewhere to go and fit on the truck.
function unclaimedPickups(p){
 const s=p.shop,c=s.shipping,f=s.freight,l=c.limits;
 const ids=p.bays.filter(m=>callDue(p,m)&&roomFor(p,m)).map(m=>m.id);
 for(const {m,full} of pendingReturns(p))if(!full&&limit(p,m,false))ids.push(m.id);
 for(const v of f.jobs)if(pounds(v.kg)+l.bag<=l.forks&&vacantPad(f,v.grade)>=0)ids.push(v.id);
 if(dueOrders(c))for(const pallet of planLoad(s,'customer').r.pallets)ids.push(pallet.id);
 if(!ids.length&&(s.parked.some(t=>mass(stagedKg(s,t)+s.bins[t.grade].kg)<=s.bins[t.grade].cap)||
   dueScrap(p)&&planLoad(s,'scrap',fleet(p).retire).any))ids.push(null);
 return ids
}

export function crewStatus(p){
 const s=p.shop,r=s.personnel,open=onShift(s),jobs=tasksFor(p);
 const byKey=new Map(jobs.map(t=>[t.key,t])),byId=new Map(p.bays.map(m=>[m.id,m]));
 const calls=new Set();
 for(const {key,cell} of jobs){
   if(!r?.flex&&String(key).startsWith('coolant:'))continue;
   if(typeof key==='number'&&poweredDown(s,byId.get(cell)))continue;
   if(taskDemand(p,key))calls.add(key)
 }
 const trip=s.shipping.sorter.trip,lot=trip&&s.shipping.lots.find(v=>v.pad===trip.pad);
 const ids=new Map([['driver',[s.run?.id??s.line.haul?.id??s.freight.move?.id]],['saw',[s.line.sawId]],
   ['qc:0',calls.has('qc:0')?inspectionCells(p):[]],['pack:outside',[outsourceLot(s.shipping)?.id]],['sort',[lot?.id]]]);
 const cells=t=>(t.cell?[t.cell]:ids.get(t.key)||[]).filter(id=>byId.has(id));
 const old=!r?.flex&&legacy(p,jobs,calls),qualified=new Map();
 const workers=shiftRoster(p).map(w=>{
   const duty=old?old(w):{key:w.to??w.at,eta:w.to==null?0:w.travel-w.walk,tasks:w.tasks};
   const t=byKey.get(duty.key),key=t?.key??null,cell=t?cells(t)[0]??null:null;
   const walking=old?duty.eta>0:w.to!=null;
   const state=!open?'off':walking?'walking':t&&duty.tasks.includes(key)&&calls.has(key)?'working':'idle';
   const m=byId.get(cell);
   const watch=typeof key==='number'&&!calls.has(key)&&freeCut(m)&&active(s,m)&&!w.stop;
   const watching=state==='idle'&&watch;
   const local=w.stop?.id===key&&m;
   let text;
   if(state==='off')text='Off shift';
   else if(state==='walking'){
     if(w.pick&&m)text=tag(m)+' · Walking to '+stopName(p,m,w.pick);
     else if(local)text=tag(m)+(m.seconds?' · Returning to mill':' · Returning to blanks');
     else text=watch?'Walking to watch '+tag(m):'Walking to '+taskTitle(p,t,m)
   }else if(local){
     const next=nearbyPickup(p,m,w);
     text=tag(m)+' · '+(next?'Waiting for '+stopName(p,m,w.stop)+' · '+Math.ceil(next.left)+' s':'Available at '+stopName(p,m,w.stop))
   }
   else if(state==='working')text=activity(p,t,m);
   else text=watching?'Watching '+tag(m):t?'Available at '+t.title:'Available';
   const person={id:w.id,name:w.name,state,activity:text,watching,key,cell,eta:state==='walking'?Math.max(0,Math.ceil(duty.eta)):0};
   for(const k of duty.tasks){
     if(!qualified.has(k))qualified.set(k,[]);
     qualified.get(k).push(person)
   }
   return person
 });
 const pending=new Map(),waits=[];
 if(open&&byKey.has('driver')&&!calls.has('driver')&&!qualified.has('driver')){
   const pickups=unclaimedPickups(p);
   if(pickups.length)pending.set('driver',pickups.filter(id=>byId.has(id)))
 }
 for(const m of p.bays){
   if(m.stock.local||m.done>=m.target||poweredDown(s,m))continue;
   const status=materialStatus(p,m),key=upstream(p,m,status);
   if(byKey.has(key)){
     if(!pending.has(key))pending.set(key,[]);
     pending.get(key).push(m.id)
   }else if(status.action==='stock'||status.action==='stage'){
     waits.push({key:'material:'+m.id,title:tag(m)+' · '+status.title,detail:status.detail,
       state:'supply',action:status.action,cell:m.id,cells:[m.id],seconds:0,people:[]})
   }
 }
 for(const t of jobs){
   const key=t.key,blocked=pending.get(key);
   // Paperwork queues are shown in Personnel. A second duty waiting
   // behind the first one isn't a blocked machine or a missing person.
   if(isOffice(key))continue;
   if(!blocked&&!calls.has(key))continue;
   const people=qualified.get(key)||[],serving=people.find(w=>w.state==='working'&&w.key===key);
   // One duty covers both unloading and transfers. The person can be
   // working in this very cell and still owe the mill an unload.
   const m=byId.get(t.cell);
   const carrying=typeof key==='number'&&needsUnload(m)&&handCall(m);
   if(serving&&!carrying&&(!blocked||typeof key==='number'))continue;
   const coming=people.find(w=>w.state==='walking'&&w.key===key);
   const state=!people.length?'uncovered':!open?'off':serving?'busy':coming?'walking':
     people.some(w=>w.state==='idle')?'waiting':'busy';
   const affected=[...new Set([...(blocked||[]),...(serving&&!carrying?[]:cells(t))])];
   const reason=state==='uncovered'?'No one assigned.':state==='off'?'Crew returns next shift.':
     serving?serving.name+' is handling this task.':coming?coming.name+' arrives in '+coming.eta+' s.':
     state==='waiting'?'Waiting for dispatch.':'Assigned staff are busy.';
   const where=!t.cell&&affected.length?' · '+affected.map(id=>tag(byId.get(id))).join(', '):'';
   const title=taskTitle(p,t,m)+where;
   waits.push({key,title,detail:reason,state,action:'personnel',people,cell:affected[0]??null,cells:affected,seconds:r?.wait?.[key]||0})
 }
 return {workers,waits}
}
