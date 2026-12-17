import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createMixer,readSounds,listener,spatial,crowdGain,peakLimit,airDemoFeeds} from '../src/sound-mix.mjs';

const dir=new URL('../src/sounds/',import.meta.url);
const bank=Object.fromEntries(readdirSync(dir).filter(name=>name.endsWith('.wav'))
  .map(name=>[name.slice(0,-4),readFileSync(new URL(name,dir)).toString('base64')]));
assert.equal(Object.keys(bank).length,9);
const close=(x,v)=>assert(Math.abs(x-v)<1e-8,x+' / '+v);
const point={x:0,y:1.247,z:0};
const camera={position:{...point,z:188},matrixWorld:{elements:[1,0,0]}};
const wide=listener(camera,point,46),near=listener(camera,point,4);
assert(spatial(near,0,0).gain>spatial(wide,0,0).gain*5);
assert(spatial(near,-3,0).pan<0&&spatial(near,3,0).pan>0);
const walk=listener({...camera,position:point});
const home=spatial(walk,0,0);
assert.equal(home.gain,1);
for(let r=1;r<80;r++){
 const here=spatial(walk,0,r),closer=spatial(walk,0,r-1);
 assert(here.gain<closer.gain&&here.cutoff<closer.cutoff)
}
for(let count=1;count<100;count++)assert(crowdGain(count)**2*count<=1.00001);

// Spy on the audio clocks and nodes. No hardware or browser is required.
const param=()=>({value:1,setTargetAtTime(v,t,k){assert(Number.isFinite(v)&&Number.isFinite(t)&&k>0);this.value=v},
 setValueCurveAtTime(curve,t,d){this.fade=[curve[0],curve.at(-1),t,d]}});
function node(){return {connect(other){this.next=other;return other},disconnect(){this.next=null}}}
const voices=[];
const limiter=node();
const ctx={currentTime:0,destination:node(),createWaveShaper:()=>limiter,
 createGain:()=>({...node(),gain:param()}),
 createStereoPanner:()=>({...node(),pan:param()}),
 createBiquadFilter:()=>({...node(),Q:param(),frequency:param()}),
 createBuffer(ch,length,rate){
   assert.equal(ch,1);assert.equal(rate,48000);
   const samples=new Float32Array(length);
   return {samples,length,duration:length/rate,getChannelData:()=>samples,copyToChannel:(a,c,i)=>samples.set(a,i)}
 },
 createBufferSource(){return {...node(),
   start(t,offset){assert(this.buffer&&offset>=0&&offset<this.buffer.duration);this.startAt=t;this.offset=offset;voices.push(this)},
   stop(t){this.stopAt=t}
 }}
};
const bankData=readSounds(ctx,bank);
for(const [name,b] of Object.entries(bankData)){
 if(name==='jet')continue;
 const raw=Buffer.from(bank[name],'base64');
 assert.equal(b.samples.length,(raw.length-44)/2);
 for(let i=0;i<b.length;i++)assert.equal(b.samples[i]*32768,raw.readInt16LE(44+2*i))
}
const {jet}=bankData,opening=bankData['air-knife-start'],loop=bankData['air-knife-loop'];
assert.deepEqual(jet.samples.subarray(0,opening.length),opening.samples);
assert.deepEqual(jet.samples.subarray(opening.length),loop.samples);
for(const name of ['idle-1','idle-2','turning-light','turning','turning-heavy','air-knife-loop']){
 const f=bankData[name].samples;
 assert(Math.abs(f[0]-f.at(-1))<.003);
}
const mixer=createMixer(ctx,bankData);
assert(limiter.curve.every(v=>Math.abs(v)<=peakLimit+.000001));
assert(peakLimit<.14);
mixer.level(.45);
const a={engine:{},idle:'idle-1',phase:.012,state:{cut:''},position:home,nose:home};
const b={engine:{},idle:'idle-2',phase:.55,state:{cut:''},position:home};
const update=()=>mixer.update([a,b]);
update();update();assert.equal(voices.length,2);
assert.equal(voices[0].buffer,bankData['idle-1']);assert.equal(voices[1].buffer,bankData['idle-2']);
a.state={feed:true,cut:'turning-light'};update();update();
assert.equal(voices.length,4);
const knife=voices.at(-1);
assert.equal(knife.buffer,jet);assert(knife.loop);
close(knife.loopStart,opening.duration);close(knife.loopEnd,jet.duration);
ctx.currentTime=.048;
a.state={cut:'turning-heavy'};update();
assert.equal(voices.at(-1).buffer,bankData['air-knife-stop']);
close(voices.at(-1).startAt,.048);close(knife.stopAt,.056);close(knife.next.gain.fade[3],.008);
b.state={cut:'',change:true,changeOffset:.022};update();
const hit=voices.at(-1);assert.equal(hit.buffer,bankData['mill-tool-change']);
assert(!hit.loop);close(hit.offset,.022);
b.state={cut:'',halt:true};update();
assert(hit.stopAt<.10);
mixer.update([]);assert(voices.every(v=>!v.loop||v.stopAt<=ctx.currentTime+.055));
ctx.currentTime=1;
mixer.demo.level(.5);
mixer.demo.idle(a);
const bg=voices.at(-1);assert.equal(bg.buffer,bankData['idle-1']);
mixer.demo.idle(null);close(bg.stopAt,1.05);
mixer.demo.feed(true);const live=voices.at(-1);
ctx.currentTime=12.5;mixer.demo.feed(false);
close(live.stopAt,12.508);close(voices.at(-1).startAt,12.5);
const n=voices.length,clock=mixer.demo.cycle();close(clock(),-.04);
for(const [i,[start,end]] of airDemoFeeds.entries()){
 const on=voices[n+i*2],off=voices[n+i*2+1];
 close(on.startAt,12.54+start);close(off.startAt,12.54+end);
 close(on.stopAt,off.startAt+.008);
}
ctx.currentTime=13;mixer.demo.stop();
assert(voices.slice(n).every(v=>v.stopAt<13.02));
console.log('Audio bank, seams, distance, stereo, levels, transitions and demo timing passed.');
