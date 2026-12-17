// Use the shipped app in disposable browser profiles, never a player's saves.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {shelfKey,emptyFloor} from '../src/shops.mjs';
import {initial} from '../src/shop.mjs';
import {setupMode} from '../src/management.js';
import {careerStatus} from '../src/career.mjs';
import {pressureKit} from '../src/pump-layout.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const url=process.env.FOUNDRY_URL||new URL('../Foundry.html',import.meta.url).href;
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const errors=[];
try{
 for(const mobile of [false,true]){
  const viewport=mobile?{width:390,height:844}:{width:1440,height:960};
  const page=await browser.newPage({viewport,serviceWorkers:'block',isMobile:mobile,hasTouch:mobile});
  page.setDefaultTimeout(18000);
  page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
  const plan=mobile?emptyFloor(initial()):initial();
  if(mobile)assert(setupMode(plan,'hard').ok);
  const data={active:0,shops:[{plan,state:{running:false,speed:1}}]};
  await page.addInitScript(({key,data,mobile})=>{
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(data));
    if(mobile)localStorage.setItem('foundry-appearance','light')
  },{key:shelfKey,data,mobile});
  const read=()=>page.evaluate(key=>{
    window.dispatchEvent(new Event('pagehide'));
    const {shops,active}=JSON.parse(localStorage.getItem(key));
    return shops[active].plan
  },shelfKey);
  const el=id=>page.locator(id),hit=id=>mobile?el(id).tap():el(id).click();
  const primary='#modalActions .primary',submit=()=>hit(primary),pick=(id,value)=>el(id).selectOption(value);
  const total=async()=>Number((await el('#purchaseTotal').innerText()).replace(/[^0-9]/g,''));
  const shot=async name=>{if(process.env.CAPTURE_PURCHASE)await page.screenshot({path:'checks/aj-'+name+'.png'})};
  const fits=async()=>assert(await el('#modal').evaluate(o=>o.scrollWidth<=o.clientWidth+1),'Purchase dialog too wide');
  await page.goto(url,{waitUntil:'domcontentloaded'});await el('#shopClock').waitFor();
  assert.equal(await el('#revision').innerText(),'REV BC');
  const before=await read();
  if(mobile){
    await hit('#drawer');await hit('[data-add=mill]');
    await pick('#purchaseSize','vf3');await pick('#purchaseTending','auto');
    await pick('#purchasePack','person');await pick('#purchaseFill','sensor');
    const base=await total();await hit('#purchasePump');
    const cost=await total();assert.equal(cost-base,pressureKit.cost);
    await fits();await shot('phone');
    await submit();await fits();await shot('phone-review');
    assert.match(await el('#purchaseItems').innerText(),/High-pressure coolant pump/);
    assert.deepEqual(await read(),before);
    await submit();const after=await read(),m=after.bays[0];
    assert(m.auto&&m.highPressure&&m.tank.auto&&m.size==='vf3'&&m.packMode==='person');
    assert.equal(careerStatus(before).cash-careerStatus(after).cash,cost);
    await hit('#closeInspect');await hit('#drawer');await hit('[data-add=five]');
    await pick('#purchaseSize','umc1000');await pick('#purchaseChips','press');
    assert(await el(primary).isDisabled());
    assert.match(await el('#purchaseQuote').innerText(),/Insufficient funds/);
    await hit('#cancel');assert.deepEqual(await read(),after);
    console.log('PASS mobile Career purchase, exact charge, rejected overspend and no horizontal overflow');
  }else{
    await el('[data-add=swiss]').dragTo(el('#scene'),{targetPosition:{x:435,y:355}});
    await el('#purchase').waitFor();
    const dimensions=()=>el('#purchaseFootprint').innerText();
    const large=await dimensions();
    assert.match(large,/ft²\s+.*ft wide with bar feeder/);
    await pick('#purchaseSize','sl8');assert.notEqual(await dimensions(),large);
    await pick('#purchaseSize','sl38');assert.equal(await dimensions(),large);
    await pick('#purchaseSize','sl32');
    await hit('#purchasePump');await pick('#purchaseLoader','robot');await submit();
    assert.equal(await el(primary).innerText(),'Confirm purchase');
    await hit('#purchaseEdit');assert(await el('#purchasePump').isChecked());
    await submit();await hit('#cancel');assert.deepEqual(await read(),before);
    await hit('[data-add=mill]');await pick('#purchaseChips','press');
    await submit();assert.deepEqual(await read(),before);await submit();
    const bought=await read(),id=before.next,find=p=>p.bays.find(v=>v.id===id);
    assert.equal(bought.next,id+1);
    assert(find(bought).press&&!find(bought).highPressure);
    await hit('[data-tab=setup]');await hit('#highPressure');await hit('#cellSave');
    const upgraded=await read();
    assert(find(upgraded).highPressure&&find(upgraded).cycle<find(bought).cycle);
    assert.deepEqual(upgraded.shop.fluids,bought.shop.fluids);
    await hit('#copy');assert(await el('#purchasePump').isChecked());
    await hit('#cancel');assert.deepEqual(await read(),upgraded);
    await hit('#undo');assert(!find(await read()).highPressure);
    await hit('#redo');assert(find(await read()).highPressure);
    await page.reload({waitUntil:'domcontentloaded'});await el('#shopClock').waitFor();
    assert.deepEqual(await read(),upgraded);
    console.log('PASS desktop drag, edit, cancel, Creative confirmation, retrofit, duplicate, undo, redo and reload');
  }
  await page.close()
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
