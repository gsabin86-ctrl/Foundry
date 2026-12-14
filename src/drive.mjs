import {bayZ,doorZ,gap,home,pickupRate} from './handling.mjs';

export const roundStock=m=>m.kind==='swiss'||m.kind==='turn';
export const sawing=(p,m)=>!roundStock(m)&&m.stock.method==='saw'&&p.shop.line.saw;
export function sawBay(p){
 if(!p.shop.line.saw)return -1;
 const assigned=p.bays.findIndex(m=>sawing(p,m));
 return assigned
}
export const rackZ=(p,i)=>bayZ(p,i)+(i===0?(sawBay(p)===0?1:.68):0);
// Keep a full infeed clear of the chip door in a one-bay shop.
export const sawHead=i=>i===0?.987:.442;
export const rackX=p=>-p.width*.1524+1.04;
export const lane=p=>Math.max(-9.17,rackX(p)+2.49);
// One outbound pickup shelf below two individual lot pallets. Additional
// pairs use the outfeed end of their own flat-stock rack. The end bay
// with the long infeed has a transverse takeoff alongside the saw.
export const sawX=p=>rackX(p)+(sawBay(p)===0?.02:.46);
export function sawStation(p,m){
 const orders=p.bays.filter(v=>sawing(p,v));
 const index=orders.indexOf(m);
 if(index<0)return null;
 const tier=index%2,shelf=p.bays.indexOf(orders[index-tier]),first=shelf===0;
 const x=first?rackX(p)+1.297:shelf===sawBay(p)?sawX(p):rackX(p);
 const z=bayZ(p,shelf)+(first?2.334:shelf===sawBay(p)?1.538:2.372);
 return {x,z,shelf,tier,index,y:.659+tier*.761,pick:.157}
}
export const millDock={x:-5.06,z:-1.47,y:.95};
const half=Math.PI/2;
const cache=new Map();
// All positions are integrated along the heading. Turning reverses curvature
// when backing up. Only a four-way carriage can translate across its heading.
export function stockPath(p,h){
 const i=p.bays.findIndex(m=>m.id===h.id),m=p.bays[i];
 if(!m)return null;
 const inbound=h.source==='inbound',bar=roundStock(m),saw=h.source==='cut';
 const hub=sawBay(p),stage=saw?sawStation(p,m):null,j=stage?.shelf??i;
 const key=[p.width,p.depth,i,j,hub,h.source,h.side,bar,m.stock.method].join('/');
 if(cache.has(key))return cache.get(key);
 const r=1.22,Z=doorZ(p),z=bayZ(p,i)+(bar||inbound?0:millDock.z);
 const sourceZ=stage?.z??(rackZ(p,j)+(j===hub?-.37:0));
 const shelf=stage?.x??(j===hub?sawX(p)-.746:rackX(p)),tray=shelf+gap;
 const height=stage?.pick??(bar?.461:j===hub?.826:m.stock.method==='saw'?.461:.209);
 const target=bar?-4.64:millDock.x,end=target-gap;
 // Clear the full tine length (1.90 m) and a half skid before turning.
 // The short first bay needs a tighter pickup than the mill approach.
 const pallet=!inbound&&!bar,clearance=1.11;
 const atRack=Math.max(lane(p)-r,tray+clearance);
 // At 80 ft the tail almost touches the mill fence as it swings around.
 const rackRadius=pallet?Math.min(r,-7.30-atRack):r;
 const x=pallet?atRack+rackRadius:lane(p);
 const delivery=pallet?Math.min(end-clearance-.47,x-(h.side?.54:0)):x;
 // Fit both reverse turns between the first dock and the home aisle.
 const dockRadius=pallet?Math.min(r,end-clearance-delivery,(z-Z)/2):r;
 const exitRadius=pallet?Math.min(r,z-dockRadius-Z):r;
 const spans=[];
 let k={x:home,z:Z,a:0,l:.06,wheel:0,tilt:0,dirt:0},t=0;
 function step(dt,label,fn){
  const v=k,start=t;
  k={...v,...fn(1,v)};t+=dt*pickupRate;
  const len=t-start;
  spans.push({stop:t,label,at:u=>({...v,...fn(Math.max(0,Math.min(1,(u-start)/len)),v)})})
 }
 function adjust(dt,label,next){
   step(dt,label,(u,v)=>Object.fromEntries(Object.keys(next).map(b=>[b,v[b]+(next[b]-v[b])*u*u*(3-2*u)])))
 }
 function roll(X,Y,label,speed=1.8){
   const dx=X-k.x,dz=Y-k.z,d=Math.hypot(dx,dz);
   if(d<1e-6)return;
   if(Math.abs(dx*Math.sin(k.a+k.wheel)-dz*Math.cos(k.a+k.wheel))>1e-5)throw Error('Drive heading mismatch');
   step(d/speed+.16,label,(u,v)=>{
    const f=u<.15?u*u/.255:u>.85?1-(1-u)**2/.255:(u-.075)/.85;
    return {x:v.x+dx*f,z:v.z+dz*f}
   })
 }
 function arc(sign,reverse,label,radius=r,sweep=half){
  const da=sweep*sign,q=sign*(reverse?-radius:radius);
  const seconds=sweep===half?1.57:sweep*Math.max(1,radius/1.5);
  step(seconds,label,(u,v)=>({x:v.x+q*(Math.sin(v.a+da*u)-Math.sin(v.a)),z:v.z+q*(Math.cos(v.a)-Math.cos(v.a+da*u)),a:v.a+da*u}))
 }
 if(inbound){
  const door=Z-3.686,bed=-p.width*.1524-5.25;
  adjust(3.25,'Vendor flatbed arriving',{});
  roll(x-r,Z,'To Receiving');arc(-1,false,'Turning to Receiving');
  roll(x,door+r,'Approaching intake');arc(-1,false,'Facing flatbed');
  roll(bed+3.61,door,'Leaving through Receiving');
  adjust(1.34,'Matching deck height',{l:1.248});
  roll(bed+gap,door,'Taking vendor load',.78);
  const pick=t;
  adjust(.88,'Lifting bundle',{l:1.513});
  roll(bed+3.62,door,'Clearing flatbed',1.19);
  const clear=t;
  adjust(1.22,'Lowering for travel',{l:.313});
  roll(x-r,door,'Through Receiving',1.27);
  arc(1,true,'Backing into stock aisle');
  roll(x,sourceZ-r,'To assigned shelf',1.46);
  arc(-1,true,'Aligning with rack');
  adjust(.84,'Setting rack height',{l:height+.201});
  roll(tray,sourceZ,'Putting away stock',.89);
  adjust(.84,'Depositing stock',{l:height});
  const drop=t;
  roll(x-r,sourceZ,'Clearing shelf',1.04);
  arc(-1,true,'Returning to aisle');
  adjust(.68,'Lowering forks',{l:.06});
  roll(x,Z+r,'Returning empty');arc(-1,true,'Leaving stock aisle');
  roll(home,Z,'Ready');adjust(.35,'Ready',{});
  return complete(pick,drop,clear)
 }
 const source=saw?'Lot pallet':bar?'Round bar rack':'Blank crates';
 roll(x-r,Z,'Aligning with aisle');arc(1,false,'Turning into aisle');
 roll(x,sourceZ-rackRadius,source);arc(1,false,'Facing '+source.toLowerCase(),rackRadius);
 adjust(.63,'Aligning forks',{l:height});
 roll(tray,sourceZ,'Entering pickup',.73);
 const pick=t;
 // Just clear the pickup rollers. The next tier stays loaded overhead.
 adjust(1,'Lifting stock',{l:height+(stage?.065:.235)});
 roll(x-rackRadius,sourceZ,'Backing out',1.17);
 arc(-1,true,'Reversing into aisle',rackRadius);
 adjust(.64,'Travel height',{l:.306});
 if(bar){
  const y=z+1.24+gap;
  roll(x,y,'Approaching bar feeder',1.24);
  arc(-1,false,'Turning toward feeder');
  roll(target-r,y+r,'Aligning with base crate',1.12);
  arc(-1,false,'Facing magazine');
  adjust(.74,'Staging at feeder base',{l:.064})
 }else{
  const dz=z-dockRadius-k.z,shift=x-delivery;
  if(h.side){
   adjust(.68,'Indexing load wheels',{wheel:half});
   roll(delivery,k.z,'Four-way side travel',1.21);
   adjust(.68,'Wheels forward',{wheel:0})
  }else if(shift>1e-6){
   // Two equal, opposite arcs offset a conventional truck without
   // sliding the wheels. Finish parallel to the original aisle.
   const run=Math.min(2.8,Math.abs(dz)),dir=Math.sign(dz);
   const sweep=2*Math.atan(shift/run),radius=(run*run+shift*shift)/(4*shift);
   roll(x,z-dockRadius-dir*run,'Moving to mill');
   arc(dir,dir<0,'Aligning with dock',radius,sweep);
   arc(-dir,dir<0,'Aligning with dock',radius,sweep)
  }
  roll(delivery,z-dockRadius,'Moving to mill');
  arc(-1,false,'Turning toward mill',dockRadius);
  adjust(.93,'Raising pallet',{l:millDock.y+.14});
  roll(end,z,'Approaching empty dock',.84);
  adjust(.75,'Setting down pallet',{l:millDock.y})
 }
 const drop=t;
 if(bar){
   arc(1,true,'Backing from feeder');
   roll(x+r,z+1.24+gap+r,'Backing into aisle');
   arc(1,true,'Turning to return')
 }else{
   roll(delivery+dockRadius,z,'Withdrawing forks',.9);
   adjust(.83,'Lowering forks',{l:.09});
   arc(1,true,'Reversing into aisle',dockRadius)
 }
 roll(delivery,Z+exitRadius,'Returning empty');arc(-1,true,'Leaving stock aisle',exitRadius);
 roll(home,Z,'Ready');adjust(.35,'Ready',{l:.06});
 return complete(pick,drop);
 function complete(pick,drop,clear){
 const path={pick,drop,duration:t,at(time){
  const span=spans.find(k=>k.stop>time)||spans.at(-1);
  const truckZ=inbound?-Math.max(0,1-time/.325,(time-clear)/.43)*27:0;
  return {...span.at(time),label:span.label,truckZ}
 }};
 if(cache.size>360)cache.clear();
 cache.set(key,path);return path
 }
}
