import {barBundle} from './round-bar.js';
import {Parts} from './models.js';
import {metals} from './ops.mjs';
import {tag} from './shop.mjs';
import {barStand,barReserveY,rackX,rackZ} from './drive.mjs';
import {barRackCapacity} from './materials.mjs';

const navy=0x1b354f,blue=0x215585,amber=0xf6af26,black=0x142430,steel=0x8197a4;
export function barShelves(p,m){
 const h=p.shop.line.haul,a=m.stock;
 const match=h?.id===m.id;
 const pickup=match&&h.source==='round'&&!h.picked?h.qty:0;
 const transit=match&&h.picked&&!h.placed?h.qty:0;
 // Vendor stock is still on order until the load is deposited.
 const vendor=match&&h.source==='inbound'?a.ordered-transit:a.ordered;
 return {vendor,reserve:a.round-pickup,pickup,transit}
}

export function placeBarRack(p,m,i,scene,add,moving,wall){
 const x=rackX(p),z=rackZ(p,i),frame=new Parts();
 const half=Math.PI/2,color=metals[m.material].color;
 frame.shadow(0,0,1.93,4.61);
 for(const s of [-1,1]){
   frame.fold(0,.102,s*1.416,1.243,.14,.18,navy);
   frame.fold(-.492,1.54,s*1.416,.112,3.038,.139,blue);
   frame.fold(-.487,.236,s*1.416,.157,.423,.168,amber);
   frame.fold(.531,.057,s*1.416,.2,.086,.211,steel);
   frame.beam([-.505,.46,s*1.404],[-.505,2.94,-s*1.404],.041,.035,steel);
   for(let k=0;k<21;k++)frame.box(-.435,.634+k*.11,s*1.416,.004,.034,.022,black)
 }
 frame.fold(-.49,3.017,0,.102,.135,3.037,blue);
 const racks=[];
 for(const [j,y] of [barStand.y,barReserveY,barReserveY+.55,barReserveY+1.1].entries()){
   const grade=j?amber:0x36cbb9;
   for(const s of [-1,1]){
     const at=1.424*s;
     frame.fold(.018,y-.048,at,.914,.113,.159,grade);
     frame.fold(.438,y+.03,at,.057,.174,.153,grade);
     frame.beam([-.42,y-.164,at],[-.106,y-.075,at],.062,.089,navy);
     frame.box(.472,y-.055,at,.016,.072,.138,navy)
   }
   // The open centre gives the tines an unobstructed exit.
   frame.box(-.385,y-.076,0,.074,.112,2.798,navy);
   frame.sign(j?'RESERVE   /   '+(4-j):'PICKUP   /   '+tag(m),-.343,y-.073,0,.962,.101,'white',j?'#22384b':'#13635b',half);
   const item=barBundle();
   item.name=j?'Reserve '+j:'Round bar pickup';
   item.position.set(x,y,z);item.rotation.y=-half;racks.push(item)
 }
 for(const s of [-1,1]){
   frame.fold(-.436,1.86,s*1.852,.096,1.138,.061,navy);
   frame.fold(.019,1.60,s*1.938,1.015,.313,.048,navy);
   frame.sign(tag(m)+'    /    Ø'+m.stock.diameter+'″',.015,1.654,s*1.966,.961,.113,'white','#263e52',s<0?Math.PI:0);
   frame.sign(metals[m.material].short,.015,1.502,s*1.966,.961,.116,'white',color,s<0?Math.PI:0)
 }
 const root=frame.done();root.position.set(x,0,z);add(root);
 for(const [j,o] of racks.entries())moving(o,obj=>{
   const {reserve,pickup}=barShelves(p,m);
   // Reserve the open tier for put-away as another bundle arrives.
   const h=p.shop.line.haul,inbound=h?.id===m.id&&h.source==='inbound';
   const first=inbound?(h.placed?h.qty:0):Math.min(reserve,barRackCapacity);
   const left=reserve-first;
   const count=[pickup,first,Math.min(barRackCapacity,left),Math.max(0,left-barRackCapacity)][j];
   obj.update(m,count)
 });
 wall(x,z,1.25,3.982,3.07,'rack:'+m.id,()=>`R${i+1} · ${tag(m)} · Ø${m.stock.diameter}″ · ${m.stock.round} bars`);
 scene.barRacks.set(m.id,{x,z,racks})
}
