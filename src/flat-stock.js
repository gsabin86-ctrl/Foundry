import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {drawing,stockLength} from './workpieces.mjs';
import {metals} from './ops.mjs';
import {flatCapacity as capacity} from './saw.mjs';
import {Parts} from './models.js';

// A bundle uses the carriage origin, with 12 ft lengths parallel to Z.
// Keep the original load size when removing bars so the rest stay seated.
const columns=4,supportTop=.08;
export function flatSeat(m,j,loaded){
 const layer=Math.floor(j/columns),row=Math.min(columns,loaded-layer*columns);
 const x=(j%columns-(row-1)/2)*.135;
 return [x,supportTop+(layer+.5)*drawing(m).geometry.thickness*.001]
}

export function flatBundle(){
 const root=new T.Group(),wood=new Parts(),matrix=new T.Matrix4();
 // The forks enter between the two cross timbers.
 for(const s of [-1,1])wood.fold(0,supportTop/2,s*1.34,.56,supportTop,.128,0xba8045);
 const stock=new T.InstancedMesh(new RoundedBoxGeometry(1,1,1,1,.008),
   new T.MeshStandardMaterial({roughness:.32,metalness:.58}),capacity);
 stock.name='Flat stock';stock.userData.own=true;
 stock.count=0;stock.castShadow=stock.receiveShadow=true;
 root.add(wood.done(),stock);
 let previous,layout;
 root.update=(m,qty,loaded=qty)=>{
   const count=Math.min(capacity,qty),part=drawing(m);
   root.visible=count>0;
   if(part===previous&&count===stock.count&&loaded===layout)return;
   const {height,thickness}=part.geometry;
   stock.material.color.setHex(metals[m.material].metal);
   stock.material.emissive.copy(stock.material.color).multiplyScalar(.15);
   matrix.makeScale(height*.001,thickness*.001,stockLength*.001);
   for(let j=0;j<count;j++){
     const [x,y]=flatSeat(m,j,loaded);
     stock.setMatrixAt(j,matrix.setPosition(x,y,0))
   }
   stock.count=count;stock.instanceMatrix.needsUpdate=true;
   stock.boundingBox=stock.boundingSphere=null;
   Object.assign(root.userData,{barCount:count,grade:m.material});
   previous=part;layout=loaded
 };
 return root
}
