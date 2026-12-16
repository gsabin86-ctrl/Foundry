import assert from 'node:assert/strict';
import {millControl} from '../src/mill-control.mjs';
import {millFeatures,millPose} from '../src/mill-path.mjs';
import {sizes} from '../src/sizes.mjs';

const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' vs '+b);
const sameAxes=(a,b)=>{for(const k of ['X','Y','Z'])near(a[k],b[k])};
function manual(c,m){
 const home=c.tick();
 assert(c.parked&&!c.jog('X',5)&&!c.spindle());
 assert(c.setMode('jog')&&!c.start());
 assert(!c.jog('B',1)&&!c.jog('Y',NaN));
 for(const [k,d] of [['X',10],['Y',-1],['Z',-.1]])assert(c.jog(k,d));
 const tip=c.tick().tip;
 near(tip,home.tip-.0001);
 assert.deepEqual(c.tick().table,[-.01,0,-.001]);
 const spec=millFeatures(m),r=spec.paths[0].diameter/2;
 for(const dir of [-1,1]){
   for(const k of ['X','Y','Z']){
     assert(c.jog(k,dir*10000));
     assert(!c.jog(k,dir));
   }
   const p=c.tick();
   assert(Math.abs(p.axes.X)+r<=spec.width/2&&Math.abs(p.axes.Y)+r<=spec.height/2);
   assert(p.axes.Z>0&&p.axes.Z<=c.program.zHome);
   assert(!p.contact&&!p.done&&!c.parked)
 }
 assert(c.spindle()&&c.spindleOn);
 const spin=c.tick(.013);
 assert(spin.rpm>0&&spin.spin!==0);
 assert(c.spindle()&&!c.spindleOn);
 near(c.tick(1).spin,spin.spin);
 assert(c.park()&&c.parked);sameAxes(c.tick().axes,home.axes);
 c.jog('Z',-20);c.spindle();
 assert(c.setMode('auto')&&c.parked&&!c.spindleOn);
 sameAxes(c.tick().axes,home.axes)
}

function run(c,m){
 const {blocks,duration}=c.program;
 c.single=true;
 for(const [i,b] of blocks.entries()){
   assert(c.start()&&!c.start()&&!c.setMode('jog'));
   // Even one very long frame must stop at exactly this endpoint.
   const pose=c.tick(duration+1);
   assert.equal(c.index,i);
   assert.equal(c.elapsed,b.end);
   assert.equal(c.state,i===blocks.length-1?'Complete':'Block stop');
   assert(!pose.contact&&!pose.ipm&&!pose.mrr);
   sameAxes(pose.axes,b.to);
   sameAxes(c.tick(.87).axes,pose.axes)
 }
 assert(!c.start()&&!c.hold()&&!c.setMode('jog'));
 assert.equal(c.tick(1000).done,millFeatures(m).cuts.length);
 assert(c.reset()&&c.parked&&!c.elapsed&&!c.index&&c.single);
 assert.equal(c.tick().done,0);
 c.single=false;
 for(const ratio of [.25,1,1.5]){
   c.reset();c.override=ratio;c.start();
   let wall=0;
   for(const b of blocks){
     const speed=b.rate?ratio:1,dt=b.seconds/speed;
     const p=c.tick(dt/2),ref=millPose(c.elapsed/duration,m);
     near(c.elapsed,(b.start+b.end)/2);
     sameAxes(p.axes,ref.axes);
     assert.equal(p.rpm,ref.rpm);assert.equal(p.toolIndex,ref.toolIndex);
     near(p.ipm,ref.ipm*speed);near(p.mrr,ref.mrr*speed);
     if(b.exchange)near(p.exchange,.5);
     if(b.mill){
       assert(c.hold()&&!c.hold()&&!c.setMode('jog'));
       const held=c.tick(.173);
       assert.equal(c.state,'Feed hold');
       sameAxes(held.axes,p.axes);near(held.travel,p.travel);
       near(held.spin-p.spin,-.173*p.rpm*Math.PI/30);
       assert(held.rpm>0&&!held.contact&&!held.mrr&&!held.feedRate);
       assert(c.start())
     }
     c.tick(dt/2);wall+=dt;
     near(c.elapsed,b.end)
   }
   assert.equal(c.state,'Complete');
   c.reset();c.start();c.tick(wall);
   assert.equal(c.state,'Complete');
   assert.equal(c.elapsed,duration)
 }
}

let count=0;
for(const {id:size} of sizes.mill)for(let job=0;job<3;job++)
 for(let material=0;material<4;material++)for(const highPressure of [false,true]){
   const m=Object.freeze({kind:'mill',size,job,material,highPressure,done:17});
   const c=millControl(m);
   manual(c,m);run(c,m);
   count++
 }
console.log('PASS · '+count+' vertical mill setups, dry jog limits, block stops, spindle hold, feed overrides and reset')
