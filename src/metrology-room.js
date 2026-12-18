// A freestanding inspection enclosure. Dimensions below are local to the
// measurement rail, with the customer conveyor running along the east wall.
import * as T from 'three';
import {Parts} from './models.js';
import {pickBox} from './picking.js';
import {out,labWest,labEntry} from './floor.mjs';
import {climateReady,climateLabel} from './climate.mjs';
import {ease} from './transfer.mjs';

const ink=0x192e40,steel=0x687f91,white=0xe6edf0,gasket=0x203443,
 teal=0x17ad9e,blue=0x1d5772,trim=0xaac1cb,light=0xe1feff;
const front=1.648,rear=-.794,ceiling=3.047,east=out-.462;
const half=Math.PI/2;

function glass(b,x,y,width,height){
 const mat=new T.MeshStandardMaterial({color:0x84d1e4,roughness:.117,metalness:.22,
   side:T.DoubleSide,transparent:true,opacity:.175,depthWrite:false});
 const mesh=new T.Mesh(new T.PlaneGeometry(width,height),mat);
 mesh.userData.own=true;mesh.position.set(x,y,0);b.root.add(mesh);
 // Translucent dots at eye level make the glazing apparent on approach.
 const n=Math.floor(width/.091);
 for(let j=0;j<n;j++)b.box((j-(n-1)/2)*.091+x,1.318,0,.036,.036,.005,0xa7d8d9)
}

function windowWall(b,start,end,n){
 const width=end-start,span=width/n,x=.5*(start+end);
 b.box(x,.541,0,width,.476,.065,white);
 b.box(x,.776,0,width,.07,.081,steel);
 b.box(x,.824,0,width,.032,.048,gasket);
 b.box(x,2.797,0,width,.46,.072,white);
 b.box(x,2.56,0,width,.063,.08,steel);
 b.box(x,2.507,0,width,.046,.038,gasket);
 for(let j=0;j<=n;j++){
   const at=start+span*j;
   b.box(at,1.668,0,.044,2.698,.082,trim);
   b.box(at,1.662,0,.064,1.685,.038,gasket);
   if(j<n)glass(b,at+span*.5,1.662,span-.06,1.666)
 }
}

function telemetry(s){
 const c=document.createElement('canvas');c.width=704;c.height=368;
 const ctx=c.getContext('2d'),tex=new T.CanvasTexture(c);
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 const material=new T.MeshBasicMaterial({map:tex});
 const mesh=(parent,x,y,z,w)=>{
   const m=new T.Mesh(new T.PlaneGeometry(w,w*c.height/c.width),material);
   m.position.set(x,y,z);m.userData.own=true;parent.add(m)
 };
 let key;
 function draw(){
   const q=s.qc,ok=climateReady(s),t=q.temperature.toFixed(1),h=q.humidity.toFixed(0);
   const label=climateLabel(s).toUpperCase(),newKey=t+'/'+h+'/'+label;
   if(newKey===key)return;
   key=newKey;
   const accent=ok?'#66ffdc':q.hvac?'#ffc465':'#ff795f';
   const line=(x,y,w,d,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,d)};
   const type=(str,x,y,font,color)=>{
     ctx.font=font+' "Segoe UI",sans-serif';ctx.fillStyle=color;ctx.fillText(str,x,y)
   };
   line(0,0,704,368,'#102232');line(0,0,704,78,'#224157');
   line(0,0,10,78,accent);
   type('LAB  /  ENVIRONMENT',34,54,'700 39px','#ecf6ff');
   for(let k=0;k<4;k++)line(609+16*k,52-8*k,10,8+8*k,accent);
   type('AIR TEMPERATURE',31,138,'600 32px','#a7c4d6');
   type('HUMIDITY',405,138,'600 32px','#a7c4d6');
   type(t,24,241,'700 110px','#f2fff9');type('°C',260,240,'600 58px','#9cc9db');
   line(361,108,3,145,'#324e68');
   type(h,398,241,'700 110px','#f2fff9');type('% RH',536,240,'600 43px','#9cc9db');
   line(0,280,704,88,accent);type(ok?'STABLE   /   QC READY':label,30,340,'700 43px','#092131');
   tex.needsUpdate=true
 }
 draw();return {draw,mesh}
}

