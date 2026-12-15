// Scrub the shipped VM-03 preview at programmed times, independent of GPU speed.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {millProgram} from '../src/mill-path.mjs';

const {first,duration,blocks,exchangeZ}=millProgram({kind:'mill',size:'vf2',job:0,material:0});
const rise=blocks.find(b=>b.start===first.retract);
const {chromium}=createRequire(import.meta.url)('playwright');
const url=process.env.FOUNDRY_URL||new URL('../Foundry.html',import.meta.url).href;
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const errors=[];

async function check(mobile=false){
 const page=await browser.newPage({serviceWorkers:'block',hasTouch:mobile,isMobile:mobile,
   viewport:mobile?{width:390,height:844}:{width:1440,height:1000}});
 page.setDefaultTimeout(20000);
 page.on('pageerror',e=>errors.push(e.message));
 const el=id=>page.locator(id),hit=id=>mobile?el(id).tap():el(id).click();
 const frame=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))));
 const stock=el('#cycleStock'),head=el('#cycleHead'),handoff=el('#cycleGang');
 async function capture(view){
   if(process.env.CAPTURE_CAROUSEL!=='1')return;
   const suffix=mobile&&view!=='landscape'?'-mobile':'';
   await page.screenshot({path:'checks/ai-'+view+suffix+'.png',animations:'disabled'})
 }
 async function scrub(seconds,action){
   await el('#cycleTime').evaluate((bar,u)=>{
     bar.valueAsNumber=Math.round(+bar.max*u);
     bar.dispatchEvent(new Event('input',{bubbles:true}))
   },seconds/duration);
   await frame();
   assert.equal(await el('#cyclePlay').getAttribute('aria-label'),'Play cycle');
   assert(await stock.isVisible());
   if(action)assert.equal(await el('#cycleAction').innerText(),action);
   return stock.innerText()
 }

 await page.goto(url,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.querySelector('#shopClock')?.textContent);
 await hit('#cycles');
 const option=el('#cycleSelect option').filter({hasText:/VM-03.*Vertical mill/,hasNotText:/exterior/i});
 await el('#cycleSelect').selectOption(await option.getAttribute('value'));
 assert.equal(await head.innerText(),'Watch changer');
 await hit('#cycleHead');
 assert.equal(await head.innerText(),'Back to cutting area');

 const index=await scrub(first.retract-.5);
 assert.match(index,/Pocket 05 \/ 30/);
 assert.match(index,/Indexing T02-A/);
 await scrub(rise.start+rise.seconds/2,'Rapid to Z home');
 const z=Number(await el('#axisZ').textContent());
 assert(z>rise.from.Z&&z<rise.to.Z,'Head is rising toward the home position');
 assert.match(await scrub(first.start+.3,'Present tool pocket'),/Loading T02-A/);
 assert.equal(Number(await el('#axisZ').textContent()),exchangeZ);
 // Stop at the last slider tick before the double arm starts turning.
 await scrub(first.start+1.149,'Withdraw tools');
 const instant=await el('#cycleTime').inputValue();
 assert.equal(await handoff.innerText(),'View handoff');
 await hit('#cycleGang');
 await frame();
 assert.equal(await handoff.innerText(),'View carousel');
 assert.equal(await el('#cycleTime').inputValue(),instant);
 assert.equal(await el('#cycleAction').innerText(),'Withdraw tools');
 await capture('handoff');
 await hit('#cycleGang');
 await frame();
 assert.equal(await handoff.innerText(),'View handoff');
 assert.equal(await el('#cycleTime').inputValue(),instant);
 assert.match(await scrub(first.start+first.seconds/2,'Swap tools'),/Pocket 05 \/ 30/);
 await capture('carousel');
 assert.match(await scrub(first.end-.3,'Stow tool pocket'),/Returning T01-A/);
 const next=await scrub(first.end+.5);
 assert.match(next,/Pocket 15 \/ 30/);
 assert.match(next,/Indexing T01-B/);
 if(mobile){
   await page.setViewportSize({width:844,height:390});
   await frame();
   assert(await stock.isVisible());
   assert.equal(await stock.innerText(),next);
   await capture('landscape')
 }
 await hit('#cycleHead');
 await frame();
 assert.equal(await head.innerText(),'Watch changer');
 assert.equal(await stock.innerText(),next,'Returning to the cutaway preserves the selected instant');
 if(mobile)await page.setViewportSize({width:390,height:844});
 await hit('#cycleModes button:text-is("Exterior")');
 assert.equal(await head.innerText(),'View magazine');
 await hit('#cycleHead');
 assert.equal(await head.innerText(),'Front view');
 assert.equal(await scrub(first.retract-.5),index);
 await capture('side');
 assert.match(await scrub(first.start+.3,'Present tool pocket'),/Loading T02-A/);
 assert.equal(await scrub(first.end+.5),next);
 await hit('#cycleHead');
 assert.equal(await head.innerText(),'View magazine');
 await hit('#cycleClose');
 await page.close()
}
try{
 await check();
 await check(true);
 assert.deepEqual(errors,[]);
 console.log('Desktop and mobile mill preview: carousel, tool handoff and exterior magazine passed.')
}finally{await browser.close()}
