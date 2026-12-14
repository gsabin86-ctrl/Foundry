import {roundStock,sawing,sawBay,rackZ,rackX} from './drive.mjs';
import {capacity,steps} from './ops.mjs';
import * as T from 'three';
import {catalog,tag,ft,raw,out,pitch,mx,center,report} from './shop.mjs';
import {Parts,belt,crate} from './models.js';

const ink=0x20364b,nav=0x334e69,steel=0x778d9e,alu=0xc1d0d7,w=0xf6f9fc,blue=0x226bdd,gold=0xffb524,orange=0xf79324,mint=0x11c5a5;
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
 const Z=-D/2+3.048;
 rect(0,0,W,D,'#dce1e4');
 for(let x=-W/2;x<W/2;x+=1.524)line(x,-D/2,x,D/2,'#bfcbd1',.013);
 for(let z=-D/2;z<D/2;z+=1.524)line(-W/2,z,W/2,z,'#bfcbd1',.013);
 border(0,0,W-.43,D-.43,'#f7fafa',.138);
 for(let i=0;i<p.bays.length;i++){
   const m=p.bays[i],s=catalog[m.kind],z=center(p,i),selected=m.id===chosen;
   const c=selected?'#1b64ff':m.id===hover?'#84b7ff':s.color;
   rect(-.64,z,12.52,5.778,selected?'#b0cdff':m.id===hover?'#c6dcfa':'#e9edef');
   border(-.64,z,12.52,5.778,selected||hover===m.id?c:'#bbc8d0',selected?.117:.042);
   rect(-6.763,z,.167,5.717,c);
   rect(-5.4,z+1.861,2.312,1.127,c);text(tag(m),-5.4,z+1.867,.547,'#fff',0,2.1);
   text(s.family.toUpperCase(),-5.4,z+2.647,.276,'#40566a');
   if(layers.flow){
    rect(-5.79,z,4.551,1.227,'#f7e9c6');
    for(let i=0;i<2;i++)line(raw,z+.654*(i?1:-1),-3.503,z+.654*(i?1:-1),'#ee9a0a',.07,[.38,.19]);
    for(let x=raw+.844;x<-3.73;x+=1.148)chevron(x,z,0,'#dd8b00',.31);
    for(let x=1.26;x<out-.31;x+=1.45)chevron(x,z+.982,0,'#0f9c85',.243);
    line(.64,z+1.386,out-.74,z+1.386,'#23aa90',.056);
    text(m.outside?'OUTSIDE PROCESSING':'CUSTOMER SHIPPING',3.294,z+1.88,.359,m.outside?'#7142ba':'#247769');
    if(!layers.access)text(m.route.map(k=>steps[k].abbr).join('  ›  ')||'DIRECT',3.294,z+2.393,.277,'#455969',6.283185,5.943);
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
 for(let i=p.bays.length;i<report(p).slots;i++){
   const z=center(p,i);
   border(-.64,z,12.44,5.681,'#9dabb7',.055,[.419,.252]);
   text('OPEN BAY  '+String(i+1).padStart(2,'0'),-.55,z-.807,.617,'#728497');
   rect(-.55,z+.57,5.187,1.299,'#fff7f4');border(-.55,z+.57,5.187,1.299,'#e1927f',.052);
   text('−   REMOVE BAY',-.55,z+.574,.487,'#b0412a')
 }
 rect(raw,0,2.283,D-.331,'#afbcc5');rect(out,0,1.992,D-.336,'#b3c6cb');
 rect((raw-W/2)/2,Z,W/2+raw,2.282,'#afbcc5');rect((out+W/2)/2,Z,W/2-out,1.992,'#b3c6cb');
 if(layers.flow){
   const j=sawBay(p);
   for(let i=0;i<p.bays.length;i++){
     const m=p.bays[i],z=rackZ(p,i),x=rackX(p),saw=i===j,bar=roundStock(m),sqr=sawing(p,m);
     const d=saw?5.31:bar||sqr?4.27:2.735,w=saw?2.63:1.85;
     const color=saw?'#1759b4':bar?'#38516a':sqr?'#396e90':'#a96725';
     const l=x+w/2-.71;
     rect(l,z-(saw?.396:0),w,d,saw?'#cfdef0':bar||sqr?'#c8d3de':'#f1e0c8');
     border(l,z-(saw?.396:0),w,d,color,.046);
     const name=saw?'CNC SAW':bar?'ROUND BAR':sqr?'SQUARE STOCK':'BLANKS';
     const labelX=x+w-.346;
     if(labelX<raw-1.26){
       rect(labelX,z,.541,d,color);text(name,labelX,z,.293,'white',-Math.PI/2,d-.12)
     }
     const pickup=i===j?z+1.38:z;
     if(!sqr||i===j)for(let ax=x+w+.481;ax<raw-1.32;ax+=.871)chevron(ax,pickup,0,'#be821c',.26);
   }
   const px=out+2.38;
   rect(px+.434,Z+1.38,3.57,1.442,'#cae6dd');border(px+.434,Z+1.38,3.57,1.442,'#0a8a7b',.054);
   text('PACKING',px-.466,Z+1.799,.326,'#0e7964',0,1.609);
 }
 const a=layers.flow?'#f6ae1c':'#eef3f4',b=layers.flow?'#09af92':'#eef3f4';
 for(const t of [-1,1]){
   line(raw+t*1.11,-D/2+.14,raw+t*1.11,D/2-.19,a,.108);
   line(out+t*.962,-D/2+.14,out+t*.962,D/2-.19,b,.107);
   line(-W/2,Z+t*1.11,raw-1.085,Z+t*1.11,a,.108);
   line(out+.952,Z+t*.958,W/2,Z+t*.958,b,.107)
 }
 for(let z=Z+1.696;z<D/2-.4;z+=1.58){
   chevron(raw,z,Math.PI*.5,a,.465);chevron(out-.704,z,-Math.PI*.5,b,.223)
 }
 for(let x=-W/2+.736;x<raw-1.37;x+=1.377)chevron(x,Z,0,a,.401);
 for(let x=out+1;x<W/2-.27;x+=1.601)chevron(x,Z,0,b,.333);
 text('RECEIVING',raw,Z-1.72,.569,'#5b5443');text('SHIPPING',out+2.112,Z-1.972,.59,'#296762');
 text('UTILITIES',-3.151,Z+1.204,.532,'#546879');text('COOLANT',1.717,Z+1.187,.489,'#546879');
 text('POWER',4.678,Z+1.187,.476,'#546879');
 rect((out+W/2)/2,Z+3.55,W/2-out,1.683,'#c7bbda');
 for(const t of [-1,1])line(out+.583,Z+3.55+t*.8,W/2,Z+3.55+t*.8,'#7244bd',.115);
 text('OUTSOURCE',out+2.213,Z+2.265,.481,'#7042b6');
 if(layers.chips){
   const gate=Z+3.686;
   rect((-W/2+raw)/2,gate,W/2+raw,2.385,'#9dabb4');
   for(const s of [-1,1])line(-W/2,gate+1.161*s,raw-.221,gate+1.161*s,'#feedd3',.096);
   for(let x=-W/2+.612;x<raw-.841;x+=1.133)chevron(x,gate,Math.PI,'#ffad2a',.306);
   text('CHIP RETURN',(-W/2+raw)/2,gate-.735,.287,'#263e53',0,W/2+raw-.65);
   for(let i=0;i<p.bays.length;i++){
     const row=center(p,i)-2.41;
     for(const s of [-1,1])line(raw+1.22,row+.57*s,-1.74,row+.57*s,'#8b99a4',.044,[.264,.18]);
     for(let x=-6.13;x<-2.19;x+=1.389)chevron(x,row,Math.PI,'#697c8a',.189)
   }
 }
 const texture=new T.CanvasTexture(canvas);texture.anisotropy=8;texture.colorSpace=T.SRGBColorSpace;
 const floor=new T.Mesh(new T.PlaneGeometry(W,D),new T.MeshStandardMaterial({map:texture,roughness:.91}));
 floor.userData.own=true;floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;return floor
}
function dock(b,x,z,loading,vendor=false){
 const c=vendor?0x774ac4:loading?gold:mint;
 b.at(x,z);
 if(vendor){
  for(const side of [-1,1]){
   b.box(0,1.54,side*1.31,.261,3.06,.172,ink);b.box(0,.456,side*1.31,.276,.879,.206,c)
  }
  b.box(0,3.173,0,.38,.38,2.813,c);b.sign('OUTSOURCE',-.204,3.16,0,2.507,.341,'white','#7548b9',-Math.PI/2);return
 }
 b.box(0,3.723,0,.397,.549,4.021,ink);b.box(0,3.716,0,.443,.197,4.083,c);
 for(const s of [-1,1]){
  b.box(0,1.832,1.84*s,.317,3.688,.271,nav);
  for(let i=0;i<6;i++)b.box(0,.162+i*.268,1.84*s,.34,.138,.287,gold);
  b.tube(loading?.707:-.707,.499,s*1.526,.17,1,orange);
 }
}
function airPlant(b,p,over){
 b.at(-3.387,-p.depth*ft/2+2.737);b.shadow(0,0,6,3.143);
 b.soft(-.381,.997,0,2.319,1.945,1.476,nav);b.soft(-.946,1.031,0,1.132,1.856,1.507,blue);
 b.box(-.317,.159,0,2.484,.278,1.555,ink);
 for(let i=0;i<11;i++)b.box(.176,.518+i*.107,.748,.911,.041,.045,steel);
 b.box(-.888,1.252,.771,.666,.458,.055,ink);b.glow(-.888,1.272,.807,.484,.217,.044,over?0xff5530:0x3af4d2);
 b.sign('AIR   '+p.hp+' HP',-.412,1.771,.795,1.927,.276,'white','#122a40');
 b.tube(1.565,1.103,0,.968,1.876,0x249ab9);
 for(const i of [.209,2.017])b.part('ball',1.565,i,0,.962,.386,.962,0x249ab9);
 for(const i of [.309,1.97])b.tube(1.565,i,0,1,.083,alu);
 b.tube(1.565,1.57,.492,.238,.132,ink,'z');b.tube(1.565,1.57,.564,.196,.037,w,'z');b.box(1.575,1.602,.59,.016,.088,.018,0xe83c1b,0,0,-.75);
 b.tube(1.565,2.267,0,.129,.231,steel);
 b.tube(.987,1.364,0,.142,.516,alu,'x')
}
export function factory(p,over){
 const W=p.width*ft,D=p.depth*ft,Z=-D/2+pitch/2;
 const b=new Parts();
 b.box(0,-.314,0,W+.163,.584,D+.163,steel);
 b.box(0,-.41,0,W+.193,.163,D+.193,nav);
 b.box(0,1.994,-D/2, W,4,.193,0xd0dbe1);
 b.box(0,4.134,-D/2,W+.19,.281,.289,nav);
 b.box(0,2.968,-D/2+.098,W-.243,1.372,.073,0x83b1c5);
 for(const y of [2.273,2.984,3.667])b.box(0,y,-D/2+.145,W,.067,.063,w);
 for(let i=0;i<=Math.floor(W/1.51);i++){
   const x=-W/2+i*W/Math.floor(W/1.51);
   if(i%4===0){
    b.box(x,2.026,-D/2+.175,.231,4.212,.242,nav);
    b.box(x,.718,-D/2+.186,.29,1.424,.275,gold)
   }else b.box(x,2.914,-D/2+.148,.06,1.55,.072,w)
 }
 for(const side of [-1,1]){
  b.at(0,0);
  const inset=side<0?8.48:pitch+2.013;
  b.box(side*W/2,.298,inset/2,.186,.632,D-inset,nav);
  b.box(side*W/2,.643,inset/2,.217,.117,D-inset,alu);
  for(let z=-D/2+inset;z<D/2;z+=pitch)b.box(side*W/2,.55,z,.277,1.138,.252,steel);
  dock(b,side*W/2,Z,side<0)
 }
 airPlant(b,p,over);dock(b,W/2,Z+3.55,false,true);
 const end=p.bays.length?center(p,p.bays.length-1)+.466:Z+3.993;
 b.at(0,0);
 const beltParts=new Parts();belt(beltParts,0,end-Z,0);const vertical=beltParts.done();
 vertical.position.set(out,0,Z);vertical.rotation.y=-Math.PI/2;b.root.add(vertical);
 belt(b,out-.44,W/2,Z);belt(b,out+.43,W/2,Z+3.55);
 b.box((out+W/2)/2,.712,Z+3.99,W/2-out,.163,.048,0x774ac4);
 return b.done()
}
export function lines(p,over){
 const b=new Parts(),c=over?0xef5524:0x1e80ff,z=-p.depth*ft/2+2.737;
 const stop=p.bays.length?center(p,p.bays.length-1)-.332:z+.788;
 const run=(a,b1)=>b.beam(a,b1,.124,.124,c);
 run([-1.822,2.32,z],[-1.822,4.356,z]);run([-1.822,4.356,z],[-3.41,4.356,z]);run([-3.41,4.356,z],[-3.41,4.356,stop]);
 for(let i=0;i<p.bays.length;i++){
   const z=center(p,i)-.332;
   run([-3.41,4.356,z],[mx-.54,4.356,z]);run([mx-.54,4.356,z],[mx-.54,catalog[p.bays[i].kind].h,z]);
   b.tube(-3.41,4.356,z,.242,.192,0xc5e6ff);
 }
 return b.done()
}
