import {freeCut,tendingBoundary} from './tending.mjs';
import {pressureKit} from './pump-layout.mjs';
import {handCall} from './cell-pass.mjs';
import {readCarts,cartFull} from './carts.mjs';
import {transportCost} from './transport-cost.mjs';
import {advanceInspections} from './inspection-tasks.mjs';
import {advanceTraffic,creditCut,readTraffic,prepareHands,cutoffBoundary} from './conveyor.mjs';
import {hours,finishStaffed,finishReady,finishBlocked,cuttingHours,poweredDown,warming,warmWindow,warmupSeconds} from './shift.mjs';
import {pickupSlots,pickupCount,rackFull,seatingSeconds,binInHand,exchangeSeconds} from './outfeed.mjs';
import {trayLayout} from './tray-layout.mjs';
import {emptyTray,readTray,collectCutoff,releaseCutoffs} from './trays.mjs';
import {machineSize} from './sizes.mjs';
import {readTooling,cribLoad} from './tooling.mjs';
import {stockFits,jobs,getJob,retime} from './workpieces.mjs';
import {sawCycle} from './saw.mjs';
import {syncShift,shiftTotals,coversPost} from './shift-roster.mjs';
import {assignCrew,crewBoundary,stepCrew,served,readPersonnel} from './personnel.mjs';
export {jobs,getJob} from './workpieces.mjs';
import {condition,climateReady,climateLabel,lab} from './climate.mjs';
import {qcDefaults,readQC,samplePart,qcActive} from './qc.mjs';
import {readCareer,settleCareer,stationPrices,costs} from './career.mjs';
import {maxStages} from './floor.mjs';
import {jetStop,jetService,readJet,runJet,waterGpm} from './jet-service.mjs';
import {jetProgram} from './jet-path.mjs';
import {reserves,readFluids,consume,rates,fill,low,dry,need,availableWater,volume} from './fluids.mjs';
import {packingCount,outsourceActive,sorterStaffed,readShipping,robotPacking,packRobotPrice,packRobotAmps,laneDefaults,sackSize} from './shipping.mjs';
import {facilityLayout} from './facility-layout.mjs';
import {freightState,stepRecovery,readFreight,schedule,rigSeconds} from './freight.mjs';
import {canTransfer,shuttleSeconds,barLoaders,loadSeconds,refill,driveOK,dispatch,readMaterials,runHaul,serve,wages,shortages,stateKey,hasOperator} from './materials.mjs';
import {roundStock,stockPath} from './drive.mjs';
import {barRobot,extraKit,robotCell,defaultBin,truckState,binFields,readHandling,gateHold,chipBoundary,drainChips,handleTick,addChips,callDue,roomFor,mass,stagedKg,pathFor,sackPath} from './handling.mjs';
// Scenario inputs are fictional. Time in simulated minutes. All electrical budgets are game settings.
export const metals=[
 {name:'6061 aluminum',short:'6061 AL',color:'#138ebd',metal:0xb6ccda},
 {name:'303 stainless',short:'303 SS',color:'#545cd2',metal:0x8998ab},
 {name:'C360 brass',short:'BRASS',color:'#df8911',metal:0xd6a34a},
 {name:'Ti-6Al-4V',short:'TITANIUM',color:'#cf4777',metal:0x9c9ba8}
];
export const steps={
 optical:{name:'Optical inspection',abbr:'OPTICAL',qc:true,amps:3,one:true,color:'#146db7'},
 cmm:{name:'CMM · ruby probe',abbr:'CMM',qc:true,amps:5,one:true,color:'#6050c5'},
 blast:{name:'Sandblasting',abbr:'BLAST',amps:12,color:'#bd6523'},
 grind:{name:'Grinding',abbr:'GRIND',amps:18,color:'#0a816f'},
 coat:{name:'Coating',abbr:'COAT',amps:14,color:'#80589d'},
 deburr:{name:'Deburring',abbr:'DEBURR',amps:8,color:'#457e9f'},
 wash:{name:'Parts washing',abbr:'WASH',amps:7,one:true,color:'#167799'}
};
export const isQC=k=>steps[k].qc===true;
export const finishCount=m=>m.route.filter(k=>!isQC(k)).length;
// Route indices distinguish repeated operations such as two separate washes.
// A null slot is an inspection station, which never needs a finishing worker.
export const finishDefaults=k=>isQC(k)?null:{staffed:false,assigned:true,wage:26};
export {finishStaffed,finishReady,finishBlocked};
export const round=v=>Math.round(v*100)/100;
export const money=n=>'$'+Math.round(n).toLocaleString('en-US');
export const binState=defaultBin;
export function baseShop(){
 return {toolCrib:'manual',qc:qcDefaults(),fluids:reserves(),minutes:0,shifts:2,shiftHours:12,support:2,supervisor:32,truck:'auto',driver:25,autoPrice:88000,manualPrice:32000,
 staffLimit:8,autoWC:true,wc:1,phase3:280,phase1:65,drops:12,base3:20,base1:8,airAmps:23,water:true,oil:2,concentrate:1,waterGal:300,upgrade:0,
 ...truckState(),enroute:[],bins:metals.map(binState),laborSpent:0,processed:0,hold:0,vendor:0}
}
export function baseCell(kind,idx=0){
 const j=idx%jobs[kind].length,job=jobs[kind][j],spec=machineSize(kind);
 return {...(kind==='jet'?{jet:jetService()}:{}),...(kind==='swiss'?{tray:emptyTray(trayLayout({kind,job:j}).capacity)}:{}),timing:3,highPressure:false,guard:'run',spares:[],...laneDefaults(),...binFields(),job:j,material:job[5],route:[],finishing:[],outside:false,lights:true,amps:spec.amps,price:spec.price,phase:3,wage:28,fluid:kind==='jet'?0:kind==='swiss'?.01:.04,oil:kind==='swiss',cycle:job[3],target:1200,every:17,
 done:0,held:0,seconds:0,batch:1,force:false}
}
export function withOps(raw,target,n,flag){
 const legacy=raw.version===1;
 if(!legacy&&![2,3,4,5,6,7].includes(raw.version))throw Error('Unknown shop format');
 const get=(obj,k,a,b,int=false)=>n(obj[k],a,b,int);
 const bad=()=>{throw Error('Invalid operations settings')};
 const d=baseShop(),src=legacy?d:raw.shop;
 if(!src||!Array.isArray(src.bins)||src.bins.length!==4)bad();
 const shop={...d};
 for(const k of Object.keys(d)){
  if(k==='bins'||k==='enroute'||k in truckState())continue;
  if(typeof d[k]==='boolean')shop[k]=flag(src[k]);
  else if(typeof d[k]==='number')shop[k]=get(src,k,0,1e12);
 }
 // Keep fractional metered water in lockstep with waterToday when a cut is paused.
 shop.waterGal=src.waterGal;
 if(!['auto','staffed'].includes(src.truck))bad();shop.truck=src.truck;
 if(![1,2,3].includes(shop.shifts)||![8,12].includes(shop.shiftHours)||shop.shiftHours*shop.shifts>24)bad();
 for(const [k,lo,hi] of [['support',0,100],['staffLimit',1,100],['wc',1,12],['drops',0,500],['oil',0,100],['concentrate',0,100]])shop[k]=get(src,k,lo,hi,true);
 const amount=(v,max=1e12)=>{n(v,0,max);return v};
 shop.minutes=amount(src.minutes);shop.laborSpent=amount(src.laborSpent);
 shop.bins=src.bins.map(b=>({kg:amount(b.kg),loads:get(b,'loads',0,1e9,true),cap:get(b,'cap',1,1e7),shipped:amount(b.shipped)}));
 if(!Array.isArray(src.enroute)||src.enroute.length>2200)bad();
 shop.enroute=src.enroute.map(t=>{
   if(!Array.isArray(t)||t.length!==5)bad();
   const [id,j,start,duration,kg]=t;
   if(duration<=0||start>shop.minutes||kg<=0)bad();
   return [n(id,1,1e8,true),n(j,0,3,true),amount(start),amount(duration,100),amount(kg)]
 });
 target.version=7;target.shop=shop;
 const counters={};
 target.bays.forEach((m,i)=>{
   const old=raw.bays[i],v=legacy?baseCell(m.kind,counters[m.kind]||0):old;
   counters[m.kind]=(counters[m.kind]||0)+1;
   if(legacy&&old.post)v.route=['deburr'];
   if(!Array.isArray(v.route)||v.route.length>maxStages(m)||v.route.some(k=>typeof k!=='string'||!Object.hasOwn(steps,k)))bad();
   m.route=[...v.route];m.post=finishCount(m)>0;
   // Optional in v7. Pre-existing routes ran unattended.
   if(v.finishing!==undefined&&(!Array.isArray(v.finishing)||v.finishing.length>5))bad();
   m.finishing=m.route.map((k,j)=>{
     const f=v.finishing?.[j];
     if(isQC(k)||f==null)return finishDefaults(k);
     return {staffed:flag(f.staffed),assigned:flag(f.assigned),wage:get(f,'wage',0,150,true)}
   });
   for(const k of ['lights','outside','oil','force'])m[k]=flag(v[k]);
   for(const [k,lo,hi,int] of [['job',0,2,true],['material',0,3,true],['price',0,1e8],['amps',0,5000],['phase',1,3,true],['wage',0,500],['fluid',0,500],['cycle',1,86400],['target',1,1e7,true],['every',0,1e6,true],['batch',1,1e9,true],['done',0,1e7,true],['held',0,1e7,true],['seconds',0,86400]])m[k]=get(v,k,lo,hi,int);
   // Keep sub-second clock precision across edits and reloading. The
   // saved interval only locates the old pose during migration.
   m.seconds=v.seconds;m.cycle=v.cycle;m.fluid=v.fluid;
   if(m.phase===2||m.held>m.done||m.done>m.target||m.seconds>=m.cycle)bad();
   m.highPressure=v.highPressure===undefined?false:flag(v.highPressure);
   m.timing=3;
   retime(m,v.timing===3);
   if(m.kind==='swiss')m.tray=readTray(m,v.tray);
   if(roundStock(m)){
     if(v.barRobot!==undefined)m.barRobot=flag(v.barRobot)
   }else if(v.postRobot!==undefined)m.postRobot=flag(v.postRobot);
   m.guard=robotCell(m)&&v.guard!=null?v.guard:'run';
   if(!['open','reset','run'].includes(m.guard))bad();
   if(m.kind==='swiss'&&v.headDoor!=null){
     if(!['open','reset'].includes(v.headDoor))bad();
     m.headDoor=v.headDoor
   }
 });
 readTooling(raw,target);
 readFluids(raw,target,n,flag);readHandling(src,shop,raw,target,n,flag);readMaterials(raw,target,n,flag);readShipping(raw,target,n,flag);readFreight(raw,target,n,flag);
 target.bays.forEach((m,i)=>{if(m.kind==='jet')readJet(m,raw.bays[i].jet,n)});
 readQC(src,target,n);readCareer(raw,target);
 readTraffic(raw,target);
 readCarts(raw,target);
 readPersonnel(raw,target);
 syncShift(target,src.postStaff);
 if(target.bays.some(m=>m.sack>=sackSize(shop)))bad();
 return target
}
export {hours};
// Flexible crews queue work at attended operations. For planning, use
// scheduled coverage even while the named operator is across the shop.
export function runHours(s,m){
 if(!m.auto&&(s.personnel?.flex?!coversPost(s,m.id):m.stock?.operator===false))return 0;
 if(!s.personnel?.flex&&m.finishing?.some(f=>f?.staffed&&!f.assigned))return 0;
 return cuttingHours(s,m)
}
function cuttingShift(s,m){
 if(poweredDown(s,m)||warming(s,m)||finishBlocked(s,m)||cartFull(s,m))return false;
 // Only a started program can continue without its operator. Keep
 // actual presence for all handling, including the next Cycle Start.
 if(s.personnel&&freeCut(m))return true;
 // The direct handoff can finish before the cycle counter rolls over.
 // Its final seconds overlap the walk back from the first fixture.
 if(s.personnel?.flex&&!m.auto&&m.conveyor?.sent>m.done&&!roundStock(m))return true;
 const call=handCall(m);
 return hasOperator(s,m)&&(m.auto||!call||call.a.n>m.done)&&!(s.personnel?.flex&&binInHand(m))
}
export const active=(s,m)=>!rackFull(m)&&stockFits(m)&&cuttingShift(s,m)&&!dry(m)&&!jetStop(s,m)&&m.stock.local>0&&!gateHold(m)&&m.done<m.target;
export function work(s,m){return 'WO-'+(6000+m.id)+'-'+String(m.batch).padStart(2,'0')}
export function freshJob(m){delete m.conveyor;delete m.cart;if(m.tray)m.tray=emptyTray(Math.min(trayLayout(m).capacity,m.tray.size));m.spares=[];m.done=0;m.held=0;m.seconds=0;m.force=false;m.batch++}
export function capacity(p){
 const s=p.shop,h=hours(s),driver=Number(s.truck==='staffed');
 const {count:crew,pay}=shiftTotals(p);
 let a3=s.base3+s.airAmps,a1=s.base1,ports=0,processWater=0,oil=0,mix=0,concentrate=0,equipment=driver?s.manualPrice:s.autoPrice;
 const crib=cribLoad(p);
 equipment+=transportCost(p);
 equipment+=crib.cost;a1+=crib.amps;ports+=crib.drops;
 if(s.line.saw){equipment+=s.line.sawCost;a3+=s.line.sawAmps}
 if(s.line.side)equipment+=s.line.sideCost;
 for(const m of p.bays){
  const kit=extraKit(m);
  if(kit){a3+=kit.amps;equipment+=kit.cost}
  if(m.highPressure){a3+=pressureKit.amps;equipment+=pressureKit.cost}
  if(m.press)a3+=m.pressAmps;
  if(m.kind!=='jet')equipment+=m.press?m.pressPrice:m.boxPrice;
  if(m.phase===3)a3+=m.amps;else{a1+=m.amps;ports++}
  for(const k of m.route){
   if(steps[k].one){a1+=steps[k].amps;ports++}else a3+=steps[k].amps;
   equipment+=stationPrices[k]
  }

  const {wet,net}=rates(m,getJob(m)[4]),hrs=runHours(s,m);
  if(m.kind==='jet')processWater+=60*waterGpm*hrs*jetProgram(m).cutting/m.cycle;
  if(m.oil)oil+=net*hrs;else{mix+=net*hrs;concentrate+=wet*.1*hrs}
  if(robotPacking(m)){a3+=packRobotAmps;equipment+=packRobotPrice}
  if(m.tank.auto)equipment+=350;
  equipment+=m.price+(m.auto?28000:0);
 }
 // The shared metrology kit is reserved once, with the instruments
 // connected when the first customer lane needs a final release.
 equipment+=costs.qc;
 a3+=lab.amps;
 if(qcActive(p)){a1+=steps.optical.amps+steps.cmm.amps;ports+=2}
 // The janitor room starts the east bank, after any overflow packing
 // desks. A retired outside lane keeps its desk until its last box exits.
 const wcNeed=Math.max(1,Math.ceil(crew/s.staffLimit));
 const {maxRooms,paired}=facilityLayout(p);
 const wc=Math.max(paired?2:1,Math.min(maxRooms,s.autoWC?wcNeed:s.wc));
 const power=[['Three-phase',round(a3),s.phase3,'A'],['Single-phase',round(a1),s.phase1,'A'],['Single-phase drops',ports,s.drops,'drops']];
 const fluid=[['Neat oil',round(oil),round(s.fluids.oil),'gal'],['Concentrate',round(concentrate),round(s.fluids.concentrate),'gal'],['Water',round(mix-concentrate+processWater),round(availableWater(s)),'gal']];
 const alerts=shortages(p);
 if(s.transport==='cart')for(const [i,m] of p.bays.entries())if(!coversPost(s,'cart:'+m.id)&&(m.done<m.target||m.cart?.to!==-1||cartFull(s,m)))
   alerts.push(['personnel','Bay '+(i+1)+' needs a cart handler']);
 if(!climateReady(s))alerts.push(['qc','Final QC held · '+climateLabel(s)]);
 p.bays.forEach((m,i)=>{
   if(m.done>=m.target)return;
   m.route.forEach((k,j)=>{
     if(finishStaffed(m,j)&&!m.finishing[j].assigned)alerts.push([s.personnel?.flex?'personnel':'crew','Bay '+(i+1)+' · '+(j+1)+' '+steps[k].name+' needs an operator'])
   })
 });
 p.bays.forEach((m,i)=>{if(jetStop(s,m))alerts.push(['fluid','Bay '+(i+1)+' · '+jetStop(s,m)]);if(low(m))alerts.push(['fluid','Bay '+(i+1)+(dry(m)?' stopped · ':' low · ')+(need(s,m).error||'Top off coolant')])});
 for(const [k,rows] of [['power',power],['fluid',fluid]])for(const [label,load,cap,u] of rows)if(load>cap)alerts.push([k,label+' short by '+round(load-cap)+' '+u]);
 if(!s.water)alerts.push(['fluid','Mop sink has no water supply']);
 if(wc<wcNeed)alerts.push(['crew','Staff report a restroom queue · '+(wcNeed-wc)+' more needed']);
 s.bins.forEach((b,i)=>{
  const waiting=s.parked.some(v=>v.grade===i&&mass(stagedKg(s,v)+b.kg)>b.cap)||p.bays.some(m=>m.material===i&&callDue(p,m)&&!roomFor(p,m));
  if(waiting||b.kg>=b.cap)alerts.push(['reclaim',metals[i].short+' bin · collect or increase capacity'])
 });
 return {power,fluid,crew,roster:crew*s.shifts,wcNeed,wc,maxRooms,paired,shiftCost:round(pay*s.shiftHours),labor:round(pay*h),pay,investment:equipment+s.upgrade,equipment,mix:round(mix),alerts}
}
// Read capacity().power so the electrician and shortage alerts always
// count the same loads. Preserve spare service on unaffected circuits.
export function serviceRecommendation(power){
 const targets={},needs=[];
 for(const [i,key] of ['phase3','phase1','drops'].entries()){
   const [label,load,installed,unit]=power[i];
   const target=targets[key]=load>installed?Math.ceil(load):installed;
   if(target>installed)needs.push({label,unit,installed,target,short:round(load-installed),add:round(target-installed)})
 }
 return {targets,needs}
}
export function quote(s,next){
 return round(Math.max(0,next.phase3-s.phase3)*65+Math.max(0,next.phase1-s.phase1)*34+Math.max(0,next.drops-s.drops)*325)
}
// Integrate only the intersection with scheduled daily production windows, including midnight.
function covered(t,minutes){return Math.floor(t/1440)*minutes+Math.min(t%1440,minutes)}
export function advance(p,mins){
 const s=p.shop;
 const check=()=>s.bins.map(b=>b.kg>=b.cap).join()+p.bays.map(m=>callDue(p,m)&&!roomFor(p,m)).join()+s.parked.length+stateKey(p)+freightState(s)+climateReady(s)+warmWindow(s)+p.bays.map(m=>jetStop(s,m)?3:dry(m)?2:low(m)?1:0).join();
 const old=check(),end=s.minutes+Math.max(0,mins);
 // Retired lanes and staging handoffs can close during a time skip.
 const packing=packingCount(p),outside=outsourceActive(p),sorting=sorterStaffed(s.shipping);
 while(mins>1e-9){
   if(!s.personnel?.flex)prepareHands(p);
   dispatch(p);
   let step=crewBoundary(p,Math.min(mins,.25));
   const runningTruck=driveOK(s);
   if(runningTruck&&s.run){
    const track=pathFor(p,s.run);
    for(const event of [track.pick,track.dump,track.place,track.duration])if(event>s.run.time+1e-8)step=Math.min(step,event-s.run.time)
   }
   const l=s.line;
   if(runningTruck&&l.haul){
    const a=stockPath(p,l.haul);
    for(const event of [a.pick,a.drop,a.duration])if(event>l.haul.time+1e-8)step=Math.min(step,event-l.haul.time)
   }
   // Release the shared driver at the same instant even during a time skip.
   if(runningTruck&&s.freight.move){
    const v=s.freight.move,a=sackPath(p,v);
    for(const event of [a.pick,a.clear,a.place,a.duration])if(event>v.time+1e-8)step=Math.min(step,event-v.time)
   }
   if(runningTruck&&s.freight.rig){
    const rig=s.freight.rig,left=schedule(rig).duration-rig.time;
    if(left>1e-7)step=Math.min(step,left/rigSeconds)
   }
   const today=s.minutes%1440,shift=hours(s)*60;
   // End each interval exactly at shutdown, reopening or spindle ready.
   // Using net daily cutting hours as the cutoff would stop work early.
   const boundary=warmWindow(s)?warmupSeconds/60:today<shift?shift:1440;
   step=Math.min(step,boundary-today);
   // Do not cut past the last vacant receiver position while the arm
   // is away. At capacity, retry as soon as a pickup can clear a slot.
   for(const [i,m] of p.bays.entries())if(m.tray){
     const left=cutoffBoundary(p,m,i);
     if(left>1e-7)step=Math.min(step,left/60);
     if(!m.auto||m.tray.size===1||m.done>=m.target||poweredDown(s,m)||warming(s,m))continue;
     const free=pickupSlots-pickupCount(m);
     if(free<=0){
       const pick=m.tray.picks[0];
       if(pick&&pick.h==null)step=Math.min(step,(pick.t>0?Math.max(.001,seatingSeconds-pick.t):.4)/60)
     }else if(free*m.cycle>m.seconds+1e-6)step=Math.min(step,(free*m.cycle-m.seconds)/60)
   }
   const loaders=barLoaders(p);
   for(const m of loaders){
     const left=(1-m.stock.transfer)*loadSeconds(m);
     if(left>1e-7)step=Math.min(step,left/60)
   }
   for(const m of p.bays){
     if(poweredDown(s,m))continue;
     // Finish seating the cutoff and moving the bin before a new
     // attended cycle can claim the operator again.
     if(s.personnel?.flex&&binInHand(m)&&hasOperator(s,m)){
       let left=m.tray.settle;
       for(const load of m.tray.loads)if(load.size>1&&(load.waiting||load.t<exchangeSeconds))
         left=Math.max(left,exchangeSeconds-load.t);
       if(left>1e-8)step=Math.min(step,left/60)
     }
     if(m.chipBuffer){
       const next=chipBoundary(s,m);
       if(next>1e-7)step=Math.min(step,next/60)
     }
     if(m.done>=m.target&&!roundStock(m)&&m.stock.transfer){
       step=Math.min(step,m.stock.transfer*shuttleSeconds/60)
     }else if(canTransfer(s,m)){
       const left=(1-m.stock.transfer)*shuttleSeconds;
       if(left>1e-7)step=Math.min(step,left/60)
     }else if(active(s,m)){
       // A cutoff can fill a sack or hopper, free a magazine slot or
       // empty a tray. Dispatch those events at the same time at any speed.
       const left=m.cycle-m.seconds;
       if(s.personnel)step=Math.min(step,tendingBoundary(m)/60);
       if(left>1e-7)step=Math.min(step,left/60)
     }
   }
   if(today<shift&&l.attendant&&l.sawId){
     const left=sawCycle(l,p.bays.find(m=>m.id===l.sawId))-l.cutTime;
     if(left>1e-7)step=Math.min(step,left/60)
   }
   if(runningTruck){s.shipping.clock+=step;if(s.run||l.haul||s.freight.move||s.freight.rig)s.shipping.busy+=step}
   advanceCells(p,step,loaders);if(runningTruck){handleTick(p,step);runHaul(p,step)}stepRecovery(p,step,runningTruck);mins-=step
 }
 // Cut and lift boundaries split the interval into fractional minutes.
 // Keep their accumulated rounding error out of the saved shop clock.
 s.minutes=end;
 if(!s.personnel?.flex)prepareHands(p);
 if(s.personnel)assignCrew(p);
 if(packing!==packingCount(p)||outside!==outsourceActive(p)||sorting!==sorterStaffed(s.shipping))syncShift(p);
 settleCareer(p);
 return old!==check()
}
function advanceCells(p,mins,loaders){
 const s=p.shop,end=s.minutes+mins,start=s.minutes;
 const worked=h=>covered(end,h*60)-covered(start,h*60);
 const staffed=worked(hours(s));
 const hourly=wages(p);
 serve(p,staffed*60,Math.max(0,mins-staffed)*60);
 condition(s,mins);
 if(s.personnel?.flex)advanceInspections(p,staffed*60);
 s.laborSpent+=hourly*staffed/60;
 for(const m of p.bays){
   const off=poweredDown(s,m);
   if(m.hopper>0)m.age+=mins;
   if(m.chipBuffer)drainChips(s,m,mins*60);
   if(!off&&m.tank.auto&&low(m))fill(s,m);
   if(!off&&!roundStock(m)&&m.done>=m.target&&m.stock.transfer){
     const a=m.stock;
     a.transfer=Math.max(0,a.transfer-mins*60/shuttleSeconds);
     if(a.transfer<1e-8)a.transfer=0;
     continue
   }
   if(!off&&canTransfer(s,m)){
     const a=m.stock;
     a.transfer=Math.min(1,a.transfer+mins*60/shuttleSeconds);
     if(a.transfer>=1-1e-8){a.transfer=1;refill(s,m)}
     continue
   }
   if(rackFull(m)||gateHold(m)||!stockFits(m))continue;
   if(!m.stock.local||m.done>=m.target||dry(m)||jetStop(s,m)||!cuttingShift(s,m))continue;
   const kg=getJob(m)[4],speed=rates(m,kg).net;
   let seconds=Math.min((end-start)*60,Math.min(m.stock.local,m.target-m.done)*m.cycle-m.seconds,
     speed?Math.max(0,volume(m.tank)-.75*m.tank.size)*3600/speed:Infinity);
   if(m.kind==='jet')seconds=runJet(s,m,seconds);
   else consume(s,m,seconds/3600,kg);
   const sec=m.seconds+seconds;
   const count=Math.min(m.stock.local,m.target-m.done,Math.floor((sec+1e-8)/m.cycle));
   const first=start+(m.cycle-m.seconds)/60;
   m.stock.local-=count;m.stock.used+=count;
   m.seconds=!m.stock.local||m.done+count===m.target?0:Math.max(0,sec-count*m.cycle);
   if(m.seconds<1e-8&&count)m.seconds=0;
   if(!count)continue;
   const sample=staffed>0&&samplePart(p,m,first,count);
   const inspect=m.route.some(isQC)||!m.outside;
   const force=m.force;
   let held=inspect&&m.every?Math.floor((m.done+count)/m.every)-Math.floor(m.done/m.every):0;
   if(inspect&&m.force){if(!m.every||(m.done+1)%m.every)held++;m.force=false}
   // A sampled defect is held once even if the lane also has final QC.
   if(!inspect&&sample?.fail){held++;m.force=false}
   if(m.tray){
     for(let i=0;i<count;i++){
       const serial=++m.done;
       const reject=inspect?force&&i===0||m.every&&serial%m.every===0:sample?.fail&&serial===sample.part;
       collectCutoff(m,reject,Math.max(0,(first-start)*60+i*m.cycle),s.personnel?.flex&&sample?.part===serial)
     }
   }else m.done+=count;
   m.held+=held;
   if(!m.auto)served(s,m.id,end);
   if(m.kind==='jet')m.jet.offcuts+=count*kg;
   else addChips(s,m,count*kg);
   s.processed+=count;s.hold+=held;
   if(!m.tray)creditCut(s,m,count-held,count)
 }
 for(const m of p.bays)if(m.tray?.buffer?.length)releaseCutoffs(s,m,mins*60);
 advanceTraffic(p,mins*60,staffed>0&&climateReady(s));
 // Continue cutting any bar already in the spindle during a top-off.
 // A newly seated bar can feed production only on the next interval.
 for(const m of loaders){
   const a=m.stock;
   a.transfer=Math.min(1,a.transfer+mins*60/loadSeconds(m));
   if(a.transfer>=1-1e-8){a.transfer=1;refill(s,m);if(!barRobot(m))served(s,m.id,end)}
 }
 if(s.personnel)stepCrew(p,staffed*60);
 if(Math.floor(start/1440)!==Math.floor(end/1440))s.fluids.waterToday=0;
 s.qc.elapsed+=staffed;
 s.minutes=end;
}
export function clock(s,seconds=false){
 const t=Math.floor(s.minutes*60+1e-7),min=Math.floor(t/60),pad=n=>String(n).padStart(2,'0');
 return 'Day '+(1+Math.floor(min/1440))+' · '+pad(Math.floor(min/60)%24)+':'+pad(min%60)+(seconds?':'+pad(t%60):'')
}
