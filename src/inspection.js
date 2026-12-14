import {groundMetal} from './finish.js';
import * as T from 'three';
import {trace,cutterRadius,channelDepth} from './mill-path.mjs';
import {Parts} from './models.js';
import {metals} from './ops.mjs';
import {features,seat,land,top,ruby,park} from './probing.mjs';

const white=0xe6ebee,trim=0x39414c,black=0x141b24,rail=0xb7c3ce,gray=0x647587,blue=0x1f66af;
const tau=2*Math.PI;
function machinedPlate(b,color,payload){
 // Match the same channel, shoulder and centre island as the mill view.
 const depth=channelDepth*.001;
 function loop(path,offset){
   for(let i=0;i<=96;i++){
     const [x,y]=trace(i/96,offset);
     path[i?'lineTo':'moveTo'](x/1000,y/1000)
   }
   path.closePath();return path
 }
 const rim=new T.Shape();
 rim.moveTo(-.18,-.124);rim.lineTo(.18,-.124);rim.lineTo(.18,.124);rim.lineTo(-.18,.124);rim.closePath();
 rim.holes.push(loop(new T.Path(),cutterRadius));
 const island=loop(new T.Shape(),-cutterRadius);
 const finish={color,metalness:.79,roughness:.248};
 surface(payload,new T.BoxGeometry(.36,.08-depth,.248),{...finish,color:new T.Color(color).multiplyScalar(.83)},0,top-(depth+.08)/2);
 const cut=new T.ExtrudeGeometry([rim,island],{depth,bevelEnabled:false});
 surface(payload,cut,finish,0,top-depth).rotation.x=-Math.PI/2;
 // Dowel-located raised fixture leaves the side faces accessible.
 b.soft(0,.186,0,.45,.072,.429,0x4f606f);
 b.soft(0,.234,0,.374,.024,.281,0x25303a);
 b.box(0,.262,0,.312,.032,.226,rail);
 for(const a of [-1,1]){
   b.box(0,.225,.18*a,.286,.007,.007,black);
   for(const d of [-1,1]){
     b.tube(.186*a,.226,.178*d,.036,.009,rail);
     b.tube(.186*a,.232,.178*d,.024,.006,black);
     b.tube(.186*a,.236,.178*d,.014,.003,gray)
   }
 }
}
function surface(parent,geometry,options,x=0,y=0,z=0){
 const o=new T.Mesh(geometry,groundMetal(new T.MeshStandardMaterial(options)));
 o.position.set(x,y,z);o.userData.own=true;o.receiveShadow=true;
 parent.add(o);return o
}
function turned(b,profile,color){
 const points=profile.map(([x,y])=>new T.Vector2(x,y));
 const lathe=new T.LatheGeometry(points,64);
 // Facet only the circumferential breaks, leaving the bore wall cylindrical.
 for(let i=0;i<=64;i++){
   for(let j=0;j<profile.length;j++){
     const k=i*profile.length+j,a=i*tau/64;
     const [nx,ny]=profile[j].slice(2);
     lathe.attributes.normal.setXYZ(k,nx*Math.sin(a),ny,nx*Math.cos(a))
   }
 }
 surface(b.root,lathe,{color,metalness:.82,roughness:.223})
}
// Illustrative turned and prismatic parts. Hole and face locations are shared
// with the probe motion, including a genuine open bore on the turned part.
export function workpiece(m){
 const b=new Parts(),payload=new T.Group(),metal=metals[m.material].metal,{round,x,bore}=features(m);
 b.soft(0,.046,0,.59,.082,.597,0x18515b);
 b.box(0,.092,0,.56,.018,.565,0x89a2b0);
 b.soft(0,.117,0,.546,.034,.545,trim);
 b.soft(0,.142,0,.482,.016,.468,gray);
 for(const a of [-1,1])for(const d of [-1,1]){
   b.tube(.245*a,.141,.24*d,.025,.018,rail);b.tube(.245*a,.151,.24*d,.014,.003,black);
   b.tube(.245*a,.122,.26*d,.016,.012,black,'z')
 }
 for(const d of [-1,1]){
   b.box(d*.242,.16,0,.039,.05,.084,black);
   b.box(d*.231,.186,0,.053,.009,.084,rail);
   b.tube(d*.242,.192,0,.018,.004,trim)
 }
 if(round){
   const r=m.kind==='swiss'?.187:.212;
   turned(b,[
     [r-.004,.15,1,0],[r, .154,1,0],[r,land-.004,1,0],[r-.004,land,0,1],
     [x+.006,land,0,1],[x+.003,land+.003,1,0],[x+.003,land+.014,1,0],
     [x,land+.016,1,0],[x,top-.004,1,0],[x-.004,top,0,1],
     ...(bore?[[bore+.003,top,0,1],[bore,top-.003,-1,0],[bore,.15,-1,0]]:[[0,top,0,1]])
   ],metal);
   if(bore)b.tube(0,.151,0,bore*2,.002,black);
   for(let k=0;k<6;k++){
     const a=k*tau/6,h=(x+r)/2;
     b.tube(h*Math.cos(a),land+.0005,h*Math.sin(a),.025,.0017,gray);
     b.tube(h*Math.cos(a),land+.0016,h*Math.sin(a),.019,.0011,black)
   }
 }else machinedPlate(b,metal,payload);
 const part=b.done();part.add(payload);part.payload=payload;
 // Dynamic elements do not cast a stale silhouette into the static shop map.
 part.traverse(o=>o.castShadow=false);
 return part
}

