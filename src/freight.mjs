import {grossPallet,deckSpace,planLoad,occupied,padZ,payload,available,rigBase,cellName,pounds} from './shipping.mjs';
import {home,binOffset,binZ,stackZ,stackBase,stackPitch,newFreight,sackPath,pathFor,gap,mass,stagedKg,readLiftTime,flatbedHeight,forkLength} from './handling.mjs';
import {stockPath} from './drive.mjs';
import {shipSale} from './career.mjs';
import {palletBase,palletX} from './sort-motion.mjs';
export {binZ,palletBase};

export const truckX=-18.48,deckY=flatbedHeight,deckSlot=j=>-6.33+2.49*j;
export const shippingX=11.4;
export const palletZ=(r,i)=>.445+2.49*(i-(r.pallets.length-1)/2);
export function sackSlot(r,i){
 const n=r.grades.length,start=-7.5+2.49*n,rows=Math.ceil(r.bags.length/2);
 const z=(8.408+start)/2+1.15*(Math.floor(i/2)-(rows-1)/2);
 return [truckX+(i%2?.559:-.559),z,deckY]
}
// Balances keep their alloy history after the scrap carrier removes a bin.
// A pending hopper retains its grade's slot until it has actually been tipped.
export function fleet(p){
 const s=p.shop,f=s.freight,required=[],installed=[],retire=[];
 for(let i=0;i<s.bins.length;i++){
   const needed=p.bays.some(m=>m.kind!=='jet'&&!m.press&&m.material===i)||
     s.parked.some(q=>q.grade===i)||s.run?.grade===i;
   if(needed)required.push(i);
   if(!needed&&f.binSlots[i]==null&&!s.bins[i].kg&&!f.rig?.grades.includes(i))continue;
   installed.push(i);
   if(!needed)retire.push(i)
 }
 return {required,installed,retire}
}
export function sackYard(p){
 const f=p.shop.freight;
 return p.bays.some(m=>m.press)||!!(f.jobs.length||f.move||f.rig?.bags.length||countSacks(f))
}
function provision(p){
 const f=p.shop.freight,yard=fleet(p);
 // Reserve the two inner spots first. Never move a live bin during a pickup.
 for(const i of yard.installed)if(f.binSlots[i]==null)f.binSlots[i]=[1,2,0,3].find(j=>!f.binSlots.includes(j));
 if(f.autoPads&&!f.move&&!f.rig&&sackYard(p)){
   const presses=p.bays.filter(m=>m.press).length;
   const grades=new Set([...f.jobs,...f.stacks.flat()].map(a=>a.grade));
   f.pads=Math.min(6,Math.max(1,presses,grades.size,...f.stacks.map((a,i)=>a.length?i+1:0)))
 }
 return yard
}
export const countSacks=f=>f.stacks.reduce((n,a)=>n+a.length,0);
export const maxSacks=f=>3*f.pads;
export const threshold=f=>Math.ceil(maxSacks(f)*f.trigger/100);
// The flatbed schedule and its saved progress are both expressed in seconds.
export const rigSeconds=60;
export function vacantPad(f,g){
 const i=f.stacks.findIndex((a,i)=>i<f.pads&&a.length>0&&a.length<3&&a[0].grade===g);
 return i>=0?i:f.stacks.findIndex((a,i)=>i<f.pads&&!a.length)
}
export function freightState(s){
 const f=s.freight;
 return [!!f.move,f.request,!!f.rig,f.visits,f.jobs.length,countSacks(f),f.pads,f.binSlots].join('/')
}
function liftable(s){
 const l=s.shipping.limits;
 return s.freight.jobs.find(v=>pounds(v.kg)+l.bag<=l.forks)
}
function collectionDue(p){
 const s=p.shop,f=s.freight,job=liftable(s),pad=job?vacantPad(f,job.grade):-1;
 const binFull=s.bins.some((b,i)=>b.kg>0&&(b.kg>=b.cap*.9||
   p.bays.some(m=>m.material===i&&!m.press&&m.hopper>0&&b.kg+m.hopper>b.cap&&m.hopper<=b.cap)||
   s.parked.some(v=>v.grade===i&&mass(stagedKg(s,v)+b.kg)>b.cap)));
 // The last press may be removed with a partial stack still outside.
 const sacks=countSacks(f),closeout=sacks>0&&!f.jobs.length&&!p.bays.some(m=>m.press);
 return f.request||sacks>=threshold(f)||closeout||binFull||job&&pad<0
}
export const dueScrap=p=>!!(collectionDue(p)||fleet(p).retire.length);
export const dueOrders=c=>c.request||c.auto&&(occupied(c)>=Math.min(c.trigger,c.pads??6)||c.slots.some(a=>a?.final));
export function startRecovery(p,customer){
 const s=p.shop,f=s.freight,c=s.shipping;
 if(f.rig||f.move||s.run||s.line.haul)return;
 const {retire}=provision(p),job=liftable(s),pad=job?vacantPad(f,job.grade):-1;
 const ordinary=customer?dueOrders(c):collectionDue(p);
 if(ordinary||!customer&&retire.length){
   const {r,any,left}=planLoad(s,customer?'customer':'scrap',retire,!ordinary);
   if(any){
     f.rig={...r,width:p.width,limits:{...c.limits}};
     (customer?c:f).request=!!(ordinary&&left);
     return
   }
 }
 if(!customer&&job&&pad>=0){
   // Keep the active job first for the existing pick event and save format.
   const idx=f.jobs.indexOf(job);
   if(idx>0)f.jobs.unshift(...f.jobs.splice(idx,1));
   f.move={...job,time:0,pad,level:f.stacks[pad].length,picked:false,clear:false,placed:false,index:p.bays.findIndex(m=>m.id===job.id)}
 }
 if(!job&&!countSacks(f)&&!s.bins.some(b=>b.kg))f.request=false
}
// Plan coordinates are relative to the chip door. The shop forklift and
// inventory transfers sample the same sequence of lift and set-down events.
const memo=new WeakMap();
export function schedule(rig){
 if(!memo.has(rig))memo.set(rig,yardPath(rig));
 return memo.get(rig)
}
function yardPath(rig,legacy=false){
 const customer=rig.kind==='customer',width=rig.width*.3048;
 // Back into alignment across the aisle. A forward turn sweeps the
 // tines and the outer corner of a full bin across the trailer rail.
 const segments=[],items=[],lane=customer?width+6.8:-13.86,rad=legacy?1.415:-1.415,half=Math.PI/2;
 let k={x:width/2+home,z:0,a:0,l:.06,reach:gap,tip:forkLength},t=0;
 function motion(dt,label,fn){
  const start=t,v=k;t+=dt;k={...v,...fn(1,v)};
  segments.push({stop:t,label,at:q=>({...v,...fn(Math.max(0,Math.min(1,(q-start)/dt)),v)})})
 }
 function tween(dt,label,next){
  motion(dt,label,(a,v)=>Object.fromEntries(Object.keys(next).map(key=>[key,v[key]+(next[key]-v[key])*a*a*(3-2*a)])))
 }
 function straight(x,z,label,speed=2.45){
  const d=Math.hypot(x-k.x,z-k.z);
  if(d<1e-5)return;
  if(Math.abs((x-k.x)*Math.sin(k.a)-(z-k.z)*Math.cos(k.a))>.0001)throw Error('Crosswise yard movement');
  motion(d/speed+.18,label,(u,v)=>{
    const a=speed<2?.19:.078;
    const f=(u<a?u*u/(2*a):u>1-a?1-a-(1-u)**2/(2*a):u-a/2)/(1-a);
    return {x:v.x+(x-v.x)*f,z:v.z+(z-v.z)*f}
  })
 }
 function turn(side,reverse,label){
  const da=(reverse?1:-1)*side*half,q=-side*rad;
  motion(1.22,label,(u,v)=>({x:v.x+q*(Math.sin(v.a+da*u)-Math.sin(v.a)),z:v.z+q*(Math.cos(v.a)-Math.cos(v.a+da*u)),a:v.a+da*u}))
 }
 function transfer(item,src,dst,label){
   item.start=t;
   const order=item.type==='order',bag=item.type==='bag';
   const travel=order?1.49:bag?gap:2.08;
   // Reach just under each pallet. Stop the fork tips short of the
   // opposite sack, even when loading both sides from one aisle.
   const tip=reach=>Math.max(forkLength,reach+((order||bag)?.50:.92));
   for(const [phase,loc] of [src,dst].entries()){
    const [x,z]=loc,sign=x>lane?1:-1,atDeck=customer?sign>0:sign<0;
    const h=legacy?(atDeck?1.235:bag?loc[2]-stackBase:0):loc[2];
    const oldReach=order?(sign<0?1.38:1.79):bag?(sign===1?gap:2.19):1.955;
    // The axle stops at the same line for either sack row, 2.22 m
    // from the trailer centre. The sleeves make up the difference.
    const reach=legacy?oldReach:atDeck?2.22+(bag?truckX-x:0):travel;
    const text=phase?label:'Pickup · '+label;
    straight(lane,z-rad,text);
    turn(sign,false,text);
    const l=h+(phase?.239:.05);
    const adjust=(seconds,height,offset)=>legacy?seconds:Math.max(seconds,
      .16+Math.abs(k.l-height)/.72,.16+Math.abs(k.reach-offset)/.76);
    tween(adjust(.41+h*.334,l,reach),text,{l,reach,tip:tip(reach)});
    straight(x-sign*reach,z,text,1.026);
    if(!phase)item.pick=t;
    tween(.49,phase?'Setting down · '+label:'Lifting · '+label,{l:h+(phase?.05:.239)});
    if(phase)item.place=t;
    straight(lane+sign*rad,z,'Clearing forks',1.26);
    const lowered=phase?.065:.284,offset=phase?gap:travel;
    tween(adjust(.31+h*.274,lowered,offset),label,{l:lowered,reach:offset,tip:tip(offset)});
    turn(sign,true,label)
   }
   item.end=t;item.src=src;item.dst=dst;items.push(item)
 }
 const entry=7.1;
 tween(entry,'Flatbed arriving',{});
 const label=customer?'Driving to shipping':'Driving to scrap yard',bend=1.6;
 function arc(da,reverse){
   const q=(reverse?-1:1)*Math.sign(da)*bend;
   motion(1.46,label,(u,v)=>({x:v.x+q*(Math.sin(v.a+da*u)-Math.sin(v.a)),z:v.z+q*(Math.cos(v.a)-Math.cos(v.a+da*u)),a:v.a+da*u}))
 }
 straight(-2.75,0,label);arc(half,true);
 if(customer){
   straight(-4.35,-11.6,label);arc(-half,false);
   straight(lane-bend,-10,label);arc(half,false)
 }else{
   straight(-4.35,-8.4,label);arc(-half,true);
   straight(lane+bend,-10,label);arc(half,true)
 }
 const arrive=t,initialZ=k.z,approach=segments.slice();
 rig.pallets.forEach((a,i)=>{
   transfer({type:'order',index:a.index},[width+palletX,padZ(a.index),palletBase],[width+shippingX,palletZ(rig,i),deckY],'Load '+cellName(a.index)+' · WO-'+(6000+a.id))
 });
 rig.grades.forEach((grade,i)=>{
  const pos=[-binOffset,binZ(grade,rig.binSlots),0],retire=rig.returns.includes(grade);
  transfer({type:'full',grade},pos,[truckX,deckSlot(i),deckY],(retire?'Return spare bin ':'Load yard bin ')+(grade+1));
  if(!retire)transfer({type:'empty',grade},[truckX,deckSlot(i+1),deckY],pos,'Install empty bin '+(grade+1))
 });
 rig.bags.forEach((bag,i)=>{
  transfer({type:'bag',grade:bag.grade,index:i},
   [-binOffset,stackZ(bag.col),stackBase+bag.tier*stackPitch],
   sackSlot(rig,i),
   'Load sack '+(i+1)+' / '+rig.bags.length)
 });
 straight(lane,initialZ,'Returning to shop');
 const leave=t;
 motion(arrive-entry,'Returning to shop',u=>{
  const q=entry+(arrive-entry)*(1-u);
  return approach.find(seg=>seg.stop>=q-1e-8).at(q)
 });
 const departure=t;
 tween(entry,'Flatbed departing',{});
 const path={items,departure,arrive,leave,entry,duration:t,at(time){
    const b=segments.find(a=>a.stop>time)||segments.at(-1);
    const truckZ=time<entry?36*(1-time/entry)**2:time>departure?-35*((time-departure)/entry)**2:0;
    return {...b.at(time),truckZ,label:b.label}
 }};
 return path
}
// A revised manoeuvre may take longer. Preserve the same side of each
// inventory handoff in saves made before the backing turns were added.
function migrateTrip(trip,prev,path){
 const events=p=>p.items?[0,p.arrive,...p.items.flatMap(i=>[i.pick,i.place,i.end]),p.leave,p.duration]:
    [0,p.pick,p.clear,p.dump,p.place??p.drop,p.duration].filter(Number.isFinite);
 const old=events(prev),next=events(path);
 const i=old.findIndex(t=>t>=trip.time);
 if(i<1)return;
 trip.time=trip.time===old[i]?next[i]:next[i-1]+(next[i]-next[i-1])*(trip.time-old[i-1])/(old[i]-old[i-1])
}
// The trailer arrives with replacement bins. Each leaves the deck at fork pickup.
export function onDeck(r){
 const path=schedule(r),l=r.limits;
 let weight=l.bin*(r.grades.length-r.returns.length);
 for(const it of path.items){
   if(it.type==='empty'){
     if(r.time>=it.pick)weight-=l.bin;
   }else if(r.time>=it.place){
     if(it.type==='bag')weight+=pounds(r.bags[it.index].kg)+l.bag;
     if(it.type==='full')weight+=pounds(r.weights[it.grade])+l.bin;
     if(it.type==='order'){
       const a=r.pallets.find(v=>v.index===it.index);
       weight+=grossPallet(a,l)
     }
   }
 }
 return Math.max(0,weight)
}
export function stepRecovery(p,dt,canDrive){
 const s=p.shop,f=s.freight,r=f.rig,v=f.move;
 if(v&&canDrive){
  const path=sackPath(p,v);
  v.time+=dt;
  if(!v.picked&&v.time+1e-9>=path.pick){v.picked=true;f.jobs.shift()}
  if(v.time+1e-9>=path.clear)v.clear=true;
  if(!v.placed&&v.time+1e-9>=path.place){
    f.stacks[v.pad].push({grade:v.grade,kg:v.kg});v.placed=true
  }
  if(v.time+1e-9>=path.duration)f.move=null
 }
 if(!r||!canDrive)return;
 const path=schedule(r),before=r.time;
 r.time+=dt*rigSeconds;
 for(const it of path.items){
  if(before>=it.pick||r.time<it.pick)continue;
  if(it.type==='full'){
    const b=s.bins[it.grade];r.loaded[it.grade]=b.kg;b.kg=0
  }
  if(it.type==='bag')f.stacks[r.bags[it.index].col].pop()
 }
 if(r.time+1e-8>=path.duration){
   const c=s.shipping;
   c.last={kind:r.kind,...payload(r,r.limits),cap:available(r.limits),units:r.kind==='customer'?r.pallets.reduce((n,a)=>n+a.count,0):r.grades.length+r.bags.length};
   if(r.kind==='customer'){
     for(const a of r.pallets){shipSale(s,a);c.slots[a.index]=null;c.sent+=a.count}
     c.visits++;f.rig=null;return
   }
   r.grades.forEach(i=>{
     const b=s.bins[i];b.shipped=mass(b.shipped+r.loaded[i]);
     if(r.loaded[i])b.loads++;
     if(r.returns.includes(i)){f.binSlots[i]=null;f.returned++}
   });
   for(const q of r.bags){
     const b=s.bins[q.grade];b.sealed=mass(b.sealed-q.kg);b.bagSales=mass(b.bagSales+q.kg)
   }
   f.visits++;f.lastBags=r.bags.length;f.shippedBags+=r.bags.length;
   f.lastKg=mass(r.bags.reduce((a,q)=>a+q.kg,0)+r.loaded.reduce((a,v)=>a+v,0));
   f.rig=null;provision(p)
 }
}
export function readFreight(raw,p,n,flag){
 decodeFreight(raw,p,n,flag);
 provision(p);
 if(raw.shop.routeVersion===undefined){
   const s=p.shop,trip=s.run||s.freight.move||s.line.haul;
   if(trip){
     const route=s.run?pathFor:s.freight.move?sackPath:stockPath;
     const old=route(p,trip,true),next=route(p,trip);
     if(old&&next)migrateTrip(trip,old,next)
   }
 }
}
function decodeFreight(raw,p,n,flag){
 const s=p.shop,f=s.freight=newFreight();
 if(raw.version<5){
   s.bins.forEach((b,grade)=>{
     if(b.sealed>1e6)throw Error('Stored load too large');
     for(let left=b.sealed;left>.00001;left-=500){
       const pad=vacantPad(f,grade),kg=mass(Math.min(left,500));
       if(pad<0)f.jobs.push({id:0,grade,kg});else f.stacks[pad].push({grade,kg})
     }
   });return
 }
 const q=raw.shop.freight,bad=()=>{throw Error('Invalid collection data')};
 const check=(v,hi=1e12)=>{n(v,0,hi);return v};
 const bag=v=>({grade:n(v.grade,0,3,true),kg:check(v.kg,1e6)});
 for(const k of ['visits','shippedBags','lastBags','lastKg'])f[k]=check(q[k]);
 f.request=flag(q.request);f.pads=n(q.pads,1,6,true);f.trigger=n(q.trigger,50,100,true);
 f.autoPads=q.autoPads===undefined?false:flag(q.autoPads);
 f.returned=n(q.returned??0,0,1e12,true);
 if(q.binSlots!==undefined){
   if(!Array.isArray(q.binSlots)||q.binSlots.length!==4)bad();
   f.binSlots=q.binSlots.map(j=>j===null?null:n(j,0,3,true));
   const spots=f.binSlots.filter(i=>i!==null);
   if(new Set(spots).size!==spots.length)bad()
 }else{
   // Old layouts had one fixed parking spot per grade. Keep any active
   // transfer on its old path. Unused ledger entries need no physical bin.
   f.binSlots=s.bins.map((b,i)=>b.kg||s.run?.grade===i||q.rig?.grades?.includes(i)?i:null)
 }
 if(!Array.isArray(q.stacks)||q.stacks.length!==6||!Array.isArray(q.jobs)||q.jobs.length>9000)bad();
 f.stacks=q.stacks.map((a,i)=>{
  if(a.length>3||i>=f.pads&&a.length||a.some(v=>v.grade!==a[0].grade))bad();
  return a.map(bag)
 });
 const source=v=>p.bays.some(m=>m.id===v.id&&m.press&&m.material===v.grade)?v.id:0;
 f.jobs=q.jobs.map(v=>({...bag(v),id:source(v)}));
 if(q.move){
  const a=q.move;
  if(q.rig||s.run||s.line.haul)bad();
  f.move={...bag(a),id:source(a),pad:n(a.pad,0,f.pads-1,true),level:n(a.level,0,2,true),picked:flag(a.picked),clear:flag(a.clear),placed:flag(a.placed),time:readLiftTime(raw,check(a.time,1e4)),index:n(a.index,-1,19,true)};
  if(!a.picked&&!f.jobs.length||a.placed&&!a.picked)bad();
  if(!a.placed&&f.stacks[a.pad].length!==a.level)bad();
  if(!a.picked&&!source(a)&&a.id)f.move=null
 }
 if(q.rig){
  const r=q.rig;
  if(s.run||r.bags.length>18||r.loaded.length!==4||r.weights.length!==4)bad();
  const bags=r.bags.map(v=>({...bag(v),col:n(v.col,0,5,true),tier:n(v.tier,0,2,true)}));
  if(raw.version===5){
    // Requeue the old carrier's unfinished pickup without duplicating inventory.
    r.loaded.forEach((v,i)=>s.bins[i].kg=mass(s.bins[i].kg+check(v)));
    for(const a of bags.reverse())if(f.stacks[a.col].length===a.tier)f.stacks[a.col].push({grade:a.grade,kg:a.kg});
    f.request=true;return
  }
  if(s.line.haul||!['customer','scrap'].includes(r.kind))bad();
  const grades=r.grades.map(i=>n(i,0,3,true));
  const returns=(r.returns??[]).map(i=>n(i,0,3,true));
  if(new Set(returns).size!==returns.length||returns.some(i=>!grades.includes(i))||grades.some(i=>f.binSlots[i]==null))bad();
  const pallets=r.pallets.map(a=>{
    const index=n(a.index,0,5,true),x=s.shipping.slots[index];
    if(!x||s.shipping.lots.some(v=>v.pad===index)||a.id!==x.id||a.batch!==x.batch||a.count!==x.count||a.unitLb!==x.unitLb||a.boxes&&JSON.stringify(a.boxes)!==JSON.stringify(x.boxes))bad();
    return {...x,index}
  });
  if(new Set(grades).size!==grades.length||new Set(pallets.map(a=>a.index)).size!==pallets.length)bad();
  if(r.kind==='customer'?(grades.length||bags.length||!pallets.length):(pallets.length||!grades.length&&!bags.length))bad();
  const v=f.rig={...rigBase(),kind:r.kind,width:n(r.width,80,200,true),time:check(r.time,1e5),weights:r.weights.map(v=>check(v)),loaded:r.loaded.map(v=>check(v)),bags,grades,returns,pallets,binSlots:f.binSlots.slice()};
  if(raw.shop.routeVersion===undefined)migrateTrip(v,yardPath(v,true),schedule(v));
  if(v.width!==p.width){
    const old=schedule(v);
    v.width=p.width;memo.delete(v);
    const now=schedule(v);
    if(v.time>old.leave)v.time=now.leave+(v.time-old.leave)*(now.duration-now.leave)/(old.duration-old.leave);
    else if(v.time>=old.arrive)v.time+=now.arrive-old.arrive;
    else if(v.time>=old.entry)v.time=now.entry+(v.time-old.entry)*(now.arrive-now.entry)/(old.arrive-old.entry)
  }
  const l=v.limits={...s.shipping.limits},path=schedule(v);
  for(const k in l)l[k]=check(r.limits[k],1e6);
  if(bags.length>deckSpace(grades.length)||v.time>path.duration||payload(v,l).peak>available(l)+1e-8)bad();
  for(let i=0;i<4;i++){
    if(!grades.includes(i)){if(v.loaded[i]||v.weights[i])bad();continue}
    const picked=v.time>=path.items.find(it=>it.type==='full'&&it.grade===i).pick;
    if(pounds(v.weights[i])+l.bin>l.forks||v.loaded[i]!== (picked?v.weights[i]:0)||s.bins[i].kg!==(picked?0:v.weights[i]))bad()
  }
  for(const a of pallets)if(grossPallet(a,l)>l.forks)bad();
  const stacks=f.stacks.map(a=>a.slice());
  for(const [i,a] of bags.entries()){
    if(pounds(a.kg)+l.bag>l.forks)bad();
    if(v.time>=path.items.find(it=>it.type==='bag'&&it.index===i).pick)continue;
    const stack=stacks[a.col],v0=stack.pop();
    if(v0?.kg!==a.kg||v0.grade!==a.grade||a.tier!==stack.length)bad()
  }
 }
}
