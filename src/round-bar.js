import * as T from 'three';
import {barLength} from './drive.mjs';
import {barRackCapacity} from './materials.mjs';
import {metals} from './ops.mjs';
import {Parts} from './models.js';

// Metres throughout the material path. Only the cutaway inside the
// lathe magnifies a workpiece. The long axis of every loose bar is X.
export {barLength};
export const barDiameter=m=>m.stock.diameter*.0254;
export const supportTop=.108;
export function barSlot(m,j){
 const d=barDiameter(m),k=j%12;
 // Fill from the centre out, so short orders are balanced about the
 // centre of the saddles. The next layer sits directly on the first.
 return [(k%2?1:-1)*(.5+Math.floor(k/2))*Math.max(.052,d+.003),supportTop+d*(Math.floor(j/12)+.5)]
}

export function barModel(m,n=1){
 const root=new T.Group(),matrix=new T.Matrix4();
 const shape=new T.CylinderGeometry(.5,.5,1,20).rotateZ(-Math.PI/2);
 const finish=new T.MeshStandardMaterial({roughness:.32,metalness:.58});
 const bars=new T.InstancedMesh(shape,finish,n);
 bars.name='Round stock';bars.userData.own=true;
 bars.count=0;bars.castShadow=true;
 root.add(bars);
 let old=[],diameter,grade;
 root.update=(job,poses)=>{
   const d=barDiameter(job),count=Math.min(n,poses.length);
   const resize=diameter!==d;
   if(grade!==job.material){
     grade=job.material;
     finish.color.setHex(metals[grade].metal);
     finish.emissive.copy(finish.color).multiplyScalar(.15)
   }
   let dirty=resize||bars.count!==count;
   for(let i=0;i<count;i++){
     const [x,y,z,length=barLength]=poses[i],prior=old[i];
     if(!resize&&prior&&prior[0]===x&&prior[1]===y&&prior[2]===z&&prior[3]===length)continue;
     bars.setMatrixAt(i,matrix.makeScale(length,d,d).setPosition(x,y,z));
     old[i]=[x,y,z,length];dirty=true
   }
   if(dirty){
     bars.count=count;bars.instanceMatrix.needsUpdate=true;
     bars.boundingBox=bars.boundingSphere=null;diameter=d
   }
   Object.assign(root.userData,{barCount:count,diameter:d,grade})
 };
 if(m)root.update(m,[]);
 return root
}

// The same sleepered bundle changes parent at the vendor deck, forks
// and cantilever shelf. The forklift always enters between the sleepers.
export function barBundle(){
 const root=new T.Group(),wood=new Parts(),stock=barModel(null,barRackCapacity);
 // A dark lined carrier bridges the timber supports under slender rod.
 // Its underside clears the tines. Both ends stay open for long stock.
 wood.fold(0,.093,0,3.449,.022,.649,0x41617a);
 wood.box(0,.106,0,3.443,.004,.644,0x121f2c);
 for(const s of [-1,1]){
   wood.fold(0,.108,s*.327,3.458,.051,.014,0x2f526f);
   for(const x of [-1.54,-.82,.82,1.54]){
     wood.box(x,.112,s*.336,.112,.024,.004,0xf2a632);
     wood.box(x,.108,s*.335,.037,.023,.005,0x242d35)
   }
 }
 for(const end of [-1,1]){
   const x=end*1.424;
   wood.fold(x,.046,0,.122,.072,.682,0xba8045);
   for(const side of [-1,1]){
     wood.fold(x,.12,side*.33,.123,.062,.017,0xd69435);
     wood.box(x,.071,side*.342,.087,.031,.005,0x252f3b)
   }
 }
 root.add(wood.done(),stock);
 let last;
 root.update=(m,qty)=>{
   root.visible=qty>0;
   const key=[qty,m.material,m.stock.diameter].join('/');
   if(key===last)return;
   const poses=[];
   for(let j=0;j<Math.min(barRackCapacity,qty);j++){
     const [cross,y]=barSlot(m,j);
     poses.push([0,y,cross])
   }
   stock.update(m,poses);
   Object.assign(root.userData,stock.userData);last=key
 };
 return root
}
