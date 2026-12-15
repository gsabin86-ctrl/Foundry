import * as T from 'three';
import {Parts} from './models.js';
import {metals,work} from './ops.mjs';
import {features} from './probing.mjs';
import {finishedTurn} from './turning-metal.js';
import {ease} from './transfer.mjs';
import {trayLayout} from './tray-layout.mjs';

const teal=0x12636b,slate=0x293946,black=0x101b24,steel=0x9eafbc,bright=0xd6e2e6;
function grid(m){
 const {side,capacity}=trayLayout(m),pitch=.24/side;
 const coordinate=i=>(i-(side-1)/2)*pitch;
 return {side,capacity,pitch,x:i=>coordinate(i%side),z:i=>coordinate(Math.floor(i/side))}
}

// Seven-segment counter on the leading rail. One draw call, no textures
// to rewrite when a part lands or leaves the tray.
function counter(root){
 const digits=[63,6,91,79,102,109,125,7,127,111];
 const segments=[[0,-2],[1,-1],[1,1],[0,2],[-1,1],[-1,-1],[0,0]];
 const lights=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),28);
 const matrix=new T.Matrix4(),lit=new T.Color(0x68ffe0),dim=new T.Color(0xa5bfca),off=new T.Color(0x203943);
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

function pallet(m,{side:columns,x}){
 const b=new Parts();
 b.soft(0,.02,0,.59,.03,.597,teal);
 b.fold(0,.037,0,.571,.004,.581,steel);
 b.fold(0,.04,0,.471,.002,.467,slate);
 for(const side of [-1,1]){
   b.fold(.252*side,.047,0,.031,.016,.461,black);
   b.tube(.252*side,.057,0,.012,.455,steel,'z');
   b.fold(0,.044,.266*side,.467,.01,.054,teal);
   for(const dir of [-1,1]){
     b.fold(side*.254,.058,dir*.207,.03,.031,.038,steel);
     b.tube(side*.253,.051,dir*.26,.036,.024,slate);
     b.tube(side*.253,.065,dir*.26,.023,.009,bright);
     b.tube(side*.253,.07,dir*.26,.011,.002,black)
   }
   for(let i=0;i<columns;i++){
     b.box(side*.279,.04,x(i),.009,.002,.004,black);
     b.box(0,.042,x(i)+side*.013,.454,.002,.008,steel)
   }
 }
 b.fold(.098,.049,.266,.143,.003,.051,black);
 b.box(.098,.051,.266,.002,.001,.04,steel,0,-.33);
 if(globalThis.document?.createElement)b.sign(work(null,m),-.102,.05,.266,.222,.042,'#193746','#d9e9e9',0,true);
 // The machine side is keyed so a removable cassette has one orientation.
 b.box(-.2,.05,-.266,.044,.002,.042,0xffae32);
 b.box(-.2,.051,-.266,.022,.002,.01,black);
 for(let i=0;i<columns;i++)b.box(x(i),.05,-.266,.034,.002,.005,bright);
 return b.done()
}

// The cassette, including its pocket liners, fits the blue lot tote. The
// indexing pallet and its metrology lift stay on the rollers at handoff.
function cassette(radius,bed,{x,z,capacity,pitch}){
 const b=new Parts(),face=new T.Shape();
 const outer=Math.min(pitch/2-.0015,radius+.009);
 b.fold(0,.0465,0,.246,.007,.246,black);
 face.moveTo(-.119,-.119);face.lineTo(.119,-.119);face.lineTo(.119,.119);face.lineTo(-.119,.119);face.closePath();
 for(let i=0;i<capacity;i++){
   const hole=new T.Path();
   hole.absarc(x(i),-z(i),radius+.0014,0,Math.PI*2,true);
   face.holes.push(hole)
 }
 const deck=new T.Mesh(new T.ExtrudeGeometry(face,{curveSegments:12,depth:.013,bevelEnabled:false}),
   new T.MeshStandardMaterial({color:0x188b90,metalness:.48,roughness:.31}));
 deck.rotation.x=-Math.PI/2;deck.position.y=bed;deck.receiveShadow=true;deck.userData.own=true;b.root.add(deck);
 const liner=new T.InstancedMesh(new T.LatheGeometry([
   new T.Vector2(radius+.001,0),new T.Vector2(radius+.001,.013),
   new T.Vector2(radius+.0025,.0145),new T.Vector2(outer,.0145),new T.Vector2(outer,.013)
 ],28),new T.MeshStandardMaterial({color:steel,metalness:.64,roughness:.31,side:T.DoubleSide}),capacity);
 const matrix=new T.Matrix4();
 for(let i=0;i<capacity;i++)liner.setMatrixAt(i,matrix.makeTranslation(x(i),bed,z(i)));
 liner.userData.own=true;liner.receiveShadow=true;b.root.add(liner);
 for(const d of [-1,1]){
   b.fold(d*.121,.057,0,.004,.016,.246,bright);
   b.fold(0,.057,d*.121,.238,.016,.004,bright);
   for(const a of [-1,1])b.tube(d*.115,.064,a*.115,.007,.004,slate)
 }
 return b.done()
}

