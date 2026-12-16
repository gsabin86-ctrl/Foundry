import assert from 'node:assert/strict';
import {compileMDI} from '../src/mdi.mjs';

const near=(a,b)=>assert(Math.abs(a-b)<1e-8,a+' differs from '+b);
const origin={X:0,Y:0,Z:100,B:0,C:0};
const mill={
 axes:Object.keys(origin),origin,home:{...origin,Z:145},maxRPM:8100,rapidIPM:900,
 limits:{X:[-80,80],Y:[-45,45],Z:[2,145],B:[-35,110],C:[-360,360]}
};
const run=(text,profile=mill)=>compileMDI(text,profile);
const fails=(text,line,pattern,profile=mill)=>assert.throws(()=>run(text,profile),
 e=>e.line===line&&e.message.startsWith('Line '+line+' · ')&&pattern.test(e.message));

// Units and relative mode persist across blocks, including blank lines.
const moves=run('%\r\n(ready)\r\n n001 G20 G90 g00 X.5 Y-.25 (inch)\r\nG91 G01X+.3Y.4F30 ; slope\r\n\r\nX-.5\r\nG21 G90 X0 Y0 F600\r\n%');
assert.deepEqual(moves.map(b=>b.line),[3,4,6,7]);
assert(moves[0].motion&&!moves[0].rate&&moves[0].seconds>0);
assert.equal(moves[1].source,'G91 G01X+.3Y.4F30');
near(moves[0].to.X,12.7);near(moves[0].to.Y,-6.35);
near(moves[1].rate,762);near(moves[1].seconds,1);
near(moves[2].to.X,7.62);near(moves[2].seconds,1);
near(moves[3].rate,600);assert.deepEqual(moves[3].to,origin);
for(let i=1;i<moves.length;i++)assert.deepEqual(moves[i-1].to,moves[i].from);

// G20 never converts a rotary angle to a length. Pure indexing uses
// degrees/minute, while a combined stroke also respects rotary limits.
const rotary=run('G20 G1 B30 F60\nG21 X5 C90 F300\nG0 B0 C0');
near(rotary[0].to.B,30);near(rotary[0].seconds,30);
near(rotary[1].to.X,5);near(rotary[1].to.C,90);
assert(rotary[1].seconds>=90/50&&rotary[2].seconds>=90/50);
assert.equal(rotary[1].minSeconds,rotary[1].seconds);
assert(rotary[0].minSeconds>0&&rotary[0].minSeconds<rotary[0].seconds);

// Return Z before the trunnion turns. Validate intermediate points as
// well as the end position and preserve the selected G1 feed afterward.
const protectedMill={...mill,validate:(a,b)=>
 (a.B!==b.B||a.C!==b.C)&&a.Z<130?'Raise Z before indexing':null};
const homing=run('G28 Z\nG90 G0 B10 C25\nG1 X10 F120\nG28\nX5',protectedMill);
assert.deepEqual(homing.slice(3,6).map(b=>b.stage),['Home Z','Home B C','Home X Y']);
assert.deepEqual(homing[5].to,mill.home);
assert.equal(homing[6].rate,120);
const via=run('G0 X20Y10\nG28 X5\nG91 G28 Z0');
assert.deepEqual(via.map(b=>b.to.X),[20,5,0,0]);
assert.deepEqual(via.at(-1).to,{...mill.home,Y:10});
fails('G0 X1\nG0 C-45',2,/Raise Z/,protectedMill);
fails('G28 Z0',1,/Z outside/);

const swiss={
 axes:['X1','Y1','Z1','X2','Y2','Z2'],maxRPM:10000,diameterAxes:['X1'],
 origin:{X1:0,Y1:0,Z1:0,X2:0,Y2:0,Z2:0},home:{X1:5,Y1:6,Z1:7,X2:8,Y2:9,Z2:10},
 limits:Object.fromEntries(['X1','Y1','Z1','X2','Y2','Z2'].map(k=>[k,[-50,50]]))
};
const slides=run('G1 X10 F60\nY1=-3X2=5 Z2 = -6\nG91 X2=-1\nG28 X2\nG28 Y',swiss);
near(slides[0].seconds,5);
assert.deepEqual(slides[1].to,{X1:10,Y1:-3,Z1:0,X2:5,Y2:0,Z2:-6});
assert.deepEqual(slides.map(b=>b.to.X2),[0,5,4,8,8]);
assert.equal(slides[4].to.Y1,6);
fails('X3=5',1,/Unsupported/,swiss);
fails('Y1=2 Y3',1,/Repeated/,swiss);
const custom={...swiss,homeOrder:['Z2','X1','Y1','Z1','X2','Y2'],program:{limits:{axes:{Z2:12}}}};
const homes=run('G28 X1 Z2',custom);
assert.deepEqual(homes.map(b=>b.stage),['Home Z2','Home X1']);
assert(homes[0].seconds>=10/(12*25.4/60));

const spindle=run('S900\nM03\nS1300\nM4\nM5\nM3\nM00\nM4\nX10 M30');
assert.deepEqual(spindle.map(b=>b.rpm),[0,900,1300,-1300,0,1300,0,-1300,-1300,0]);
assert.deepEqual(spindle.filter(b=>b.stop).map(b=>b.line),[7]);
assert.equal(run('S500\nM02',{...mill,rpm:-100})[0].rpm,-500);
assert(spindle.every(b=>b.seconds>0&&Number.isFinite(b.seconds)));

// Reject the whole program, including malformed text following valid
// commands, without changing the caller's starting position or spindle.
const initial=structuredClone(mill);
for(const bad of ['G2 X1','M99','M03','G1 X2','G20 X4','S-1','S8101','T1','X.',
 'G0 X3.4.5','X+','G90 G91','G0 G1','X10 X20','G1F0','M3 M4 S700','X1*',
 'G43 H1','G0 Z5 Y10 #12','G20 G21','G0 N12','A1','X2=1','X1e5','(open','close)']){
 fails('M5\nG0 X3\n'+bad,3,/./)
}
fails('M30\nG00 X5',2,/after program end/);
fails(' ; example\n (empty)',1,/Enter an MDI command/);
assert.deepEqual(mill,initial);
console.log('PASS · MDI preflight, modal moves, feed timing, spindle, references and numbered slides')
