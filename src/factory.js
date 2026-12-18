import {cribBay,cribSpots,receivingCounter} from './tool-layout.mjs';
import {packingCount,outsourceActive} from './shipping.mjs';
import {packZ,packingSpot,packingBelts,deliveryRuns,vendor} from './pack-layout.mjs';
import {cartAisleX,cartBayZ,cartPickupX} from './cart-floor.mjs';
import {roundStock,sawing,sawBay,rackZ,rackX,sawOrders,sawStation,sawLayout} from './drive.mjs';
import {shell,doorway} from './hall.js';
import {doorZ,home,forkLength} from './handling.mjs';
import {apronBounds,truckLane} from './apron.mjs';
import {truckX,shippingX} from './freight.mjs';
import {airX,airZ,drums} from './amenities.js';
export {walkRoof} from './hall.js';
import {steps} from './ops.mjs';
import * as T from 'three';
import {installed,tag,ft,raw,out,pitch,mx,center,report} from './shop.mjs';
import {Parts,belt} from './models.js';

const ink=0x20364b,nav=0x334e69,steel=0x778d9e,alu=0xc1d0d7,w=0xf6f9fc,blue=0x226bdd;
// A deterministic aggregate tile is shared by all layouts. Soft
// patches and wheel wear stay in floor space while overlays are toggled.
let grain;
function epoxyGrain(){
 if(grain)return grain;
 const size=512;
 grain=document.createElement('canvas');grain.width=grain.height=size;
 const g=grain.getContext('2d'),pixels=g.createImageData(size,size);
 let seed=28629;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
 const octaves=[4,16,64,128].map(n=>({n,d:Float32Array.from({length:n*n},()=>rand()-.5)}));
 const field=({n,d},x,y)=>{
  x=x*n/size;y=y*n/size;
  const ix=x|0,iy=y|0,X=(ix+1)%n,Y=((iy+1)%n)*n,u=x-ix,v=y-iy;
  return ((1-u)*d[ix+iy*n]+u*d[X+iy*n])*(1-v)+((1-u)*d[ix+Y]+u*d[X+Y])*v
 };
 for(let y=0,i=0;y<size;y++)for(let x=0;x<size;x++,i+=4){
   const m=128+14*(rand()-.5)+23*field(octaves[0],x,y)+13*field(octaves[1],x,y)+9*field(octaves[2],x,y)+8*field(octaves[3],x,y);
   pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=m;pixels.data[i+3]=255
 }
 g.putImageData(pixels,0,0);
 for(let i=0;i<5200;i++){
   g.fillStyle=rand()>.49?'#191c2140':'#fcf7ed59';
   g.fillRect(size*rand(),size*rand(),.45+rand()*1.52,.46+rand()*1.24)
 }
 return grain
}
// Apply the aggregate after painting so worn paint, tread and slab joints
// filter together at distance. No coplanar decals or per-frame noise.
function aggregate(c,w,d,scale,amount){
 c.save();c.globalCompositeOperation='overlay';c.globalAlpha=amount;
 c.scale(scale,scale);c.fillStyle=c.createPattern(epoxyGrain(),'repeat');
 c.fillRect(0,0,w/scale,d/scale);c.restore()
}
function finishSlab(c,W,D,night,Z){
 const stroke=(color,size,x,z,X,Z)=>{
   c.strokeStyle=color;c.lineWidth=size;c.beginPath();c.moveTo(x,z);c.lineTo(X,Z);c.stroke()
 };
 const stain=(x,z,w,d,lit)=>{
   c.save();c.translate(x,z);c.scale(w,d);
   const g=c.createRadialGradient(0,0,0,0,0,1);
   g.addColorStop(0,lit);g.addColorStop(1,'#00000000');
   c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
 };
 const inset=.026;
 // Saw cuts cross painted bays, with a small bright lip at the leading edge.
 for(let x=-W/2+pitch*.75;x<W/2;x+=pitch){
   stroke('#f2f6fa38',.012,x+inset,-D/2,x+inset,D/2);
   stroke('#0d1c2c54',.016,x,-D/2,x,D/2)
 }
 for(let z=-D/2+pitch;z<D/2-.15;z+=pitch){
   stroke('#f2f6fa38',.012,-W/2,z+inset,W/2,z+inset);
   stroke('#0d1c2c54',.016,-W/2,z,W/2,z)
 }
 // The bend from receiving onto the central aisle shows the heaviest traffic.
 c.save();c.lineCap='round';
 for(const side of [-1,1]){
   for(let i=-1;i<=1;i++){
     const x=raw+side*.497+.064*i;
     c.strokeStyle=i?'#1119240a':'#141b2610';c.lineWidth=i?.067:.146;
     c.beginPath();c.moveTo(-W/2,Z-side*.497-.064*i);
     c.arcTo(x,Z-side*.497-.064*i,x,D/2-.4,1.39+side*.497+.064*i);
     c.lineTo(x,D/2-.56);c.stroke()
   }
 }
 c.restore();
 const n=Math.max(2,Math.round(D/(pitch*.74))),count=Math.round(W/pitch);
 for(let i=0;i<n;i++){
   const z=D*((i+.5)/n-.5);
   for(let j=0;j<count;j++){
     const x=W*((j+.5)/count-.5);
     stain(x,z,4.71,3.119,night?'#fbf5df14':'#ffffff32');
     stain(x,z,2.268,.434,night?'#e8f4ff09':'#ffffff16')
   }
 }
 for(const s of [-1,1]){
   const x=s*W*.5;
   const edge=c.createLinearGradient(x,0,x-s*.782,0);
   edge.addColorStop(0,'#0a182b59');edge.addColorStop(1,'#0a182b00');c.fillStyle=edge;
   c.fillRect(x,D*-.5+8.48,-s*.79,D-8.48)
 }
 const shadow=c.createLinearGradient(0,-D/2,0,-D/2+1.071);
 shadow.addColorStop(0,'#0e203866');shadow.addColorStop(1,'#0e203800');c.fillStyle=shadow;c.fillRect(-W/2,-D/2,W,1.085);
 c.save();c.translate(-W/2,-D/2);aggregate(c,W,D,.009,.69);c.restore()
}
export const bayMark=m=>roundStock(m)?-5.398:-3.353;
export function slab(p,layers,chosen,hover){
 const W=p.width*ft,D=p.depth*ft;
 const canvas=document.createElement('canvas'),density=Math.min(92,4096/D,4096/W);
 canvas.width=Math.floor(W*density);canvas.height=Math.floor(D*density);
 const c=canvas.getContext('2d');c.scale(canvas.width/W,canvas.height/D);c.translate(W/2,D/2);
 const night=document.documentElement.dataset.theme==='dark';
 const palette={"#dce1e4":"#414f5b","#bfcbd1":"#53636e","#f7fafa":"#758694","#b0cdff":"#37587b","#c6dcfa":"#4e697f","#e9edef":"#52626c","#bbc8d0":"#819099","#40566a":"#dde9ed","#f7e9c6":"#62523d","#ee9a0a":"#ffb52b","#dd8b00":"#ffbd45","#0f9c85":"#55d9ba","#23aa90":"#43d9b7","#7142ba":"#d7b5ff","#247769":"#83efd3","#455969":"#d6e7f2","#aa6200":"#ffc253","#1857cc":"#83c6ff","#636d7a":"#bdcfdb","#9dabb7":"#94b0c4","#728497":"#c8dae7","#fff7f4":"#593f40","#b0412a":"#ffb29b","#afbcc5":"#333f49","#b3c6cb":"#26444b","#cfdef0":"#436280","#c8d3de":"#334655","#f1e0c8":"#664733","#be821c":"#f2b24b","#cae6dd":"#225b54","#0e7964":"#90e5cd","#5b5443":"#f2cb7c","#296762":"#64dcc4","#546879":"#cbd9e2","#c7bbda":"#483c5d","#7244bd":"#b18ce0","#7042b6":"#d5b7ff","#9dabb4":"#394755","#263e53":"#e1eaef","#8b99a4":"#a9bfd0","#697c8a":"#bdcfda","#eef3f4":"#748393","#09af92":"#32d2af"};
 const tint=t=>night?(palette[t.slice(0,7)]?palette[t.slice(0,7)]+t.slice(7):t):t;
 const rect=(x,z,w,d,t)=>{c.fillStyle=tint(t);c.fillRect(x-w/2,z-d/2,w,d)};
 const line=(x,y,X,Y,color,width=.043,dash=[])=>{c.lineWidth=width;c.strokeStyle=tint(color);c.setLineDash(dash);c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();c.setLineDash([])};
 const border=(x,y,w,h,color,width=.04,dash=[])=>{c.strokeStyle=tint(color);c.lineWidth=width;c.setLineDash(dash);c.strokeRect(x-w/2,y-h/2,w,h);c.setLineDash([])};
 function text(s,x,z,size,col,angle=0,max=24){
   c.save();c.translate(x,z);c.rotate(angle);c.font='bold '+size+'px "Segoe UI",sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle=tint(col);c.fillText(s,0,0,max);c.restore()
 }
 function chevron(x,z,r,color,size=.33){
   c.save();c.translate(x,z);c.rotate(r);c.scale(size,size);c.fillStyle=tint(color);c.beginPath();c.moveTo(-.72,-1);c.lineTo(.02,-1);c.lineTo(.89,0);c.lineTo(.02,1);c.lineTo(-.72,1);c.lineTo(.12,0);c.closePath();c.fill();c.restore()
 }
 const Z=packZ(p),benches=packingCount(p),carts=p.shop.transport==='cart';
 const lane=carts?cartAisleX(p):out;
 const paint=night?'#f2b934ed':'#e9aa16fa';
 // Keep the everyday floor legible without turning every square metre
 // into a diagram. Yellow return lines stop short of the forklift doors.
 const safety=(x,z,X,Z)=>line(x,z,X,Z,paint,.074);
 const corners=(x,z,w,d,length=.38)=>{
   for(const s of [-1,1])for(const t of [-1,1]){
     const X=x+s*w/2,Z=z+t*d/2;
     safety(X,Z,X-length*s,Z);
     safety(X,Z,X,Z-length*t)
   }
 };
 rect(0,0,W,D,night?'#737c7f':'#cdd0ce');
 if(!layers.flow){
   const west=raw-1.11,east=raw+1.11,gate=Z+3.686,end=D/2-.32;
   safety(-W/2,Z-1.11,east,Z-1.11);
   safety(east,Z-1.11,east,end);
   safety(-W/2,Z+1.11,west,Z+1.11);
   safety(west,Z+1.11,west,gate-1.14);
   for(const s of [-1,1])safety(-W/2,gate+s*1.14,west,gate+s*1.14);
   safety(west,gate+1.14,west,end);
   safety(west,end,east,end);
   if(!carts){
     // The roller line has a continuous pedestrian side and open infeed.
     safety(out+.68,Z+4.857,out+.68,end);
     safety(out-.68,Z+4.857,out-.68,end)
   }
   for(const {offset} of drums.bays)corners(drums.x,Z+offset,drums.length+.18,drums.width+.11,.26);
   const north=-D/2;
   corners(4.697,north+1.34,1.83,1.204,.33);
   const saw=sawBay(p);
   if(saw>=0){
     const layout=sawLayout(p);
     corners(rackX(p)+(saw?.3:.55),layout.rackZ+(saw?1.14:.55),saw?2.42:2.92,saw?6.12:4.64,.46)
   }
 }
 for(let i=0;i<p.bays.length;i++){
   const m=p.bays[i],s=installed(m),z=center(p,i),selected=m.id===chosen;
   const c=selected?'#1b64ff':m.id===hover?'#84b7ff':s.color;
   const mark=bayMark(m);
   if(layers.flow||selected||hover===m.id){
     rect(-.64,z,12.52,5.778,selected?'#1b64ff35':m.id===hover?'#84b7ff29':'#e9edef');
     border(-.64,z,12.52,5.778,selected||hover===m.id?c:'#bbc8d0',selected?.117:.042);
     rect(-6.763,z,.167,5.717,c);
     rect(mark,z+2.084,2.282,.675,c);text(tag(m),mark,z+2.084,.486,'#fff',0,2.011);
     text(s.label.toUpperCase(),mark,z+2.661,.246,'#40566a')
   }else{
     corners(-.64,z,12.27,5.57,.53);
     if(!layers.filming)text(tag(m),mark,z+2.084,.334,night?'#f5f2e2e0':'#3c464acf',0,1.54)
   }
   const edge=z+s.d/2+.742;
   if(!layers.access&&!m.auto){
     rect(mx,edge,s.w*.978,.837,'#292f33d6');
     border(mx,edge,s.w*.978-.094,.746,'#a6b2b644',.02);
     for(let x=mx-.43*s.w;x<mx+.431*s.w;x+=.082)line(x,edge-.322,x,edge+.322,'#a1b0b52e',.022)
   }
   if(layers.flow){
    rect(-5.79,z,4.551,1.227,'#f7e9c6');
    for(let i=0;i<2;i++)line(raw,z+.654*(i?1:-1),-3.503,z+.654*(i?1:-1),'#ee9a0a',.07,[.38,.19]);
    for(let x=raw+.844;x<-3.73;x+=1.148)chevron(x,z,0,'#dd8b00',.31);
    const mark=m.outside?'#7142ba':'#247769';
    if(carts){
      const x=cartPickupX(m,p),y=z+cartBayZ(m);
      // Mark the parking footprint, leaving the cross-aisle open.
      border(x,y,1.176,.749,mark,.05,[.19,.063]);
      text('CART  '+tag(m),x,y,.163,mark,0,1.052);
      for(let r=x+.968;r<lane-.61;r+=1.04)chevron(r,y,0,mark,.197);
      if(!layers.access)text(m.outside?'OUTSIDE PROCESSING':'CUSTOMER SHIPPING',3.837,z+1.058,.227,mark)
    }else{
      for(let x=1.26;x<out-.31;x+=1.45)chevron(x,z+.982,0,'#0f9c85',.243);
      line(.64,z+1.386,out-.74,z+1.386,'#23aa90',.056);
      text(m.outside?'OUTSIDE PROCESSING':'CUSTOMER SHIPPING',3.294,z+1.638,.288,mark);
      if(!layers.access)text(m.route.map(k=>steps[k].abbr).join('  ›  ')||'DIRECT',3.294,z+1.991,.221,'#455969',6.283185,5.943)
    }
   }
   if(layers.access){
    const space=(x,z,w,d,color,title)=>{
      rect(x,z,w,d,color+'2f');border(x,z,w,d,color,.053,[.185,.082]);
      text(title,x,z,.233,color,0,w-.1)
    };
    space(mx,z+s.d/2+.793,s.w+.19,1.2,'#aa6200','OPERATOR  1.2 m');
    space(mx-s.w*.214,z-s.d/2-.524,s.w*.509,1,'#1857cc','SERVICE  1 m');
    if(m.route.length)space(3.409,z-1.923,m.route.length*1.22,.691,'#1857cc','SERVICE');
    border(mx+.395,z-2.448,1.27,.946,'#636d7a',.05,[.145,.123])
   }
 }
 const slots=layers.filming?0:report(p).slots;
 for(let i=p.bays.length;i<slots;i++){
   const z=center(p,i);
   border(-.64,z,12.44,5.681,'#9dabb7',.055,[.419,.252]);
   text('OPEN BAY  '+String(i+1).padStart(2,'0'),-.55,z-.807,.617,'#728497');
   rect(-.55,z+.57,5.187,1.299,'#fff7f4');border(-.55,z+.57,5.187,1.299,'#e1927f',.052);
   text('−   REMOVE BAY',-.55,z+.574,.487,'#b0412a')
 }
 if(layers.flow){
   rect(raw,0,2.283,D-.331,'#afbcc5');
   if(!carts)rect(out,0,1.992,D-.336,'#b3c6cb');
   else rect(lane,(Z+4.82+D/2-.24)/2,1.012,D/2-Z-5.06,'#b3c6cb');
   rect((raw-W/2)/2,Z,W/2+raw,2.282,'#afbcc5');rect((out+W/2)/2,Z,W/2-out,1.992,'#b3c6cb');
   const j=sawBay(p),orders=sawOrders(p);
   for(let i=0;i<p.bays.length;i++){
     const m=p.bays[i],z=rackZ(p,i),x=rackX(p),saw=i===j,bar=roundStock(m),sqr=sawing(p,m);
     if(m===orders[1])continue;
     const d=saw?j?6.12:4.64:bar||sqr?4.27:2.735,w=saw?j?2.42:2.92:1.85;
     const mid=saw?sawLayout(p).rackZ+(j?1.14:.55):z;
     const color=saw?'#1759b4':bar?'#38516a':sqr?'#396e90':'#a96725';
     const l=x+w/2-(saw?.91:.71);
     rect(l,mid,w,d,saw?'#cfdef0':bar||sqr?'#c8d3de':'#f1e0c8');
     border(l,mid,w,d,color,.046);
     const name=saw?'CNC SAW':bar?'ROUND BAR':sqr?'FLAT BAR':'BLANKS';
     const labelX=x+w-.346;
     if(labelX<raw-1.26){
       rect(labelX,mid,.541,d,color);text(name,labelX,mid,.293,'white',-Math.PI/2,d-.12)
     }
     const pickup=saw?sawStation(p,m).z:z;
     if(!sqr||i===j)for(let ax=x+w+.481;ax<raw-1.32;ax+=.871)chevron(ax,pickup,0,'#be821c',.26);
   }
   const a='#f6ae1c',b='#09af92';
   for(const t of [-1,1]){
     line(raw+t*1.11,-D/2+.14,raw+t*1.11,D/2-.19,a,.108);
     if(carts)line(lane+t*.512,Z+4.82,lane+t*.512,D/2-.24,b,.056,[.38,.26]);
     else line(out+t*.962,-D/2+.14,out+t*.962,D/2-.19,b,.107);
     line(-W/2,Z+t*1.11,raw-1.085,Z+t*1.11,a,.108);
     line(out+.952,Z+t*.958,W/2,Z+t*.958,b,.107)
   }
   for(let z=Z+1.696;z<D/2-.4;z+=1.58){
     chevron(raw,z,Math.PI*.5,a,.465);
     if(!carts)chevron(out-.704,z,-Math.PI*.5,b,.223);
     else if(z>Z+4.84){
       chevron(lane-.178,z,-Math.PI*.5,b,.148);
       chevron(lane+.178,z,Math.PI*.5,b,.148)
     }
   }
   for(let x=-W/2+.736;x<raw-1.37;x+=1.377)chevron(x,Z,0,a,.401);
   for(let x=out+1;x<W/2-.27;x+=1.601)chevron(x,Z,0,b,.333);
   const twoRows=benches&&packingSpot(p,benches-1).yaw!==0;
   text('SHIPPING',out+2.112,Z-(twoRows?2.51:1.972),twoRows?.321:.59,'#296762');
   // In cart mode the open cart lane doubles as a crossing. The sampling
   // benches move east, into the previous pedestrian strip.
   const walk=out+1.676,begin=Z+4.857,finish=D/2-.499;
   if(!carts&&finish>begin+.35){
     rect(walk,(begin+finish)/2,.981,finish-begin,night?'#34585b':'#b1d6cb');
     for(const sign of [-1,1])line(walk+sign*.49,begin,walk+sign*.49,finish,'#eff8ec',.044);
     for(let z=begin+.297;z<finish-.468;z+=pitch){
       rect(walk,z,.23,.063,'#eff8ec');
       line(walk,z+.067,walk,z+.211,'#eff8ec',.118);
       for(const dir of [-1,1]){
         line(walk,z+.203,walk+dir*.114,z+.373,'#eff8ec',.068);
         line(walk+dir*.087,z,walk+dir*.148,z+.167,'#eff8ec',.054)
       }
       c.beginPath();c.fillStyle='#eff8ec';c.arc(walk,z-.135,.082,0,Math.PI*2);c.fill()
     }
   }
   rect((out+W/2)/2,Z+vendor,W/2-out,1.683,'#c7bbda');
   for(const t of [-1,1])line(out+.583,Z+vendor+t*.8,W/2,Z+vendor+t*.8,'#7244bd',.115);
   if(outsourceActive(p)){
     const {x,z}=packingSpot(p,-1);
     rect(x,z-.387,1.818,1.732,'#c7bbda');
     border(x,z-.387,1.818,1.732,'#7244bd',.045);
     text('OUTSOURCE',x,z-1.111,.217,'#7042b6',0,1.59)
   }else text('OUTSOURCE',out+2.213,Z+(benches?2.51:2.265),benches?.289:.481,'#7042b6');
   for(const {x,z,w,d} of packingBelts(p))rect(x,z,w+.1,d+.1,'#cae6dd');
   for(let i=0;i<benches;i++){
     const {x,z,yaw}=packingSpot(p,i);
     c.save();c.translate(x,z);c.rotate(-yaw);
     rect(0,.416,1.805,1.764,'#cae6dd');
     border(0,.416,1.805,1.764,'#0a8a7b',.043);
     text('PACK  '+String(i+1).padStart(2,'0'),0,1.135,.216,'#0e7964',yaw===Math.PI?Math.PI:0,1.496);
     c.restore()
   }
   if(layers.chips){
     const gate=Z+3.686;
     rect((-W/2+raw)/2,gate,W/2+raw,2.385,'#9dabb4');
     for(const s of [-1,1])line(-W/2,gate+1.161*s,raw-.221,gate+1.161*s,'#feedd3',.096);
     for(let x=-W/2+.612;x<home-1.86;x+=1.133)chevron(x,gate,Math.PI,'#ffad2a',.306);
     if(W/2+home>3.72)text('CHIP RETURN',(-W/2+home-1.5)/2,gate-.735,.287,'#263e53',0,W/2+home-1.84);
     for(let i=0;i<p.bays.length;i++){
       const row=center(p,i)-2.41;
       for(const s of [-1,1])line(raw+1.22,row+.57*s,-1.74,row+.57*s,'#8b99a4',.044,[.264,.18]);
       for(let x=-6.13;x<-2.19;x+=1.389)chevron(x,row,Math.PI,'#697c8a',.189)
     }
   }
 }
 if(layers.flow||layers.access){
   // Keep lettering clear of the cabinets, coolant approaches and door.
   const cabinets=cribSpots(p),last=cabinets.at(-1),end=last.x+last.w/2;
   const counter=receivingCounter(p),north=-D/2;
   const w=end-cribBay.left,mid=cribBay.left+w/2;
   if(layers.flow){
     rect(mid,north+.912,w+.094,1.184,'#f7e9c6');
     border(mid,north+.912,w+.094,1.184,'#ee9a0a',.041);
     rect(counter.x,counter.z,counter.w+.19,counter.d+.133,'#f7e9c6');
     border(counter.x,counter.z,counter.w+.19,counter.d+.133,'#ee9a0a',.046);
     text('RECEIVING',(raw-1.14-W/2)/2,Z-.746,.49,'#5b5443',0,W/2+raw-1.713);
     text('UTILITIES',airX,Z+.72,.485,'#546879');text('COOLANT',drums.x,Z+1.713,.452,'#546879');
     text('POWER',4.697,north+1.74,.402,'#546879');
   }
   if(layers.access){
     border(mid,north+1.885,w,1.2,'#aa6200',.035,[.166,.086]);
     text('CRIB ACCESS',mid,north+1.601,.184,'#aa6200',0,w-.08);
     border(4.697,north+1.34,1.83,1.204,'#336ac2',.038,[.126,.054]);
   }
   // Independent straight-in pallet approaches from the receiving aisle.
   const face=drums.x-drums.length/2,entry=raw+1.18;
   for(const {key,offset} of drums.bays){
     const z=Z+offset,mid=(entry+face)/2,color=key==='oil'?'#aa6200':'#0e7964';
     if(layers.flow){
       rect(drums.x,z,drums.length+.114,drums.width+.068,color+'36');
       border(drums.x,z,drums.length+.114,drums.width+.068,color,.047);
       for(const d of [-1,1])line(entry,z+d*.655,face-.056,z+d*.655,color,.047,[.23,.124]);
       chevron(face-.365,z,0,color,.249);
       text(key==='oil'?'OIL':'MIX',mid-.196,z,.328,color);
     }
     if(layers.access)text('KEEP CLEAR',mid-.183,z+.372,.183,'#546879',0,1.35)
   }
 }
 // FL-01 always returns here, including on an empty career floor.
 // Leave the exit open and mark the full length through the fork tips.
 const park=doorZ(p),tail=home-1.49,tip=home+forkLength+.19;
 rect((tail+tip)/2,park,tip-tail,1.82,'#25394533');
 for(const side of [-1,1]){
   const z=park+side*.91;
   safety(tail,z,tip,z);safety(tip,z,tip,z-side*.275)
 }
 safety(tail,park-.91,tail,park+.91);
 rect(home+.21,park+.898,2.12,.372,'#233540');
 text('P   /   FL-01',home+.21,park+.898,.269,'#ffcf54',0,1.94);
 finishSlab(c,W,D,night,Z);
 const texture=new T.CanvasTexture(canvas);texture.anisotropy=4;texture.colorSpace=T.SRGBColorSpace;
 const floor=new T.Mesh(new T.PlaneGeometry(W,D),new T.MeshStandardMaterial({map:texture,color:night?0xf3f6f8:0xbdc3c6,roughness:.47,metalness:.018}));
 floor.userData.own=true;floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;return floor
}
// Match the concrete reveal with the foundation so no slivers overlap.
const lip=.0815;
// One U-shaped deck, including the forklift crossover and both aprons.
function apron(b,p){
 const {west,east,north,south}=apronBounds(p),W=east-west,D=south-north;
 const side=p.width*ft/2,back=-p.depth*ft/2,door=doorZ(p);
 const canvas=document.createElement('canvas'),density=Math.min(28,2048/W);
 canvas.width=Math.ceil(W*density);canvas.height=Math.ceil(D*density);
 const c=canvas.getContext('2d');
 c.scale(canvas.width/W,canvas.height/D);c.translate(-west,-north);
 const stripe=(x,z,w,d,color)=>{c.fillStyle=color;c.fillRect(x-w/2,z-d/2,w,d)};
 const mid=(north+south)/2,white='#eeeae0cb',yellow='#f0bc4ad9';
 stripe(0,mid,W,D,'#909596');
 // Float lines and weather-darkened expansion joints on the truck pads.
 for(let x=west+pitch;x<east;x+=pitch){
   stripe(x,mid,.037,D,'#282e324d');
   stripe(x+.046,mid,.024,D,'#f4f3e54a')
 }
 for(let z=north+pitch;z<south;z+=pitch){
   stripe(0,z,W,.037,'#282e324d');
   stripe(0,z+.046,W,.024,'#f4f3e54a')
 }
 const cross=door-10,from=-side-13.86,to=side+6.8,turnEnd=door+17;
 for(const s of [-1,1]){
   const turn=cross+s*1.81;
   stripe((from+to)/2,turn,to-from-3.54*s+.086,.093,yellow);
   for(const x of [from+s*1.77,to-s*1.77])stripe(x,(turn+turnEnd)/2,.086,turnEnd-turn,yellow);
   stripe((from+to)/2,cross+.52*s,to-from,.19,'#302e2b16');
   stripe(-side-2.76,door+s*1.14,5.52,.083,yellow);
   stripe(-side-2.76,door-3.686+s*1.11,5.52,.083,yellow)
 }
 for(const x of [from,to]){
   for(const s of [-1,1])stripe(x+s*.51,door+3.55,.187,26.95,'#29282313')
 }
 // Each trailer lane is aligned to its actual flatbed. Leave the extra
 // depth outboard of shipping for perpendicular staff parking.
 const parking=side+16.46,stall=2.78;
 stripe(parking,mid,5.94,D,'#686e72');
 for(let i=-6;i<=6;i++){
   stripe(parking,mid+i*stall,5.79,.091,white);
   if(i<6)b.box(parking+1.976,.052,mid+(i+.5)*stall,.18,.145,1.63,0xb1ada1)
 }
 const tread=c.createLinearGradient(0,north,0,south);
 for(const [at,color] of [[0,'#181c2000'],[.17,'#181c2038'],[.79,'#181c2038'],[1,'#181c2000']])tread.addColorStop(at,color);
 for(const x of [-side+truckX,side+shippingX]){
   stripe(x,mid,truckLane,D,'#525a5f');
   for(const s of [-1,1]){
     stripe(x+s*1.77,mid,.098,D,white);
     stripe(x+s*.96,mid,.46,D,tread)
   }
 }
 c.translate(west,north);aggregate(c,W,D,.031,.57);
 const map=new T.CanvasTexture(canvas);map.anisotropy=4;map.colorSpace=T.SRGBColorSpace;
 // Extrude downwards so the visible edges and drivable top share an
 // edge. Sample a single unused texel for all the vertical fascia.
 const outline=new T.Shape();
 outline.moveTo(west,-north);
 for(const [x,z] of [[east,north],[east,south],[side+lip,south],[side+lip,back-lip],[-side-lip,back-lip],[-side-lip,south],[west,south]])outline.lineTo(x,-z);
 outline.closePath();
 const geometry=new T.ExtrudeGeometry(outline,{depth:.35,bevelEnabled:false});
 const {position,normal,uv}=geometry.attributes;
 for(let i=0;i<uv.count;i++){
   if(normal.getZ(i)>.9)uv.setXY(i,(position.getX(i)-west)/W,(south+position.getY(i))/D);
   else uv.setXY(i,.5,.5)
 }
 const deck=new T.Mesh(geometry,new T.MeshStandardMaterial({map,roughness:.88}));
 deck.name='Loading aprons';deck.userData.own=true;deck.rotation.x=-Math.PI/2;
 deck.position.y=-.365;deck.receiveShadow=true;b.root.add(deck)
}
function airPlant(b,p,over){
 const tube=0x8fa2a9,black=0x172634,paint=0x247e9a,brass=0xbf8a46;
 const status=over?0xff6732:0x42e6b7;
 b.at(airX,-p.depth*ft/2+airZ);b.shadow(0,0,6,3.143);
 // Cabinet on a skid, with a service hatch, hinged grille and two fork pockets.
 b.soft(-.381,1.092,0,2.319,1.751,1.476,nav);
 b.soft(-.945,1.09,0,1.13,1.696,1.507,blue);
 b.box(-.361,.154,0,2.429,.266,1.552,ink);
 for(const x of [-1.036,.308]){
   b.box(x,.146,.787,.356,.118,.032,black);
   b.box(x,.079,.79,.359,.026,.036,steel)
 }
 b.box(-.903,.913,.756,.932,1.091,.024,ink);
 b.box(-.903,.913,.772,.887,1.052,.023,0x2364ad);
 b.box(-.579,.823,.807,.049,.302,.052,black);
 for(const y of [.549,1.346])b.tube(-1.366,y,.788,.039,.131,alu);
 b.box(.184,1.006,.747,.978,1.194,.042,black);
 for(let i=0;i<15;i++)b.box(.184,.478+i*.076,.778,.906,.025,.063,steel,.328);
 for(const x of [-.293,.658])for(const y of [.451,1.563])b.tube(x,y,.778,.031,.027,alu,'z');
 b.box(-.932,1.234,.802,.632,.383,.055,black);
 b.box(-.978,1.254,.841,.422,.223,.034,0x123d48);
 for(let j=0;j<3;j++)b.glow(-1.137+.036*j,1.307-j*.058,.866,.083+.085*j,.023,.014,status);
 for(let j=0;j<4;j++)b.tube(-1.129+j*.104,1.099,.835,.034,.02,j===0?status:tube,'z');
 b.tube(-.694,1.186,.839,.085,.024,0xffbb25,'z');
 b.tube(-.694,1.186,.864,.059,.037,0xde382f,'z');
 b.sign('AIR   '+p.hp+' HP',-.375,1.776,.783,1.972,.27,'white','#122a40');
 // A recessed heat exchanger and intake screen.
 b.box(-.411,1.967,-.091,1.756,.051,.965,black);
 for(let k=0;k<18;k++)b.box(-1.212+k*.094,2.003,-.09,.034,.026,.91,steel);
 for(const z of [-.368,.16])b.box(-.41,2.02,z,1.744,.026,.033,tube);
 // Vertical receiver, support lugs, analog dial and inspection plate.
 b.tube(1.565,1.131,0,.965,1.624,paint);
 for(const i of [.319,1.943])b.part('ball',1.565,i,0,.965,.434,.965,paint);
 for(const i of [.32,1.941])b.tube(1.565,i,0,.978,.031,tube);
 for(const x of [1.295,1.83])for(const z of [-.263,.263]){
   b.box(x,.203,z,.094,.378,.132,steel);
   b.box(x,.042,z,.185,.057,.232,black)
 }
 b.tube(1.565,1.56,.506,.26,.134,ink,'z');
 b.tube(1.565,1.56,.567,.235,.03,tube,'z');
 b.tube(1.565,1.56,.582,.212,.023,w,'z');
 for(let i=0;i<11;i++){
   const a=(i-5)*.443;
   b.box(1.565+.087*Math.sin(a),1.56+.087*Math.cos(a),.598,.009,.024,.008,i<9?black:0xd13235,0,0,-a)
 }
 b.box(1.585,1.589,.605,.012,.076,.01,0xd13235,0,0,-.614);
 b.tube(1.565,1.56,.607,.025,.014,ink,'z');
 b.box(1.565,1.093,.482,.256,.184,.014,alu);
 for(let j=0;j<5;j++)b.box(1.542,1.152-.029*j,.491,j===0?.181:.126,.011,.009,black);
 b.tube(1.565,2.215,0,.115,.251,tube);
 for(const y of [2.188,2.289])b.tube(1.565,y,0,.164,.049,brass);
 b.tube(.934,1.363,0,.087,.462,tube,'x');
 for(const x of [.824,1.067])b.tube(x,1.363,0,.126,.082,brass,'x');
 b.tube(.959,1.439,0,.051,.143,tube);
 b.box(.96,1.527,0,.058,.042,.202,0xd03630)
}
// The overflow desks feed a narrow roller spur. The elbow uses a ball
// transfer plate so cartons can change direction without rotating.
function packingReturn(b,p){
 const runs=packingBelts(p);
 if(!runs.length)return;
 for(const {x,z,w,d} of runs){
   const part=new Parts(),length=Math.max(w,d);
   belt(part,-length/2,length/2,0);
   const run=part.done();
   run.scale.z=Math.min(w,d)/.894;
   run.position.set(x,0,z);
   if(w<d)run.rotation.y=Math.PI/2;
   b.root.add(run)
 }
 const x=runs[1].x,z=runs[0].z;
 b.box(x,.905,z,.682,.018,.682,steel);
 for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
   b.part('ball',x+i*.139,.91,z+j*.139,.065,.037,.065,alu)
 }
}
export function factory(p,over){
 const W=p.width*ft,D=p.depth*ft,Z=packZ(p);
 const b=new Parts();
 apron(b,p);
 b.box(0,-.314,0,W+2*lip,.584,D+2*lip,steel);
 b.box(0,-.41,0,W+.193,.163,D+.193,nav);
 shell(b,W,D);
 for(const side of [-1,1])doorway(b,side*W/2,Z+(side<0?.16:0),side<0);
 airPlant(b,p,over);doorway(b,W/2,Z+vendor,false,true);
 b.at(0,0);
 if(p.shop.transport!=='cart'){
   const end=p.bays.length?center(p,p.bays.length-1)+.466:Z+3.993;
   const beltParts=new Parts();belt(beltParts,0,end-Z,0);const vertical=beltParts.done();
   vertical.position.set(out,0,Z);vertical.rotation.y=-Math.PI/2;b.root.add(vertical)
 }
 for(const [left,right,z] of deliveryRuns(p)){
   belt(b,left,right,z);
   if(z===Z+vendor)b.box((left+right)/2,.712,Z+3.99,right-left,.163,.048,0x774ac4)
 }
 packingReturn(b,p);
 return b.done()
}
export {lines} from './utilities.js';
