import assert from 'node:assert/strict';
import {Box3,Matrix4,Vector3} from 'three';
import {ft,initial,unit,insert,tag,report,rnd} from '../src/shop.mjs';
import {capacity,finishDefaults} from '../src/ops.mjs';
import {emptyFloor,sawLoadingFloor} from '../src/shops.mjs';
import {sawLayout,barLength} from '../src/drive.mjs';
import {airX,airZ,utilityPlan,servicePanel,servicePole} from '../src/utility-layout.mjs';
import {switchboard,lines} from '../src/utilities.js';
import {Parts,release} from '../src/models.js';
import {productionBoard} from '../src/board.js';

function budgets(p){
 const {three,single,air}=utilityPlan(p),{power}=capacity(p),s=p.shop;
 const total=(drops,base)=>rnd(drops.reduce((v,t)=>v+t.load,base));
 assert.equal(total(three,s.base3),power[0][1]);
 assert.equal(total(single,s.base1),power[1][1]);
 assert.equal(single.length,power[2][1]);
 assert.equal(total(air,p.other),report(p).load);
 for(const t of [...three,...single,...air]){
   if(t.reserved){assert.equal(t.x,undefined);continue}
   assert(Math.abs(t.x)<p.width*ft/2&&Math.abs(t.z)<p.depth*ft/2&&t.y>0&&t.y<3.1,t.name)
 }
 for(const m of p.bays){
   const name=tag(m),motor=m.phase===3?three:single;
   assert.equal(motor.find(t=>t.name===name).load,m.amps);
   const scfm=m.flow+(m.auto?m.extra:0);
   assert.equal(air.find(t=>t.name===name)?.load||0,scfm)
 }
}

// Verify physical continuity of the instanced geometry from each source
// to its connection points, independent of label planes and roof supports.
function circuit(object,origin){
 const matrix=new Matrix4(),parts=[];
 for(const o of object.children.filter(o=>o.isInstancedMesh)){
   o.geometry.computeBoundingBox();
   for(let i=0;i<o.count;i++){
     o.getMatrixAt(i,matrix);
     assert(matrix.elements.every(Number.isFinite)&&matrix.determinant()>0);
     parts.push(o.geometry.boundingBox.clone().applyMatrix4(matrix).expandByScalar(.001))
   }
 }
 const reached=[new Box3(origin,origin)];
 for(const box of reached){
   for(let i=parts.length-1;i>=0;i--)if(box.intersectsBox(parts[i]))reached.push(...parts.splice(i,1))
 }
 return (x,y,z)=>reached.some(box=>box.containsPoint(new Vector3(x,y,z)))
}
function checkScene(p){
 const {x,z,d,w}=servicePanel(p),north=-p.depth*ft/2;
 assert(z-d/2<north+.3&&z+d/2<north+.7);
 assert(x-w/2>airX+2.177);
 const panel=new Parts();
 let hit;
 switchboard(panel,p,capacity(p).power,(...a)=>hit=a);
 assert.equal(hit.at(-1),'power');
 assert.equal(hit[0],x);assert.equal(hit[1],z);
 const source=panel.done(),control=circuit(source,new Vector3(x+servicePole.x,5.19,north+servicePole.z));
 const edge=6.734-10.48-4.35/2;
 assert(servicePole.z+.447<edge,'Pole clear of the forklift cross aisle');
 assert(Math.abs(servicePole.z+.132+1.588/2-edge)<.001,'Concrete joins the edge of the pavement');
 assert(control(x+1.182,.272,north),'Supply passes through the wall');
 assert(control(x+1.182,1,north+.49),'Incoming riser');
 const net=lines(p),plan=utilityPlan(p);
 for(const [key,taps] of Object.entries(plan)){
   const group=net.networks[key];
   assert.equal(group.hangers.visible,false);
   const feed=key==='air'?new Vector3(airX+1.565,2.317,north+airZ):
     new Vector3(x+(key==='three'?-.365:.365),2.219,z);
   if(key!=='air')assert(control(...feed.toArray()),key+' header');
   const live=circuit(group,feed);
   for(const t of taps)if(!t.reserved)assert(live(t.x,t.y+.02,t.z),key+' disconnected at '+t.name)
 }
 release(net);release(source)
}

globalThis.document={documentElement:{dataset:{}},createElement:()=>({getContext:()=>({fillRect(){},fillText(){}})})};
const example=initial();
budgets(example);checkScene(example);
let face;
productionBoard(example,release,o=>face=o);
assert(face.position.y>5&&new Box3().setFromObject(face).max.y<6.41);
release(face);
const saw=sawLoadingFloor(),s=sawLayout(saw),t=utilityPlan(saw).three.find(a=>a.name==='CNC bandsaw');
assert(t.z-.09>s.rackZ+barLength/2&&t.z+.09<s.z-.181,'Bandsaw drop clears both long stock and cutting head');
checkScene(saw);
for(const width of [80,100,145,200]){
 const p=emptyFloor(initial());p.width=width;p.depth=40;p.other=2.5;
 assert.equal(utilityPlan(p).air.length,0);
 p.shop.line.saw=true;
 assert(utilityPlan(p).three.some(t=>t.reserved));
 budgets(p);checkScene(p);
 p.shop.toolCrib='vending';
 for(let i=0;i<20;i++){
   const m=unit(['swiss','mill','turn','five'][i%4],i+1);
   m.phase=i%3?3:1;m.press=i%2===0;m.packMode='robot';m.outside=i%9===0;
   if(i%5===0)m.flow=m.extra=m.finish=0;
   m.route=['cmm','grind','wash','wash','optical'];
   m.finishing=m.route.map(finishDefaults);
   assert(insert(p,m));budgets(p)
 }
 checkScene(p)
}
delete globalThis.document;
console.log('Power and air matched the installed loads. Verified connected service, labeled drops, saw clearance and raised board through 20 cells.');
