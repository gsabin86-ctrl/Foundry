import {center,ft} from './shop.mjs';
import {capacity} from './ops.mjs';
import {amenityShift} from './pack-layout.mjs';
import {cribLoad,hasHolders,hasTable} from './tooling.mjs';

// Metres in world axes, before Walk adds the player's collision radius.
const sizes={
 box:{w:.92,d:.50,h:1.05},
 cart:{w:.73,d:.45,h:1.12},
 table:{w:1,d:.57,h:1.24}
};

export function cellSpots(p,i){
 const m=p.bays[i],z=center(p,i);
 // Align the fronts across from the finishing stations. Keep the west
 // end clear of the machinist's path between the vise and the rollers.
 const front=z+2.19;
 const spot=(type,x)=>({type,x,z:front+sizes[type].d/2,yaw:Math.PI,...sizes[type]});
 const row=[spot('box',1.73)];
 // The south exit spans x=3.268…4.584. When there is less than a metre
 // behind the row at the door, leave an opening all the way through it.
 const split=hasTable(m)&&p.depth*ft/2-.348-(front+sizes.table.d)<1;
 if(hasHolders(m))row.push(spot('cart',split?5.12:2.66));
 if(hasTable(m))row.push(spot('table',hasHolders(m)&&!split?3.60:2.73));
 return row
}

export function cribSpots(p){
 const {count}=cribLoad(p),north=-p.depth*ft/2;
 const h=p.shop.toolCrib==='vending'?2.18:1.98;
 // A single cabinet fits between the air receiver and electrical panel.
 if(count===1)return [{x:3.06,z:north+2.41,yaw:0,w:1.5,d:.82,h}];
 // Larger banks face west along the east wall. Track both the packing
 // return and the last restroom as staffing and outgoing lanes change.
 const lastRoom=north+9.131+amenityShift(p)+1.945*capacity(p).wc;
 return Array.from({length:count},(_,i)=>({
   x:p.width*ft/2-.75,z:lastRoom+2.03+1.63*i,yaw:-Math.PI/2,w:.82,d:1.5,h
 }))
}
