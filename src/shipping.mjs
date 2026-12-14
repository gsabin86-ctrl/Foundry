// Dispatch weights are scenario settings in pounds. Chip inventory stays in kg.
export const limits=()=>({tractor:19300,trailer:13000,gross:78000,deck:40000,bag:140,bin:870,pallet:55,carton:1,forks:5500,fill:4000});
export const kg=lb=>Math.round(lb*.45359237*1000)/1000;
export const pounds=v=>Math.round(v/.45359237*100)/100;
export const sackSize=s=>kg(s.shipping.limits.fill);
export const available=l=>Math.min(l.deck,l.gross-l.tractor-l.trailer);
export const parts=m=>({swiss:[.12,.05,.17],mill:[2.7,1.8,3.2],five:[4.8,3.9,4.1],turn:[.78,.43,1.1]})[m.kind][m.job];
export const laneDefaults=()=>({inspection:'direct',assembly:false,unitLb:0});
export const laneTypes={direct:'Direct to pack',optical:'Optical · 20 s',cmm:'Ruby CMM · 75 s'};
export const padZ=i=>-1.65+1.96*i;
export const cellName=i=>'S'+String(i+1).padStart(2,'0');
export const lotName=v=>(v.id?'WO-'+(6000+v.id):'Prior')+' · L'+String(v.batch).padStart(3,'0');
export const palletMax=12;
export const newShipping=()=>({
 limits:limits(),slots:Array(6).fill(null),lots:[],trigger:4,auto:true,request:false,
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
   v={id:m.id,batch:m.batch,unitLb,inspection:m.inspection,assembly:m.assembly,check:0,hold:0,ready:0};
   c.lots.push(v)
 }
 s.line.queue+=count;
 v[v.inspection!=='direct'?'check':v.assembly?'hold':'ready']+=count
}
export function release(c,id,batch){
 for(const v of c.lots)if(v.id===id&&v.batch===batch){c.released+=v.hold;v.ready+=v.hold;v.hold=0}
}
function place(s,v){
 const lock=s.freight.rig?.pallets||[],slots=s.shipping.slots;
 const pad=slots.findIndex((a,i)=>a&&a.id===v.id&&a.batch===v.batch&&a.unitLb===v.unitLb&&a.count<palletMax&&!lock.some(t=>t.index===i));
 return pad<0?slots.indexOf(null):pad
}
export function nextPack(s){
 for(const v of s.shipping.lots)if(v.ready){
   const pad=place(s,v);
   if(pad>=0)return {v,pad}
 }
}
export function serveDock(s,seconds){
 const c=s.shipping,l=s.line;
 // While QC is working the bench can only consume already released pieces.
 // Split at each inspection completion so a new release gets no prior bench time.
 function pack(interval){
   if(!l.packer||!l.cartons||!l.queue||interval<=0)return;
   let sec=l.packTime+interval;
   while(sec+1e-8>=l.packSec&&l.cartons){
     const next=nextPack(s);if(!next)break;
     const {v,pad}=next;
     const a=c.slots[pad]??={id:v.id,batch:v.batch,unitLb:v.unitLb,count:0};
     a.count++;v.ready--;c.lastCell=pad;
     l.cartons--;l.packed++;l.queue--;sec-=l.packSec;
   }
   l.packTime=l.cartons&&nextPack(s)?Math.max(0,sec):0
 }
 let left=seconds;
 for(const v of c.lots){
   const cycle=v.inspection==='optical'?20:75;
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
export const grossPallet=(a,l)=>a.count*(a.unitLb+l.carton)+l.pallet;
export const rigBase=()=>({weights:[0,0,0,0],loaded:[0,0,0,0],grades:[],bags:[],pallets:[],time:0});
export function payload(r,l){
 let net=0,tare=0,peak=r.grades.length*l.bin;
 for(const i of r.grades){
   net+=pounds(r.weights[i]);tare+=l.bin;
   peak=Math.max(peak,net+(r.grades.length+1)*l.bin)
 }
 for(const a of r.bags){net+=pounds(a.kg);tare+=l.bag}
 for(const a of r.pallets){net+=a.count*a.unitLb;tare+=a.count*l.carton+l.pallet}
 const load=net+tare;
 return {net,tare,load,peak:Math.max(load,peak),gross:l.tractor+l.trailer+load}
}
// Two skids abreast. Yard stacks are broken down to a single layer on the trailer.
export const deckSpace=n=>2*Math.floor((15.96-2.49*n)/1.15);
export function planLoad(s,kind){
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
   // Each incoming empty rides on the trailer until the outgoing bin is aboard.
   // Recheck the heaviest intermediate step whenever adding another swap.
   s.bins.forEach((b,i)=>{
    if(!b.kg)return;
    r.weights[i]=b.kg;r.grades.push(i);
    if(!allow(pounds(b.kg)+l.bin,payload(r,l).peak,'Bin '+(i+1))){
     r.weights[i]=0;r.grades.pop()
    }
   });
   s.freight.stacks.forEach((stack,col)=>{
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
 for(const k in c.limits)c.limits[k]=n(q.limits[k],k==='fill'?1:0,1e6);
 for(const k of ['auto','request'])c[k]=flag(q[k]);
 for(const k of ['visits','sent','inspected','released','busy','clock','time'])c[k]=n(q[k],0,1e12);
 c.trigger=n(q.trigger,1,6,true);c.lastCell=n(q.lastCell,-1,5,true);c.turn=n(q.turn,0,3,true);
 const lot=a=>({id:n(a.id,0,1e8,true),batch:n(a.batch,0,1e9,true),unitLb:n(a.unitLb,.001,1e5)});
 if(q.slots.length!==6||q.lots.length>100000)bad();
 c.slots=q.slots.map(a=>a?{...lot(a),count:n(a.count,1,palletMax,true)}:null);
 c.lots=q.lots.map(a=>({...lane(a),...lot(a),check:n(a.check,0,1e12,true),hold:n(a.hold,0,1e12,true),ready:n(a.ready,0,1e12,true)}));
 if(l.queue!==sumLots(c,'check')+sumLots(c,'ready')+sumLots(c,'hold')||l.packed!==staged(c)+c.sent)bad();
 if(q.last){
   const a=q.last;
   if(!['scrap','customer'].includes(a.kind))bad();
   c.last={kind:a.kind};
   for(const k of ['net','tare','load','peak','gross','cap','units'])c.last[k]=n(a[k],0,1e12)
 }
}
