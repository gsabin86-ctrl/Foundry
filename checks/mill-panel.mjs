// Local browser check. No external simulator or network required.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {defaultDemo,shelfKey} from '../src/shops.mjs';
import {center,mx} from '../src/shop.mjs';

const {chromium}=createRequire(import.meta.url)('playwright');
const url=process.env.FOUNDRY_URL||new URL('../Foundry.html',import.meta.url).href;
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const plan=defaultDemo(),i=plan.bays.findIndex(m=>m.kind==='mill');
const state={target:[mx,1.6,center(plan,i)],angle:1.04,yaw:.17,scale:6,speed:2,running:false};
const data=JSON.stringify({active:0,shops:[{plan,state}]}),errors=[];
try{
 for(const mobile of [false,true]){
  const viewport=mobile?{width:393,height:810}:{width:1420,height:900};
  const p=await browser.newPage({viewport,hasTouch:mobile,isMobile:mobile,serviceWorkers:'block'});
  p.setDefaultTimeout(18000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{if(r.url().startsWith('https://haasvf2-web.vercel.app/'))errors.push('Unexpected external request')});
  await p.addInitScript(({key,data})=>localStorage.setItem(key,data),{key:shelfKey,data});
  await p.goto(url,{waitUntil:'domcontentloaded'});
  const ui=s=>p.locator(s),tap=s=>mobile?ui(s).tap():ui(s).click();
  const text=s=>ui(s).innerText();
  const waitText=(s,value)=>p.waitForFunction(([s,value])=>document.querySelector(s)?.textContent===value,[s,value]);
  const save=()=>p.evaluate(key=>{
    window.dispatchEvent(new Event('pagehide'));
    const {shops,active}=JSON.parse(localStorage.getItem(key));
    return shops[active]
  },shelfKey);
  await ui('#shopClock').waitFor();
  const r=await ui('#scene canvas').boundingBox(),x=r.x+r.width/2,y=r.y+r.height/2;
  if(mobile)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y);
  await ui('#operateMill').waitFor();
  const before=await save();
  await tap('#operateMill');await waitText('#millState','Ready');
  assert.match(await text('.millBar strong'),/VM-03/);
  assert.match(await text('#millJob'),/AM-304/);
  const digits=()=>Promise.all(['X','Y','Z'].map(a=>text('#mill'+a)));
  const origin=await digits();
  await tap('#millManual');await tap('[data-step="10"]');await tap('#millPlus');
  await waitText('#millX','10.000');
  await tap('[data-axis=Y]');await tap('#millMinus');await waitText('#millY','-10.000');
  await tap('[data-axis=Z]');await tap('[data-step="0.1"]');await tap('#millMinus');
  await waitText('#millZ',(+origin[2]-.1).toFixed(3));
  await tap('#millSpin');await waitText('#millRPM','1000');
  await tap('#millPark');await waitText('#millRPM','0');
  assert.deepEqual(await digits(),origin);
  if(!mobile){
    const rect=await ui('#millWheel').boundingBox();
    await p.mouse.move(rect.x+rect.width/2,rect.y+13);await p.mouse.down();
    await p.mouse.move(rect.x+rect.width-10,rect.y+rect.height/2,{steps:9});await p.mouse.up();
    await p.waitForFunction(z=>+document.querySelector('#millZ').textContent>z,+origin[2])
  }
  await tap('#millAuto');await tap('#millSingle');await tap('#millRun');await waitText('#millState','Block stop');
  assert.notDeepEqual(await digits(),origin);
  await tap('#millSingle');
  await ui('#millRate').evaluate(e=>{e.value='75';e.dispatchEvent(new Event('input'))});
  await waitText('#millPercent','75%');
  await tap('#millRun');
  await p.waitForFunction(()=>+document.querySelector('#millZ').textContent<0);
  await tap('#millHold');await waitText('#millState','Feed hold');
  const held=await digits();
  await p.waitForTimeout(330);
  assert.deepEqual(await digits(),held);
  assert.equal(await text('#millFeed'),'0');assert(+await text('#millRPM')>0);
  await tap('#millChange');await tap('#millWide');await tap('#millCut');
  assert.deepEqual(await digits(),held);
  await tap('#millRun');await waitText('#millState','Running');
  await tap('#millReset');await waitText('#millState','Ready');assert.deepEqual(await digits(),origin);
  if(mobile){
    await p.setViewportSize({width:844,height:390});await p.waitForTimeout(300);
    assert(await ui('#millPanel').evaluate(panel=>[...panel.querySelectorAll('button')].every(b=>!b.clientWidth||b.getBoundingClientRect().right<=innerWidth+1)));
    await p.setViewportSize(viewport);await p.waitForTimeout(300);
    await tap('#millExit')
  }else await p.keyboard.press('Escape');
  await ui('#operateMill').waitFor();
  const after=await save();
  assert.deepEqual(after.plan,before.plan,'Practice must not change stock, jobs, time or staffing');
  assert.deepEqual(after.state,before.state,'Restore the floor camera, pause and multiplier');
  await tap('#showProcess');await ui('#cyclePlay').waitFor();await tap('#cycleClose');
  await p.close();
  console.log('PASS · '+(mobile?'touch':'mouse')+' mill controls, jog, hold, reset, shop isolation and cycle preview')
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
