import assert from 'node:assert/strict';
import {defaultDemo} from '../src/shops.mjs';
import {readPlan} from '../src/shop.mjs';
import {advance,capacity} from '../src/ops.mjs';
import {sawCapacity,sawDemand,blankBatch} from '../src/saw.mjs';
import {dispatch,perBar} from '../src/materials.mjs';
import {tasksFor} from '../src/task-catalog.mjs';
import {machineState} from '../src/machine-state.mjs';
import {workerFor,coversPost} from '../src/presence.mjs';
import {lengthYield} from '../src/workpieces.mjs';

let p=defaultDemo();
function start(){
 const {shop:s,bays}=p;
 dispatch(p);
 assert.deepEqual(capacity(p).alerts,[]);
 assert.equal(s.personnel.workers.length,9);
 assert.equal(workerFor(p,'office:plan').name,'Alex Lee');
 assert.equal(s.minutes,0);
 for(const t of tasksFor(p))assert(coversPost(s,t.key),t.title);
 assert.equal(workerFor(p,3).name,'Maya Chen');
 assert.equal(workerFor(p,'saw').name,'Victor Hayes');
 assert.notEqual(workerFor(p,'pack:3'),workerFor(p,'pack:outside'));
 assert(s.line.sawId&&s.line.attendant);
 for(const m of bays){
   const a=m.stock;
   assert.equal(machineState(s,m).state,'production');
   assert(a.autoStage&&a.local>0);
   if(a.method==='saw'){
     assert.equal(a.staged,blankBatch);
     assert(a.cut>=blankBatch&&a.cut<=sawCapacity);
     assert.equal(a.received,a.local+a.staged+a.cut+a.remnant+a.square*lengthYield(m));
     assert(a.ordered>0);
     assert.equal(sawDemand(p,m).order,0)
   }else assert.equal(a.received,a.local+a.round*perBar(m))
 }
}
start();
p=readPlan(JSON.parse(JSON.stringify(p)));
start();
// Short frames and long time skips must both keep the saw and mill staffed.
for(let n=0;n<120;n++)advance(p,1/60);
assert(p.bays[2].done>0&&p.shop.line.cutCount>defaultDemo().shop.line.cutCount);
advance(p,58);
assert(p.bays[2].done>=30&&p.bays[3].done>=12);
for(const task of ['saw','3','driver','qc:0','pack:outside','pack:3'])
 assert.equal(p.shop.personnel.delay[task]||0,0,task);
assert(p.shop.qc.samples>0);
const first=p.bays.map(m=>m.done);
for(let hour=1;hour<96;hour++){
 advance(p,60);
 assert.deepEqual(capacity(p).alerts,[],'unexpected alert in hour '+(hour+1));
 if(hour===11||hour===35)p=readPlan(JSON.parse(JSON.stringify(p)))
}
assert(p.bays.every(m=>m.done===m.target&&!m.stock.ordered));
assert(p.shop.line.cartons>0&&p.shop.delivery>0);
console.log('PASS · all four machines running, first hour '+first.join('/')+', four 1,200-part orders completed with real deliveries and shift coverage')
