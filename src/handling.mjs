import {sackSize} from './shipping.mjs';
import {poweredDown} from './shift.mjs';
// Coordinates in metres. The same path and event times drive the scene and the mass ledger.
export const yardWidth=20.6, pitchM=6.096, home=-9.91, road=-8.15, binOffset=9.357, pickup=-.796, gap=1.319;
export const flatbedHeight=1.248,forkLength=1.9;
// Routes are authored in seconds. Their events and elapsed time use shop minutes.
export const pickupRate=1/60;
// Earlier saves counted six shop seconds for each second of forklift travel.
export const readLiftTime=(raw,time)=>raw.shop.liftTimeVersion===undefined?time/6:time;
export const bagX=pickup-1.74,stackBase=.044,stackPitch=1.155,stackZ=i=>8.38+i*1.613;
const half=Math.PI/2;
export function newFreight(){
 return {binSlots:[null,null,null,null],returned:0,pads:4,autoPads:true,trigger:80,stacks:Array.from({length:6},()=>[]),jobs:[],move:null,request:false,rig:null,visits:0,shippedBags:0,lastBags:0,lastKg:0}
}
export function queueBag(s,m,kg){
 if(!(kg>0))return;
 const b=s.bins[m.material];b.sealed=mass(b.sealed+kg);
 s.freight.jobs.push({id:m.id,grade:m.material,kg})
}
export const pendingBag=(s,m)=>s.freight?.jobs.some(q=>q.id===m.id)||(s.freight?.move?.id===m.id&&!s.freight.move.clear);

export const bayZ=(p,i)=>-p.depth*.1524+pitchM*(i+1.5);
export const doorZ=p=>bayZ(p,0)-2.41;
export const binZ=(grade,slots)=>[-5.86,-2.68,2.68,5.86][slots?.[grade]??grade];
export const yardZ=(p,j)=>doorZ(p)+binZ(j,p.shop.freight?.binSlots);
export const mass=n=>Math.round(n*1000)/1000;
export const defaultBin=()=>({kg:0,shipped:0,cap:750,loads:0,sealed:0,bagSales:0,oilL:0,mixL:0,trips:0});
export const truckState=()=>({liftTimeVersion:1,routeVersion:1,run:null,parked:[],feed:0,delivery:0,dispatch:480,truckClock:0});
export const binFields=()=>({press:false,hopper:0,sack:0,chipBuffer:0,chipCarry:0,boxLimit:75,waiting:false,age:0,pressPrice:85000,pressAmps:16,boxPrice:1800,rate:.08});
export const isAway=(s,m)=>s.run?.id===m.id&&s.run.picked&&!s.run.placed;
// Count installed arms, not feeders. An old tray can still be in transit
// when the next order switches over to individual fixtures.
export const swissRobot=m=>!!(m.auto&&m.kind==='swiss'&&(m.tray?.size>1||m.tray?.picks?.some(a=>a.h!=null)||m.tray?.loads?.some(a=>a.size>1)));
export const millTender=m=>m.auto&&(m.kind==='mill'||m.kind==='five');
export const millRail=m=>!!((m.kind==='mill'||m.kind==='five')&&(m.postRobot??m.auto)&&m.route?.some((_,i)=>!m.finishing?.[i]?.staffed));
// A spindle tender may load the vise while a person handles the rest
// of the line. Never advance those handoffs on an unattended roller.
export const handPost=m=>millTender(m)&&!!m.route?.length&&!millRail(m);
export const barRobot=m=>!!m.barRobot&&(m.kind==='swiss'||m.kind==='turn');
export const handLoading=m=>!!m.stock?.transfer&&!barRobot(m);
export const robotCell=m=>millTender(m)||swissRobot(m)||millRail(m);
export const cellArms=m=>Number(millTender(m)||swissRobot(m))+Number(millRail(m))+Number(barRobot(m));
// Illustrative add-on packages, separate from the original tending kit.
export const magazineKit={name:'Bar loading gantry',cost:18000,amps:5,air:1};
export const railKit={name:'Process robot',cost:28000,amps:8,air:1};
export const extraKit=m=>barRobot(m)?magazineKit:millRail(m)?railKit:null;
export const guardHold=m=>robotCell(m)&&(m.guard==='open'||m.guard==='reset');
export const gateHold=m=>guardHold(m)||m.kind==='swiss'&&!!m.headDoor;
// Only the chip conveyor waits for a replacement container. The spindle
// can continue cutting, leaving loose chips in the bottom of the machine.
const hopperLimit=(s,m)=>Math.min(m.boxLimit,s.bins[m.material].cap);
const pickupAt=(s,m)=>Math.ceil(hopperLimit(s,m)*.85*1000-1e-7)/1000;
export const conveyorPaused=(s,m)=>poweredDown(s,m)||gateHold(m)||(m.press?pendingBag(s,m):
 (s.run?.id===m.id&&!s.run.placed)||m.hopper>=hopperLimit(s,m));
