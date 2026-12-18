// Optional Chrome check, using an isolated save and real pointer/touch events.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {defaultDemo,shelfKey} from '../src/shops.mjs';
import {facilityLayout} from '../src/facility-layout.mjs';

const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const url=process.env.FOUNDRY_URL||new URL('../Foundry.html',import.meta.url).href;
const errors=[];
const plan=defaultDemo(),{seat:[x,z]}=facilityLayout(plan).offices[0];
const state={target:[x+.49,.811,z-.48],yaw:-.44,angle:.95,scale:68,running:false};
const saved=p=>p.evaluate(key=>{
 window.dispatchEvent(new Event('pagehide'));
 const {shops,active}=JSON.parse(localStorage.getItem(key));
 const {target,yaw,angle,scale,layers,speed,running}=shops[active].state;
 return {target,yaw,angle,scale,layers,speed,running,minutes:shops[active].plan.shop.minutes}
},shelfKey);
async function open(mobile){
 const p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1230,height:760},
   isMobile:mobile,hasTouch:mobile,serviceWorkers:'block'});
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 await p.addInitScript(({key,data})=>localStorage.setItem(key,data),{key:shelfKey,
   data:JSON.stringify({active:0,shops:[{plan,state:{...state,running:mobile}}]})});
 await p.goto(url);
 await p.locator('#shopClock').waitFor();
 const canvas=await p.locator('#scene canvas').boundingBox();
 return {p,cx:canvas.x+canvas.width/2,cy:canvas.y+canvas.height/2}
}
const ready=p=>p.waitForFunction(()=>document.querySelector('#fpvHeight')?.textContent==='1.7'&&
 !document.querySelector('#fpvStatus').textContent&&document.querySelector('#fpvSpeed').textContent==='0.0');
const gone=p=>p.locator('#fpvUI').waitFor({state:'detached'});
const outside=p=>p.waitForFunction(()=>+document.querySelector('#fpvRange').textContent>3.9);
try{
 const {p,cx,cy}=await open(false);
 const key=k=>p.keyboard.press(k),el=s=>p.locator(s);
 const before=await saved(p);
 await p.mouse.move(cx,cy);
 await el('#floorHint').waitFor();
 assert.match(await el('#floorHint').innerText(),/Fly Mini Whoop/);
 await p.mouse.click(cx,cy);
 await ready(p);
 assert(!await el('header').isVisible());
 await p.keyboard.down('w');
 await outside(p);
 await p.keyboard.up('w');
 await p.keyboard.down('Space');
 await p.waitForFunction(()=>+document.getElementById('fpvHeight').textContent>2.6);
 await p.keyboard.up('Space');
 await p.waitForFunction(()=>+document.getElementById('fpvSpeed').textContent===0);
 const arrow=()=>el('.fpvInstruments svg').evaluate(o=>o.style.transform);
 const heading=await arrow();
 await p.mouse.move(310,361);await p.mouse.down();await p.mouse.move(602,457);await p.mouse.up();
 await p.waitForFunction(h=>document.querySelector('.fpvInstruments svg').style.transform!==h,heading);
 await key('h');await el('#fpvUI.immersive').waitFor();
 assert(!await el('body.cleanUI').count());
 await key('h');
 await el('#fpvMute').click();assert(await el('body.soundOff').count());
 await key('m');assert(!await el('body.soundOff').count());
 await key('r');await ready(p);
 assert(+await el('#fpvRange').innerText()<1);
 assert.deepEqual(await saved(p),before);
 await key('Escape');await gone(p);
 assert.deepEqual(await saved(p),before);
 assert(await el('#library').isVisible());
 // Relaunch via the same physical prop and via Help. Escape must leave only flight.
 await p.mouse.click(cx,cy);await ready(p);await el('#fpvExit').click();await gone(p);
 await el('#help').click();await el('#flyWhoop').click();await ready(p);await key('Escape');await gone(p);
 assert.deepEqual(await saved(p),before);
 await el('#walk').click();
 assert(await el('#exit').isVisible());await key('Escape');assert(await el('#library').isVisible());
 await p.close();

 const {p:phone,cx:tx,cy:ty}=await open(true);
 await phone.touchscreen.tap(tx,ty);
 await ready(phone);
 const cdp=await phone.context().newCDPSession(phone);
 const send=(type,touchPoints=[])=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
 const pad=async (name,id)=>{
   const b=await phone.locator('#fpv'+name).boundingBox();
   return {id,x:b.x+b.width/2,y:b.y+b.height/2}
 };
 const left=await pad('Left',1),right=await pad('Right',2);
 await send('touchStart',[left,right]);
 await send('touchMove',[left,{...right,y:right.y-52}]);
 await outside(phone);
 await send('touchMove',[{...left,y:left.y-52},right]);
 await phone.waitForFunction(()=>+document.getElementById('fpvHeight').textContent>2.6);
 await send('touchEnd');
 await phone.waitForFunction(()=>+document.getElementById('fpvSpeed').textContent===0);
 await phone.locator('#fpvHide').tap();
 await phone.touchscreen.tap(190,450);
 await phone.locator('#fpvExit').tap();
 await gone(phone);
 const after=await saved(phone);
 assert(after.running&&after.minutes>plan.shop.minutes);
 assert.deepEqual(after.target,state.target);
 assert.equal(after.yaw,state.yaw);
 assert.deepEqual(errors,[]);
 console.log('PASS · FPV hover and launch, flight out of Planning, look, relaunch, return, clean view, mute, mobile sticks, shop time and saved camera')
}finally{await browser.close()}
