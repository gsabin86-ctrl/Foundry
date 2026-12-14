import {bayZ,doorZ,gap,home,pickupRate} from './handling.mjs';

export const roundStock=m=>m.kind==='swiss'||m.kind==='turn';
export const sawing=(p,m)=>!roundStock(m)&&m.stock.method==='saw'&&p.shop.line.saw;
export function sawBay(p){
 if(!p.shop.line.saw)return -1;
 const assigned=p.bays.findIndex(m=>sawing(p,m));
 return assigned
}
export function rackZ(p,i){
 const z=bayZ(p,i);
 if(i!==0)return z;
 // Clear the end-wall posts on the long-stock turn in a 40 ft room.
 if(p.depth===40&&p.bays[0]&&roundStock(p.bays[0]))return z+.5;
 return z+(sawBay(p)===0?1:.68)
}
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
// The waist rack rolls to the truck. A truck at the feeder itself
// would back into the next mill or through the last bay's end wall.
export const barStand={x:-4.64,z:1.68,y:.92},barDockX=-8.56;
export const barReserveY=1.52,barLength=12*.3048;
// Compare the left end of a 12 ft bar on the inbound aisle with the
// takeoff rack and the attendant's position at the preceding bandsaw.
export function tightBarRoute(p,m){
 const hub=sawBay(p);
 if(!roundStock(m)||hub<0||hub>=p.bays.indexOf(m))return false;
 const edge=Math.max(sawStation(p,p.bays[hub]).x+.54,sawX(p)+1.57);
 return barDockX-barLength/2-edge<.1
}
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
 const height=stage?.pick??(bar?(inbound?barReserveY:barStand.y):j===hub?.826:m.stock.method==='saw'?.461:.209);
 const end=millDock.x-gap;
 // Clear the full tine length (1.90 m) and a half skid before turning.
 // The short first bay needs a tighter pickup than the mill approach.
 const pallet=!inbound&&!bar,clearance=1.11;
 const atRack=Math.max(lane(p)-r,tray+clearance);
 // At 80 ft the tail almost touches the mill fence as it swings around.
 const rackRadius=pallet?Math.min(r,-7.30-atRack):r;
 const x=bar?barDockX:pallet?atRack+rackRadius:lane(p);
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
 function arc(sign,reverse,label,radius=r,sweep=half,axle=0){
  const da=sweep*sign,q=sign*(reverse?-radius:radius);
  const seconds=sweep===half?1.57:sweep*Math.max(1,radius/1.5);
  step(seconds,label,(u,v)=>{
    const a=v.a+da*u,ds=Math.sin(a)-Math.sin(v.a),dc=Math.cos(a)-Math.cos(v.a);
    return {x:v.x+q*ds-axle*dc,z:v.z-q*dc-axle*ds,a}
  })
 }
 // Keep the full 12-foot sweep in the aisle. Steer about the fixed
 // front axle, changing direction once to tuck the long end in.
 const axle=.275,angle=54*Math.PI/180,tight=.875,wide=1.63;
 const turnX=x+axle-tight*Math.sin(angle)+wide*(1-Math.sin(angle));
 const turnZ=wide*Math.cos(angle)-tight*(1-Math.cos(angle))-axle;
 const emptyRadius=.794,emptyX=turnX+emptyRadius;
 function rollCart(to,seconds,label){
   const from=k.cartX;
   step(seconds,label,u=>({cartX:from+(to-from)*u*u*(3-2*u),cartMove:u}));
   delete k.cartMove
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
  // Clear the inside bollards before swinging the ends of a full bar.
  const entryRadius=bar?1.15:r;
  roll(x-entryRadius,door,'Through Receiving',1.27);
  arc(1,true,'Backing into stock aisle',entryRadius);
  if(bar){
    roll(x,sourceZ-turnZ,'To assigned bar rack',1.38);
    arc(-1,true,'Turning long stock',wide,half-angle,axle);
    adjust(.51,'Changing direction',{});
    arc(-1,false,'Squaring to rack',tight,angle,axle);
    roll(tray+1.14,sourceZ,'Approaching reserve',1.29);
    adjust(1.89,'Raising to upper reserve',{l:height+.15});
    roll(tray,sourceZ,'Putting away bars',.72);
    adjust(.79,'Setting bars on reserve',{l:height});
    const drop=t;
    roll(tray+1.14,sourceZ,'Clearing reserve',.83);
    adjust(1.86,'Lowering forks',{l:.06});
    roll(turnX,sourceZ,'Backing into aisle',1.47);
    arc(-1,true,'Returning to aisle',emptyRadius);
    roll(emptyX,Z+r,'Returning empty');arc(-1,true,'Leaving stock aisle');
    roll(home,Z,'Ready');adjust(.35,'Ready',{});
    return complete(pick,drop,clear)
  }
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
 if(bar){
  k.cartX=barStand.x;
  roll(emptyX-r,Z,'Aligning with aisle');arc(1,false,'Turning into aisle');
  roll(emptyX,sourceZ-emptyRadius,'Round bar rack');
  arc(1,false,'Facing round bar rack',emptyRadius);
  roll(tray+1.14,sourceZ,'Approaching pickup',1.39);
  adjust(1.21,'Aligning forks',{l:height});
  roll(tray,sourceZ,'Entering pickup',.73);
  const pick=t;
  adjust(.81,'Lifting bars',{l:height+.15});
  roll(tray+1.14,sourceZ,'Clearing rack',.85);
  adjust(1.13,'Lowering for travel',{l:.306});
  roll(turnX,sourceZ,'Backing out',1.45);
  arc(-1,true,'Turning long stock',tight,angle,axle);
  adjust(.51,'Changing direction',{});
  arc(-1,false,'Squaring to aisle',wide,half-angle,axle);
  const stop=z+barStand.z-gap,wait=stop-1.19;
  roll(x,wait,'Making room for cart',.92);
  rollCart(x,4.4,'Rolling out waist rack');
  adjust(1.15,'Raising to waist height',{l:barStand.y+.109});
  roll(x,stop,'Approaching waist rack',.63);
  adjust(.75,'Setting bars on rack',{l:barStand.y});
  const drop=t;
  roll(x,wait,'Withdrawing forks',.71);
  adjust(1.18,'Lowering forks',{l:.06});
  rollCart(barStand.x,5.2,'Returning loaded rack');
  roll(x,Z+r,'Returning empty');arc(-1,true,'Leaving stock aisle');
  roll(home,Z,'Ready');adjust(.35,'Ready',{});
  return complete(pick,drop)
 }
 const source=saw?'Lot pallet':'Blank crates';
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
 {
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
 roll(delivery+dockRadius,z,'Withdrawing forks',.9);
 adjust(.83,'Lowering forks',{l:.09});
 arc(1,true,'Reversing into aisle',dockRadius);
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
