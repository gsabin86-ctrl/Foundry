import * as T from 'three';
import {Parts,textPlane} from './models.js';
import {blankPallet,blankSeat} from './blank-pallet.js';
import {drawing} from './workpieces.mjs';
import {pickBox} from './picking.js';
import {warehouseColumns,warehouseSlots,warehouseSpot,rackCode,rackPitch,levels} from './warehouse-layout.mjs';

const blue=0x195382,navy=0x18344d,ink=0x102232,steel=0x889eae,
      orange=0xe77c1e,amber=0xffac27,white=0xe4ecee;

// One slot label per beam, printed in a single sheet. The fixed location
// stays readable even when the skid and its work-order card are gone.
function locators(spots){
 const sheet=document.createElement('canvas'),w=384,h=96;
 sheet.width=w*3;sheet.height=h*Math.ceil(spots.length/3);
 const g=sheet.getContext('2d'),positions=[],uv=[],indices=[];
 g.fillStyle='#f2f4ec';g.fillRect(0,0,sheet.width,sheet.height);
 g.font='bold 78px Consolas, monospace';g.fillStyle='#12273b';
 spots.forEach(({x,y,z},slot)=>{
   const col=slot%3,row=Math.floor(slot/3),left=w*col,top=h*row;
   g.fillText(rackCode(slot),left+17,top+72);
   for(let i=0;i<24;i++)g.fillRect(left+179+i*8,top+15,(slot+i*7)%5+2,66);
   const k=slot*4,u=left/sheet.width,v=1-top/sheet.height;
   const du=w/sheet.width,dv=h/sheet.height;
   for(const [a,b] of [[0,0],[1,0],[1,1],[0,1]]){
     positions.push(x-.495+a*.352,y-.115+b*.088,z+.453);
     uv.push(u+a*du,v-(1-b)*dv)
   }
   indices.push(k,k+1,k+2,k,k+2,k+3)
 });
 const shape=new T.BufferGeometry();
 shape.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 shape.setAttribute('uv',new T.Float32BufferAttribute(uv,2));shape.setIndex(indices);
 const map=new T.CanvasTexture(sheet);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 const signs=new T.Mesh(shape,new T.MeshBasicMaterial({map}));
 signs.userData.own=true;return signs
}

export function warehouseRack(p,add,moving,wall){
 const columns=warehouseColumns(p),count=warehouseSlots(p);
 const spots=Array.from({length:count},(_,i)=>warehouseSpot(p,i));
 const {x,z}=spots[0],length=columns*rackPitch,right=x+rackPitch/2,mid=right-length/2;
 const rack=new Parts(),height=spots[levels-1].y+.81;
 if(globalThis.document)rack.shadow(mid,z,length+.32,1.37);
 // Uprights are shared across adjoining bays. Keep all diagonals on
 // their sides so the forks can come straight through the deck pockets.
 for(let i=0;i<=columns;i++){
   rack.at(right-i*rackPitch,z);
   for(const side of [-1,1]){
     const depth=side*.395;
     rack.fold(0,height/2,depth,.089,height,.08,blue);
     rack.box(0,height,depth,.093,.023,.084,navy);
     rack.fold(0,.033,depth,.174,.058,.155,steel);
     for(const s of [-1,1])rack.tube(s*.068,.065,depth,.022,.021,navy)
   }
   rack.fold(0,.2,.396,.127,.293,.132,amber);
   for(const y of [.17,.269])rack.box(0,y,.464,.121,.031,.006,ink);
   for(let j=0;j<28;j++)rack.box(0,.383+j*.08,.437,.019,.034,.007,ink);
   for(let j=0;j<4;j++){
     const d=j%2?.379:-.379;
     rack.beam([0,.134+j*.59,d],[0,.724+j*.59,-d],.033,.041,steel)
   }
   rack.box(0,height-.055,0,.055,.068,.787,blue)
 }
 for(const spot of spots){
   const {y}=spot;
   rack.at(spot.x,z);
   for(const side of [-1,1]){
     rack.fold(0,y-.073,side*.392,rackPitch-.08,.121,.112,amber);
     rack.box(0,y-.126,side*.45,rackPitch-.104,.018,.005,orange);
     rack.box(side*.59,y-.072,.449,.096,.134,.011,orange);
     for(const offset of [-.033,.033])rack.tube(side*.595,y-.072+offset,.458,.018,.012,steel,'z')
   }
   for(let i=-4;i<=4;i++)rack.box(i*.123,y-.007,0,.062,.014,.889,steel);
   rack.box(-.319,y-.071,.454,.372,.105,.005,navy);
   rack.box(.439,y-.068,.451,.119,.062,.006,white);
   for(let j=0;j<3;j++)rack.box(.436,y-.049-j*.018,.455,.088-j*.014,.007,.003,navy)
 }
 // A canted aisle sign is visible both on foot and from the plan view.
 rack.at(0,z);
 const width=Math.min(2.13,length-.11);
 rack.fold(mid,height-.064,.302,length,.12,.094,blue);
 rack.fold(mid,height+.022,.385,width,.259,.048,ink,-.34);
 if(globalThis.document){
   const sign=textPlane('BLANK RESERVE',width-.07,.212,'#f7fafb','#18344d',65);
   sign.position.set(mid,height+.032,z+.412);sign.rotation.x=-.34;
   rack.root.add(sign,locators(spots))
 }
 const frame=rack.done();frame.name='Warehouse · Blank reserve';add(frame);
 wall(mid,z,length+.174,.95,height+.16);

 // Allocate the detailed skid geometry only when a position is used.
 // A quantity change updates the same seats and placard as a mill pallet.
 const loads=new T.Group(),pallets=[],rows=new Array(count);
 // Register every slot, including those that will be filled after the
 // scene is built. Short empty openings let the rack behind show through.
 const hits=spots.map(({x,y},i)=>pickBox(frame,'warehouse:'+i,()=>{
   const n=rows[i]?.qty;
   return 'Blank reserve · '+rackCode(i)+' · '+(n?n+(n===1?' blank':' blanks'):'Empty')
 },x,y-.07,z,rackPitch,.14,.95));
 pickBox(frame,'warehouse','Blank reserve',mid,height,z+.361,length,.33,.234);
 for(let i=0;i<=columns;i++)pickBox(frame,'warehouse','Blank reserve',right-i*rackPitch,height/2,z,.093,height,.871);
 loads.name='Warehouse pallets';
 moving(loads,()=>{
   rows.fill(null);
   for(const row of p.shop.warehouse||[])rows[row.slot]=row;
   for(let i=0;i<count;i++){
     const row=rows[i];
     let load=pallets[i];
     if(!row?.qty){
       if(load)load.visible=false;
       hits[i].box.max.y=spots[i].y;
       continue
     }
     if(!load){
       load=pallets[i]=blankPallet();
       const {x,y,z}=spots[i];
       // Match the northbound carriage so partial layers keep their seats.
       load.position.set(x,y,z);load.rotation.y=Math.PI/2;
       load.name='Warehouse '+rackCode(i);loads.add(load)
     }
     if(!load.visible||load.userData.blankCount!==row.qty){
       const [,top]=blankSeat(row,row.qty-1);
       hits[i].box.max.y=spots[i].y+top+drawing(row).geometry.thickness/2000
     }
     load.visible=true;load.update(row,row.qty)
   }
 })
}
