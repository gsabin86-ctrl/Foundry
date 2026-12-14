import assert from 'node:assert/strict';
import {tendAt,sites,loadTime,beltTime,depositTime,source} from '../src/transfer.mjs';
import {millPose} from '../src/mill-path.mjs';
import {seat,top} from '../src/probing.mjs';
import {catalog} from '../src/shop.mjs';

const close=(a,b)=>assert(Math.abs(a-b)<1e-7,`${a} ≠ ${b}`);
for(const kind of ['mill','five']){
 const {vise,belt}=sites(kind),at=t=>tendAt(kind,t);
 const five=kind==='five';
 close(vise[0],-.133);close(vise[1],(five?1.112:.994)+.118);
 close(belt[0],catalog[kind].w/2+.36);close(belt[1],seat+top-.04);
 at(0).tcp.forEach((value,i)=>close(value,at(loadTime).tcp[i]));
 assert.deepEqual(at(1.23).tcp,source);
 assert.deepEqual(at(9.17).tcp,vise);
 assert.deepEqual(at(26.21).tcp,vise);
 assert.deepEqual(at(depositTime).tcp,belt);
 for(let i=0;i<=loadTime*100;i++){
   const t=i/100,a=at(t),spindle=millPose(a.cut,five);
   // Exactly one owner before the second blank is presented.
   assert.equal(Number(a.stock&&!a.deposit)+Number(a.held)+Number(a.loaded)+Number(a.deposit),1);
   if(a.held){
     close(a.gap,.18);assert(!a.milling);
     if(a.tcp[0]===vise[0]&&a.tcp[2]<1.45){close(a.door,1);close(a.table,1)}
   }
   if(a.milling){
     close(a.clamped,1);close(a.table,0);close(a.door,0);assert(a.loaded)
   }
   if(spindle.contact)assert(a.loaded&&!a.held&&a.milling);
   if(a.deposit){assert(a.finished);close(spindle.progress,1);close(spindle.rotate,0);close(spindle.tilt,0)}
   if(t>=33.22&&t<=beltTime)assert(a.tcp[1]-.012>seat+top+.08&&!a.held);
   if(t===beltTime)assert(a.tcp[2]>belt[2]+.55);
   if(t>0)assert(Math.hypot(...a.tcp.map((v,j)=>v-at(t-.01).tcp[j]))<.026)
 }
}
console.log('PASS · single billet, vise clamping, door travel, cutter clearance and pallet registration on both mills');
