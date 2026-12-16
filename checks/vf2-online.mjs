// Optional network smoke test. This loads the author's live simulator in a
// temporary Chrome profile. Keep it separate from the offline test suite.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {defaultDemo,shelfKey} from '../src/shops.mjs';

const {chromium}=createRequire(import.meta.url)('playwright');
const url=process.env.FOUNDRY_URL||new URL('../Foundry.html',import.meta.url).href;
const hosted='https://haasvf2-web.vercel.app/';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1440,height:940},serviceWorkers:'block'});
 page.setDefaultTimeout(30000);
 const errors=[],requests=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('request',request=>{
   if(request.url().startsWith(hosted))requests.push(request)
 });
 const data=JSON.stringify({active:0,shops:[{plan:defaultDemo(),state:{running:false}}]});
 await page.addInitScript(({key,data})=>{
   if(window===window.top)localStorage.setItem(key,data)
 },{key:shelfKey,data});
 await page.goto(url,{waitUntil:'domcontentloaded'});
 const el=id=>page.locator(id),click=id=>el(id).click();
 await el('#shopClock').waitFor();
 const project='https://github.com/neka-nat/haasvf2-web';
 const sim=new URL('/HaasSim/',url.startsWith('file:')?'https://cnctoolbase.com/':url).href;
 if(process.env.HAASSIM_FILE){
   await page.context().route(sim,route=>route.fulfill({path:process.env.HAASSIM_FILE,contentType:'text/html; charset=utf-8'}))
 }
 await click('#help');
 const links=el('#vfCredit a');
 assert.deepEqual(await links.evaluateAll(nodes=>nodes.map(a=>a.href)),
   ['https://github.com/neka-nat',project,sim,hosted]);
 assert(await links.evaluateAll(nodes=>nodes.every(a=>a.target==='_blank'&&a.relList.contains('noreferrer'))));
 assert.equal(requests.length,0,'Credits alone must not load the external app');
 const [tab]=await Promise.all([page.waitForEvent('popup'),click('#vfCredit .primary')]);
 tab.on('pageerror',e=>errors.push(e.message));
 await tab.waitForURL(sim);
 assert.equal(await tab.locator('a.credit').getAttribute('href'),project);
 assert.equal(await tab.locator('a.original').getAttribute('href'),hosted);
 assert.equal(await tab.locator('a.home').getAttribute('href'),'/');
 const standalone=tab.locator('iframe#vfFrame');
 assert.equal(await standalone.getAttribute('src'),hosted);
 assert.equal(await standalone.getAttribute('referrerpolicy'),'no-referrer');
 assert.equal(await tab.evaluate(()=>window.opener===null),true);
 const machine=tab.frameLocator('#vfFrame');
 await machine.locator('canvas').first().waitFor();
 await machine.getByRole('button',{name:'CYCLE START',exact:true}).click();
 await machine.getByText(/^(運転中|Running)$/i).first().waitFor();
 await machine.getByRole('button',{name:'FEED HOLD',exact:true}).click();
 await machine.getByText(/^(一時停止|Paused)$/i).first().waitFor();
 await tab.close();
 await page.bringToFront();
 await click('#closeModal');
 console.log('PASS · About credit, creator and project links, independent HaasSim page and controls');
 await click('#cycles');
 const mill=el('#cycleSelect option').filter({hasText:/VM-03.*Vertical mill/,hasNotText:/exterior/i});
 await el('#cycleSelect').selectOption(await mill.getAttribute('value'));
 await click('#cycleOperate');
 await el('#vfLaunch').waitFor();
 assert.equal(requests.length,0,'Opening the mill alone must not contact the VF-2 site');

 const [response]=await Promise.all([
   page.waitForResponse(r=>r.url()===hosted&&r.request().isNavigationRequest()),
   click('#vfLaunch')
 ]);
 assert(response.ok(),'Hosted simulator returned HTTP '+response.status());
 assert.equal(await response.request().headerValue('referer'),null);
 assert.equal(await el('.vfBar a[aria-label]').evaluate(a=>a.href),sim);
 const frame=el('iframe#vfFrame');
 await frame.waitFor();
 assert.equal(await frame.getAttribute('src'),hosted);
 assert.equal(await frame.getAttribute('referrerpolicy'),'no-referrer');
 assert.deepEqual(await frame.evaluate(f=>[...f.sandbox].sort()),
   ['allow-downloads','allow-same-origin','allow-scripts']);
 assert(await frame.evaluate(f=>f.contentDocument===null),'Foundry cannot access the hosted document');
 console.log('PASS · Explicit VF-2 launch without prefetch, shop parameters or referrer');

 // Only the browser test can inspect both origins. Use the operator-facing
 // keys and status text, without depending on the simulator's internal state.
 const controls=page.frameLocator('iframe#vfFrame');
 await controls.locator('canvas').first().waitFor();
 await controls.getByText(/^(待機中|Idle)$/i).first().waitFor();
 // Let the pendant settle after the frame has loaded and fonts have changed its size.
 await controls.locator('body').evaluate(async()=>{
   await document.fonts.ready;
   await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
 });
 const start=controls.getByRole('button',{name:'CYCLE START',exact:true});
 const hold=controls.getByRole('button',{name:'FEED HOLD',exact:true});
 const running=controls.getByText(/^(運転中|Running)$/i).first();
 await start.click();
 await running.waitFor();
 await hold.click();
 await controls.getByText(/^(一時停止|Paused)$/i).first().waitFor();
 await start.click();
 await running.waitFor();
 console.log('PASS · Hosted controls start, hold and resume the sample program');

 // Check the pop-out from the mill separately. Keep the initial round trip
 // at one viewport so Chrome's emulated window size stays consistent.
 const [preview]=await Promise.all([page.waitForEvent('popup'),click('.vfBar a[aria-label]')]);
 await preview.waitForURL(sim);
 await preview.frameLocator('#vfFrame').locator('canvas').first().waitFor();
 for(const width of [320,393,768,1440]){
   await preview.setViewportSize({width,height:810});
   assert(await preview.evaluate(()=>document.body.scrollWidth<=innerWidth&&
     document.querySelector('.credit').getBoundingClientRect().width>0&&
     document.querySelector('#vfFrame').getBoundingClientRect().height>730))
 }
 await preview.close();
 console.log('PASS · HaasSim pop-out and mobile fit');
 await click('#vfReturn');
 await frame.waitFor({state:'detached'});
 await el('#millPanel').waitFor();
 await click('#millExit');
 await el('#millPanel').waitFor({state:'hidden'});
 assert.deepEqual(errors,[]);
 console.log('PASS · Returning removes the hosted simulator and restores the Foundry mill controls')
}finally{await browser.close()}
