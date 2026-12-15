import * as T from 'three';
import {Parts} from './models.js';
import {metals,work} from './ops.mjs';
import {features} from './probing.mjs';
import {finishedTurn} from './turning-metal.js';
import {ease} from './transfer.mjs';
import {trayLayout} from './tray-layout.mjs';

const steel=0xa2b3ba,ink=0x172537,slate=0x34475b;
function grid(m){
 const {width,side,capacity}=trayLayout(m),pitch=width*.001/side;
 const coordinate=i=>(i-(side-1)/2)*pitch;
 return {side,capacity,pitch,x:i=>coordinate(i%side),z:i=>coordinate(Math.floor(i/side))}
}

// Seven-segment counter on the leading rail. One draw call, no textures
// to rewrite when a part lands or leaves the tray.
function counter(root,hold){
 const digits=[63,6,91,79,102,109,125,7,127,111];
 const segments=[[0,-2],[1,-1],[1,1],[0,2],[-1,1],[-1,-1],[0,0]];
 const lights=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),28);
 const matrix=new T.Matrix4(),lit=new T.Color(hold?0xffb294:0x68ffe0),dim=new T.Color(0xa5bfca),off=new T.Color(0x203943);
 lights.userData.own=true;
 for(let i=0;i<4;i++)segments.forEach(([u,v],j)=>{
   const w=u?.0038:.016,d=u?.016:.0038;
   matrix.makeScale(w,.001,d).setPosition([.047,.076,.119,.148][i]+u*.0095,.051,.266+v*.0095);
   lights.setMatrixAt(i*7+j,matrix)
 });
 root.add(lights);
 return (n,capacity)=>{
   const value=[Math.floor(n/10),n%10,Math.floor(capacity/10),capacity%10];
   for(let i=0;i<4;i++)for(let j=0;j<7;j++)
     lights.setColorAt(i*7+j,digits[value[i]]&(1<<j)?(i<2?lit:dim):off);
   lights.instanceColor.needsUpdate=true
 }
}

// One insert geometry for a work order. Good and hold trays have the same
// number of pockets and diameters, with distinct colour and labelling.
function insert(m,slots,radius,bed,bottom,hold){
 const {side,capacity,pitch,x,z}=slots;
 const b=new Parts(),manual=m.auto===false;
 const lip=hold?0xe15435:manual?0x568fd3:0x20aca4;
 const body=hold?0x973341:manual?0x22569a:0x12636b;
 const half=side*pitch/2,span=half*2;
 const hole=radius+.00065,tall=Math.min(.0055,features(m).job.geometry.lengthMM*.00027);
 const flange=half+.016,wide=span+.046;
 // Through-cut liner sheet over a dark floor. Rounded insert lips support
 // a standing part by its base without hiding the short bushings.
 b.fold(0,(bed-.0011+bottom)/2,0,wide,bed-.0011-bottom,wide,body);
 b.box(0,bed-.00055,0,span,.0011,span,ink);
 const face=new T.Shape();
 face.moveTo(-half,-half);face.lineTo(half,-half);face.lineTo(half,half);face.lineTo(-half,half);face.closePath();
 for(let i=0;i<capacity;i++){
   const cut=new T.Path();
   cut.absarc(x(i),-z(i),hole,0,Math.PI*2,true);face.holes.push(cut)
 }
 const deck=new T.Mesh(new T.ExtrudeGeometry(face,{curveSegments:12,depth:tall,bevelEnabled:false}),
   new T.MeshStandardMaterial({color:body,metalness:manual?0:.42,roughness:.39}));
 deck.rotation.x=-Math.PI/2;deck.position.y=bed;deck.receiveShadow=true;deck.userData.own=true;
 b.root.add(deck);
 const ring=hole+Math.min(.0015,pitch/2-hole-.0005);
 const liner=new T.InstancedMesh(new T.LatheGeometry([
   [hole,0],[hole,tall-.0008],[hole+.0004,tall+.00025],[ring,tall+.00025],[ring,tall]
 ].map(pair=>new T.Vector2(...pair)),24),
 new T.MeshStandardMaterial({color:manual?lip:steel,metalness:manual?0:.55,roughness:.33,side:T.DoubleSide}),capacity);
 const matrix=new T.Matrix4();
 for(let i=0;i<capacity;i++)liner.setMatrixAt(i,matrix.makeTranslation(x(i),bed,z(i)));
 liner.userData.own=true;liner.receiveShadow=true;
 liner.name=manual?'Molded pockets':'Precision liners';
 b.root.add(liner);
 const level=bed+tall;
 for(const d of [-1,1]){
   // The short side grips stay outside the jaw's approach envelope.
   b.fold((half+.0115)*d,bed+tall/2,0,.023,tall,wide,body);
   b.fold(0,bed+tall/2,(half+.0115)*d,span,tall,.023,body);
   b.fold((half+.017)*d,level-.0007,0,.007,.003,span*.79,lip);
   b.fold((half+.008)*d,level-.0002,0,.003,.001,span*.65,ink);
   for(let i=-3;i<=3;i++)b.box((half+.017)*d,level+.001,i*.008,.005,.0006,.001,body);
   for(const a of [-1,1]){
     b.tube(flange*d,level+.0002,a*flange,.006,.0006,manual?lip:steel);
     b.tube(flange*d,level+.00055,a*flange,.003,.0002,ink)
   }
 }
 if(manual){
   // Vacuum-formed dividers and stiffened corner posts between wells.
   for(let i=1;i<side;i++){
     b.fold(0,level+.0009,x(i)-pitch/2,span,.0018,.0016,lip);
     b.fold(x(i)-pitch/2,level+.0009,0,.0016,.0018,span,lip);
     for(let j=1;j<side;j++)b.tube(x(i)-pitch/2,level+.0025,x(j)-pitch/2,.0045,.005,lip)
   }
 }else for(let i=0;i<side;i++)b.box(x(i),level+.0002,half+.0025,.002,.0005,.003,steel);
 const job=Number.isInteger(m.id)?work(null,m):features(m).job.code;
 if(globalThis.document?.createElement)b.sign(hold?'HOLD  /  '+job:job,0,level+.0005,-(half+.0115),span-.005,.014,
    hold?'white':'#173440',hold?'#9e2636':'#d9eaea',0,true);
 b.fold(0,level+.0004,half+.012,.062,.0009,.018,ink);
 b.box(0,level+.0011,half+.012,.0008,.0004,.013,steel,0,-.29);
 const tray=b.done(),display=new T.Group();
 display.scale.set(.42,1,.33);
 display.position.set(-.098*.42,level+.0014-.051,half+.012-.266*.33);
 tray.add(display);
 return {tray,show:counter(display,hold)}
}

