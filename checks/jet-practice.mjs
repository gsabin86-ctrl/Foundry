import assert from 'node:assert/strict';
import {millControl} from '../src/mill-control.mjs';
import {jetAt} from '../src/jet-path.mjs';

const near=(a,b)=>assert(Math.abs(a-b)<1e-7,a+' != '+b);
for(const job of [0,1,2]){
 const m=Object.freeze({kind:'jet',size:'wj55100',job,done:10});
 const c=millControl(m),{duration,blocks,rapidIPM}=c.program;
 assert.deepEqual(c.axes,['X','Y','Z']);
 assert.deepEqual(c.axes.map(a=>c.limits[a][1]-c.limits[a][0]),[2540,1390,203]);
 assert.equal(rapidIPM,180);
 assert(c.setMode('jog'));
 const dry=dt=>{
   const p=c.tick(dt);
   assert(!p.jet&&!p.contact&&!p.rpm);
   assert(p.ipm<=rapidIPM+1e-7);
   assert.deepEqual(p.axes,{X:p.x,Y:p.y,Z:p.z});
   return p
 };
 assert(!c.spindle());
 assert(c.jog('Y',-c.origin.Y));assert(c.jog('X',-c.origin.X));
 assert(c.jog('Z',-c.origin.Z+5));
 assert(!c.jog('X',220));assert.match(c.error,/clamp/);
 assert(!c.reference('X'));assert.match(c.error,/clamp/);
 assert.deepEqual(dry().axes,{X:0,Y:0,Z:5});
 assert(c.jog('Z',27));assert(c.jog('X',220));
 assert(c.park());
 for(const axis of c.axes)for(const direction of [-1,1]){
   assert(c.jog(axis,5000*direction));
   const p=dry();
   near(p.axes[axis],c.limits[axis][direction<0?0:1])
 }
 assert(c.reference());
 for(let i=0;i<900&&c.state==='Homing';i++)dry(.1);
 assert.deepEqual(dry().axes,c.home);
 c.park();assert(c.setMode('mdi'));
 for(const bad of ['M3','M4','M5','S0','S1200','X1721','Z204','Z-1']){
   assert(!c.start('G90 X35\n'+bad));
   assert.equal(c.errorLine,2);
   assert.deepEqual(dry().axes,c.origin)
 }
 assert(!c.start('G0 X0 Y0\nG0 Z5\nG0 X220'));
 assert.match(c.error,/clamp/);assert.equal(c.errorLine,3);
 assert.deepEqual(dry().axes,c.origin);
 assert(c.prepare('G0 X0 Y0\nG0 Z32\nG0 X220'));
 c.override=1.5;
 assert(c.start('G90 G1 X50 Y25 Z12 F60000\nG28\nM30'),c.error);
 for(let i=0;i<900&&c.state==='Running';i++)dry(.1);
 assert.deepEqual(dry().axes,c.home);
 assert(c.setMode('auto'));
 c.override=1;
 const cut=blocks.find(b=>b.kind==='cut'),mid=(cut.start+cut.end)/2;
 assert(c.start());
 const p=c.tick(mid);
 assert(p.jet&&p.contact);
 near(p.ipm,cut.rate/25.4);
 assert(c.hold());
 assert.deepEqual(dry(100).axes,p.axes);
 c.override=.5;assert(c.start());
 const dt=(cut.end-mid)/2;
 const next=c.tick(dt),expected=jetAt(m,(mid+dt/2)/duration);
 near(next.ipm,p.ipm/2);
 near(next.x,expected.x);near(next.y,expected.y);near(next.z,expected.z);
 dry(duration*3);assert.equal(c.state,'Complete');
 c.reset();assert.deepEqual(dry().axes,c.origin);
 assert.equal(m.done,10)
}
console.log('PASS waterjet travel, dry positioning, MDI, reference, feed hold and abrasive jet timing')
