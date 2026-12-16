import assert from 'node:assert/strict';
import {Box3,Matrix4,Vector3,PerspectiveCamera} from 'three';
import {Parts,body} from '../src/models.js';
import {initial,mx} from '../src/shop.mjs';
import {sizes,machineSize} from '../src/sizes.mjs';
import {routePlan} from '../src/process-route.mjs';
import {guarding,bounds} from '../src/cells.js';
import {attendants} from '../src/attend.js';
import {millTender,robotCell} from '../src/handling.mjs';

const noop=()=>{};
globalThis.document={documentElement:{dataset:{}},createElement:()=>({getContext:()=>({
 fillRect:noop,fillText:noop,createRadialGradient:()=>({addColorStop:noop})
})})};
function cell(kind,options={},route=['wash','cmm','deburr'],staffed=[]){
 const p=initial(),i=p.bays.findIndex(a=>a.kind===kind),m=p.bays[i];
 Object.assign(m,{auto:true,route,finishing:route.map((_,j)=>({staffed:staffed.includes(j),assigned:true})),...options});
 const plan=routePlan(p,m,i),{z,rail}=plan;
 const cover=body(new Parts(),m);
 const scene={engines:new Map([[m.id,{cover}]]),tenders:new Map(),guardScreens:new Map(),delta:0};
 const walls=[],objects=[];
 const add=o=>objects.push(o);
 guarding(p,m,i,scene,add,(o,f)=>{add(o);f(o)},(x,oz,w,d)=>walls.push([x,oz-z,w,d]));
 const blocked=(x,dz)=>walls.some(([a,b,w,d])=>Math.abs(a-x)<w/2+.254&&Math.abs(b-dz)<d/2+.254);
 assert.equal(scene.tenders.size,Number(millTender(m)));
 const screens=scene.guardScreens.get(m.id)||[];
 assert.equal(!!screens.length,!!rail);
 assert.equal(!!objects.length,robotCell(m));
 const lamps=[];
 for(const o of objects)o.traverse(item=>{if(item.isMesh&&item.material.userData.beacon)lamps.push(item)});
 assert.equal(lamps.length,Number(robotCell(m)),'One gate tower per guarded cell, even on shared rails');
 if(lamps.length){
   const [gate]=lamps,cnc=cover.children.find(o=>o.material?.userData.beacon),camera=new PerspectiveCamera();
   assert.equal(gate.geometry,cnc.geometry);
   assert.equal(gate.geometry.type,'CylinderGeometry');
   assert((millTender(m)?scene.tenders.get(m.id).front:screens).includes(gate.parent));
   const colors=[0x17ff66,0xffda0e,0xff3025];
   for(const [i,state] of ['production','idle','alarm'].entries()){
     cover.signal.set(state);
     assert(gate.visible&&cnc.visible);
     assert.equal(gate.material,cnc.material);
     assert.equal(gate.material.color.getHex(),colors[i]);
     assert(gate.position.z>z+1.5&&gate.position.z<z+2.31);
     const top=millTender(m)?2.251:2.242;
     assert(Math.abs(gate.position.y-top-.239-i*.093)<1e-6);
     for(const night of [0,1]){
       cover.signal.night(night);cover.signal.frame(camera,.03);
       assert.equal(gate.children.length,2,'No lid reflection floating above a fence');
       for(const [j,sprite] of gate.children.entries()){
         assert(sprite.isSprite&&sprite.material.userData.beacon);
         assert.equal(sprite.visible,j===0||!!night);
         assert(sprite.material.color.equals(gate.material.color));
         assert(sprite.scale.equals(cnc.children[j].scale))
       }
     }
     cover.signal.set('off');assert(!gate.visible&&!cnc.visible)
   }
 }
 if(rail){
   const {right}=bounds(m,plan);
   for(const x of [rail.home-.38,rail.end+.38]){
     assert(x<right-.04);
     assert(blocked(x,2.30),'Walk must stop at the rail screen')
   }
   assert(blocked(right,1.66));
   assert(screens.every(o=>objects.includes(o)));
   const mat=new Matrix4(),box=new Box3();
   // Inspect individual beams, uprights and screens, including the
   // instanced members. Keep a clear tunnel for the belt and loaded pallet.
   for(const screen of screens){
     screen.updateMatrixWorld();
     screen.traverse(o=>{
       if(!o.geometry||o.isSprite)return;
       o.geometry.computeBoundingBox();
       for(let j=0;j<(o.isInstancedMesh?o.count:1);j++){
         if(o.isInstancedMesh){o.getMatrixAt(j,mat);mat.premultiply(o.matrixWorld)}
         else mat.copy(o.matrixWorld);
         box.copy(o.geometry.boundingBox).applyMatrix4(mat);
         if(kind==='swiss'){
           // The gate track and feet overhang toward the aisle only.
           const {w,d}=machineSize(m),overhang=box.min.z>z+d/2+.28?.12:.02;
           assert(box.min.x>=mx+w/2-overhang,'Guard crosses Swiss enclosure or magazine')
         }
         assert(box.min.z>=z+.445||box.max.z<=z-.445||box.max.y<.658||box.min.y>1.50)
       }
     })
   }
 }
 return {m,plan,blocked,leaf:screens.find(o=>o.name==='Process cell sliding gate')}
}