// Split-system cooling, recirculation intake and the air sensor all sit
// to one side of the instrument backs, clear of the pallet transfer.
function airStation(b,x,display){
 const z=rear+.209;
 b.fold(x,2.581,z,1.111,.586,.312,0xc5d8e1);
 b.fold(x,2.603,z+.031,1.127,.427,.324,white);
 b.box(x,2.375,z+.153,1.006,.084,.026,ink);
 for(let i=0;i<15;i++)b.box(x+(i-7)*.063,2.383,z+.169,.006,.051,.024,steel);
 b.fold(x,2.336,z+.199,1.016,.022,.123,trim,.57);
 for(let i=0;i<5;i++)b.box(x,2.845,rear+.09+i*.038,.958,.038,.011,steel);
 b.sign('FILTERED  AIR',x-.176,2.586,z+.195,.555,.083,'#2a435a','#f2f8f9');
 for(let i=0;i<3;i++)b.glow(x+.334+i*.042,2.577,z+.196,.025,.014,.008,0x6399aa);
 b.box(x,1.969,rear+.083,.047,.662,.037,steel);
 b.fold(x,1.802,rear+.103,1.08,.593,.097,ink);
 display.mesh(b.root,x,1.802,rear+.155,1.01);
 b.fold(x,1.31,rear+.123,.936,.218,.104,0xd0dee7);
 for(let i=0;i<22;i++)b.box(x+(i-10.5)*.037,1.307,rear+.178,.014,.138,.01,steel)
}

function canopy(b,width){
 b.box(0,ceiling+.071,0,width+.11,.142,front-rear+.079,0xbfd0d7);
 for(let j=0;j<width-.11;j+=.602)b.box(-width*.5+.19+j,ceiling-.002,0,.014,.014,front-rear,trim);
 for(let j=-1;j<=1;j++)b.box(0,ceiling-.002,j*.61,width,.014,.014,trim);
 const n=width>4?3:2;
 for(let i=0;i<n;i++){
   const x=(i-(n-1)/2)*width/n;
   for(const d of [-1,1]){
     b.box(x,ceiling-.021,d*.895,.866,.046,.271,steel);
     b.glow(x,ceiling-.048,d*.895,.815,.012,.222,light)
   }
   b.box(x,ceiling-.009,0,.662,.041,.666,white);
   b.box(x,ceiling-.024,0,.584,.048,.582,steel);
   for(let j=0;j<4;j++){
     const w=.548-j*.096;
     for(const d of [-1,1]){
       b.box(x,ceiling-.049,w*d/2,w+.023,.025,.027,white);
       b.box(x+w*d/2,ceiling-.049,0,.027,.025,w-.024,white)
     }
   }
   b.box(x,ceiling-.049,0,.188,.025,.188,white)
 }
}

// A vertically retracting hatch moves clear before the edge of the
// .59 m pallet reaches the seal. Its motion is reversible in Cycles.
function transfer(b){
 b.box(0,.582,0,.932,.583,.067,white);
 b.box(0,.881,0,.918,.046,.062,steel);
 for(const d of [-1,1]){
   b.box(d*.416,1.262,0,.073,.787,.075,ink);
   b.box(d*.414,1.262,-.046,.037,.792,.024,trim)
 }
 b.box(0,2.293,0,.943,1.477,.066,white);
 b.box(0,1.581,0,.876,.097,.087,ink);
 b.box(0,1.949,-.083,.83,.629,.111,0x9ab3c1);
 b.sign('TRANSFER',0,1.786,-.143,.691,.146,'white','#25495b',Math.PI);
 b.sign('QC   /   TRANSFER',0,1.808,.036,.771,.116,'white','#25495b');
 const panel=new Parts();
 panel.box(0,1.235,-.024,.779,.661,.028,gasket);
 for(let i=0;i<10;i++)panel.box(0,.95+i*.064,-.024,.75,.058,.038,trim);
 panel.box(0,.933,-.024,.765,.038,.044,0xdf9f2f);
 return panel.done()
}

