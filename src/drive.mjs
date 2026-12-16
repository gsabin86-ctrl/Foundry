import {bayZ,doorZ,gap,home,pickupRate,flatbedHeight} from './handling.mjs';
import {warehouseSpot,rackCode} from './warehouse-layout.mjs';

export const roundStock=m=>m.kind==='swiss'||m.kind==='turn';
export const sawing=(p,m)=>!roundStock(m)&&m.stock.method==='saw'&&p.shop.line.saw;
export function sawBay(p){
 if(!p.shop.line.saw)return -1;
 const assigned=p.bays.findIndex(m=>sawing(p,m));
 return assigned
}
export function rackZ(p,i){
 const z=bayZ(p,i);
 // In the last bay pull the entire station toward the preceding aisle
 // to keep its pickup skid inside the back wall.
 if(i>0&&i===sawBay(p))return Math.min(z,p.depth*.1524-3.535);
 if(i!==0)return z;
 // Clear the end-wall posts on the long-stock turn in a 40 ft room.
 if(p.depth===40&&p.bays[0]&&roundStock(p.bays[0]))return z+.5;
 return z+(sawBay(p)===0?1:.68)
}
// Keep a full infeed clear of the chip door in a one-bay shop.
export const sawHead=i=>i===0?1.366:1.27;
export const rackX=p=>-p.width*.1524+1.04;
export const lane=p=>Math.max(-9.17,rackX(p)+2.49);
// One outbound pickup shelf below two individual lot pallets. Additional
// pairs use the outfeed end of their own flat-stock rack. The end bay
// with the long infeed has a transverse takeoff alongside the saw.
export const sawX=p=>rackX(p)+(sawBay(p)===0?.118:.54);
// World coordinates in metres. The first bay has a transverse outfeed
// against the end wall. In the other bays the attendant is on the wall
// side of the machine, away from the truck aisle.
export function sawLayout(p){
 const i=sawBay(p),x=sawX(p),z=rackZ(p,i)+sawHead(i);
 const rackZ0=z-barLength/2-(i?.748:.416);
 return {x,z,operatorX:x+(i?-1.096:.34),operatorZ:z+(i?-.07:.535),
   rackX:x-(i?.642:.434),rackZ:rackZ0,loadZ:rackZ0-(i?0:.51)}
}
export const sawOrders=p=>p.bays.filter(m=>sawing(p,m));
export function transferDrop(p){
 const s=sawLayout(p);
 return {x:s.rackX,y:2.116,z:s.loadZ}
}
// The upper arms carry the next single length for the shuttle.
export const flatPickupY=1.134;
export function flatDrop(p,m){
 const n=sawOrders(p).indexOf(m),i=p.bays.indexOf(m);
 const {rackX:x,loadZ:z}=sawLayout(p);
 return n<2?{x,y:1.012+.552*n,z}:{x:rackX(p),y:.461,z:rackZ(p,i)}
}
export function sawStation(p,m){
 const orders=p.bays.filter(v=>sawing(p,v));
 const index=orders.indexOf(m);
 if(index<0)return null;
 const tier=index%2,shelf=p.bays.indexOf(orders[index-tier]),first=shelf===0;
 const x=first?rackX(p)+1.363:shelf===sawBay(p)?sawX(p):rackX(p);
 // Keep the transverse stop in the short first bay. At an inline saw
 // preserve a walking lane of about 780 mm past the final roller.
 const z=first?bayZ(p,shelf)+2.456:shelf===sawBay(p)?rackZ(p,shelf)+2.935:bayZ(p,shelf)+2.372;
 return {x,z,shelf,tier,index,y:.605+tier*.704,pick:.157}
}
// Leave the 1.26 m wide lift a straight chip lane behind the shuttle.
export const millDock={x:-5.06,z:-1.21,y:.95};
// Only a pallet trip to or from this dock locks its shuttle. The same
// lot can have surplus stock moving between shelves elsewhere.
export const millDockBusy=(h,m)=>h?.id===m.id&&(
 h.source==='bought'||h.source==='cut'||h.source==='reclaim'||h.source==='putaway'&&h.origin==='staged'
);
// Measured from the chip door. Leave the ends of a 12 ft bundle
// clear of the warehouse front while backing in from the flatbed.
export const receivingInset=3.526;
// The door aligns with the vendor's rear load. Park the trailer farther
// outside and present its cargo on the near side, within standard tine
// length. The mast must stop short of the trailer rail and wheel hubs.
export const vendorDeck={loadX:-5.25,offset:.77,loadZ:5.53};
// The waist rack rolls to the truck. A truck at the feeder itself
// would back into the next mill or through the last bay's end wall.
export const barStand={x:-4.64,z:1.68,y:.92},barDockX=-8.56;
// The twin's doors occupy the usual path to the magazine. Bring the
// rack forward and leave a passage between it and the cabinet. Keep
// the cart on the same X track as the forklift transfer.
const twinStand={...barStand,z:2.405,passage:1.742};
export const barStation=m=>m.size==='tcTwin'?twinStand:barStand;
export const barReserveY=1.52,barLength=12*.3048;
// Compare the left end of a 12 ft bar on the inbound aisle with the
// takeoff rack and the attendant's position at the preceding bandsaw.
export function tightBarRoute(p,m){
 const hub=sawBay(p);
 if(!roundStock(m)||hub<0||hub>=p.bays.indexOf(m))return false;
 const edge=Math.max(sawStation(p,p.bays[hub]).x+.54,sawX(p)+1.57);
 return barDockX-barLength/2-edge<.1
}
const half=Math.PI/2,vendorArrival=3.25;
const cache=new Map();
// All positions are integrated along the heading. Turning reverses curvature
// when backing up. Only a four-way carriage can translate across its heading.
export function stockPath(p,h,legacy=false){
 const i=p.bays.findIndex(m=>m.id===h.id),m=p.bays[i];
 if(!m)return null;
 const inbound=h.source==='inbound',bar=roundStock(m);
 const returning=h.source==='putaway',reclaim=h.source==='reclaim';
 const saw=(returning?h.origin:h.source)==='cut';
 const hub=sawBay(p),stage=saw?sawStation(p,m):null,j=stage?.shelf??i;
 const shuttle=h.source==='feed';
 const flat=shuttle?transferDrop(p):inbound&&!bar&&m.stock.method==='saw'?flatDrop(p,m):null;
 const key=[p.width,p.depth,i,j,hub,flat?.y,h.source,h.origin,h.slot,h.split,h.side,bar&&barStation(m).z,m.stock.method,legacy].join('/');
 if(cache.has(key))return cache.get(key);
 const r=1.22,Z=doorZ(p),z=bayZ(p,i)+(bar||inbound?0:legacy?-1.47:millDock.z);
 const sourceZ=stage?.z??flat?.z??rackZ(p,j);
 const shelf=stage?.x??flat?.x??rackX(p),tray=shelf+gap;
 const flatHeight=flat?.y??.209;
 const height=stage?.pick??(bar?(inbound?barReserveY:barStand.y):flatHeight);
 const end=millDock.x-gap;
 // Clear the full tine length (1.90 m) and a half skid before turning.
 // The short first bay needs a tighter pickup than the mill approach.
 const pallet=!inbound&&!bar&&!shuttle,clearance=stage?1.17:1.11;
 const atRack=Math.max(lane(p)-r,tray+clearance);
 // At 80 ft the tail almost touches the mill fence as it swings around.
 const rackRadius=pallet?Math.max(.48,Math.min(r,-7.30-atRack)):r;
 const long=shuttle||inbound&&(bar||m.stock.method==='saw');
 const x=bar||long?barDockX:pallet?atRack+rackRadius:lane(p);
 const warehouseDock=reclaim||returning&&h.origin==='staged',warehouseLane=-8.62;
 const delivery=warehouseDock?warehouseLane:pallet?Math.min(end-clearance-.47,x-(h.side?.54:0)):x;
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
 const axle=.275,angle=54*Math.PI/180,tight=.875,wide=long&&!bar?1.46:1.63;
 // Use the open approach beside the mill to swing the long end away
 // from the roller frame in a narrow building. Blend two opposing arcs
 // to move the truck over without translating across its heading.
 const passX=flat?Math.max(x,sawX(p)+2.65,sawStation(p,p.bays[hub]).x+2.436):x;
 const turnLane=flat?flat.y<.9?passX:Math.max(x,sawX(p)+2.65):x;
 const turnX=turnLane+axle-tight*Math.sin(angle)+wide*(1-Math.sin(angle));
 const turnZ=wide*Math.cos(angle)-tight*(1-Math.cos(angle))-axle;
 const emptyRadius=.794,emptyX=turnX+emptyRadius;
 function rollCart(to,seconds,label){
   const from=k.cartX;
   step(seconds,label,u=>({cartX:from+(to-from)*u*u*(3-2*u),cartMove:u}));
   delete k.cartMove
 }
 function unload(pick,clear){
    arc(1,true,'Turning long stock',wide,half-angle,axle);
    adjust(.51,'Changing direction',{});
    arc(1,false,'Squaring to rack',tight,angle,axle);
    const rear=flat&&flat.y>.9;
    const approach=rear?sawX(p)+2.47:tray+1.14;
    roll(approach,sourceZ,rear?'Aligning with rear rack':'Approaching reserve',1.29);
    adjust(1.89,bar?'Raising to upper reserve':rear?'Matching loading arms':'Raising to shelf',{l:height+(rear?.103:.15)});
    roll(tray,sourceZ,rear?'Loading behind saw':'Putting away stock',.72);
    adjust(.79,'Setting stock on rack',{l:height});
    const drop=t;
    if(rear)adjust(.49,'Releasing load',{l:height-.084});
    roll(approach,sourceZ,rear?'Withdrawing from infeed':'Clearing reserve',.83);
    if(rear&&flat.z!==sawLayout(p).rackZ){
      step(2.72,'Indexing rack clear of aisle',u=>({index:u*u*(3-2*u)}));
      k.index=1
    }
    adjust(1.86,'Lowering forks',{l:.06});
    roll(turnX,sourceZ,'Backing into aisle',1.47);
    arc(-1,true,'Returning to aisle',emptyRadius);
    roll(emptyX,Z+r,'Returning empty');arc(-1,true,'Leaving stock aisle');
    roll(home,Z,'Ready');adjust(.35,'Ready',{});
    return complete(pick,drop,clear)
 }
 if(shuttle){
   // Additional clients keep long stock on their own shelf. Back down
   // the same aisle with a single length and present it on tier three.
   const origin=flatDrop(p,m),stop=origin.x+gap;
   roll(emptyX-r,Z,'Approaching reserve');arc(1,false,'Turning into aisle');
   roll(emptyX,origin.z-emptyRadius,'To flat stock');
   arc(1,false,'Facing reserve',emptyRadius);
   roll(stop+1.14,origin.z,'Preparing one length');
   adjust(1.13,'Aligning forks',{l:flatPickupY});
   roll(stop,origin.z,'Entering flat rack',.74);
   const pick=t;
   adjust(.89,'Lifting one length',{l:flatPickupY+.14});
   roll(stop+1.14,origin.z,'Clearing reserve',.85);
   adjust(1.05,'Travel height',{l:.31});
   roll(turnX,origin.z,'Backing out',1.45);
   arc(-1,true,'Turning long stock',tight,angle,axle);
   adjust(.51,'Changing direction',{});
   arc(-1,false,'Aligning with aisle',wide,half-angle,axle);
   if(passX>turnLane){
     const shift=passX-turnLane,run=2.3;
     const sweep=2*Math.atan(shift/run),radius=(run*run+shift*shift)/(4*shift);
     arc(1,true,'Clearing the pickup rack',radius,sweep);
     arc(-1,true,'Passing saw pallets',radius,sweep);
     roll(passX,sourceZ+turnZ+run-2.35,'Returning to rear rack',1.22);
     arc(-1,true,'Turning toward saw',radius,sweep);
     arc(1,true,'Aligning with rear rack',radius,sweep)
   }
   roll(turnLane,sourceZ+turnZ,'Returning to rear rack',1.22);
   return unload(pick)
 }
 if(inbound){
  const door=Z-receivingInset,bed=-p.width*.1524+vendorDeck.loadX;
  adjust(vendorArrival,'Vendor flatbed arriving',{});
  roll(x-r,Z,'To Receiving');arc(-1,false,'Turning to Receiving');
  roll(x,door+r,'Approaching intake');arc(-1,false,'Facing flatbed');
  roll(bed+3.61,door,'Leaving through Receiving');
  adjust(1.34,'Matching deck height',{l:flatbedHeight});
  roll(bed+gap,door,'Taking vendor load',.78);
  const pick=t;
  adjust(.88,'Lifting bundle',{l:1.513});
  roll(bed+3.62,door,'Clearing flatbed',1.19);
  const clear=t;
  adjust(1.22,'Lowering for travel',{l:.313});
  // Clear the inside bollards before swinging the ends of a full bar.
  const entryRadius=long?1.15:r;
  roll(x-entryRadius,door,'Through Receiving',1.27);
  if(long){
    // Swing the long ends south, away from the reserve skids. Travel
    // up the stock aisle facing forward, then back into the final turn.
    arc(-1,true,'Backing into stock aisle',entryRadius);
    if(turnLane>x){
      const run=2.34,shift=turnLane-x;
      const sweep=2*Math.atan(shift/run),radius=(run*run+shift*shift)/(4*shift);
      const alignZ=flat.y<.9?sawLayout(p).loadZ:sourceZ+turnZ;
      roll(x,alignZ-run,'To rear loading rack',1.38);
      arc(-1,false,'Clearing the infeed',radius,sweep);
      arc(1,false,'Aligning with the aisle',radius,sweep);
      roll(turnLane,sourceZ+turnZ,'To assigned flat rack',1.38);
    }else roll(x,sourceZ+turnZ,flat?'To rear loading rack':'To assigned bar rack',1.38);
    return unload(pick,clear)
  }
  arc(1,true,'Backing into stock aisle',entryRadius);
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
  const stop=z+barStation(m).z-gap,wait=stop-1.19;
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
 function takeShelf(){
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
   return pick
 }
 function takeDock(){
   roll(delivery-exitRadius,Z,'To mill');arc(1,false,'Entering mill aisle',exitRadius);
   roll(delivery,z-dockRadius,'Collecting overage');arc(-1,false,'Facing dock',dockRadius);
   adjust(.93,'Matching dock height',{l:millDock.y});
   roll(end,z,'Entering dock pallet',.74);
   const pick=t;
   adjust(.75,'Lifting returned blanks',{l:millDock.y+.14});
   roll(delivery+dockRadius,z,'Backing out',.9);
   adjust(.83,'Travel height',{l:.306});
   arc(1,true,'Reversing into aisle',dockRadius);
   return pick
 }
 let pick;
 if(returning||reclaim){
   const slot=warehouseSpot(p,h.slot),code=rackCode(h.slot);
   // The cross aisle sits between the warehouse and the south door
   // post. Align square to the beam before raising the load to its tier.
   const turn=1.16,cross=Z-2*turn,corner=1,approach=slot.z+gap+(h.split?1.11:0);
   const east=warehouseLane-turn,clear=cross-corner;
   if(returning){
     pick=h.origin==='staged'?takeDock():takeShelf();
     const radius=Math.min(turn,k.x-slot.x-corner);
     roll(k.x,cross-radius,'Backing to Receiving');
     arc(1,false,'Turning into warehouse',radius)
   }else{
     roll(east,Z,'To Receiving');
     arc(-1,false,'Approaching warehouse',turn);arc(-1,false,'Turning into warehouse',turn)
   }
   roll(slot.x+corner,cross,'Warehouse · '+code);
   arc(1,false,'Facing '+code,corner);
   const height=slot.y+(returning&&!h.split?.075:0),liftTime=.48+Math.abs(height-k.l)/.69;
   adjust(liftTime,'Aligning with '+code,{l:height});
   roll(slot.x,approach,returning?'Storing overage':'Collecting reserve',.72);
   if(h.split){
     // Never put a second skid on an occupied shelf. Stop on the aisle
     // side and transfer only the specified quantity between pallets.
     step(7,(returning?'Adding blanks to ':'Taking blanks from ')+code,u=>({transfer:u}));
     delete k.transfer
   }
   if(reclaim)pick=t;
   if(!h.split)adjust(.72,returning?'Setting down at '+code:'Lifting from '+code,{l:slot.y+(reclaim?.075:0)});
   const drop=t;
   roll(slot.x,clear,'Clearing '+code,.86);
   adjust(liftTime,'Lowering forks',{l:returning?.06:.306});
   arc(-1,true,'Backing out of warehouse',corner);
   roll(east,cross,'Clearing warehouse',1.35);
   if(returning){
     arc(1,true,'Leaving warehouse',turn);arc(1,true,'Returning empty',turn);
     roll(home,Z,'Ready');adjust(.35,'Ready',{});
     return complete(pick,drop)
   }
   arc(-1,true,'Reversing into mill aisle',turn)
 }else pick=takeShelf();
 if(!reclaim){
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
 }
 roll(delivery,z-dockRadius,'Moving to mill');
 arc(-1,false,'Turning toward mill',dockRadius);
 adjust(.93,'Raising pallet',{l:millDock.y+.14});
 roll(end,z,'Approaching empty dock',.84);
 adjust(.75,'Setting down pallet',{l:millDock.y});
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
  const truckZ=inbound?-Math.max(0,1-time/(vendorArrival*pickupRate),(time-clear)/(4.3*pickupRate))*27:0;
  return {...span.at(time),label:span.label,truckZ}
 }};
 if(cache.size>360)cache.clear();
 cache.set(key,path);return path
 }
}