// A vacuum-formed egg crate. The lip blends from a circular well into a
// square boundary with raised corner posts and a lower saddle between
// neighbours. The small foot of each cup sits directly on the rollers.
function cupShape(radius,bed,pitch){
 const pos=[],col=[],index=[],sides=32;
 const shadow=new T.Color(0x154377),body=new T.Color(0x2974bb);
 const soft=new T.Color(0x4c99d7),edge=new T.Color(0x87c9f1);
 for(let i=0;i<sides;i++){
   const a=2*Math.PI*i/sides,c=Math.cos(a),s=Math.sin(a);
   const rim=pitch*.5/Math.max(Math.abs(c),Math.abs(s));
   const post=Math.abs(2*c*s)**3;
   const section=[
     [0,bed,shadow],[radius-.002,bed,shadow],[radius+.001,bed+.002,body],
     [radius+.0015,.028,body],[.022,.039,soft],
     [.022+.7*(rim-.022),.045+.011*post,edge],[rim,.046+.015*post,edge],
     [rim,.043+.015*post,soft],[.0235,.038,body],[.0225,.015,body],
     [.02,.004,soft],[.017,.002,body],[0,.002,shadow]
   ];
   const n=section.length,next=(i+1)%sides*n;
   section.forEach(([r,y,tint],j)=>{
     pos.push(r*c,y,r*s);col.push(tint.r,tint.g,tint.b);
     const k=i*n+j,l=next+j;
     if(j<n-1)index.push(k,l,k+1,l,l+1,k+1)
   })
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('color',new T.Float32BufferAttribute(col,3));
 g.setIndex(index);g.computeVertexNormals();
 return g
}

function handBin(m,radius,bed,{x,z,capacity,pitch}){
 const b=new Parts(),blue=0x2361a2,rim=0x4a97dc,orange=0xffac46;
 const cups=new T.InstancedMesh(cupShape(radius,bed,pitch),
   new T.MeshStandardMaterial({vertexColors:true,metalness:0,roughness:.32,side:T.DoubleSide}),capacity);
 const mat=new T.Matrix4();
 for(let i=0;i<capacity;i++)cups.setMatrixAt(i,mat.makeTranslation(x(i),0,z(i)));
 cups.name='Molded pockets';cups.userData.own=true;cups.receiveShadow=true;
 b.root.add(cups);
 // Stiffened side flanges, thumb grips and gussets. Leave the underside
 // open to show the individual wells and let the operator grip the rim.
 for(const d of [-1,1]){
   b.fold(d*.12,.052,0,.005,.021,.242,blue);
   b.fold(d*.12,.062,0,.006,.004,.244,rim);
   b.fold(0,.052,d*.12,.238,.021,.005,blue);
   b.fold(0,.062,d*.128,.246,.004,.02,rim);
   b.fold(0,.058,d*.136,.246,.007,.004,blue);
   b.fold(d*.12,.058,0,.006,.012,.089,orange);
   for(let i=-3;i<=3;i++)b.box(d*.1226,.059,i*.011,.0008,.008,.002,0xf88129);
   for(let i=-2;i<=2;i++){
     b.fold(d*.119,.034,i*pitch,.004,.024,.004,rim);
     b.fold(i*pitch,.033,d*.119,.004,.024,.004,rim)
   }
 }
 b.fold(.064,.0646,.128,.093,.001,.018,black);
 b.box(.064,.0656,.128,.001,.001,.014,steel,0,-.33);
 if(globalThis.document?.createElement){
   const name=Number.isInteger(m.id)?work(null,m):features(m).job.code;
   b.sign(name,-.054,.065,.128,.122,.017,'#162d49','#f4f1db',0,true)
 }
 return b.done()
}

export function swissTray(m,cart=false){
 const manual=m.auto===false,bed=manual?.018:.05;
 const slots=grid(m),{x,z,pitch,capacity:limit}=slots;
 const root=cart||manual?new T.Group():pallet(m,slots),payload=new T.Group();
 root.name=manual?'Swiss hand bin':'Swiss indexing cassette';
 root.bottom=manual?.002:.043;
 root.pocket=i=>[x(i),z(i)];
 const {scale,base,job,x:radius,measure}=features(m),g=job.geometry;
 // Magnify loose parts uniformly within their pockets. The raised part
 // uses exactly the same top face, diameters and bore as the gauge program.
 const factor=(manual?Math.min(.039/g.diameterMM,.096/g.lengthMM):.003)/scale;
 const tray=manual?handBin(m,radius*factor,bed,slots):cassette(radius*factor,bed,slots);
 let show;
 if(manual){
   const display=new T.Group();
   display.scale.set(.65,1,.37);
   display.position.set(0,.0146,.128-.266*.37);
   tray.add(display);show=counter(display)
 }else show=cart?()=>{}:counter(root);
 const clearance=(pitch-.001-radius*factor)/radius;
 const clearHeight=g.lengthMM*scale*factor/(base-bed);
 const part=finishedTurn(m,metals[m.material].metal,scale);
 const pieces=new T.InstancedMesh(part.geometry,part.material,limit);
 pieces.boundingSphere=new T.Sphere(new T.Vector3(0,.17,0),.46);
 pieces.userData.own=true;pieces.receiveShadow=true;
 tray.add(pieces);payload.add(tray);root.add(payload);root.payload=payload;
 const push=new Parts();
 push.tube(0,.5,0,Math.min(manual?.014:.022,radius*factor*1.6),1,steel);
 push.tube(0,.94,0,Math.min(manual?.022:.036,radius*factor*2),.12,slate);
 const piston=push.done();piston.name='Gauge lift pin';piston.position.y=manual?0:bed;root.add(piston);
 root.traverse(o=>o.castShadow=false);
 const matrix=new T.Matrix4(),size=new T.Vector3();
 function seat(i,dx=0,dy=0,dz=0,s=factor){
   matrix.makeRotationZ(Math.PI/2).scale(size.setScalar(s)).setPosition(x(i)+dx,bed+dy,z(i)+dz);
   pieces.setMatrixAt(i,matrix)
 }
 for(let i=0;i<limit;i++)seat(i);
 let last=-1,height=0,entry=1;
 // Read the same instanced pose used for drawing, including the cassette
 // slide, pickup motion and any parent transforms. The local part axis
 // runs from the seating face along +X before rotation into the pocket.
 root.partCenter=(out=new T.Vector3(),index=last<0?root.filled-1:last,along=.5)=>{
   if(!Number.isInteger(index)||index<0||index>=root.filled)return null;
   pieces.getMatrixAt(index,matrix);
   pieces.updateWorldMatrix(true,false);
   return out.set(g.lengthMM*scale*along,0,0).applyMatrix4(matrix).applyMatrix4(pieces.matrixWorld)
 };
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
   const travel=index<0?0:ease(lift,0,.4),rise=index<0?0:ease(lift,.4,1);
   tray.position.set(-x(index)*travel,0,-z(index)*travel);
   piston.visible=rise>0;piston.scale.y=(manual?bed:0)+(base-bed)*rise;
   let magnification=factor;
   if(index>=0){
     // The presentation scale can only grow to full inspection size
     // once the shoulder clears the neighbouring parts.
     const maxScale=clearance+(1-clearance)*ease(rise,clearHeight,1);
     magnification=Math.min(maxScale,factor+(1-factor)*rise);
     seat(index,0,(base-bed)*rise,0,magnification);
   }
   if(count&&arrival<1){
     const i=count-1,across=1-ease(arrival,0,.67);
     const dy=(.12-bed)*(1-ease(arrival,.67,1))+.064*Math.sin(Math.PI*arrival);
     seat(i,((manual?-.24:-.235)-x(i))*across,dy,-z(i)*across)
   }
   // Clear the flange, but close the jaws on the narrower nose.
   root.partRadius=radius*magnification;
   root.gripRadius=.5*measure*scale*magnification;
   pieces.instanceMatrix.needsUpdate=true;
   last=index;height=lift;entry=arrival
 };
 root.fill(0);
 return root
}
