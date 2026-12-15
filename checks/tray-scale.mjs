import assert from 'node:assert/strict';
import {Box3,Matrix4,Vector3} from 'three';
import {features,top} from '../src/probing.mjs';
import {fixture,workpiece} from '../src/inspection.js';
import {swissTray} from '../src/swiss-tray.js';
import {trayLayout} from '../src/tray-layout.mjs';
import {envelope} from '../src/shipping.mjs';
import {packingBox} from '../src/packing-tray.js';
import {cartonCapacity,cartonDefaults} from '../src/carton-fit.mjs';
import {initial,insert,unit} from '../src/shop.mjs';
import {emptyFloor} from '../src/shops.mjs';
import {floor} from './people-floor.mjs';

const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' vs '+b);
const bounds=o=>new Box3().setFromObject(o);
const size=(box,dims)=>box.getSize(new Vector3()).toArray().forEach((v,i)=>near(v,dims[i]));
const settings=cartonDefaults();
for(const kind of ['swiss','turn','mill','five'])for(let job=0;job<3;job++){
 const m={kind,job,id:1,batch:1,material:0};
 const {base,x,z}=features(m),part=workpiece(m),box=bounds(part);
 assert.deepEqual(part.children,[part.payload]);
 size(box,[2*x,top-base,2*z]);
 near(box.min.y,base);near(box.max.y,top);
 near(part.partCenter().y,(base+top)/2);
 near(bounds(fixture(m)).max.y,base);
 const dims=envelope(m);
 const carton=packingBox(settings,dims,cartonCapacity(settings,dims,1),m);
 size(bounds(carton.piece),carton.pieceSize);
}

// Measure the transformed vertices' bounding boxes at the pocket, on
// the moving indexer and up at the ruby. A scaled lift would fail here.
for(let job=0;job<3;job++)for(const auto of [true,false]){
 const m={kind:'swiss',job,id:1,batch:1,material:0,auto};
 const {base,job:drawing}=features(m);
 const {side,diameter,clearance,capacity}=trayLayout(m);
 const d=diameter*.001,h=drawing.geometry.lengthMM*.001;
 assert.equal(capacity,side*side);
 m.tray={size:capacity};
 const good=swissTray(m,true),reject=swissTray(m,true,'hold');
 good.position.y-=good.bottom;
 for(let i=0;i<capacity;i++)assert.deepEqual(good.pocket(i),reject.pocket(i));
 for(const tray of [good,reject]){
   const pieces=tray.getObjectByName('Pocketed '+drawing.code);
   pieces.geometry.computeBoundingBox();
   for(const lift of tray===good?[0,.2,.4,.8,1]:[0]){
     const index=2;
     tray.fill(capacity,index,lift);
     assert.equal(pieces.count,capacity);
     pieces.updateWorldMatrix(true,false);
     const centers=[];
     for(let i=0;i<capacity;i++){
       const matrix=new Matrix4();
       pieces.getMatrixAt(i,matrix);
       const box=pieces.geometry.boundingBox.clone().applyMatrix4(matrix.premultiply(pieces.matrixWorld));
       size(box,[d,h,d]);
       const c=box.getCenter(new Vector3());
       near(c.distanceTo(tray.partCenter(new Vector3(),i)),0);
       if(i!==index||!lift)near(box.min.y,tray.bed+tray.position.y);
       else if(lift===1){
         near(box.min.y,base);near(box.max.y,top);near(c.x,0);near(c.z,0);
         const lift=tray.getObjectByName('Gauge lift pin');
         assert(lift.visible);near(bounds(lift).max.y,base)
       }
       for(const v of centers)assert(Math.hypot(c.x-v.x,c.z-v.z)>=d+clearance*.001-1e-7);
       centers.push(c)
     }
   }
 }
}

// A failure is counted at cutoff but is absent from quarantine until
// the production tray completes inspection. Retiring it must not clone it.
{
 const p=emptyFloor(initial());
 insert(p,{...unit('swiss',1),route:[],finishing:[],outside:false});
 const m=p.bays[0],t=m.tray;
 m.done=m.held=1;t.held=t.count=1;
 const scene=floor(p),tray=scene.world.getObjectByName('Swiss HOLD tray');
 scene.draw();assert.equal(tray.filled,0);
 t.held=t.count=0;t.loads.push({n:1,qty:1,bad:1,h:true,t:0,waiting:false,size:t.size});
 scene.draw();assert.equal(tray.filled,0);
 t.loads.length=0;
 scene.draw();assert.equal(tray.filled,1);
 m.done=m.held=t.size;scene.draw();assert.equal(tray.filled,t.size);
 m.done=m.held=t.size+1;scene.draw();assert.equal(tray.filled,1)
}
console.log('12 drawings measured from loose part to carton, 6 Swiss tray pairs, final QC quarantine verified');
