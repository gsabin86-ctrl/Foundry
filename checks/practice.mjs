import assert from 'node:assert/strict';
import {sizes} from '../src/sizes.mjs';
import {millControl} from '../src/mill-control.mjs';

function positions(actual,expected){
 assert.deepEqual(Object.keys(actual).sort(),Object.keys(expected).sort());
 for(const a in expected)assert(Math.abs(actual[a]-expected[a])<1e-8,a+' '+actual[a]+' vs '+expected[a]);
}
let machines=0,axes=0;
for(const [kind,models] of Object.entries(sizes))for(const {id:size} of models){
 const m=Object.freeze({kind,size,job:0,material:0,done:0});
 const c=millControl(m);
 assert(c.setMode('jog'));
 for(const a of c.axes){
   assert(c.park());
   const before=c.tick().axes;
   const direction=c.limits[a][1]-before[a]>=1?1:-1;
   assert(c.jog(a,direction),size+' jog '+a);
   positions(c.tick().axes,{...before,[a]:before[a]+direction});
   assert.equal(c.spindle(),kind!=='jet');
   assert(c.reference(a),size+' reference '+a);
   if(c.state==='Homing'){
     assert(!c.setMode('mdi'));
     assert(!c.jog(a,direction));
     const mid=c.tick(.04).axes;
     assert.notEqual(mid[a],c.home[a]);
   }
   positions(c.tick(30).axes,{...before,[a]:c.home[a]});
   assert.equal(c.state,'Ready');assert(!c.spindleOn);
   axes++
 }
 assert(c.reference());
 positions(c.tick(60).axes,c.home);
 assert(c.park());
 const axis=kind==='swiss'?'Z1':'Z';
 const word=kind==='swiss'?'Z1=':'Z';
 const at=c.tick().axes;
 assert(c.setMode('mdi'));
 const jet=kind==='jet';
 assert(!c.start((jet?'G21':'S1200 M3')+'\nG0 X999999'));
 assert.equal(c.errorLine,2);
 positions(c.tick(20).axes,at);
 assert(!c.spindleOn);
 const md=(jet?'G91 G21':'G91 G21 S800 M4')+'\nG1 '+word+'-2 F60\nM0\nG20 G0 '+word+'.05\n'+(jet?'M30':'M5');
 assert(c.start(md),c.error);
 assert.equal(c.tick(.58).rpm,jet?0:-800);
 assert(c.hold());
 const hold=c.tick().axes;
 assert(Math.abs(hold[axis]-at[axis]+.5)<1e-8);
 positions(c.tick(10).axes,hold);
 assert(!c.setMode('jog'));
 assert(c.start());
 assert.equal(c.tick(30).axes[axis],at[axis]-2);
 assert.equal(c.state,'Block stop');
 assert(c.start());
 assert(Math.abs(c.tick(20).axes[axis]-at[axis]+.73)<1e-8);
 assert.equal(c.state,'Complete');assert(!c.spindleOn);
 assert(c.setMode('jog'));
 positions(c.tick().axes,{...at,[axis]:at[axis]-2+1.27});
 assert(c.setMode('mdi'));
 c.single=true;
 assert(c.start((jet?'G21':'S500 M3')+'\nG28\nM30'),c.error);
 assert.equal(c.tick(10).rpm,jet?0:500);
 assert.equal(c.state,'Block stop');
 c.single=false;
 assert(c.start());
 positions(c.tick(50).axes,c.home);
 assert(!c.spindleOn);
 c.reset();
 positions(c.tick().axes,c.home);
 assert(c.setMode('auto'));
 assert(c.start());c.tick(5000);
 assert.equal(c.state,'Complete');
 assert.equal(m.done,0);
 machines++
}

const mill=millControl({kind:'five',size:'umc750',job:0,material:0});
mill.setMode('jog');
assert(!mill.jog('B',90));assert.match(mill.error,/clear/);
mill.park();assert.equal(mill.error,'');
mill.setMode('mdi');
assert(!mill.start('G0 B90'));
assert(mill.start('G28 Z\nG1 B90 F90000'));
mill.override=1.5;
const [home,index]=mill.prepare('G28 Z\nG1 B90 F90000');
const pose=mill.tick(home.seconds+index.minSeconds/2);
assert(Math.abs(pose.axes.B-45)<1e-8);
assert(pose.rotaryDps<=50);
mill.reset();
positions(mill.tick(5).axes,pose.axes);
console.log('PASS practice control on '+machines+' machines, '+axes+' individual references, MDI validation, timing and isolation');