export const tagged=(s,m)=>s.run?.id===m.id;
export const bagTotal=(p,j)=>mass(p.shop.bins[j].sealed+p.bays.reduce((sum,m)=>sum+(m.material===j?m.sack:0),0));
export const yardBalance=(p,j)=>{
 const s=p.shop,b=s.bins[j];
 const local=p.bays.reduce((sum,m)=>sum+(m.material===j?m.hopper+m.chipBuffer:0),0)+s.parked.reduce((sum,t)=>sum+(t.grade===j?t.kg:0),0);
 const outgoing=s.freight?.rig?.loaded[j]||0;
 const lifted=s.run?.grade===j&&s.run.picked&&!s.run.dumped?s.run.kg:0;
 return {local:mass(local),lifted,sacks:bagTotal(p,j),total:mass(local+lifted+outgoing+b.kg+b.shipped+bagTotal(p,j)+b.bagSales)}
};
export function sealBag(s,m){
 if(m.sack>0){queueBag(s,m,m.sack);m.sack=0}
}
function transferChips(s,m,kg){
 const key=m.press?'sack':'hopper',limit=m.press?sackSize(s):hopperLimit(s,m);
 const moved=Math.min(kg,mass(limit-m[key]));
 m[key]=mass(m[key]+moved);
 if(m.press&&m.sack>=limit)sealBag(s,m);
 return moved
}
export function addChips(s,m,kg){
 // A part credits chips once at cutoff. While a backlog exists, the
 // new chips join it rather than bypassing the conveyor's catch-up rate.
 const moved=m.chipBuffer||conveyorPaused(s,m)?0:transferChips(s,m,kg);
 m.chipBuffer=mass(m.chipBuffer+kg-moved)
}
// Scenario catch-up rate in kg per simulated second. Keep sub-gram
// travel between frames so a slow frame and a time skip move equal mass.
export const conveyorKgPerSecond=.05;
export function drainChips(s,m,seconds){
 if(!m.chipBuffer||conveyorPaused(s,m))return;
 const travel=seconds*conveyorKgPerSecond+m.chipCarry;
 const kg=Math.min(m.chipBuffer,Math.floor(travel*1000+1e-7)/1000);
 m.chipBuffer=mass(m.chipBuffer-transferChips(s,m,kg));
 m.chipCarry=m.chipBuffer&&!conveyorPaused(s,m)?Math.max(0,travel-kg):0
}
// Let dispatch see the instant a new pickup is due, even on a time skip.
export function chipBoundary(s,m){
 if(!m.chipBuffer||conveyorPaused(s,m))return Infinity;
 const next=m.press?sackSize(s)-m.sack:pickupAt(s,m)-m.hopper;
 const kg=next>1e-7?Math.min(next,m.chipBuffer):m.chipBuffer;
 return (kg-m.chipCarry)/conveyorKgPerSecond
}
export function changeover(s,m){
 sealBag(s,m);
 // Loose shavings keep the old alloy when a job, chip system or machine
 // is replaced. They have not passed through a briquetter yet.
 const kg=mass(m.hopper+m.chipBuffer);
 if(kg>0)s.parked.push({grade:m.material,kg,limit:m.boxLimit});
 m.hopper=0;m.chipBuffer=0;m.chipCarry=0;m.age=0;m.waiting=false
}
export function readHandling(src,shop,raw,p,n,flag){
 const modern=raw.version>=3;
 const checked=(x,hi=1e12)=>{n(x,0,hi);return x};
 Object.assign(shop,truckState());
 if(src.liftTimeVersion!==undefined&&src.liftTimeVersion!==shop.liftTimeVersion)throw Error('Unknown forklift timing format');
 if(src.routeVersion!==undefined&&src.routeVersion!==shop.routeVersion)throw Error('Unknown forklift path format');
 shop.bins.forEach((b,i)=>{
  const o=modern?src.bins[i]:defaultBin();
  for(const k of ['sealed','bagSales','oilL','mixL','trips'])b[k]=checked(o[k])
 });
 p.bays.forEach((m,i)=>{
  const q=modern?raw.bays[i]:binFields();
  m.press=flag(q.press);m.waiting=flag(q.waiting);
  for(const k of ['hopper','age','sack'])m[k]=checked(q[k]);
  m.chipBuffer=checked(q.chipBuffer??0);
  m.chipCarry=checked(q.chipCarry??0,.001);
  if(m.sack>=1e6||m.press&&m.hopper||!m.press&&m.sack)throw Error('Check the chip handling selection.');
  for(const [k,lo,hi] of [['boxLimit',1,10000],['pressPrice',0,1e8],['boxPrice',0,1e7],['rate',0,5],['pressAmps',0,5000]])m[k]=n(q[k],lo,hi);
  // A resized bin or an old, overflowing hopper must still be liftable.
  const limit=hopperLimit(shop,m);
  if(m.hopper>limit){m.chipBuffer=mass(m.chipBuffer+m.hopper-limit);m.hopper=limit}
 });
 if(!modern){
   // Previous elevated conveyor packets become their source cell's unsent inventory.
   for(const t of shop.enroute){
    const m=p.bays.find(m=>m.id===t[0]&&m.material===t[1]);
    if(m)addChips(shop,m,t[4]);else shop.parked.push({grade:t[1],kg:t[4]})
   }
   shop.enroute=[];return
 }
 shop.feed=checked(src.feed,18);shop.delivery=n(src.delivery,0,1e9,true);
 shop.truckClock=checked(src.truckClock);shop.dispatch=n(src.dispatch,0,1440,true);
 if(!Array.isArray(src.parked)||src.parked.length>3000)throw Error('Unknown staging data');
 shop.parked=src.parked.map(o=>({grade:n(o.grade,0,3,true),kg:checked(o.kg),limit:n(o.limit??10000,1,10000)}));
 if(src.run){
   const r=src.run;
   const v={id:n(r.id,0,1e8,true),grade:n(r.grade,0,3,true),kg:checked(r.kg),time:readLiftTime(raw,checked(r.time,2000)),picked:flag(r.picked),dumped:flag(r.dumped),placed:flag(r.placed)};
   if(v.dumped&&!v.picked||v.placed&&!v.dumped)throw Error('Inconsistent trip');
   const source=p.bays.find(m=>m.id===v.id&&!m.press&&m.material===v.grade);
   // If a cell is replaced while its load is out, finish that same trip and
   // return the old container to staging. Its metal stays on the forks.
   if(!v.id||source)shop.run=v;
   else if(v.picked&&!v.placed){
     const prev=pathFor(p,{id:r.id,grade:v.grade}),stage=pathFor(p,{id:0,grade:v.grade});
     const time=v.dumped?Math.min(stage.place,stage.dump+Math.max(0,v.time-prev.dump)):
       Math.max(stage.pick,Math.min(stage.dump-.01*pickupRate,stage.dump-(prev.dump-v.time)));
     shop.run={...v,time,id:0}
   }
   if(shop.run&&shop.run.id===0&&!shop.run.picked&&!shop.parked.length)throw Error('Missing staged load');
 }
}
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
const mix=(a,b,t)=>a+(b-a)*t;
const cache=new Map();
// The lift reverses along the open rear pickup strip, through two rounded corners to
// the door, then backs around on the exterior apron before approaching the skip.
function route(p,id,grade,bag,legacy){
 const i=bag?bag.index:p.bays.findIndex(m=>m.id===id),key=[p.width,p.depth,i,grade,bag?.pad,bag?.level,yardZ(p,grade),legacy].join('/');
 if(cache.has(key))return cache.get(key);
 const edge=-p.width*.1524,door=doorZ(p),z=i<0?door:bayZ(p,i)-2.41;
 const x=i<0?-5.1:bag?bagX:pickup,end=x-gap,bz=yardZ(p,grade),r=1.68;
 // Stay toward the machine side of the aisle to leave room for the
 // counterweight beside the saw. Swing about the front axle so the
 // fork tips clear the mill's receiving rollers before straightening.
 const aisle=legacy?road:road+.34,axle=legacy?0:.275,corner=legacy?r:.48;
 const spans=[];let k={x:home,z:door,a:0,l:.05,tilt:0,dirt:0},t=0;
 function pose(dt,label,fn){
   dt*=pickupRate;
   const old=k;k={...old,...fn(1,old)};
   const start=t;t+=dt;
   spans.push({start,stop:t,label,at:u=>({...old,...fn(u,old)})});
 }
 const tween=(dt,label,next)=>pose(dt,label,(u,v)=>{
   const o={},ease=u*u*(3-2*u);for(const name in next)o[name]=mix(v[name],next[name],ease);return o
 });
 function drive(x,z,label,speed=1.86){
   const d=Math.hypot(x-k.x,z-k.z);
   if(d>.00001)pose(d/speed,label,(u,v)=>({x:mix(v.x,x,u),z:mix(v.z,z,u)}))
 }
 function turn(radius,da,sign,label,offset=0){
   const q=sign*radius*Math.sign(da);
   pose(Math.abs(da)*Math.max(offset?1:0,radius/1.42),label,(u,v)=>{
     const a=v.a+da*u,ds=Math.sin(a)-Math.sin(v.a),dc=Math.cos(a)-Math.cos(v.a);
     return {x:v.x+q*ds-offset*dc,z:v.z-q*dc-offset*ds,a}
   })
 }
 function toCell(label){
  if(i>0){
   drive(aisle-r,door,label);turn(r,half,1,label);
   drive(aisle,z-corner-axle,label);turn(corner,-half,1,label,axle)
  }
  drive(end-1.117,z,label);drive(end,z,label,.68)
 }
 function leave(label){
  if(i>0){
   drive(aisle+corner-axle,z,label);turn(corner,half,-1,label,axle);
   drive(aisle,door+r,label);turn(r,-half,-1,label)
  }
  drive(home,door,label)
 }
 toCell(bag?'Approaching super sack':'Approaching hopper');const pick=t;
 tween(1.12,bag?'Lifting sealed sack':'Lifting hopper',{l:.243});
 leave('Backing out of the lane');
 const spin=edge-2.64;
 drive(spin,door,'Leaving through chip door');
 if(bag){
  const lane=edge-4.425,dest=door+stackZ(bag.pad),bend=1.785,station=edge-binOffset+gap;
  turn(bend,-half,-1,'Turning toward storage');
  drive(lane,dest-bend,'Taking sack to storage');
  turn(bend,-half,-1,'Aligning with stack');
  drive(lane-bend,dest,'Approaching storage');
  tween(.6+bag.level*.53,'Lifting to tier '+(bag.level+1),{l:.255+stackPitch*bag.level});
  drive(station,dest,'Placing super sack',1.11);
  tween(.73,'Setting pallet down',{l:stackBase+.05+stackPitch*bag.level});
  const place=t;
  drive(lane-bend,dest,'Withdrawing forks',1.16);
  tween(.66+bag.level*.38,'Lowering forks',{l:.05});
  drive(lane+bend,dest,'Clearing the stack');
  turn(bend,half,1,'Leaving storage');
  drive(lane,door+bend,'Returning from storage');
  turn(bend,half,1,'Returning from storage');
  drive(home,door,'Entering chip door');
  const trip={pick,clear:pick+2.21*pickupRate,place,duration:t,x,z,at(time){
    const span=spans.find(q=>time<q.stop)||spans.at(-1);
    return {...span.at(clamp((time-span.start)/(span.stop-span.start))),label:span.label}
  }};
  if(cache.size>400)cache.clear();
  cache.set(key,trip);return trip
 }
 const da=-Math.sign(bz-door)*Math.PI;
 turn(Math.abs(bz-door)/2,da,-1,'Turning on the apron');
 drive(edge-5.36,bz,'Approaching alloy bin');
 tween(1.75,'Raising hopper',{l:2.087});
 drive(edge-6.986,bz,'Positioning over bin',1.04);
 tween(1.56,'Tipping hopper',{tilt:1.993,dirt:.59});
 tween(.873,'Emptying hopper',{tilt:2.083,dirt:1});
 const dump=t;
 tween(1.475,'Righting hopper',{tilt:0});
 drive(edge-5.36,bz,'Clearing bin',1.04);
 tween(1.51,'Lowering forks',{l:.243});
 drive(spin,bz,'Returning empty');
 turn(Math.abs(bz-door)/2,-da,1,'Returning empty');
 drive(home,door,'Entering chip door');
 toCell('Returning empty hopper');tween(.973,'Setting hopper down',{l:.05});
 const place=t;
 drive(end-1.117,z,'Withdrawing forks',.74);leave('Returning to stock lane');
 const trip={pick,dump,place,duration:t,x,z,at(time){
   const span=spans.find(q=>time<q.stop)||spans.at(-1);
   return {...span.at(clamp((time-span.start)/(span.stop-span.start))),label:span.label}
 }};
 if(cache.size>400)cache.clear();
 cache.set(key,trip);return trip
}
export const sackPath=(p,v,legacy=false)=>route(p,v.id,v.grade,v,legacy);
export const pathFor=(p,run,legacy=false)=>route(p,run.id,run.grade,null,legacy);
export const callDue=(p,m)=>!m.press&&m.hopper>0&&(m.waiting||m.hopper>=pickupAt(p.shop,m)||(p.shop.dispatch>0&&m.age>=p.shop.dispatch)||m.done>=m.target&&!m.chipBuffer);
// Empty a retired machine in hopper-sized loads, each small enough to
// tip into the matching outdoor bin. Keep the rest staged by alloy.
export const stagedKg=(s,t)=>Math.min(t.kg,t.limit??10000,s.bins[t.grade].cap);
export function roomFor(p,m){
 const b=p.shop.bins[m.material];
 return mass(m.hopper+b.kg)<=b.cap
}
export function releaseTruck(p){
 const s=p.shop;
 if(s.run||s.freight?.move||s.freight?.rig||s.line?.haul||s.truck==='staffed'&&(!s.line?.driver||s.minutes%1440>=s.shiftHours*s.shifts*60))return;
 let id=0,grade,kg;
 // A full bin should only affect that alloy. Bring the next eligible changeover load to the pickup point.
 const index=s.parked.findIndex(t=>mass(s.bins[t.grade].kg+stagedKg(s,t))<=s.bins[t.grade].cap);
 if(index>=0){
  if(index)s.parked.unshift(...s.parked.splice(index,1));
  grade=s.parked[0].grade;kg=stagedKg(s,s.parked[0])
 }else{
  const candidates=p.bays.filter(m=>callDue(p,m)&&roomFor(p,m));
  const m=candidates.sort((a,b)=>Number(b.waiting)-Number(a.waiting)||b.age-a.age)[0];
  if(!m)return;id=m.id;grade=m.material;kg=m.hopper
 }
 s.run={id,grade,kg,time:0,picked:false,dumped:false,placed:false}
}
export function handleTick(p,dt){
 const s=p.shop,v=s.run;
 if(!v)return;
 const track=pathFor(p,v),m=p.bays.find(m=>m.id===v.id);
 v.time+=dt;
 if(v.time+1e-9>=track.pick&&!v.picked){
   v.picked=true;
   if(m){v.kg=m.hopper;m.hopper=0;m.age=0;m.waiting=false}
   else{
     const item=s.parked[0];
     item.kg=mass(item.kg-v.kg);
     if(!item.kg)s.parked.shift()
   }
 }
 if(v.time+1e-9>=track.dump&&!v.dumped){
   const b=s.bins[v.grade];b.kg=mass(b.kg+v.kg);b.trips++;v.dumped=true
 }
 if(v.time+1e-9>=track.place)v.placed=true;
 if(v.time+1e-9>=track.duration)s.run=null
}
