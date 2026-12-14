import {drawing,stockFits,lengthYield} from './workpieces.mjs';
import {sawCycle,sawDemand} from './saw.mjs';
import {newShipping,stagingPads,packingCount,serveDock,planLoad,packingIssue,sumLots,pounds,available,parts} from './shipping.mjs';
import {startRecovery,dueOrders,dueScrap,fleet} from './freight.mjs';
import {newFreight} from './handling.mjs';
import {roundStock,sawing,stockPath} from './drive.mjs';
import {releaseTruck,gateHold} from './handling.mjs';

export const batch=12;
export const perBar=lengthYield;
export const onShift=s=>s.minutes%1440<s.shiftHours*s.shifts*60;
export const staffed=(s,key)=>s.line[key]&&onShift(s);
export const driveOK=s=>s.truck==='auto'||staffed(s,'driver');
export const hasOperator=(s,m)=>m.auto||m.stock.operator&&onShift(s);
export const sourceOf=(p,m)=>roundStock(m)?'round':m.stock.method==='saw'?'cut':'bought';
export const waitingFor=m=>m.stock.local<=0&&m.done<m.target;
export const lotID=m=>m.kind+'-'+m.material+'-'+m.job;
export const lot=()=>({round:0,square:0,remnant:0,bought:0,cut:0,local:0,staged:0,used:0,received:0});
export function stockFor(m,saw=true,example=false){
 const bar=roundStock(m);
 const stock={...lot(),drawing:drawing(m).code,method:!bar&&saw?'saw':'buy',operator:true,request:false,reserve:{},autoStage:example,want:0,ordered:0,due:0,diameter:bar?drawing(m).barIn:.5};
 if(example){
  if(bar)stock.round=9;else if(saw)stock.square=14;else stock.bought=144;
  stock.local=bar?perBar(m):batch;
  stock.received=stock.local+stock.round*perBar(m)+stock.square*lengthYield(m)+stock.bought;
 }
 return stock
}
export function lineDefaults(){return {
 saw:true,attendant:true,packer:true,driver:true,side:false,
 sawCost:46500,sawAmps:12,sideCost:38000,cutSec:18,packSec:26,sawWage:26,packWage:23,
 cartons:360,packed:0,queue:0,packTime:0,cutTime:0,sawId:0,cutCount:0,haul:null
}}
export function startup(p){
 p.shop.archive=[];const L=p.shop.line=lineDefaults();p.shop.freight=newFreight();p.shop.shipping=newShipping();
 p.bays.forEach((m,i)=>m.stock=stockFor(m,i!==3,true));
 const a=p.bays[0];a.age=256;a.stock.received-=a.stock.local;a.stock.local=0;
 const v=p.bays[2];v.stock.local=3;v.stock.received-=9;
 dispatch(p);
 return p
}
export function returnHaul(p){
 const l=p.shop.line,h=l.haul;
 if(!h)return;
 const m=p.bays.find(x=>x.id===h.id);
 if(m&&h.source!=='inbound'&&!h.placed){
   if(h.picked)m.stock[h.source]+=h.qty;
   m.stock.want+=h.qty
 }
 l.haul=null
}
export function returnSaw(p){
 const l=p.shop.line,m=p.bays.find(x=>x.id===l.sawId);
 // A partly cut bar stays with its lot. Only a full length can go back.
 if(m&&m.stock.remnant===lengthYield(m)){m.stock.square++;m.stock.remnant=0}
 l.sawId=0;l.cutTime=0
}
export const magazine=m=>Math.max(1,Math.floor(6/m.stock.diameter));
export const vendorSource=m=>roundStock(m)?'round':m.stock.method==='saw'?'square':'bought';
export const unitSize=m=>roundStock(m)?perBar(m):m.stock.method==='saw'?lengthYield(m):1;
export const stockLabel=m=>roundStock(m)?'bars':m.stock.method==='saw'?'lengths':'blanks';
export const busyLot=(p,m)=>m.stock.ordered>0||p.shop.line.haul?.id===m.id||p.shop.line.sawId===m.id||m.stock.want>0;
export function archiveLot(p,m){
 if(busyLot(p,m))throw Error('Finish the transfer before closing this work order');
 const a=m.stock;
 if(a.received>a.used)p.shop.archive.push({id:m.id,batch:m.batch,material:m.material,kind:m.kind,job:m.job,method:a.method,diameter:a.diameter,...Object.fromEntries(Object.keys(lot()).map(k=>[k,a[k]]))})
}
export function switchLot(p,m,grade,job,reset=false){
 if(!reset&&grade===m.material&&job===m.job)return;
 archiveLot(p,m);
 m.stock={...stockFor({...m,job},p.shop.line.saw),operator:m.stock.operator,reserve:m.stock.reserve}
}
// Nominal unit weights, with one skid or bundle per vendor visit.
export function limit(p,m,inbound){
 const l=p.shop.shipping.limits;
 const job=drawing(m);
 const lb=roundStock(m)||inbound&&m.stock.method==='saw'?job.lengthLb:job.blankLb;
 const room=Math.min(l.forks,inbound?available(l):Infinity)-l.pallet;
 return Math.max(0,Math.min(10000,Math.floor(room/lb)))
}
export function orderMaterial(p,m,qty,method=m.stock.method,diameter=m.stock.diameter){
 const a=m.stock;
 if(!Number.isInteger(qty)||qty<1||qty>1e7||a.ordered)throw Error('Check vendor quantity or outstanding delivery');
 if(!['saw','buy','machined'].includes(method)||roundStock(m)&&method!=='buy'||method==='saw'&&!p.shop.line.saw)throw Error('Choose an available stock form');
 if(roundStock(m)&&diameter!==drawing(m).barIn)throw Error('This drawing requires '+drawing(m).stock);
 if(!stockFits(m))throw Error('Start a new lot for the approved stock');
 if(!Number.isFinite(diameter)||diameter<.125||diameter>4||a.received&&(method!==a.method||diameter!==a.diameter))throw Error('Stock specification locked to this work order');
 if(!limit(p,{...m,stock:{...a,method,diameter}},true))throw Error('One unit exceeds the vehicle limits');
 Object.assign(a,{ordered:qty,method,diameter,due:p.shop.minutes+2})
}
export const inTransit=(p,m)=>{const h=p.shop.line.haul;return h?.id===m.id&&!h.placed&&h.source!=='inbound'&&!h.picked?h.qty:0};
export const freeStock=(p,m)=>m.stock[sourceOf(p,m)]-m.stock.want-inTransit(p,m);
export function requestStock(p,m,qty){
 if(!stockFits(m))throw Error('Start a new lot for the approved stock');
 if(!Number.isInteger(qty)||qty<1||qty>freeStock(p,m))throw Error('Insufficient stock on this work order');
 if(!limit(p,m,false))throw Error('One unit exceeds the forklift limit');
 m.stock.want+=qty;m.stock.request=true
}
export function refill(s,m){
 const a=m.stock;
 if(!stockFits(m)||!a.staged||gateHold(m)||m.done>=m.target)return;
 const bar=roundStock(m);
 if(bar&&(!onShift(s)||!(s.support||(!m.auto&&a.operator))))return;
 if(!bar&&(!hasOperator(s,m)||a.local>0))return;
 const size=bar?perBar(m):1,slots=bar?magazine(m)-Math.ceil(a.local/size):batch;
 const take=Math.min(a.staged,Math.max(0,slots),Math.max(0,Math.ceil((m.target-m.done-a.local)/size)));
 a.staged-=take;a.local+=take*size
}
export function readMaterials(raw,p,n,flag){
 const s=p.shop,modern=raw.version>=4,source=raw.shop?.line,l=s.line=lineDefaults();
 s.feed=0;
 if(modern){
  for(const [k,v] of Object.entries(l)){
    if(k==='haul')continue;
    const a=source[k];
    if(typeof v==='boolean'){l[k]=flag(a);continue}
    const time=['cutTime','packTime'].includes(k);
    const precise=['sawCost','sideCost','sawAmps','sawWage','packWage'].includes(k);
    n(a,['cutSec','packSec'].includes(k)?1:0,1e12,!time&&!precise);l[k]=a
  }
  if(source.packExtras!==undefined){
    if(!Array.isArray(source.packExtras)||source.packExtras.length>4)throw Error('Invalid packing progress');
    l.packExtras=source.packExtras.slice(0,Math.max(0,packingCount(p)-1)).map(t=>{n(t,0,1e12);return t})
  }
  if(source.haul){
   const v=source.haul;
   if(!['round','cut','bought','inbound'].includes(v.source))throw Error('Unknown stock type');
   n(v.time,0,1e4);
   l.haul={id:n(v.id,1,1e8,true),source:v.source,qty:raw.version<7&&v.source==='round'?1:n(v.qty,1,10000,true),picked:flag(v.picked),placed:flag(v.placed),side:flag(v.side),time:v.time};
   if(s.run||l.haul.placed&&!l.haul.picked)throw Error('Truck already occupied')
  }
 }else{
  l.saw=false;l.packed=Math.max(0,s.processed-s.hold-s.vendor)
 }
 const checked=q=>Object.fromEntries(Object.keys(lot()).map(k=>[k,n(q[k]??(k==='remnant'||raw.version<7&&k==='staged'?0:NaN),0,1e12,true)]));
 s.archive=(raw.version<7?[]:raw.shop.archive).map(q=>{
   if(!['mill','five','turn','swiss'].includes(q.kind)||!['saw','buy','machined'].includes(q.method))throw Error('Invalid closed lot');
   return {id:n(q.id,1,1e8,true),batch:n(q.batch,1,1e9,true),material:n(q.material,0,3,true),kind:q.kind,job:n(q.job,0,2,true),method:q.method,...checked(q),diameter:n(q.diameter,.125,4)}
 });
 p.bays.forEach((m,i)=>{
  if(!modern){m.stock=stockFor(m,false,true);return}
  const q=raw.bays[i].stock;
  if(q.drawing!==undefined&&q.drawing!==drawing(m).code)throw Error('Stock drawing and machine do not match');
  const a=m.stock={...stockFor(m),autoStage:true,...checked(q),operator:flag(q.operator),request:flag(q.request),method:['saw','machined'].includes(q.method)?q.method:'buy',reserve:{}};
  if(raw.version>=7){
    for(const key of ['want','ordered'])a[key]=n(q[key],0,1e7,true);
    n(q.due,0,1e12);a.due=q.due;n(q.diameter,.125,4);a.diameter=q.diameter;
    a.autoStage=flag(q.autoStage);
    if(q.legacyYield===true||!q.drawing&&(a.received||a.ordered))a.legacyYield=true;
    if(!stockFits(m)&&!a.legacyYield){
      if(q.drawing)throw Error('Incompatible bar stock');
      a.diameter=drawing(m).barIn
    }
    if(!stockFits(m)){a.want=0;a.request=false}
    if(a.want>a[sourceOf(p,m)]||roundStock(m)&&a.method!=='buy')throw Error('Invalid stock assignment')
  }else if(!l.saw&&!roundStock(m))a.method='buy';
  if(a.remnant&&(roundStock(m)||a.method!=='saw'||a.remnant>lengthYield(m)))throw Error('Invalid saw remnant');
  for(const [key,v] of Object.entries(q.reserve)){
   if(!/^(mill|five|turn|swiss)-[0-3]-[0-2]$/.test(key))throw Error('Unknown workpiece');
   a.reserve[key]=checked(v)
  }
 });
 const m=p.bays.find(m=>m.id===l.sawId);
 if(l.sawId&&(!m||!sawing(p,m)))returnSaw(p);
 else if(m){
   const cycle=sawCycle(l,m);
   // Earlier saves reserved the full bar and posted all blanks at once.
   // Post the completed strokes once and preserve the current stroke.
   if(raw.bays[p.bays.indexOf(m)].stock.remnant===undefined){
     const progress=l.cutTime/l.cutSec,done=Math.floor(progress);
     m.stock.remnant=lengthYield(m)-done;
     m.stock.cut+=done;l.cutCount+=done;l.cutTime=(progress-done)*cycle
   }
   if(m.stock.remnant<1||l.cutTime>=cycle)throw Error('Invalid saw progress')
 }else l.cutTime=0;
 if(l.haul){
  const a=l.haul,q=p.bays.find(m=>m.id===a.id);
  if(a.source==='inbound'){
    if(!q||!a.placed&&q.stock.ordered<a.qty)throw Error('Missing vendor order')
  }else if(!q||a.source!==sourceOf(p,q))returnHaul(p);
  else if(!a.picked&&q.stock[a.source]<a.qty+q.stock.want)throw Error('Missing pickup stock')
 }
}
export const needsBatch=(m)=>m.done<m.target&&m.stock.local<Math.min(m.target-m.done,roundStock(m)?perBar(m):batch);
export function dispatch(p){
 const s=p.shop,l=s.line;
 if(!l)return;
 for(const m of p.bays)refill(s,m);
 if(l.saw&&!l.sawId&&staffed(s,'attendant')){
   const m=p.bays.filter(m=>sawing(p,m)&&(m.stock.remnant||m.stock.square)&&sawDemand(p,m).blanks)
    .sort((a,b)=>Number(b.stock.request)-Number(a.stock.request)||a.stock.local*a.cycle-b.stock.local*b.cycle)[0];
   if(m){
     if(!m.stock.remnant){m.stock.square--;m.stock.remnant=lengthYield(m)}
     l.sawId=m.id;l.cutTime=0
   }
 }
 const c=s.shipping;c.pads=stagingPads(p);
 if(s.run||s.freight.move||s.freight.rig||l.haul||!driveOK(s))return;
 // One rotating queue gives material deliveries a turn between pickups.
 for(let i=0;i<4;i++){
   const task=(c.turn+i)%4;
   if(task===0||task===1)startRecovery(p,task===1);
   if(task===2)stockJob(p);
   if(task===3)releaseTruck(p);
   if(s.run||s.freight.move||s.freight.rig||l.haul){c.turn=(task+1)%4;break}
 }
}
export const wantsStock=(p,m)=>stockFits(m)&&!gateHold(m)&&m.stock[sourceOf(p,m)]>0&&
 (m.stock.want>0||m.stock.autoStage&&!m.stock.staged&&m.stock.local<=Math.ceil((roundStock(m)?perBar(m):batch)/4)&&needsBatch(m));
