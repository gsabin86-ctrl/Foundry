import assert from 'node:assert/strict';
import {Box3,Matrix4,Vector3} from 'three';
import {ft,initial,unit,insert,tag,report,rnd,packages,withCompressor,readPlan} from '../src/shop.mjs';
import {capacity,finishDefaults,serviceRecommendation,quote} from '../src/ops.mjs';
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

// The electrician quotes installed load, preserves any unused capacity
// and only charges the difference when the proposed targets are applied.
{
 const p=initial(),s=p.shop;
 const [three,single,drops]=capacity(p).power.map(row=>row[1]);
 Object.assign(s,{phase3:three-15,phase1:single+10,drops});
 const advise=()=>serviceRecommendation(capacity(p).power);
 const first=advise();
 assert.deepEqual(first.targets,{phase3:three,phase1:single+10,drops});
 assert.equal(first.needs.length,1);
 assert.equal(quote(s,first.targets),15*65);
 // Changing a compressor package or another load may consume fractional amps.
 s.airAmps+=4.25;s.phase1=single-2;s.drops=drops-1;
 const before=structuredClone(s),{targets,needs}=advise();
 assert.deepEqual(s,before);
 assert.deepEqual(targets,{phase3:three+5,phase1:single,drops});
 assert.deepEqual(needs.map(n=>[n.short,n.add]),[[19.25,20],[2,2],[1,1]]);
 const cost=quote(s,targets);
 assert.equal(cost,20*65+2*34+325);
 Object.assign(s,targets,{upgrade:s.upgrade+cost});
 assert(!capacity(p).alerts.some(([type])=>type==='power'));
 assert.deepEqual(advise(),{targets,needs:[]});
 assert.equal(quote(s,advise().targets),0)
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

// Swapping a compressor changes flow and compressor draw together, but
// only committing the power quote can change the shop's service rating.
{
 const legacy=initial();
 Object.assign(legacy,{hp:13,supply:29.75,other:4.5});
 legacy.shop.airAmps=28.5;
 const saved=readPlan(legacy);
 const {cells}=report(saved),baseline=capacity(saved).power;
 assert.deepEqual([saved.hp,saved.supply,saved.other,saved.shop.airAmps],[13,29.75,4.5,28.5]);
 assert.equal(withCompressor(saved,-1),saved);
 for(const [i,[hp,flow,amps]] of packages.entries()){
   const shop=readPlan(withCompressor(saved,i));
   assert.deepEqual([shop.hp,shop.supply,shop.shop.airAmps],[hp,flow,amps]);
   const r=report(shop),power=capacity(shop).power;
   assert.equal(r.load,cells+4.5);
   assert.equal(r.left,flow-r.load);
   assert.equal(r.fit,packages.find(unit=>unit[1]>=r.load));
   assert.equal(power[0][1],baseline[0][1]-28.5+amps);
   assert.equal(power[0][2],baseline[0][2]);
   assert.deepEqual(power.slice(1),baseline.slice(1));
   budgets(shop)
 }
 assert.deepEqual([saved.hp,saved.supply,saved.other,saved.shop.airAmps],[13,29.75,4.5,28.5]);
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