export function metrologyRoom(p,scene,add,wall,z,full){
 const west=labWest(full),width=east-west,x=(east+west)*.5;
 const depth=front-rear,mid=(rear+front)*.5;
 const entry=labEntry(full),opening=1.14,a=entry-opening*.5,d=entry+opening*.5;
 const guts=new Parts(),side=new Parts(),facade=new Parts(),sliding=new Parts(),back=new Parts();
 const gate=new Parts(),roof=new Parts();
 const display=telemetry(p.shop);
 const install=(object,X,Z,turn=0)=>{
   object.position.set(X,0,z+Z);object.rotation.y=turn;
   object.traverse(m=>{m.castShadow=false});
   add(object);return object
 };
 // A continuous perimeter plinth remains visible in plan view even when
 // the camera cuts the foreground glazing and roof out of the scene.
 guts.box(x,.006,mid,width,.012,depth,0x365367);
 if(full){
   // The four bridge feet stand on a separate pad with an isolation joint.
   const bridge=out-4.129;
   guts.fold(bridge,.019,0,1.328,.03,1.198,0x112536);
   guts.box(bridge,.033,0,1.263,.013,1.129,0x6d808d);
   for(const i of [-1,1])for(const j of [-1,1]){
     guts.tube(bridge+i*.425,.043,.496*j,.139,.039,ink);
     guts.tube(bridge+i*.425,.057,.496*j,.127,.012,trim)
   }
   guts.sign('ISOLATED  BASE',bridge,.024,.694,1.026,.135,'#9cd5ce','#2b4663',0,true)
 }
 for(const xx of [west,east]){
   guts.box(xx,.162,mid,.071,.324,depth,white);
   guts.box(xx,.071,mid,.087,.119,depth-.012,ink);
   guts.box(xx,.314,mid,.083,.024,depth-.009,teal);
   // A window must not intercept clicks on the inspector or the CMM.
   // Keep the full Walk barrier, and pick the permanent opaque plinth.
   wall(xx,z+mid,.072,depth,.324,'qc','Metrology room')
 }
 for(const [lo,hi] of [[west,a],[d,east]]){
   const xx=(lo+hi)/2;
   guts.box(xx,.17,front,hi-lo,.34,.077,white);
   guts.box(xx,.074,front,hi-lo-.008,.129,.098,ink);
   guts.box(xx,.317,front,hi-lo-.004,.031,.09,teal);
   wall(xx,z+front,hi-lo,.079,.34,'qc','Metrology room')
 }
 guts.box(x,.029,front-.142,width-.29,.009,.036,0x65d0cb);
 guts.box(entry,.019,front-.19,opening+.092,.023,.774,0x1c3748);
 for(let i=0;i<18;i++)guts.box(entry+(i-8.5)*.059,.032,front-.19,.01,.005,.622,0x486272);
 guts.box(entry,.021,front+.274,1.274,.029,.315,blue);
 guts.sign('QC    /    ENTRY',entry,.038,front+.274,1.179,.228,'white','#1e536f',0,true);
 for(const xx of [a,d]){
   guts.box(xx,.203,front,.106,.406,.128,ink);
   guts.glow(xx,.391,front,.117,.035,.123,0x56eecc)
 }
 guts.box(x,.066,rear,width,.132,.092,ink);
 wall(x,z+rear,width+.061,.068,.132,'qc','Metrology room');
 install(guts.done(),0,0);
 // The insulated wall fits in the gap between the assembly branch
 // and the metrology equipment. Seams are aligned with the air unit.
 back.box(x,ceiling/2,rear,width+.075,ceiling,.067,0xd9e5e8);
 for(let i=1;i<Math.ceil(width/.884);i++){
   back.box(west+i*.884,ceiling/2,rear,.021,ceiling,.078,trim)
 }
 back.box(x,ceiling-.094,rear,width+.079,.187,.095,blue);
 back.glow(x,ceiling-.173,rear+.051,width-.098,.035,.034,0x96fcf2);
 airStation(back,west+.664,display);
 const rearWall=install(back.done(),0,0);
 pickBox(rearWall,'qc','Metrology room',x,ceiling/2,rear,width,.01+ceiling,.08);
 windowWall(side,-front,-rear,2);
 const left=install(side.done(),west,0,half);
 windowWall(gate,-front,-.451,1);windowWall(gate,.451,-rear,1);
 const shutter=install(transfer(gate),east,0,half);
 const right=install(gate.done(),east,0,half);
 windowWall(facade,west,a,1);
 windowWall(facade,d,east,full?3:1);
 facade.box(entry,2.652,0,opening,.79,.072,white);
 for(const xx of [a,d])facade.box(xx,1.301,0,.069,2.572,.091,ink);
 facade.box(entry,2.255,0,opening,.067,.107,ink);
 facade.fold(entry+.551,2.37,.082,2.348,.172,.208,steel);
 facade.box(entry,2.385,.189,.188,.091,.068,gasket);
 facade.glow(entry,2.386,.227,.027,.03,.022,0xaadfff);
 facade.fold(a-.112,1.237,.072,.135,.255,.095,ink);
 facade.glow(a-.112,1.269,.124,.089,.111,.011,0x52e6d7);
 facade.box(x,ceiling-.108,.003,width+.127,.23,.131,blue);
 facade.glow(x,ceiling-.218,.073,width-.074,.022,.017,teal);
 facade.sign('METROLOGY',entry+.336,2.696,.042,1.654,.281,'#153745','#e6eef1');
 const screen=east-(full?.811:.457);
 facade.fold(screen,2.592,.082,full?1.11:.738,full?.61:.41,.127,gasket);
 display.mesh(facade.root,screen,2.592,.15,full?1.024:.683);
 const face=install(facade.done(),0,front);
 pickBox(face,'qc','Metrology room · Climate control',screen,2.592,.082,full?1.11:.738,full?.61:.41,.14);
 pickBox(face,'qc','Metrology room',entry,2.652,0,opening,.79,.072);
 sliding.box(0,.414,0,opening,.791,.057,white);
 sliding.box(0,.076,0,opening,.133,.067,ink);
 sliding.box(0,2.107,0,opening,.25,.057,white);
 for(const k of [-1,1])sliding.box(.542*k,1.119,0,.081,2.239,.071,steel);
 sliding.box(0,.802,0,1.067,.054,.078,ink);
 sliding.box(0,1.992,0,1.067,.052,.078,ink);
 glass(sliding,0,1.397,1.025,1.171);
 sliding.box(0,1.001,0,1.041,.116,.017,blue);
 sliding.sign('AUTO DOOR',0,1.003,.012,.668,.087,'white','#20586e');
 sliding.glow(-.52,1.441,.038,.012,1.054,.014,0x62f7e3);
 const door=install(sliding.done(),entry,front+.096);
 pickBox(door,'qc','Metrology room · Entry',0,.414,0,opening,.791,.057);
 canopy(roof,width);
 const lid=install(roof.done(),x,mid);
 // Walk sees the plinth. Flying also needs the glass, header and roof.
 for(const xx of [west,east])wall.above?.(xx,z+mid,.104,depth,ceiling);
 wall.above?.(x,z+rear,width,.12,ceiling);
 for(const [lo,hi] of [[west,a],[d,east]])wall.above?.((lo+hi)/2,z+front,hi-lo+.07,.21,ceiling);
 wall.above?.(entry,z+front,opening,.35,ceiling-2.2,2.2);
 wall.above?.(x,z+mid,width+.11,depth+.08,.21,ceiling-.067);
 let open=0;
 function pose(kind,state){
   const u=-(state?.dx??0);
   shutter.position.y=.692*ease(u,.003,.118)*(1-ease(u,.844,1.108))
 }
 function step(dt){
   display.draw();
   const pilot=scene.fpv?.pose;
   const walk=(pilot||scene.walk||scene.cinema?.pose?.interior)&&!scene.study;
   const {angle,yaw}=scene.cinema?.pose||scene;
   const low=!scene.study&&angle<.205;
   const player=pilot||scene.player.position;
   const proximity=o=>Math.max(Math.abs(o.x-entry),Math.abs(o.z-z-front));
   let distance=(pilot||scene.walk)&&walk?proximity(player):Infinity;
   for(const actor of scene.crewWalkers||[]){
     if(actor.visible)distance=Math.min(distance,proximity(actor.position))
   }
   const near=distance<1.223;
   open=near?Math.max(1-ease(distance,.55,1.14),Math.min(1,open+dt*6.2)):Math.max(0,open-dt*2.04);
   door.position.x=entry+1.134*open;
   const study=!!scene.study;
   lid.visible=walk||low;
   rearWall.visible=walk||low||study||Math.cos(yaw)>-.26;
   face.visible=door.visible=walk||low||(!study&&Math.cos(yaw)<-.18);
   left.visible=walk||low||(!study&&Math.sin(yaw)>-.117);
   right.visible=shutter.visible=walk||low||(!study&&Math.sin(yaw)<.19)
 }
 step(0);
 return {step,pose}
}
