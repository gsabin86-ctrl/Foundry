import assert from 'node:assert/strict';
import {Group,PerspectiveCamera,OrthographicCamera,Box3,Raycaster,Vector3} from 'three';
import {Parts,release} from '../src/models.js';
import {services} from '../src/amenities.js';
import {pickBox,shopTargets} from '../src/picking.js';
import {detailPass} from '../src/detail.js';
import {cameraState,defaultDemo,Shops,shelfKey} from '../src/shops.mjs';
import {capacity} from '../src/ops.mjs';
import {apronBounds} from '../src/apron.mjs';
import {facilityLayout} from '../src/facility-layout.mjs';
import {itinerary} from '../src/cinema-path.mjs';

// Old route defaults disappear once. Explicit choices survive subsequent loads.
const shop=defaultDemo();
assert.equal(cameraState().layers.flow,false);
let source=JSON.stringify({shops:[{plan:shop,state:{layers:{flow:true},scale:7}}]});
const storage={getItem:key=>key===shelfKey?source:null,setItem:(key,s)=>{source=s}};
const loaded=new Shops(storage);
assert.equal(loaded.current.state.layers.flow,false);
assert.equal(loaded.current.state.scale,7);
assert(loaded.save(shop,{layers:{flow:true}}));
assert.equal(new Shops(storage).current.state.layers.flow,true);
const site=apronBounds(shop);
assert.equal(site.west,-site.east);
const {washrooms,offices}=facilityLayout(shop);
assert.deepEqual(washrooms.slice(0,capacity(shop).wc).map(w=>w.type),['men','women']);
assert.equal(offices.length,3);
assert(offices[0].z-offices[0].d/2-washrooms[1].z-washrooms[1].d/2>3);
assert(itinerary(shop).some(s=>s.key==='offices'));
shop.depth=40;
assert(!itinerary(shop).some(s=>s.key==='offices'));
assert.equal(capacity(shop).wc,1);

// Test the actual eye-level sightline, including the exposed return
// beside a narrower third restroom and a shop without an office.
const noop=()=>{},gradient=()=>({addColorStop:noop});
globalThis.document={documentElement:{dataset:{}},createElement:()=>({getContext:()=>({
 fillRect:noop,fillText:noop,createRadialGradient:gradient,createLinearGradient:gradient,
 save:noop,restore:noop,translate:noop,scale:noop,beginPath:noop,rect:noop,clip:noop
})})};
for(const wc of [1,2,3]){
 const p=wc===1?shop:defaultDemo();
 Object.assign(p.shop,{autoWC:false,wc});
 const {washrooms,offices}=facilityLayout(p);
 const scene=new Group();
 scene.add(services(p,(x,z,w,d,h,id,label,base=0)=>{
   if(id!=null)pickBox(scene,id,label,x,base+h/2,z,w,h,d)
 },(o,update)=>{scene.add(o);update(o,0)}));
 scene.updateMatrixWorld();
 for(const room of washrooms.slice(0,wc)){
   for(const u of [-.4,0,.4]){
     const eye=new Vector3(room.x+room.w*u,1.65,room.z+room.d/2+.25);
     const sight=new Raycaster(eye,new Vector3(0,0,-1),0,.32);
     assert(sight.intersectObject(scene).length,room.type+' restroom has a gap')
   }
 }
 const drones=scene.getObjectsByProperty('name','Mini Whoop');
 assert.equal(drones.length,Number(offices.length>0));
 if(drones.length){
   const drone=drones[0],{seat:[x,z],door,key}=offices[0];
   const ducts=drone.children[0].children.find(m=>m.geometry.type==='LatheGeometry');
   assert.equal(ducts.count,4);
   const bounds=new Box3().setFromObject(ducts);
   assert(Math.abs(bounds.min.y-.786)<1e-6);
   assert(bounds.min.x>x+.38&&bounds.max.x<x+.59&&bounds.min.z>z-.88&&bounds.max.z<z-.287);
   const center=drone.getWorldPosition(new Vector3());
   assert(center.distanceTo(new Vector3(x+.49,.811,z-.48))<1e-6);
   const heading=new Vector3(door[0]+.055,.811,door[1]).sub(center).normalize();
   assert(heading.dot(drone.getWorldDirection(new Vector3()))>.999);
   const targets=shopTargets(scene,[]);
   const pick=(offset,point=center,reach=.002)=>{
     const ray=new Raycaster(point.clone().add(offset),offset.clone().normalize().negate()).ray;
     return targets.hit(ray,reach)?.target.id
   };
   const above=new Vector3(0,5,0);
   assert.equal(pick(new Vector3(-1,3,2)),'whoop');
   assert.equal(pick(new Vector3(5,.06,0)),key,'office wall blocks selection');
   const near=drone.localToWorld(new Vector3(.09,0,0));
   assert.equal(pick(above,near),key);
   assert.equal(pick(above,near,.05),'whoop','forgiving tap on a small control');
   drone.visible=false;
   assert.equal(pick(above),key,'no invisible target after takeoff')
 }
 release(scene)
}
delete globalThis.document;

// The same hardware is restored when crossing from a distant plan into
// the close camera. The projected size of the largest instance wins.
const root=new Group(),b=new Parts();
b.tube(0,0,0,.014,.06,0x333333);
b.tube(.1,0,0,.14,.09,0xffffff);
b.soft(0,.1,0,.1,.1,.1,0x223344);
b.fold(0,-.1,0,.15,.1,.1,0x224455);
root.add(b.done());root.updateMatrixWorld();
const meshes=b.root.children,full=meshes.map(o=>o.geometry),render=detailPass(root);
const view=(camera,height=800)=>{
 camera.updateProjectionMatrix();camera.updateMatrixWorld();
 render(null,root,camera,{height});
 return meshes.map(o=>o.geometry)
};
const aerial=new OrthographicCamera(-40,40,40,-40,.1,100);
const low=view(aerial);
for(const [i,g] of low.entries())assert.notEqual(g,full[i]);
aerial.zoom=60;
assert.deepEqual(view(aerial),full);
const lens=new PerspectiveCamera(45,1,.1,200);
lens.position.z=80;assert.deepEqual(view(lens),low);
lens.position.z=.55;assert.deepEqual(view(lens),full);
lens.position.z=29;const medium=view(lens)[0];
lens.position.z=27;assert.equal(view(lens)[0],medium);
assert.equal(meshes[0].count,2);
release(root);
console.log('PASS · clean floor, route persistence, balanced roads, office tour, Mini Whoop picking, room capacity and distance detail');
