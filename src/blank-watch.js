import {sawing,sawStation,millDock,roundStock,rackX,rackZ} from './drive.mjs';
import {center,tag} from './shop.mjs';
import {work,metals} from './ops.mjs';
import {blankFlow,sawCapacity,sawCycle} from './saw.mjs';
import {inCycle} from './transfer.mjs';
import {staffed} from './materials.mjs';

const $=id=>document.getElementById(id);
export function closeBlanks(view){
 const shot=view.blankShot;
 if(!shot)return;
 if(shot.guards)for(const [o,visible] of shot.guards)o.visible=visible;
 $('blankWatch').hidden=true;view.blankShot=null;
 view.renderer.shadowMap.needsUpdate=true
}
export function watchBlanks(view,id,mode,open){
 const p=view.plan;
 const mills=p.bays.filter(m=>!roundStock(m));
 const m=mills.find(m=>m.id===id)||mills.find(m=>sawing(p,m))||mills[0];
 if(!m)return;
 const i=p.bays.indexOf(m),pos=sawStation(p,m),mill=mode==='mill';
 const aspect=view.width/view.height;
 const x=mill?millDock.x-.39:(pos?.x??rackX(p))+.41;
 const z=mill?center(p,i)-.64:pos?.z??rackZ(p,i);
 const span=mill?4.95:pos?4.64:5.32;
 const y=mill?.59:pos?.726:.858;
 const yaw=mill?-.799:pos?.806:1.091;
 view.frameArea(x,y,z,Math.max(mill?3.8:3.55,aspect*span),mill?.686:pos?.432:.498,yaw);
 const shot=view.blankShot={x,z,m,mill,open};
 if(mill&&view.tenders.has(m.id)){
   // A cutaway only for this camera. Restore every panel on exit.
   shot.guards=view.tenders.get(m.id).dockGuards.map(o=>[o,o.visible]);
   for(const [o] of shot.guards)o.visible=false
 }
 const jobs=$('blankJob');
 jobs.innerHTML=mills.map(v=>`<option value="${v.id}">${tag(v)} · ${work(p.shop,v)} · ${metals[v.material].short}</option>`).join('');
 jobs.value=m.id;
 jobs.onchange=()=>watchBlanks(view,+jobs.value,mode,open);
 $('watchOrigin').textContent=pos?'Saw pallets':'Stock rack';
 $('watchOrigin').setAttribute('aria-pressed',!mill);
 $('watchDock').setAttribute('aria-pressed',mill);
 $('watchOrigin').onclick=()=>watchBlanks(view,m.id,'rack',open);
 $('watchDock').onclick=()=>watchBlanks(view,m.id,'mill',open);
 $('watchRequest').onclick=()=>open('stock',m.id);
 $('watchClose').onclick=()=>view.fit();
 $('blankWatch').hidden=false;
 view.renderer.shadowMap.needsUpdate=true;updateBlanks(view)
}
export function updateBlanks(view){
 const shot=view.blankShot;
 if(!shot)return;
 const {m,x,z}=shot,p=view.plan,s=p.shop,l=s.line;
 if(shot.guards)for(const [o] of shot.guards)o.visible=false;
 if(view.walk||view.following||view.selection!=null||Math.hypot(view.target.x-x,view.target.z-z)>1.62||view.span>Math.max(13,9*view.width/view.height)){
   closeBlanks(view);return
 }
 const {stack,pickup,forks,dock,local,queued}=blankFlow(p,m);
 const picked=inCycle(m);
 const saw=sawing(p,m);
 const phase=m.stock.transfer?'Indexing pallet':dock&&local?'Waiting for tray':forks?'On forklift':pickup?'Awaiting pickup':
   saw&&m.stock.cut>=sawCapacity?'Pallet full':saw&&l.sawId===m.id?(staffed(s,'attendant')?Math.ceil(sawCycle(l,m)-l.cutTime)+' s to next blank':'Saw paused'):
   queued?'Queued':local?'At mill':stack?'Ready':'Waiting for stock';
 const fields=[[saw?'Stack':'Rack',stack],['Pickup',pickup],['Forks',forks],['Dock',dock],['Tray',local-picked],['Cycle',picked],['Used',m.stock.used]];
 const key=phase+'/'+fields.map(a=>a[1]).join('/')+'/'+queued;
 if(shot.key===key)return;
 shot.key=key;
 $('blankCounts').innerHTML=fields.map(([title,n])=>`<span><b>${n.toLocaleString('en-US')}</b>${title}</span>`).join('');
 $('blankPhase').textContent=phase+(queued?' · '+queued+' queued':'')
}
