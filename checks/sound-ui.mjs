// Optional Chrome integration test. Observe the app's own mix. No microphone.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {defaultDemo,shelfKey} from '../src/shops.mjs';
import {barStation} from '../src/drive.mjs';
import {center} from '../src/shop.mjs';

const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const errors=[],url=process.env.FOUNDRY_URL||new URL('../Foundry.html',import.meta.url).href;
const p=await browser.newPage({viewport:{width:1380,height:860},serviceWorkers:'block'});
const ui=s=>p.locator(s),tap=s=>ui(s).click(),wait=ms=>p.waitForTimeout(ms);
p.on('pageerror',e=>errors.push(e.message));
try{
 await p.addInitScript(()=>{
   const shaper=AudioContext.prototype.createWaveShaper;
   AudioContext.prototype.createWaveShaper=function(){
     const node=shaper.call(this),a=this.createAnalyser();
     a.fftSize=4096;node.connect(a);
     const samples=new Float32Array(a.fftSize);
     window.audible=()=>{
       a.getFloatTimeDomainData(samples);
       return samples.some(v=>Math.abs(v)>.0001)
     };
     return node
   }
 });
 const sound=on=>p.waitForFunction(v=>window.audible?.()===v,on,{timeout:6000});
 const plan=defaultDemo(),stand=barStation(plan.bays[0]);
 const state={target:[stand.x,stand.y,center(plan,0)+stand.z],angle:1.05,yaw:.17,scale:9,running:false};
 await p.addInitScript(({key,data})=>localStorage.setItem(key,data),{key:shelfKey,data:JSON.stringify({active:0,shops:[{plan,state}]})});
 await p.goto(url);await ui('#shopClock').waitFor();await wait(400);
 const box=await ui('#scene canvas').boundingBox();
 await p.mouse.click(box.x+box.width/2,box.y+box.height/2);
 await tap('#airKnifeDemo');await sound(false);
 await p.keyboard.down('Space');await sound(true);
 await p.keyboard.up('Space');await sound(false);
 await tap('#airIdle');await sound(true);
 await tap('#airCycle');await wait(850);await tap('#airClose');await sound(false);
 await p.keyboard.press('Escape');
 console.log('PASS air knife starts, releases and returns to a silent, paused floor');

 await tap('#toggle');await sound(true);
 await tap('#mode [data-sound]');await tap('#soundMute');await sound(false);
 await p.keyboard.press('Escape');await p.keyboard.press('KeyM');await sound(true);
 await tap('#toggle');await sound(false);await tap('#toggle');await sound(true);
 console.log('PASS running shop, speaker, M and pause');

 await tap('#cinema');await ui('#cinemaShot').selectOption('cell');await wait(700);
 for(const silent of [false,true]){
   if(silent)await p.keyboard.press('KeyM');
   await sound(!silent);
   await tap('#cinemaRecord');await wait(2500);
   const got=p.waitForEvent('download',{timeout:16000});await tap('#cinemaRecord');
   const movie=await got,test=await browser.newPage();
   await test.setContent('<input type=file>');
   await test.locator('input').setInputFiles(await movie.path());
   const result=await test.evaluate(async()=>{
     const f=document.querySelector('input').files[0],bytes=await f.arrayBuffer();
     const ctx=new AudioContext();
     try{
       const track=await ctx.decodeAudioData(bytes);
       let peak=0;
       for(const v of track.getChannelData(0))peak=Math.max(peak,Math.abs(v));
       return {duration:track.duration,peak,channels:track.numberOfChannels}
     }catch{return null}finally{await ctx.close()}
   });
   await movie.delete();await test.close();
   if(silent)assert.equal(result,null);
   else assert(result?.peak>.0001&&result.duration>1&&result.channels===2);
   console.log('PASS Cinema',movie.suggestedFilename().split('.').at(-1),result||'muted')
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