export function swissTray(m,cart=false,grade='good'){
 const slots=grid(m),{x,z,capacity:limit}=slots;
 const manual=m.auto===false,hold=grade==='hold',bed=.015;
 const root=new T.Group(),payload=new T.Group();
 root.name=hold?'Swiss HOLD tray':manual?'Swiss hand bin':'Swiss indexing cassette';
 root.bottom=manual?.002:.004;root.bed=bed;
 root.pocket=i=>[x(i),z(i)];
 const {scale,base,job,x:radius,measure}=features(m),g=job.geometry;
 const {tray,show}=insert(m,slots,radius,bed,root.bottom,hold);
 const part=finishedTurn(m,metals[m.material].metal,scale);
 const pieces=new T.InstancedMesh(part.geometry,part.material,limit);
 pieces.name='Pocketed '+job.code;
 pieces.boundingSphere=new T.Sphere(new T.Vector3(0,.17,0),.46);
 pieces.userData.own=true;pieces.receiveShadow=true;
 tray.add(pieces);payload.add(tray);root.add(payload);root.payload=payload;
 // Carted inserts are placed by their underside at the table datum.
 const stroke=base-bed+(cart?root.bottom:0);
 const push=new Parts();
 push.tube(0,.5,0,radius*1.3,1,steel);
 push.tube(0,.995,0,radius*1.89,.01,slate);
 const piston=push.done();piston.name='Gauge lift pin';piston.position.y=bed;root.add(piston);
 root.traverse(o=>o.castShadow=false);
 const matrix=new T.Matrix4().makeRotationZ(Math.PI/2);
 function seat(i,dx=0,dy=0,dz=0){
   matrix.setPosition(x(i)+dx,bed+dy,z(i)+dz);
   pieces.setMatrixAt(i,matrix)
 }
 for(let i=0;i<limit;i++)seat(i);
 let last=-1,height=0,entry=1;
 root.partCenter=(out=new T.Vector3(),index=last<0?root.filled-1:last,along=.5)=>{
   if(!Number.isInteger(index)||index<0||index>=root.filled)return null;
   pieces.getMatrixAt(index,matrix);
   pieces.updateWorldMatrix(true,false);
   return out.set(g.lengthMM*scale*along,0,0).applyMatrix4(matrix).applyMatrix4(pieces.matrixWorld)
 };
 root.partRadius=radius;
 root.gripRadius=.5*measure*scale;
 root.fill=(count,index=-1,lift=1,arrival=1,capacity=m.tray?.size??limit)=>{
   count=Math.max(0,Math.min(limit,Math.floor(count)));
   capacity=Math.max(count,Math.min(limit,Math.floor(capacity)));
   if(!Number.isInteger(index)||index<0||index>=count)index=-1;
   if(root.filled===count&&root.capacity===capacity&&last===index&&height===lift&&entry===arrival)return;
   if(last>=0)seat(last);
   if(entry<1&&root.filled)seat(root.filled-1);
   const seated=Math.max(0,count-Number(arrival<1));
   if(root.seated!==seated||root.capacity!==capacity)show(seated,capacity);
   root.seated=seated;
   root.capacity=capacity;
   root.filled=pieces.count=count;
   // A gauge lift is translation only. The same upright piece returns
   // to the same well before the next pocket indexes under the probe.
   const travel=index<0?0:ease(lift,0,.4),rise=index<0?0:ease(lift,.4,1);
   tray.position.set(index<0?0:-x(index)*travel,0,index<0?0:-z(index)*travel);
   piston.visible=rise>0;piston.scale.y=stroke*rise;
   if(index>=0)seat(index,0,stroke*rise);
   if(count&&arrival<1){
     const i=count-1,across=1-ease(arrival,0,.67);
     const dy=(.12-bed)*(1-ease(arrival,.67,1))+.064*Math.sin(Math.PI*arrival);
     seat(i,((manual?-.24:-.235)-x(i))*across,dy,-z(i)*across)
   }
   pieces.instanceMatrix.needsUpdate=true;
   last=index;height=lift;entry=arrival
 };
 root.fill(0);
 return root
}
