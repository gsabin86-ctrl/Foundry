import {swissRobot,millRail,bayZ} from './handling.mjs';
import {ft} from './floor.mjs';
import {cartPickupX} from './cart-floor.mjs';
import {cribLoad,hasHolders,hasTable} from './tooling.mjs';

// Metres in world axes, before Walk adds the player's collision radius.
const sizes={
 box:{w:.92,d:.50,h:1.05},
 cart:{w:.73,d:.45,h:1.12},
 table:{w:1,d:.57,h:1.53}
};

export function cellSpots(p,i){
 const m=p.bays[i],z=bayZ(p,i);
 // Align the fronts across from the finishing stations. Keep the west
 // end clear of the machinist's path between the vise and the rollers.
 // The process rail occupies the drawer side of the usual row. Keep
 // cabinets facing the aisle behind the line, clear of the reject chute.
 const front=z+(swissRobot(m)||millRail(m)?-2.475:2.19);
 const spot=(type,x)=>({type,x,z:front+sizes[type].d/2,yaw:Math.PI,...sizes[type]});
 const row=[spot('box',m.kind==='jet'?2.22:1.73)];
 // The south exit spans x=3.268…4.584. When there is less than a metre
 // behind the row at the door, leave an opening all the way through it.
 const split=hasTable(m)&&p.depth*ft/2-.348-(front+sizes.table.d)<1;
 let tableX=m.kind==='jet'?(split?5.12:3.27):hasHolders(m)&&!split?3.60:2.73;
 // Leave a standing place in front of the granite even when a loaded
 // parts cart is parked at the last process of a short route.
 if(hasTable(m)&&p.shop?.transport==='cart'&&!millRail(m)){
   const deck=cartPickupX(m,p);
   if(Math.abs(deck-tableX)<.86&&deck<4.2)tableX=5.12
 }
 if(hasHolders(m))row.push(spot('cart',split&&tableX!==5.12?5.12:2.66));
 if(hasTable(m))row.push(spot('table',tableX));
 return row
}

// The north wall of Receiving runs from the loaded forklift's turn to
// the oil pallet. Keep the first cabinet beside the door at every width.
// Only a fourth manual cabinet requires the narrower drawer fronts.
export const cribBay={left:-7.38,span:4.98,gap:.06,inset:.82};
export function cribSpots(p){
 const {count}=cribLoad(p),{left,span,gap,inset}=cribBay;
 const w=Math.min(1.5,(span-(count-1)*gap)/count);
 const h=p.shop.toolCrib==='vending'?2.18:1.98;
 return Array.from({length:count},(_,i)=>({
   x:left+w/2+i*(w+gap),z:-p.depth*ft/2+inset,yaw:0,w,d:.82,h
 }))
}

// Tool parcels go on the short counter opposite the cabinets. The
// coolant pallets enter between them. Chip traffic stays behind it.
export function receivingCounter(p){
 return {x:-5.1,z:-p.depth*ft/2+5.205,yaw:Math.PI,w:1.66,d:.72,h:1.243}
}
