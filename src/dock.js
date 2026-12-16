import {palletStroke} from './pack-layout.mjs';
import {qualityDepartment,holdZ} from './quality.js';
import {Parts,release} from './models.js';
import {doorZ} from './handling.mjs';
import {shippingX,palletBase} from './freight.mjs';
import {out} from './shop.mjs';
import {boxCount,lotName,cellName,padZ,sumLots,stagingPads,manualStaging} from './shipping.mjs';
import {sortX,stopZ,palletX,sortPose} from './sort-motion.mjs';
import {workerFor} from './shift-roster.mjs';
import {person} from './people.js';
import {cartonSeat,cartonSize} from './carton-fit.mjs';
import {pickBox} from './picking.js';

const white=0xf7fafb,slate=0x243a51,steel=0x586f84,mint=0x008a78,orange=0xf5b832;
const colors=['#2776da','#d88223','#009481','#8159c6','#d45568','#248497'];
function loadPallet(a,count){
 const b=new Parts(),code=lotName(a),color=colors[a.id%colors.length];
 let highest=0,top=0;
 for(let i=0;i<count;i++){
   const [x,y,z]=cartonSeat(a,i),[d,h,w]=cartonSize(a.sizes?.[i]);
   const tape=Math.min(.048,w*.19),wrap=Math.min(.064,h*.32);
   b.fold(x,y+(h-.002)/2,z,w,h-.002,d,0xc88c50);
   b.box(x,y+h-.001,z,tape,.002,d,0xe6ad5d);
   b.box(x,y+h,z,tape*.048,.0004,d,0xa46c39);
   for(const side of [-1,1])b.box(x,y+h-wrap/2,z+side*d/2,tape,wrap,.001,0xe6ad5d);
   const u=Math.min(.076,w*.3),v=Math.min(.112,d*.43);
   b.box(x+w*.27,y+h-.001,z-d*.22,u,.0015,v,white);
   for(let j=0;j<9;j++)b.box(x+w*.21,y+h,z-d*.22+v*.093*(j-4),u*.42,.0004,v*(j%2?.062:.03),slate);
   if(y+h>highest){highest=y+h;top=i}
 }
 // Side tags attach to the skid itself. The top tag spans the occupied
 // row of the tallest column, including partial and mixed-height loads.
 b.sign(code,.645,.122,0,1.052,.163,'#ffffff',color,Math.PI/2);
 b.sign(code,0,.122,.614,1.052,.163,'#ffffff',color);
 const start=top-top%3,end=Math.min(start+2,count-1);
 const [x,,z]=cartonSeat(a,start),[last]=cartonSeat(a,end);
 const [depth,,width]=cartonSize(a.sizes?.[top]);
 const length=last-x+width*.9,height=Math.min(depth*.31,length*.21);
 b.sign(code,(x+last)/2,highest+.003,z+depth*.235,length,height,'#ffffff',color,0,true);
 return {stack:b.done(),highest}
}
function pallet(slot){
 const b=new Parts();
 for(const z of [-.525,0,.525])b.box(0,.077,z,1.28,.153,.106,0xab7440);
 for(let j=0;j<7;j++)b.box(-.552+j*.184,.167,0,.154,.083,1.22,0xe1ac70);
 const root=b.done();
 const name='Shipping pallet · '+cellName(slot);
 const target=pickBox(root,'shipping',name,0,.104,0,1.28,.208,1.22);
 let lot,load,drawn=0;
 return {root,update(a){
   root.visible=!!a;
   const count=boxCount(a);
   if(lot===a&&drawn===count)return;
   if(load)release(load.stack);
   lot=a;drawn=count;
   load=count?loadPallet(a,count):null;
   if(load)root.add(load.stack);
   target.box.max.y=load?.highest??.208;
   target.label=a?name+' · '+lotName(a)+' · '+count+(count===1?' carton':' cartons'):name
 }}
}
function transferHead(add,x,z){
 const b=new Parts();
 for(const offset of [-.68,.68]){
   b.fold(1.712,1.055,offset,.112,2.11,.109,steel);
   b.box(1.712,.349,offset,.136,.698,.127,mint);
   b.box(1.712,.717,offset,.137,.048,.129,orange);
   b.fold(2.22,2.07,offset,2.656,.128,.097,slate);
   b.box(2.22,2.099,offset,2.664,.029,.102,steel);
   b.box(2.22,2.031,offset,2.659,.019,.099,mint)
 }
 const frame=b.done();frame.position.set(x,0,z);
 for(const offset of [-.68,.68]){
   pickBox(frame,'shipping','Pallet gantry',1.712,1.055,offset,.136,2.11,.127);
   pickBox(frame,'shipping','Pallet gantry',2.22,2.07,offset,2.66,.13,.1)
 }
 const beam=new Parts(),slide=new Parts(),jack=new Parts(),foot=new Parts();
 for(const side of [-1,1]){
   beam.fold(0,2.064,side*.68,.181,.145,.123,mint);
   beam.tube(.04*side,2.151,0,.031,1.337,steel,'z')
 }
 beam.box(0,2.132,0,.112,.055,1.334,slate);
 slide.fold(0,2.106,0,.148,.161,.176,orange);
 slide.tube(0,1.96,0,.089,.172,steel);
 jack.tube(0,.5,0,.046,1,0xc7d4da);
 foot.tube(0,.064,0,.063,.097,slate);
 foot.tube(0,.018,0,.087,.021,mint);
 foot.tube(0,.007,0,.104,.012,slate);
 const move=beam.done(),hub=slide.done(),ram=jack.done(),cup=foot.done();
 pickBox(move,'shipping','Pallet gantry',0,2.116,0,.181,.16,1.46);
 pickBox(ram,'shipping','Pallet gantry',0,.5,0,.066,1,.066);
 frame.add(move);move.add(hub);hub.add(ram,cup);
 add(frame);
 return (a,v)=>{
   const {railX,railZ,tip}=palletStroke(a,v);
   move.position.x=railX;hub.position.z=railZ;cup.position.y=tip;
   ram.position.y=tip+.079;ram.scale.y=1.837-tip
 }
}
export function makeDock(p,add,wall){
 const b=new Parts(),e=p.width*.1524,d=doorZ(p),w=e*2,c=p.shop.shipping;
 const manual=manualStaging(c),clerk=manual?person(4):null;
 b.at(e,d);
 // Paved cross aisle around the back wall, then the shipping apron.
 b.box(-w/2-2.372,-.252,-10.48,w+17.99,.479,4.35,0x8598a6);
 b.box(-w/2-5.5,-.257,-7.5,w+11,.47,1.7,0x8598a6);
 for(const a of [-1,1])b.box(-w/2-2.36,.006,-10+a*1.81,w+17.59,.023,.072,white);
 for(let i=0;i<w+5;i+=2.08)b.box(-w-1+i,.008,-10,.944,.018,.083,white);
 b.sign('FORKLIFT   /   CROSS AISLE',-e,.029,-10,8.64,.612,'#e8f0f5','#465e74',0,true);
 b.box(6.784,-.256,1,13.568,.477,31.812,0x92a4af);
 b.box(6.784,-.369,1,13.57,.16,31.82,0x445e79);
 b.box(shippingX,.001,1,3.79,.027,31.8,0x536a7b);
 for(const x of [9.63,13.17]){
  b.box(x,.03,1,.082,.024,31.65,white);
  for(let i=0;i<27;i++)b.box(x+(x<11?.215:-.215),.029,-14.27+i*1.151,.339,.021,.112,orange,0,.346)
 }
 b.sign('CUSTOMER PICKUP',shippingX,.035,0,10.36,1.05,'#effaff','#245a70',Math.PI/2,true);
 for(let j=0;j<14;j++)b.box(6.8,.016,-8.42+1.836*j,.083,.024,.929,white);
 for(const x of [5.04,8.57])b.box(x,.009,2,.089,.026,23.97,0xf8ca51);
 const count=stagingPads(p),last=padZ(count-1),length=last+4.053;
 b.box(2.483,.003,last/2-.831,4.935,.029,last+3.962,0x405e71);
 b.sign('LOT STAGING',2.531,.034,last+1.897,4.649,.769,'#ffffff','#007f74',0,true);
 b.sign((manual?'HAND SORT':'AUTO')+'  /  '+count+' CELL'+(count===1?'':'S')+'  /  12 PER PALLET',2.531,.032,last+2.642,4.653,.515,'#ffffff','#405e71',0,true);
 const roller=(x,z,w,l)=>{
   b.box(x,.766,z,w,.185,l,slate);
   const vert=l>w;
   for(let k=.074;k<Math.max(w,l);k+=.157){
    if(vert)b.tube(x,.877,z-l/2+k,.121,w-.083,0xbfcbd4,'x');
    else b.tube(x-w/2+k,.877,z,.121,l-.083,0xbfcbd4,'z')
   }
 };
 roller(.552,-3.686,1.105,.941);
 const belt=manual?4.116+stopZ+.304:length+.43,center=-4.116+belt/2;
 roller(sortX,center,.902,belt);
 const legs=Math.ceil(belt/1.54);
 for(let j=0;j<=legs;j++)b.box(sortX,.363,-3.86+j*(belt-.48)/legs,.623,.72,.108,steel);
 wall(e+sortX,d+center,.902,belt,1.2,'shipping');
 if(manual){
   clerk.root.name='Lot sorter';clerk.root.visible=false;add(clerk.root);
   b.box(sortX,.944,stopZ+.302,.901,.091,.022,orange);
   b.sign('HAND SORT',sortX,.767,stopZ+.308,.82,.144,'white','#007f74');
   b.box(.507,.666,stopZ,.076,1.302,.062,slate);
   b.fold(.507,1.333,stopZ,.137,.178,.118,steel);
   b.box(.58,1.341,stopZ,.016,.105,.083,slate);
   b.glow(.589,1.341,stopZ,.005,.074,.016,0x56d5aa);
   // Mark the walking lane on the operator side of all six pallets.
   for(const dx of [-.525,.525])b.box(sortX+dx,.024,last/2-.828,.046,.008,last+3.952,white);
   for(let i=0;i<count;i++){
     const z=padZ(i);
     b.sign(cellName(i),sortX,.038,z,.79,.356,'white','#276788',0,true);
     for(const side of [-1,1])b.box(sortX+.27,.027,z+side*.526,.27,.013,.038,orange,0,side*.58)
   }
 }
 const pads=c.slots.slice(0,count).map((a,i)=>{
   const z=padZ(i),x=palletX;
   b.box(x,.023,z,2.172,.025,1.84,0x557c88);
   for(const side of [-1,1]){
     b.box(x,.044,z+.872*side,2.162,.035,.064,white);
     b.box(x+1.061*side,.044,z,.059,.034,1.748,white)
   }
   b.sign(cellName(i),4.464,.054,z,1.492,.638,'white','#007f74',Math.PI/2,true);

   wall(e+x,d+z,2.172,1.84,1.235);
   // Only the floor marker stays here after the forklift takes the pallet.
   pickBox(b.root,'shipping','Lot staging · '+cellName(i),e+x,.027,d+z,2.172,.054,1.84);
   const pad=pallet(i);add(pad.root);if(!manual)pad.lift=transferHead(add,e,z+d);return pad
 });
 add(b.done());
 return (r,path,pos)=>{
   if(clerk){
     const worker=workerFor(p,'sort');
     clerk.root.visible=!!worker;
     if(worker){
       const move=sortPose(c.sorter.trip);
       clerk.dress(worker);
       clerk.root.position.set(e+move.x,.018,d+move.z);
       clerk.root.rotation.y=move.yaw;
       clerk.pose({...move.pose,time:p.shop.minutes*60})
     }
   }
   pads.forEach((pad,i)=>{
     const a=c.slots[i],incoming=c.lots.find(v=>v.pad===i);
     pad.update(a);pad.lift?.(a,incoming);
     if(!a){
       if(incoming){
         pad.root.visible=true;pad.root.rotation.y=0;
         pad.root.position.set(e+palletX,palletBase,d+padZ(i))
       }
       return
     }
     const it=path?.items.find(t=>t.type==='order'&&t.index===i);
     const o=pad.root;o.rotation.y=0;
     if(!it||r.time<it.pick)o.position.set(e+palletX,palletBase,d+padZ(i));
     else if(r.time>=it.place)o.position.set(it.dst[0]-e,it.dst[2],d+it.dst[1]+pos.truckZ);
     else{
       o.position.set(pos.x-e+pos.reach*Math.cos(pos.a),pos.l-.05,d+pos.z+pos.reach*Math.sin(pos.a));o.rotation.y=-pos.a
     }
   })
 }
}

export function finalGate(p,scene,add,moving,wall){
 const z=doorZ(p)-3.686+holdZ,c=p.shop.shipping;
 qualityDepartment(p,scene,add,moving,wall);
 if(!p.bays.some(m=>!m.outside&&m.assembly)&&!sumLots(c,'hold'))return;
 const b=new Parts().at(out,z);
 b.box(-1.65,.768,0,2.346,.251,.909,steel);
 b.box(-2.62,.416,0,1.048,.815,1.18,0xcd7621);
 b.sign('ASSEMBLY',-2.32,1.105,.554,1.553,.32,'white','#a8530b');
 b.sign('HOLD',-2.62,.876,0,1.026,.437,'white','#a8530b',0,true);
 for(let i=0;i<3;i++){
   const box=new Parts();box.box(0,0,0,.728,.201,.648,orange);
   moving(box.done(),o=>{o.visible=sumLots(c,'hold')>i;o.position.set(out-2.61,1.01+i*.237,z)})
 }
 wall(out-1.68,z,2.884,1.21,1.679,'shipping');
 add(b.done())
}
