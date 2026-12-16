import assert from 'node:assert/strict';
import {Matrix4,Raycaster,Vector3} from 'three';
import {millPractice} from '../src/mill-practice.mjs';
import {millPose,millScale as mm} from '../src/mill-path.mjs';
import {sizes} from '../src/sizes.mjs';
import {milling} from '../src/milling.js';

const near=(a,b)=>assert(Math.abs(a-b)<1e-7,a+' vs '+b);
const rad=Math.PI/180;
for(const kind of ['mill','five'])for(const {id:size} of sizes[kind])for(let job=0;job<3;job++){
 const m={kind,size,job,material:job},c=millPractice(m);
 const {axes,program,origin,home,limits,validate}=c;
 assert.deepEqual(axes,kind==='five'?['X','Y','Z','B','C']:['X','Y','Z']);
 assert.equal(home.Z,program.zHome);assert(home.Z>origin.Z);
 assert.equal(validate(origin,home),null);
 for(const k of axes){
   const [lo,hi]=limits[k];
   assert.equal(validate(home,{...home,[k]:lo}),null);
   assert.equal(validate(home,{...home,[k]:hi}),null);
   for(const n of [NaN,lo-.1,hi+.1])assert(validate(origin,{...origin,[k]:n}))
 }
 for(const [i,b] of program.blocks.entries()){
   const t=b.start+b.seconds/2;
   assert.deepEqual(c.auto(t,i),millPose(t/program.duration,m))
 }
 const position={...origin,X:14,Y:-17,Z:11};
 const pose=c.manual(position,-1000,-1.4);
 assert.deepEqual(pose.axes,position);
 assert.equal(pose.rpm,-1000);assert.equal(pose.spin,-1.4);
 assert(!pose.contact&&!pose.rapid&&!pose.done&&!pose.ipm&&!pose.travel);
 near(pose.tip,11*mm);near(pose.table[0],-14*mm);near(pose.table[2],-17*mm);
 if(kind!=='five')continue;
 const high={...origin,B:110,C:360,Z:150},low={...origin,Z:2};
 assert.equal(validate(origin,high),null);
 assert.equal(validate(high,origin),null);
 assert.equal(validate(high,{...high,C:-360}),null);
 // Both endpoints are accessible, but the table catches up with a
 // simultaneous retract starting close to the stock. Check both ways.
 assert.equal(validate(origin,low),null);
 assert.match(validate(low,high),/Z.*mm/);
 assert.match(validate(high,low),/Z.*mm/);
 assert.match(validate(origin,{...origin,B:90}),/Z.*mm/);
 assert.match(validate(high,{...high,Z:30}),/Z.*mm/);
 // Endpoint tests alone also miss a constant-Z sweep past a crest.
 const a={...origin,Z:134,B:80},b={...a,B:90};
 assert.equal(validate(a,a),null);assert.equal(validate(b,b),null);
 assert(validate(a,b))
}

// Check the actual trunnion assembly, including instanced fixture solids.
// The C platter turns under B. A spherical bound covers every C position,
// while each vertex of the fixed cradle sweeps a circle around the journals.
globalThis.document={documentElement:{dataset:{}},createElement:()=>({getContext:()=>({fillRect(){},fillText(){}})})};
const m={kind:'five',size:'umc500',job:0,material:0},c=millPractice(m),cut=milling(m);
delete globalThis.document;
const blank=cut.root.getObjectByName('Mill workpiece'),rotor=blank.parent,pivot=rotor.parent,table=pivot.parent;
function set(position){
 const pose=c.manual(position,0,0);
 cut.update(0,0,false,null,null,0,pose);
 cut.root.updateMatrixWorld(true);
 near(pivot.rotation.z,-position.B*rad);near(rotor.rotation.y,position.C*rad);
 near(table.position.x,-position.X*mm);near(table.parent.position.z,position.Y*mm);
 near(cut.root.getObjectByName('Holder '+pose.magazine.spindle).position.y,c.program.stockY+position.Z*mm)
}
set(c.origin);
const datum=pivot.getWorldPosition(new Vector3());
function deck(x,z){
 const ray=new Raycaster(datum.clone().add(new Vector3(x,0,z)),new Vector3(0,-1,0));
 return ray.intersectObjects(table.children.filter(o=>o!==pivot),true)[0].distance
}
near(deck(0,0),.232);near(deck(.23,0),.183);near(deck(0,.22),.183);
const matrix=new Matrix4(),instance=new Matrix4(),v=new Vector3();
let reach=0;
for(const root of pivot.children)root.traverse(o=>{
 if(!o.isMesh)return;
 const points=o.geometry.attributes.position;
 for(let n=0;n<(o.isInstancedMesh?o.count:1);n++){
   matrix.copy(o.matrixWorld);
   if(o.isInstancedMesh){o.getMatrixAt(n,instance);matrix.multiply(instance)}
   for(let i=0;i<points.count;i++){
     v.fromBufferAttribute(points,i).applyMatrix4(matrix).sub(datum);
     const radius=root===rotor?v.length():Math.hypot(v.x,v.y);
     if(root===rotor||radius>.183)assert(Math.abs(v.z)<.216);
     reach=Math.max(radius,reach)
   }
 }
});
assert(reach>.210&&reach<.226&&reach<deck(0,0)-.01);
for(const B of [-35,-15,30,90,110])for(const C of [-360,-90,45,270,360]){
 const pos={...c.home,X:53,Y:-23,Z:150,B,C};
 assert.equal(c.validate(c.origin,pos),null);
 set(pos);
 const corner=blank.localToWorld(new Vector3(.09,0,.062)).sub(datum);
 const lateral=.09*Math.cos(C*rad)+.062*Math.sin(C*rad);
 near(corner.x,lateral*Math.cos(B*rad)+.079*Math.sin(B*rad)-.053);
 near(corner.y,.079*Math.cos(B*rad)-lateral*Math.sin(B*rad));
 near(corner.z,-.09*Math.sin(C*rad)+.062*Math.cos(C*rad)-.023)
}
console.log('PASS · VF and UMC manual poses, home references, coordinated B/Z clearance and trunnion relief');
