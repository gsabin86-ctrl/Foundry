import assert from 'node:assert/strict';
import {Group,PerspectiveCamera,OrthographicCamera} from 'three';
import {Parts,release} from '../src/models.js';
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
console.log('PASS · clean floor, route persistence, balanced roads, office tour, room capacity and distance detail');