function granite(b){
 const size=128,data=new Uint8Array(size*size*4);
 let value=0x46f91;
 for(let i=0;i<data.length;i+=4){
   value=Math.imul(value,1664525)+1013904223|0;
   const v=32+((value>>>24)%37)+((value>>>12)%19===0?57:0);
   data[i]=v;data[i+1]=v+4;data[i+2]=v+8;data[i+3]=255
 }
 const tex=new T.DataTexture(data,size,size);
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(4,4);tex.colorSpace=T.SRGBColorSpace;
 tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
 surface(b.root,new T.BoxGeometry(1.143,.205,1.34),{map:tex,roughness:.47},0,.7985,0)
}
function table(b){
 b.shadow(0,0,1.63,1.97);
 b.soft(0,.364,0,1.025,.531,1.145,trim);
 b.box(0,.144,0,1.044,.046,1.169,black);
 for(const d of [-1,1]){
   b.soft(.244*d,.375,.576,.475,.389,.032,0x4c5967);
   for(let k=0;k<6;k++)b.box(.244*d,.25+k*.021,.593,.302,.007,.002,black);
   b.box(.065*d,.476,.598,.064,.018,.017,rail);
   for(const s of [-1,1]){
     b.tube(d*.425,.058,.496*s,.112,.116,black);
     b.tube(d*.425,.649,.496*s,.115,.119,gray)
   }
 }
 granite(b);
 for(const d of [-1,1]){
   // Rails are flush with the transfer bed for loading at the park position.
   b.box(.483*d,.904,0,.133,.008,1.334,rail);
   b.box(.483*d,.908,0,.045,.002,1.334,gray);
   b.box(.483*d,.909,0,.029,.001,1.334,0xd9dfe8);
   b.box(.36*d,.904,0,.025,.006,1.257,rail);
   for(let k=0;k<12;k++)b.tube(.394*d,.902,-.591+k*.107,.013,.003,black);
   for(const s of [-1,1])for(let k=0;k<5;k++){
     b.tube(.089*k*d,.902,.518*s,.012,.002,gray);
     b.tube(.089*k*d,.903,.518*s,.007,.001,black)
   }
 }
 b.soft(0,.907,0,.651,.009,.651,0x626e78);
 b.soft(0,.911,0,.62,.002,.62,black)
}
function bridge(b,title,accent){
 for(const d of [-1,1]){
   const x=.483*d;
   b.soft(x,.942,-.155,d===-1?.16:.128,.072,.279,black);
   b.soft(x,1.004,-.155,d===-1?.17:.139,.087,.262,gray);
   b.fold(x,1.498,-.155,d===-1?.147:.114,.968,.139,white);
   // Carriage bellows, scale strip and bearing covers.
   b.box(x+d*.057,1.476,-.155,.015,.778,.075,0x737e87);
   b.box(x,1.437,-.084,.049,.758,.009,0x374451);
   for(let j=0;j<6;j++)b.box(x,.965+j*.012,-.017,.108,.006,.013,trim);
   for(const sign of [-1,1]){
     b.soft(x,.979,-.155+sign*.138,.131,.083,.043,trim);
     b.box(x,.931,-.155+sign*.138,.12,.029,.024,black);
     for(const y of [1.124,1.812])b.tube(x+sign*.039,y,-.083,.011,.009,gray,'z')
   }
   b.box(x,1.426,-.082,.022,.734,.012,accent);
   b.soft(x,1.072,-.155,.134,.115,.175,rail);
   b.soft(x,1.895,-.155,.129,.162,.166,trim);
   b.tube(x,1.089,-.064,.014,.012,black,'z');
   b.tube(x,1.048,-.064,.014,.012,black,'z')
 }
 b.fold(0,1.964,-.155,1.129,.179,.159,white);
 b.box(0,1.967,-.049,1.054,.01,.003,0x9cadaf);
 for(let i=0;i<77;i++)b.box((i-38)*.013,1.967,-.047,.001,i%5?.005:.011,.002,black);
 for(const x of [-.49,-.46,.46,.49])for(const y of [1.932,1.994])b.tube(x,y,-.036,.012,.01,black,'z');
 b.box(0,1.96,-.066,1.077,.103,.029,gray);
 for(const y of [1.936,1.982])b.box(0,y,-.048,1.066,.018,.009,rail);
 b.box(0,1.908,-.063,1.11,.011,.027,black);
 b.box(0,2.039,-.068,1.106,.017,.024,accent);
 for(const d of [-1,1]){
   b.soft(.54*d,1.969,-.155,.042,.187,.17,trim);
   b.soft(.516*d,1.985,-.033,.033,.091,.025,black)
 }
 b.sign(title,-.363,2.024,-.043,.282,.049,'white','#273e50');
 b.sign(title,0,2.056,-.162,.75,.131,'white','#244d7c',0,true)
}
function crossSlide(b){
 b.soft(0,1.962,.014,.226,.325,.167,white);
 b.box(0,1.957,.1,.181,.233,.016,trim);
 b.soft(0,1.958,.111,.145,.21,.013,0x394858);
 b.box(0,2.034,.12,.116,.009,.005,rail);
 for(const s of [-1,1]){
   b.tube(.052*s,1.878,.121,.012,.01,black,'z');
   b.tube(.052*s,2.013,.121,.012,.01,black,'z')
 }
 b.sign('F O U N D R Y',0,1.939,.121,.118,.024,'#edf2f7','');
 for(let i=0;i<6;i++)b.box(0,1.875+i*.006,.12,.094,.002,.003,black);
 for(const d of [-1,1]){
   b.box(d*.111,1.974,.024,.012,.224,.108,0x8e9ba8);
   b.box(d*.101,1.942,.108,.008,.239,.007,rail)
 }
 b.glow(-.03,1.982,.123,.026,.012,.003,0xa7f8cf);
 b.box(0,1.812,0,.211,.026,.145,trim);
 b.box(0,2.126,0,.211,.026,.143,trim)
}
function body(b){
 // The quill and the articulated sensor head translate together in Z.
 b.box(0,.624,0,.088,.673,.092,0xced8de);
 b.box(.03,.627,.047,.014,.655,.003,0x5b7182);
 for(let j=0;j<44;j++)b.box(.03,.341+j*.014,.0485,j%5?.006:.013,.0014,.002,rail);
 b.soft(0,.338,0,.111,.031,.113,rail);
 b.tube(0,.303,0,.121,.05,trim);
 for(let j=0;j<24;j++){
   const a=tau*j/24;
   b.box(.06*Math.sin(a),.301,.06*Math.cos(a),.0025,j%3?.009:.017,.0025,rail,0,a)
 }
 b.tube(0,.318,0,.123,.006,black);
 b.tube(0,.234,0,.106,.008,rail);
 for(const d of [-1,1]){
   b.soft(.036*d,.211,.005,.031,.051,.074,trim);
   b.tube(d*.051,.204,.005,.04,.009,rail,'x');
   b.tube(d*.057,.204,.005,.032,.006,black,'x')
 }
 b.tube(0,.277,0,.113,.012,rail);
 b.tube(0,.245,0,.103,.053,black);
 b.tube(0,.265,0,.105,.008,0xd18729);
 b.tube(0,.205,0,.082,.097,trim,'z');
 b.tube(0,.205,.05,.066,.006,gray,'z');
 b.tube(0,.205,.055,.057,.006,black,'z');
 b.tube(0,.205,.059,.038,.005,rail,'z');
 b.tube(0,.205,.062,.02,.005,trim,'z')
}
function probe(b){
 b.tube(0,.155,0,.052,.039,black);b.tube(0,.138,0,.054,.007,rail);
 b.tube(0,.115,0,.041,.043,trim);
 b.tube(0,.103,0,.043,.009,0xc3792d);b.tube(0,.088,0,.036,.015,rail);
 b.tube(0,.076,0,.022,.014,black);
 b.tube(0,.061,0,.011,.018,0xddd6b5);b.tube(0,.034,0,.0065,.054,0xe0dcd1);
 for(let j=0;j<8;j++)b.tube(.021*Math.cos(j*tau/8),.12,.021*Math.sin(j*tau/8),.004,.019,black);
 surface(b.root,new T.SphereGeometry(ruby,24,16),{color:0xde0037,roughness:.16,metalness:.23,emissive:0x9b001b,emissiveIntensity:.5});
 b.part('ball',-.004,.005,.008,.004,.004,.004,0xffccd5,0,0,0,false)
}
function camera(b){
 b.tube(0,.133,0,.092,.118,black);
 for(const [y,d] of [[.15,.096],[.125,.1],[.107,.101],[.061,.115]])b.tube(0,y,0,d,.005,rail);
 for(let j=0;j<40;j++){
   const a=j*tau/40;
   b.box(.047*Math.sin(a),.116,.047*Math.cos(a),.004,.014,.005,gray,0,a)
 }
 b.tube(0,.141,0,.097,.007,0xc58428);
 b.tube(.041,.135,0,.021,.034,trim,'x');
 b.tube(0,.089,0,.097,.016,rail);
 b.tube(0,.057,0,.112,.038,trim);
 b.tube(0,.034,0,.152,.037,black);
 b.tube(0,.017,0,.155,.005,rail);
 b.tube(0,.014,0,.146,.006,white);
 b.tube(0,.011,0,.094,.004,trim);
 b.tube(0,.01,0,.079,.004,0x172943)
}
function consolePanel(b){
 const x=.428,z=.581;
 b.tube(x,1.032,z,.026,.261,trim);
 b.soft(x,1.204,z,.237,.161,.028,black);
 b.box(x,1.173,z+.013,.221,.04,.017,gray);
 b.box(x,1.2,z+.024,.231,.145,.013,black);
 for(const d of [-1,1])b.tube(x+d*.086,1.128,z+.02,.018,.006,rail,'z');
 const canvas=document.createElement('canvas');canvas.width=448;canvas.height=252;
 const c=canvas.getContext('2d'),map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 const screen=new T.Mesh(new T.PlaneGeometry(.213,.12),new T.MeshBasicMaterial({map}));
 screen.userData.own=true;screen.position.set(x,1.202,z+.031);b.root.add(screen);
 let prev='';
 return (mode,state)=>{
   const name=mode==='cmm'?'PROBE':'OPTICS',key=name+(state?.stage||'')+state?.point+state?.contact;
   if(key===prev)return;prev=key;
   c.fillStyle='#0c202f';c.fillRect(0,0,448,252);
   c.fillStyle='#357092';c.fillRect(0,0,448,66);
   c.fillStyle='#e0f7ff';c.font='bold 44px Segoe UI, sans-serif';c.fillText(name,18,50);
   if(state)c.fillText(state.point+' / '+state.total,320,50,115);
   c.font='bold 47px Segoe UI, sans-serif';c.fillStyle=state?.contact?'#ffdb87':'#80e6cc';
   c.fillText(state?state.stage:'Standby',19,144,412);
   const total=state?.total||7;
   for(let i=0;i<total;i++){
     c.fillStyle=i<(state?.point||0)?'#63debd':'#29485e';c.fillRect(20+i*414/total,185,414/total-10,32)
   }
   map.needsUpdate=true
 }
}
export function inspectionMachine(originX,originZ,kind,title,add,final=false){
 const base=new Parts(),railway=new Parts(),slide=new Parts(),head=new Parts(),rubyHead=new Parts(),opticalHead=new Parts();
 const accent=kind==='cmm'?0x506bb2:blue;
 table(base);const display=consolePanel(base);
 bridge(railway,title,accent);crossSlide(slide);body(head);
 const group=base.done(),y=railway.done(),x=slide.done(),z=head.done();
 group.position.set(originX,0,originZ);if(final)group.rotation.y=Math.PI/2;
 group.add(y);y.add(x);x.add(z);
 let touch=null,lens=null;
 if(final||kind==='cmm'){probe(rubyHead);touch=rubyHead.done();z.add(touch)}
 if(final||kind==='optical'){camera(opticalHead);lens=opticalHead.done();z.add(lens)}
 const light=new Parts();light.glow(0,.205,.066,.018,.008,.004,0x61ffaf);
 const led=light.done();z.add(led);
 let glow=null;
 if(lens){
   const ring=new Parts();
   for(let k=0;k<24;k++)ring.glow(.063*Math.cos(k*tau/24),.007,.063*Math.sin(k*tau/24),.009,.012,.009,0xf4ffff);
   ring.tube(0,.02,0,.154,.009,0x67eafe);
   glow=ring.done();lens.add(glow)
 }
 y.traverse(o=>o.castShadow=false);
 let spot=null;
 if(touch){
   const c=document.createElement('canvas');c.width=c.height=48;
   const g=c.getContext('2d'),falloff=g.createRadialGradient(24,24,0,24,24,24);
   falloff.addColorStop(0,'rgba(12,19,30,.76)');falloff.addColorStop(1,'rgba(12,19,30,0)');
   g.fillStyle=falloff;g.fillRect(0,0,48,48);
   spot=new T.Mesh(new T.PlaneGeometry(.052,.052),new T.MeshBasicMaterial({
     map:new T.CanvasTexture(c),transparent:true,depthWrite:false
   }));
   spot.userData.own=true;spot.rotation.x=-Math.PI/2;spot.position.y=seat+top+.0003;x.add(spot)
 }
 add(group);
 let resting;
 function update(mode=kind,state=null){
   if(!state&&resting===mode)return;
   resting=state?null:mode;
   const pos=state||park;
   const rx=state&&final?-pos.z:pos.x,rz=state&&final?pos.x:pos.z;
   y.position.z=rz;x.position.x=rx;z.position.y=seat+pos.y;
   if(touch)touch.visible=mode==='cmm';
   if(lens)lens.visible=mode==='optical';
   if(spot){
     spot.visible=mode==='cmm'&&!!state&&state.point<=3&&pos.y>=top+ruby-.00001&&pos.y<top+.041;
     if(spot.visible)spot.material.opacity=Math.max(0,1-(pos.y-top-ruby)/.03)
   }
   led.visible=!!state?.contact;
   if(glow)glow.visible=!!state?.contact;
   display(mode,state)
 }
 update();
 update.bridge=y;
 return update
}
