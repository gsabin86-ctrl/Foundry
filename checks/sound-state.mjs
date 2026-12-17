import assert from 'node:assert/strict';
import {workpieceFloor} from '../src/shops.mjs';
import {productionLayout} from '../src/shop.mjs';
import {millControl} from '../src/mill-control.mjs';
import {turningSpec,pathAt} from '../src/turning-path.mjs';
import {millProgram} from '../src/mill-path.mjs';
import {soundState} from '../src/sound-state.mjs';

const {shop,bays}=workpieceFloor();
const live=(m,t,prev,dt=1/60)=>{
 m.seconds=t;
 return soundState(m,{shop,dt},prev)
};
const mid=b=>(b.start+b.end)/2;
const noMotion=s=>{
 assert.equal(s.cut,'');assert.equal(s.feed,false);assert.equal(s.change,false)
};

// Compare against the actual signed travel of the machine at every
// block midpoint. Tool Z on a fixed headstock never advances a blank.
const heard=new Set();
for(const m of bays.filter(m=>m.kind==='swiss'||m.kind==='turn')){
 const q=turningSpec(m);
 for(const b of q.blocks){
   const t=mid(b),p=t/q.duration;
   const a=pathAt(q,p),s=live(m,p*m.cycle);
   const dz=pathAt(q,p+1e-7).head-pathAt(q,p-1e-7).head;
   assert.equal(s.feed,q.swiss?dz>0:b===q.cross,a.stage);
   if(!a.contact)assert.equal(s.cut,'',a.stage);
   else if(a.direct)assert.equal(s.cut,'turning');
   else if(a.finish||a.back)assert.equal(s.cut,'turning-light');
   else if(a.section)assert.match(s.cut,/^turning-(light|heavy)$/);
   if(s.cut)heard.add(s.cut);
   assert(!s.change);
 }
}
assert.deepEqual(heard,new Set(['turning-light','turning','turning-heavy']));
{
 const m=bays[0],q=turningSpec(m),b=q.strokes[0].approach;
 const t=b.start-.006,dt=.060;
 assert(t+dt>b.end&&t+dt<q.strokes[0].entry.start);
 const before=live(m,t),missed=live(m,t+dt,before,dt);
 assert(!before.feed&&missed.feed);
 assert(!live(m,t+dt+.01,missed).feed);
 // The same displacement from a paused seek is not an advance.
 const now=mid(q.passes[0].cut);
 assert(live(m,now).feed);noMotion(live(m,now,null,0));
 m.headDoor='open';noMotion(live(m,now));
 delete m.headDoor;
 m.stock.local=0;noMotion(live(m,now));m.stock.local=1;
}

// Production and full-cycle previews include the handling path. Tool
// studies and practice are on the bare cutting clock. Each tool exchange
// fires only once in all four modes, even if parked on the same frame.
for(const m of bays.filter(m=>m.kind==='mill'||m.kind==='five')){
 const q=millProgram(m),dt=.04;
 for(const block of [q.first,q.last]){
   const cue=block.start+.76;
   const full=cue+13.2;
   const s=live(m,full+.01,live(m,full-.03),dt);
   assert(s.change&&!s.halt);assert(Math.abs(s.changeOffset-.01)<1e-6);
   assert(live(m,13.2+block.end+.01,s).halt);
   assert(!live(m,full+.05,s,dt).change);
   assert(!live(m,full+.01,null,dt).change);
   assert(!live(m,full+.01,live(m,0),dt).change);
   for(const robot of [true,false]){
     const v={robot,machine:!robot,duration:robot?m.cycle:q.duration,speed:1,playing:true};
     const at=(t,prev)=>{v.phase=t/v.duration;return soundState(m,{dt,study:v},prev)};
     const c=robot?full:cue;
     assert(at(c+.01,at(c-.03)).change);
     assert(!at(c+.01,at(0)).change);
     v.playing=false;noMotion(at(c+.01,at(c-.03)))
   }
 }
 assert(!live(m,0).spindle);
 const cutting=live(m,13.2+mid(q.blocks.find(b=>b.mill)));
 assert(cutting.spindle&&!cutting.cut&&!cutting.feed);
 const c=millControl(m),study={practice:{control:c}};
 c.start();
 const tick=(dt,prev)=>soundState(m,{study,pose:c.tick(dt),dt},prev);
 const before=tick(q.first.start+.75);
 assert(tick(.02,before).change);
 c.hold();const held=tick(.1);noMotion(held);assert(held.halt);
}
{
 const m=bays[0],c=millControl(m),study={practice:{control:c}};
 let prev;
 const tick=dt=>prev=soundState(m,{study,pose:c.tick(dt),dt},prev);
 c.start();assert(tick(mid(turningSpec(m).passes[0].cut)).feed);
 c.hold();noMotion(tick(.016));assert(prev.spindle);
 c.reset();c.setMode('jog');tick(.016);
 c.jog('Z1',-1);assert(tick(.016).feed);
 noMotion(tick(.016));c.jog('Z1',.5);noMotion(tick(.016));
 c.setMode('mdi');
 assert(c.start('G21 G91\nG1 Z1=-1 F60\nZ1=1'));
 assert(tick(.3).feed);
 c.hold();noMotion(tick(.01));
 c.start();assert(tick(.2).feed);noMotion(tick(.8));
 study.practice.online=true;assert(!tick(.01).powered)
}
{
 const m=bays[0],c=millControl(m),study={practice:{control:c}};
 let prev;
 const tick=dt=>prev=soundState(m,{study,pose:c.tick(dt),dt},prev);
 c.setMode('mdi');tick(.016);
 // The complete 0.1 mm rapid fits inside a 60 Hz display frame.
 assert(c.start('G21 G91 G0 Z1=-0.1'));
 assert(tick(.016).feed);assert.equal(c.state,'Complete');
 noMotion(tick(.016));
 assert(c.start('G21 G91 G0 Z1=0.1'));noMotion(tick(.016));
 // Catch a missed feed even when the next block has already started.
 assert(c.start('G21 G91 G0 Z1=-0.1\nM5'));
 assert(tick(.016).feed);assert.equal(c.active.stage,'Spindle stop');
 noMotion(tick(.1));
 // Even a rapid and return to the original position in one frame is audible.
 assert(c.start('G21 G91 G0 Z1=-0.1\nG0 Z1=0.1'));
 assert(tick(.05).feed);assert.equal(c.state,'Complete');noMotion(tick(.016));
 // A feed that was heard on the first frame releases on the final one.
 assert(c.start('G21 G91 G0 Z1=-0.1'));
 assert(tick(.006).feed);noMotion(tick(.01));assert.equal(c.state,'Complete')
}
{
 const {shop,bays:[m]}=productionLayout();
 m.lights=false;shop.shifts=1;shop.minutes=12*60;
 const off=soundState(m,{shop,dt:.02});
 assert(!off.powered&&!off.spindle);noMotion(off);
 shop.minutes=1442;
 const warm=soundState(m,{shop,dt:.02});
 assert(warm.powered&&warm.spindle);noMotion(warm)
}
console.log('Machine sound states follow bar travel, tool contact, spindle, exchange and practice.');
