import assert from 'node:assert/strict';
import {Box3,Vector3,Matrix4} from 'three';
import {cartonCapacity,cartonDefaults,cartonLayout,cartonSeat,cartonSize} from '../src/carton-fit.mjs';
import {packingBox} from '../src/packing-tray.js';
import {release} from '../src/models.js';
import {drawing} from '../src/workpieces.mjs';
import {envelope} from '../src/shipping.mjs';

const close=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' != '+b);
function check(m,settings){
 const dims=envelope(m),n=cartonCapacity(settings,dims,drawing(m).weight);
 const {target,pieceSize,perLayer,axes}=cartonLayout(settings,dims,n);
 const box=packingBox(settings,dims,n,m);
 const bounds=new Box3().setFromObject(box.piece,true);
 bounds.getSize(new Vector3()).toArray().forEach((v,i)=>close(v,pieceSize[i]));
 bounds.getCenter(new Vector3()).toArray().forEach(v=>close(v,0));
 let copies;
 box.root.traverse(o=>{if(o.geometry===box.piece.children[0].geometry)copies=o});
 assert.equal(copies.count,0);
 const pose=new Matrix4(),seen=new Set();
 for(let i=0;i<n;i++){
   box.show(i+1);box.root.updateMatrixWorld();
   assert.equal(copies.count,i%perLayer+1);
   copies.getMatrixAt(i%perLayer,pose);
   const position=new Vector3().setFromMatrixPosition(pose).applyMatrix4(copies.matrixWorld);
   position.toArray().forEach((v,j)=>close(v,target(i)[j]));
   const [x,y,z]=target(i),[u,h,w]=pieceSize;
   assert(Math.abs(x)+u/2+.003<=settings.length/2000+1e-8);
   assert(Math.abs(z)+w/2+.003<=settings.width/2000+1e-8);
   assert(y-h/2>=.009-1e-8&&y+h/2<=settings.height/1000+.003+1e-8);
   seen.add(target(i).join())
 }
 assert.equal(seen.size,n);
 box.show(n,1);
 const closed=new Box3().setFromObject(box.root,true).getSize(new Vector3());
 closed.toArray().forEach((v,i)=>assert(Math.abs(v-box.size[i])<.002));
 release(box.root);release(box.piece);
 return axes
}

// Every drawing uses its finished geometry at 1:1 scale. The default
// cartons include both single-layer Swiss packs and multilayer lots.
for(const kind of ['swiss','turn','mill','five']){
 for(let job=0;job<3;job++)check({kind,job,material:drawing({kind,job}).grade},cartonDefaults())
}

// Exact fit after padding forces each of the six plate orientations.
const plate={kind:'mill',job:0,material:0},dims=envelope(plate);
for(let x=0;x<3;x++)for(let y=0;y<3;y++)if(y!==x){
 const z=3-x-y;
 const size={...cartonDefaults(),length:dims[x]+6,height:dims[y]+6,width:dims[z]+6};
 assert.deepEqual(check(plate,size),[x,y,z]);
 assert.equal(cartonCapacity({...size,height:size.height-1},dims,1),0)
}
for(const [axis,side] of ['length','height','width'].entries()){
 const size={...cartonDefaults(),length:18,height:18,width:18,[side]:31};
 const axes=check({kind:'swiss',job:0,material:1},size);
 assert.equal(axes[axis],0)
}

// Each upper carton sits directly on its own lower carton. Missing
// dimensions in old saves always use the original 360 x 260 x 180 mm.
const lot={sizes:[null,[540,370,430],[275,166,120],[320,180,90],[300,300,250],[480,250,310]]};
assert.deepEqual(cartonSize(),[.37,.197,.27]);
for(let i=0;i<6;i++){
 const [x,y,z]=cartonSeat(null,i),[u,h,w]=cartonSeat(lot,i+6);
 close(x,u);close(z,w);close(y+cartonSize(lot.sizes[i])[1],h);
 assert(Math.abs(x)+.38/2<.64&&Math.abs(z)+.55/2<.61)
}
console.log('Carton fit, workpiece geometry, stacked layers and mixed pallet heights passed.');
