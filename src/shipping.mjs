import {drawing} from './workpieces.mjs';
import {climateReady} from './climate.mjs';
// Dispatch weights are scenario settings in pounds. Chip inventory stays in kg.
export const limits=()=>({tractor:19300,trailer:13000,gross:78000,deck:40000,bag:140,bin:870,pallet:55,carton:1,forks:5500,fill:4000});
export const kg=lb=>Math.round(lb*.45359237*1000)/1000;
export const pounds=v=>Math.round(v/.45359237*100)/100;
export const sackSize=s=>kg(s.shipping.limits.fill);
export const available=l=>Math.min(l.deck,l.gross-l.tractor-l.trailer);
export const parts=m=>drawing(m).weight;
export const laneDefaults=()=>({inspection:'direct',assembly:false,unitLb:0});
// Keep "direct" as the save key for the basic bench route. New customer
// pieces always need a final release, including those from older layouts.
export const laneTypes={direct:'Hand gauges · 25 s',optical:'Comparator · 20 s',cmm:'Ruby CMM · 75 s'};
export const checkSeconds={direct:25,optical:20,cmm:75};
export function stagingPads(p){
 const occupiedThrough=p.shop.shipping.slots.findLastIndex(Boolean)+1;
 let lanes=0;
 for(const m of p.bays)if(!m.outside)lanes++;
 return Math.min(6,Math.max(1,2*lanes,occupiedThrough))
}
export const padZ=i=>-1.65+1.96*i;
export const cellName=i=>'S'+String(i+1).padStart(2,'0');
export const lotName=v=>(v.id?'WO-'+(6000+v.id):'Prior')+' · L'+String(v.batch).padStart(3,'0');
// Dimensions in mm, net product mass in lb. Usable space excludes outer
// padding. Allow 6 mm for separation per piece and try all axis alignments.
export const cartonDefaults=()=>({length:360,width:260,height:180,net:25,pieces:100});
export const palletMax=12;
export const boxCount=a=>a?.boxes?.length??a?.count??0;
export const stagedBoxes=c=>c.slots.reduce((n,a)=>n+boxCount(a),0);
export function envelope(m){
 const {round,geometry:g}=drawing(m);
 return round?[g.lengthMM,g.diameterMM,g.diameterMM]:[g.width,g.height,g.thickness]
}
export function cartonCapacity(settings,dims,unitLb){
 const {length,width,height,net,pieces}=settings;
 let fit=0;
 for(let i=0;i<3;i++)for(let j=0;j<3;j++)if(i!==j){
   const count=Math.floor(length/(dims[i]+6))*Math.floor(width/(dims[j]+6))*Math.floor(height/(dims[3-i-j]+6));
   fit=Math.max(fit,count)
 }
 return Math.min(fit,pieces,Math.floor((net+1e-8)/unitLb))
}
export const perCarton=(c,m)=>cartonCapacity(c.carton,envelope(m),m.unitLb||parts(m));
// A legacy queue can outlive its machine. Preserve one-piece packing if
// there is no drawing to recover. Existing sealed boxes never change.
export const lotCapacity=(c,v)=>v.dims?cartonCapacity(c.carton,v.dims,v.unitLb):1;
export const splitCartons=(n,capacity)=>Array.from({length:Math.ceil(n/capacity)},(_,i)=>Math.min(capacity,n-i*capacity));
export const newShipping=()=>({
 limits:limits(),carton:cartonDefaults(),slots:Array(6).fill(null),lots:[],trigger:4,auto:true,request:false,
 lastCell:-1,time:0,visits:0,sent:0,last:null,turn:0,busy:0,clock:0,inspected:0,released:0
});
export const staged=c=>c.slots.reduce((sum,a)=>sum+(a?.count||0),0);
export const occupied=c=>c.slots.filter(Boolean).length;
export const sumLots=(c,key)=>c.lots.reduce((n,v)=>n+v[key],0);
export function accept(s,m,count){
 if(!count)return;
 const c=s.shipping,unitLb=m.unitLb||parts(m);
 let v=c.lots.find(a=>a.id===m.id&&a.batch===m.batch&&a.unitLb===unitLb&&a.inspection===m.inspection&&a.assembly===m.assembly);
 if(!v){
   v={id:m.id,batch:m.batch,unitLb,dims:envelope(m),closed:false,seal:0,inspection:m.inspection,assembly:m.assembly,check:0,hold:0,ready:0};
   c.lots.push(v)
 }
 s.line.queue+=count;
 v.closed=m.done>=m.target;
 v.check+=count
}
export function release(c,id,batch){
 for(const v of c.lots)if(v.id===id&&v.batch===batch){c.released+=v.hold;v.ready+=v.hold;v.hold=0}
}
// A closed lot can ship a short final carton after QC and assembly. The
// operator can also close the released quantity on a still-running lot.
function packQuantity(c,v,ready=v.ready,seal=v.seal||0){
 const cap=lotCapacity(c,v);
 const available=seal?Math.min(seal,ready):ready;
 if(available>=cap)return cap;
 return seal||v.closed&&!v.check&&!v.hold?available:0
}
export function packingIssue(s){
 let waiting=false;
 for(const v of s.shipping.lots)if(v.ready){
   if(!lotCapacity(s.shipping,v))return 'Part exceeds carton limits';
   if(packQuantity(s.shipping,v))waiting=true
 }
 if(!waiting)return '';
 if(!s.line.cartons)return 'Out of shipping cartons';
 return nextPack(s)?'':'Staging full · waiting for pickup'
}
// Reserve capacity on a scratch copy for every bench. Two benches may
// work on the same lot, but never on the same pieces or the same last slot.
export function packJobs(s,limit){
 const c=s.shipping,jobs=[],lock=s.freight.rig?.pallets||[];
 const slots=c.slots.map(a=>a&&{...a,total:boxCount(a)});
 const maxLoad=Math.min(c.limits.forks,available(c.limits));
 for(const v of c.lots){
   let ready=v.ready,seal=v.seal||0;
   while(ready&&jobs.length<limit){
     const qty=packQuantity(c,v,ready,seal);if(!qty)break;
     const compatible=(a,i)=>a&&a.id===v.id&&a.batch===v.batch&&a.unitLb===v.unitLb&&
       a.total<palletMax&&!lock.some(t=>t.index===i)&&
       (a.count+qty)*a.unitLb+(a.total+1)*c.limits.carton+c.limits.pallet<=maxLoad;
     let pad=slots.findIndex(compatible);
     if(pad<0)pad=slots.indexOf(null);
     if(pad<0||pad>=(c.pads??6))break;
     const dest=slots[pad]??={id:v.id,batch:v.batch,unitLb:v.unitLb,count:0,total:0};
     dest.total++;dest.count+=qty;ready-=qty;seal=Math.max(0,seal-qty);
     jobs.push({v,pad,qty})
   }
   if(jobs.length>=limit)break
 }
 return jobs
}
export function nextPack(s){return packJobs(s,1)[0]}
// 9.18 m to the first bench center, 2.22 m to its carton rack and
// another 0.35 m to clear the wall beside the outbound door.
export const packingPitch=3.48,packingStart=9.18;
export function packingCount(p){
 let lanes=0;
 for(const m of p.bays)if(!m.outside)lanes++;
 const demand=Math.ceil(lanes/4)||(p.shop.line.queue?1:0);
 const fit=1+Math.floor((p.width*.1524-packingStart-2.57)/packingPitch);
 return Math.min(demand,Math.max(0,fit))
}
const completions=new WeakMap();
export const cartonEvent=(line,index)=>completions.get(line)?.[index];
export function serveDock(s,seconds,benches=1,bays){
 const c=s.shipping,l=s.line;
 // A final reject, deleted cell or job change can close a previously
 // staged pallet even if no more accepted pieces reach the bench.
 if(bays)for(const a of c.slots)if(a&&!a.final&&
   !bays.some(m=>m.id===a.id&&m.batch===a.batch&&!m.outside&&m.done<m.target)&&
   !c.lots.some(v=>v.id===a.id&&v.batch===a.batch))a.final=true;
 // Include lot changes, deleted machines and lots ending on a reject.
 if(bays)for(const v of c.lots){
   const m=bays.find(m=>m.id===v.id&&m.batch===v.batch);
   v.closed=!m||m.outside||m.done>=m.target||(m.unitLb||parts(m))!==v.unitLb||m.inspection!==v.inspection||m.assembly!==v.assembly
 }
 // Loose pieces stay in the lot tote. Each bench spends one complete
 // packing cycle per physical carton. Never include uninspected pieces.
 function pack(interval){
   if(!benches||!l.packer||!l.cartons||!l.queue||interval<=0)return;
   const progress=[l.packTime,...(l.packExtras||[])].slice(0,benches);
   while(progress.length<benches)progress.push(0);
   while(interval>1e-8){
     const jobs=packJobs(s,Math.min(benches,l.cartons));
     if(!jobs.length){progress.fill(0);break}
     const order=progress.map((_,i)=>i).sort((a,b)=>progress[b]-progress[a]);
     for(const i of order.slice(jobs.length))progress[i]=0;
     const dt=Math.min(interval,Math.max(0,l.packSec-progress[order[0]]));
     interval-=dt;
     for(const [j,{v,pad,qty}] of jobs.entries()){
       const i=order[j];progress[i]+=dt;
       if(progress[i]+1e-8<l.packSec)continue;
       const a=c.slots[pad]??={id:v.id,batch:v.batch,unitLb:v.unitLb,count:0,boxes:[]};
       a.boxes??=Array(a.count).fill(1);
       a.boxes.push(qty);a.count+=qty;v.ready-=qty;
       v.seal=Math.max(0,(v.seal||0)-qty);
       if(v.closed&&!v.check&&!v.ready&&!v.hold)a.final=true;
       c.lastCell=pad;
       l.cartons--;l.packed+=qty;l.queue-=qty;progress[i]=0;
       if(!completions.has(l))completions.set(l,[]);
       completions.get(l)[i]={pad,qty,dims:v.dims}
     }
   }
   l.packTime=progress[0];l.packExtras=progress.slice(1)
 }
 let left=seconds;
 // Keep packing previously cleared work. A lab hold freezes the check clock.
 if(climateReady(s))for(const v of c.lots){
   const cycle=checkSeconds[v.inspection];
   while(v.check&&left>1e-8){
     const dt=Math.min(left,Math.max(0,cycle-c.time));
     pack(dt);left-=dt;c.time+=dt;
     if(c.time+1e-8>=cycle){
       v.check--;v[v.assembly?'hold':'ready']++;c.inspected++;c.time=0
     }
   }
   if(left<1e-8)break
 }
 pack(left);
 c.lots=c.lots.filter(v=>v.check||v.hold||v.ready)
}
export const grossPallet=(a,l)=>a.count*a.unitLb+boxCount(a)*l.carton+l.pallet;
export const rigBase=()=>({weights:[0,0,0,0],loaded:[0,0,0,0],grades:[],returns:[],bags:[],pallets:[],time:0});
export function payload(r,l){
 let net=0,tare=0,deck=(r.grades.length-r.returns.length)*l.bin,peak=deck;
 for(const i of r.grades){
   const load=pounds(r.weights[i]);
   net+=load;tare+=l.bin;
   // The trailer carries an incoming empty only for a bin that stays in service.
   deck+=load+l.bin;peak=Math.max(peak,deck);
   if(!r.returns.includes(i))deck-=l.bin
 }
 for(const a of r.bags){net+=pounds(a.kg);tare+=l.bag}
 for(const a of r.pallets){net+=a.count*a.unitLb;tare+=boxCount(a)*l.carton+l.pallet}
 const load=net+tare;
 return {net,tare,load,peak:Math.max(load,peak),gross:l.tractor+l.trailer+load}
}
// Two skids abreast. Yard stacks are broken down to a single layer on the trailer.
export const deckSpace=n=>2*Math.floor((15.96-2.49*n)/1.15);
export function planLoad(s,kind,retire=[],returnsOnly=false){
 const c=s.shipping,l=c.limits,cap=available(l);
 const r={...rigBase(),kind};
 let blocked='',left=0;
 function allow(weight,peak,name){
   if(weight<=l.forks&&peak<=cap+1e-8)return true;
   left++;
   if(!blocked)blocked=name+(weight>l.forks?' exceeds lift rating':' exceeds available payload');
   return false
 }
 if(kind==='customer'){
   c.slots.forEach((a,index)=>{
    if(!a)return;
    const weight=grossPallet(a,l);
    if(allow(weight,payload(r,l).load+weight,cellName(index)))r.pallets.push({...a,index})
   })
 }else{
   // Finish swaps before loading discontinued grades. A return may be empty.
   r.binSlots=s.freight.binSlots.slice();
   const swaps=returnsOnly?[]:s.bins.flatMap((b,i)=>b.kg&&!retire.includes(i)?[i]:[]);
   for(const i of [...swaps,...retire]){
    const b=s.bins[i],remove=retire.includes(i);
    if(remove)r.returns.push(i);
    r.weights[i]=b.kg;r.grades.push(i);
    if(!allow(pounds(b.kg)+l.bin,payload(r,l).peak,'Bin '+(i+1))){
     r.weights[i]=0;r.grades.pop();
     if(remove)r.returns.pop()
    }
   }
   if(!returnsOnly)s.freight.stacks.forEach((stack,col)=>{
     for(let tier=stack.length-1;tier>=0;tier--){
       if(r.bags.length>=deckSpace(r.grades.length)){left+=tier+1;blocked||='No open skid position on deck';break}
       const a=stack[tier],weight=pounds(a.kg)+l.bag;
       if(!allow(weight,payload(r,l).load+weight,'Sack '+(col+1))){left+=tier;break}
       r.bags.push({...a,col,tier})
     }
   })
 }
 return {r,blocked,left,any:!!(r.grades.length+r.bags.length+r.pallets.length)}
}
export function readShipping(raw,p,validate,flag){
 const n=(v,...args)=>{validate(v,...args);return v};
 const s=p.shop,c=s.shipping=newShipping(),l=s.line;
 const bad=()=>{throw Error('Invalid shipping inventory')};
 const lane=a=>{
   if(!Object.hasOwn(laneTypes,a.inspection))bad();
   return {unitLb:n(a.unitLb,0,100000),inspection:a.inspection,assembly:flag(a.assembly)}
 };
 p.bays.forEach((m,i)=>Object.assign(m,raw.version>=6?lane(raw.bays[i]):laneDefaults()));
 if(raw.version<6){
  c.limits.fill=1102.311; // Legacy press target is exactly 500 kg to the gram.
  c.sent=l.packed;
  if(l.queue)c.lots.push({...laneDefaults(),id:0,batch:0,unitLb:1,ready:l.queue,hold:0,check:0});
  return
 }
 const q=raw.shop.shipping;
 if(q.carton)for(const key of Object.keys(c.carton)){
   const weight=key==='net';
   c.carton[key]=n(q.carton[key],weight?.001:1,key==='pieces'?1e5:weight?1e5:3000,!weight)
 }
 for(const k in c.limits)c.limits[k]=n(q.limits[k],k==='fill'?1:0,1e6);
 for(const k of ['auto','request'])c[k]=flag(q[k]);
 for(const k of ['visits','sent','inspected','released','busy','clock','time'])c[k]=n(q[k],0,1e12);
 c.trigger=n(q.trigger,1,6,true);c.lastCell=n(q.lastCell,-1,5,true);c.turn=n(q.turn,0,3,true);
 const lot=a=>({id:n(a.id,0,1e8,true),batch:n(a.batch,0,1e9,true),unitLb:n(a.unitLb,.001,1e5)});
 if(q.slots.length!==6||q.lots.length>100000)bad();
 c.slots=q.slots.map(a=>{
   if(!a)return null;
   const count=n(a.count,1,a.boxes?palletMax*1e5:palletMax,true);
   const boxes=a.boxes??Array(count).fill(1);
   if(!Array.isArray(boxes)||boxes.length>palletMax||boxes.reduce((k,x)=>k+n(x,1,1e5,true),0)!==count)bad();
   return {...lot(a),count,boxes:boxes.slice(),final:flag(a.final??false)}
 });
 c.lots=q.lots.map(a=>{
   const m=p.bays.find(m=>m.id===a.id&&m.batch===a.batch);
   const dims=a.dims??(m?envelope(m):null);
   if(dims&&(!Array.isArray(dims)||dims.length!==3))bad();
   return {...lane(a),...lot(a),check:n(a.check,0,1e12,true),hold:n(a.hold,0,1e12,true),ready:n(a.ready,0,1e12,true),
      dims:dims?.map(x=>n(x,.001,1e5))??null,closed:flag(a.closed??(!m||m.outside||m.done>=m.target)),seal:n(a.seal??0,0,a.ready,true)}
 });
 if(l.queue!==sumLots(c,'check')+sumLots(c,'ready')+sumLots(c,'hold')||l.packed!==staged(c)+c.sent)bad();
 c.pads=stagingPads(p);
 if(q.last){
   const a=q.last;
   if(!['scrap','customer'].includes(a.kind))bad();
   c.last={kind:a.kind};
   for(const k of ['net','tare','load','peak','gross','cap','units'])c.last[k]=n(a[k],0,1e12)
 }
}
