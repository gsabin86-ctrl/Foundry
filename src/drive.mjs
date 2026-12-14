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
const half=Math.PI/2;
const cache=new Map();
// All positions are integrated along the heading. Turning reverses curvature
// when backing up. Only a four-way carriage can translate across its heading.
export function stockPath(p,h){
 const i=p.bays.findIndex(m=>m.id===h.id),m=p.bays[i];
 if(!m)return null;
 const inbound=h.source==='inbound',bar=roundStock(m),saw=h.source==='cut';
 const j=saw?sawBay(p):i,hub=sawBay(p);
 const key=[p.width,p.depth,i,j,hub,h.source,h.side,bar,m.stock.method].join('/');
 if(cache.has(key))return cache.get(key);
 const r=1.22,Z=doorZ(p),x=lane(p),z=bayZ(p,i);
 const sourceZ=rackZ(p,j)+(saw?1.38:j===hub?-.37:0);
 const shelf=rackX(p)+(saw?.46:j===hub?-.286:0),tray=shelf+gap;
 const height=saw?.798:bar?.461:j===hub?.826:m.stock.method==='saw'?.461:.209;
 const target=bar?-4.64:-5.06,end=target-gap;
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
 function arc(sign,reverse,label){
  const da=half*sign,q=sign*(reverse?-r:r);
  step(1.57,label,(u,v)=>({x:v.x+q*(Math.sin(v.a+da*u)-Math.sin(v.a)),z:v.z+q*(Math.cos(v.a)-Math.cos(v.a+da*u)),a:v.a+da*u}))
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
 const source=saw?'Saw outfeed':bar?'Round bar rack':'Blank crates';
 roll(x-r,Z,'Aligning with aisle');arc(1,false,'Turning into aisle');
 roll(x,sourceZ-r,source);arc(1,false,'Facing '+source.toLowerCase());
 adjust(.63,'Aligning forks',{l:height});
 roll(tray,sourceZ,'Entering pickup',.73);
 const pick=t;
 adjust(1,'Lifting stock',{l:height+.235});
 roll(x-r,sourceZ,'Backing out',1.17);
 arc(-1,true,'Reversing into aisle');
 adjust(.64,'Travel height',{l:.306});
 if(bar){
  const y=z+1.24+gap;
  roll(x,y,'Approaching bar feeder',1.24);
  arc(-1,false,'Turning toward feeder');
  roll(target-r,y+r,'Aligning with base crate',1.12);
  arc(-1,false,'Facing magazine');
  adjust(.74,'Staging at feeder base',{l:.064})
 }else{
  const side=h.side&&Math.abs(sourceZ-z)>.1;
  if(!side)roll(x,z-r,'Moving to mill');
  arc(-1,false,'Turning toward mill');
  if(side){
   roll(x,sourceZ,'Clearing the lane',1.13);
   adjust(.68,'Indexing load wheels',{wheel:half});
   roll(x,z,'Four-way side travel',1.21);
   adjust(.68,'Wheels forward',{wheel:0})
  }
  adjust(.93,'Raising pallet',{l:1.223});
  roll(end,z,'Loading mill',.84);
  adjust(.75,'Placing blanks',{l:1.007})
 }
 const drop=t;
 if(bar){
   arc(1,true,'Backing from feeder');
   roll(x+r,z+1.24+gap+r,'Backing into aisle');
   arc(1,true,'Turning to return')
 }else{
   roll(x+r,z,'Withdrawing forks',.9);
   adjust(.83,'Lowering forks',{l:.09});
   arc(1,true,'Reversing into aisle')
 }
 roll(x,Z+r,'Returning empty');arc(-1,true,'Leaving stock aisle');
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