function stockJob(p){
 const s=p.shop,l=s.line;
 const staging=p.bays.filter(m=>wantsStock(p,m)&&limit(p,m,false)>0).sort((a,b)=>Number(!!b.stock.want)-Number(!!a.stock.want)||a.stock.local*a.cycle-b.stock.local*b.cycle)[0];
 const vendor=p.bays.filter(m=>m.stock.ordered&&m.stock.due<=s.minutes&&limit(p,m,true)>0).sort((a,b)=>a.stock.due-b.stock.due)[0];
 const m=staging?.stock.want?staging:vendor||staging;
 if(!m)return;
 const a=m.stock,source=m===vendor?'inbound':sourceOf(p,m);
 const qty=m===vendor?Math.min(a.ordered,limit(p,m,true)):Math.min(a.want||(roundStock(m)?1:batch),a[source],limit(p,m,false));
 if(m!==vendor){a.want=Math.max(0,a.want-qty);a.request=a.want>0}
 l.haul={id:m.id,source,qty,picked:false,placed:false,time:0,side:l.side}
}
export function runHaul(p,dt){
 const s=p.shop,l=s.line,h=l.haul;
 if(!h)return;
 const path=stockPath(p,h),m=p.bays.find(m=>m.id===h.id),a=m.stock,inbound=h.source==='inbound';
 h.time+=dt;
 if(h.time+1e-9>=path.pick&&!h.picked){if(!inbound)a[h.source]-=h.qty;h.picked=true}
 if(h.time+1e-9>=path.drop&&!h.placed){
   if(inbound){
     a[vendorSource(m)]+=h.qty;a.ordered-=h.qty;a.received+=h.qty*unitSize(m);a.due=s.minutes+2
   }else{a.staged+=h.qty;refill(s,m);s.delivery++}
   h.placed=true
 }
 if(h.time+1e-9>=path.duration)l.haul=null
}
export function serve(p,seconds){
 const l=p.shop.line;
 if(l.sawId&&l.saw&&l.attendant){
   const m=p.bays.find(m=>m.id===l.sawId);
   l.cutTime+=seconds;
   // advance() splits time at each completed blank, before dispatching
   // another lift. A partially consumed length stays on this work order.
   const cycle=sawCycle(l,m);
   while(l.cutTime+1e-8>=cycle){
     l.cutTime=Math.max(0,l.cutTime-cycle);
     m.stock.remnant--;m.stock.cut++;l.cutCount++;
     if(!m.stock.remnant||!sawDemand(p,m).blanks){l.sawId=0;l.cutTime=0;break}
   }
 }
 serveDock(p.shop,seconds,packingCount(p),p.bays);
}
// Wage and headcount use assigned positions, including staffed operations
// on otherwise automated lines. The crew works the shop's normal shifts.
function positions(p,pay){
 let total=0;
 for(const m of p.bays){
   if(!m.auto&&m.stock.operator)total+=pay?m.wage:1;
   for(const f of m.finishing||[])if(f?.staffed&&f.assigned)total+=pay?f.wage:1
 }
 return total
}
export const operatorCount=(p,s=p.shop)=>s.qc.people+(s.line.packer?packingCount(p):0)+Number(s.line.saw&&s.line.attendant)+Number(s.truck==='staffed'&&s.line.driver)+positions(p,false);
export const wages=(p,s=p.shop)=>s.qc.people*s.qc.wage+s.support*s.supervisor+(s.truck==='staffed'&&s.line.driver?s.driver:0)+(s.line.saw&&s.line.attendant?s.line.sawWage:0)+(s.line.packer?s.line.packWage*packingCount(p):0)+positions(p,true);
export function shortages(p){
 const s=p.shop,l=s.line,ret=[];
 const left=p.bays.filter(m=>m.done<m.target);
 if(!staffed(s,'packer')&&(l.queue||left.some(m=>!m.outside)))ret.push(['pack','Packing needs an operator']);
 if(!staffed(s,'attendant')&&left.some(m=>sawing(p,m)))ret.push(['stock','Saw needs an operator']);
 const c=s.shipping;
 if(!onShift(s)&&sumLots(c,'check'))ret.push(['qc','Final QC resumes next shift']);
 if(sumLots(c,'hold'))ret.push(['shipping','Assembly release needed']);
 const pack=packingIssue(s);
 if(pack)ret.push([pack.startsWith('Staging')?'shipping':'pack',pack]);
 if(!s.freight.rig){
   for(const k of ['scrap','customer']){
     if(!(k==='scrap'?dueScrap(p):dueOrders(c)))continue;
     const a=planLoad(s,k,fleet(p).retire);if(!a.any&&a.blocked)ret.push(['loads',a.blocked])
   }
   if(s.freight.jobs.some(a=>pounds(a.kg)+c.limits.bag>c.limits.forks))ret.push(['loads','Sealed sack exceeds lift rating'])
 }
 if(!driveOK(s)&&(p.bays.length||s.freight.rig||s.freight.jobs.length||dueOrders(c)||dueScrap(p)||s.parked.length))ret.push(['crew','Forklift needs a driver']);
 if(!l.cartons&&!pack&&(l.queue||left.some(m=>!m.outside)))ret.push(['pack','Out of shipping cartons']);
 for(const m of left){
  if(!stockFits(m)){ret.push(['stock','Bay '+(1+p.bays.indexOf(m))+' requires a new lot · '+drawing(m).stock]);continue}
  if(!hasOperator(s,m))ret.push(['crew','Bay '+(1+p.bays.indexOf(m))+' needs an operator']);
  if((m.stock.ordered&&!limit(p,m,true))||(m.stock.want&&!limit(p,m,false)))ret.push(['loads','Material exceeds load limit']);
  if(!m.stock.local&&m.stock.staged&&roundStock(m))ret.push(['crew','Bar magazine needs staff']);
  if(!m.stock.local&&!m.stock.staged&&!m.stock.want&&l.haul?.id!==m.id&&m.stock[sourceOf(p,m)])ret.push(['stock','Bay '+(1+p.bays.indexOf(m))+' ready to stage']);
  if(sawing(p,m)){
    const {order}=sawDemand(p,m);
    if(order)ret.push(['intake','Bay '+(p.bays.indexOf(m)+1)+' needs '+order+' more flat bar length'+(order===1?'':'s'),m.id])
  }else if(!m.stock.local&&!m.stock.staged&&!m.stock.ordered&&l.haul?.id!==m.id&&!m.stock[sourceOf(p,m)])ret.push(['stock','Bay '+(p.bays.indexOf(m)+1)+' needs '+(roundStock(m)?'round bar':'purchased blanks')])
 }
 return ret
}
export function stateKey(p){
 const s=p.shop,l=s.line;
 return [onShift(s),s.shipping.visits,!!sumLots(s.shipping,'hold'),s.shipping.slots.filter(Boolean).length,l.sawId,l.haul?.id,!!l.cartons,!!l.queue&&(!staffed(s,'packer')||!l.cartons),...p.bays.map(m=>[!!m.stock.local,!!m.stock.staged,!!m.stock.want,!!m.stock.ordered,m.done===m.target,!!m.stock[sourceOf(p,m)]].join('/'))].join(',')
}