for(const kind of ['swiss','mill','five']){
 const options={auto:kind==='swiss',postRobot:true};
 const shut=cell(kind,options),open=cell(kind,{...options,guard:'open'});
 const x=shut.leaf.position.x;
 assert(shut.blocked(x,1.09));
 assert(!open.blocked(x,1.09));
 assert(open.leaf.position.z-shut.leaf.position.z>.75);
 assert(cell(kind,{...options,guard:'reset'}).blocked(x,1.09))
}
cell('swiss',{auto:false,barRobot:true});
for(const {id:size,d} of sizes.swiss){
 const c=cell('swiss',{size,job:1,guard:'open'}),x=c.leaf.position.x;
 if(d<1.2)assert(c.blocked(x,.62),'Compact enclosure meets the rail gate');
 assert(!c.blocked(x,1.1),'Side entrance stays clear')
}
cell('swiss',{tray:{size:1,loads:[],picks:[]}});
cell('swiss',{tray:{size:1,loads:[{size:16}],picks:[]}});
cell('swiss',{},[]);
cell('five',{postRobot:false});
cell('mill',{},['deburr'],[0]);
cell('mill',{auto:false,postRobot:false});
for(const kind of ['mill','five']){
 const {m,plan}=cell(kind,{},['wash','blast','deburr'],[0,2]);
 // The arm now hands a loose part to the last staffed station too.
 assert(plan.times[2].x<bounds(m,plan).right&&bounds(m,plan).right<plan.times[2].x+.61)
}

// On a hand-tended mill with a downstream robot, check the operator's
// actual shoulder, elbow and foot positions through the carry and return.
const point=new Vector3();
for(const kind of ['mill','five'])for(const {id:size} of sizes[kind]){
 const {m,plan}=cell(kind,{size,auto:false,postRobot:true},['wash','deburr','cmm','optical','blast']);
 const engine={},limit=bounds(m,plan).left-.04;
 attendants(m,0,engine,{tenders:new Map(),trays:new Map()},noop);
 const {root}=engine.attendant;
 for(let j=0;j<=180;j++){
   engine.attendant.update(28+j*.05);
   root.updateMatrixWorld();
   root.traverse(o=>{
     if(!o.geometry||o.geometry.type==='PlaneGeometry')return; // foot shadows
     const vertices=o.geometry.attributes.position;
     for(let n=0;n<vertices.count;n++){
       point.fromBufferAttribute(vertices,n).applyMatrix4(o.matrixWorld);
       if(point.x>=limit)assert.fail(size+' operator crosses process guard')
     }
   })
 }
 assert(plan.start<limit&&mx+machineSize(m).w/2<limit)
}
console.log('PASS · Swiss and mill process guards, synchronized gate towers, tray changeover, belt clearance, Walk gates and hand-tended mills');
