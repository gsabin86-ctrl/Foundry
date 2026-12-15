import {Parts} from './models.js';
import {sampleX} from './cart-floor.mjs';
import {metrologyRoom} from './metrology-room.js';
import {person} from './people.js';
import {inspectionMachine,workpiece} from './inspection.js';
import {features,seat} from './probing.mjs';
import {measuringTable,comparator,handGage} from './quality-tools.js';
import {roundBay,floorWalker,sampleSeconds} from './quality-rounds.mjs';
import {qcActive,assigned,currentSample} from './qc.mjs';
import {onShift} from './materials.mjs';
import {workerFor,coversPost} from './shift-roster.mjs';
import {isQC} from './ops.mjs';
import {ft,center,out,tag,pitch} from './shop.mjs';
import {gateZ,positions,quarantine} from './process-route.mjs';
export {gateZ,holdZ,finalProgram} from './process-route.mjs';
import {ease,interpolate} from './transfer.mjs';

const blue=0x214c72,ink=0x1b2d40,steel=0x758d9c,jade=0x19b8a6;
function lab(b,z,full,wall){
 const hand=out+positions.direct,left=full?out+positions.cmm-.686:hand-.839,right=hand+.837;
 const w=right-left,x=(left+right)*.5;
 b.at(x,z);
 b.box(0,.007,.258,w+.221,.014,2.09,0x33536b);
 for(const d of [-1,1]){
   b.box(d*(w/2+.097),.02,.258,.034,.012,2.103,jade);
   b.box(0,.021,.258+d*1.038,w+.207,.013,.042,jade);
   b.box(d*(w/2-.046),1.269,-.632,.058,2.501,.056,ink);
   b.box(d*(w/2-.046),.05,-.632,.125,.1,.12,steel)
 }
 b.fold(0,2.583,-.625,w,.336,.153,ink);
 b.box(0,1.632,-.703,w-.082,1.564,.043,0x456479);
 b.box(0,2.363,-.672,w-.089,.019,.009,0x708b9d);
 b.box(0,2.431,-.625,w,.029,.178,jade);
 b.glow(0,2.411,-.626,w-.19,.012,.059,0xe3fbff);
 b.sign('FINAL QC',0,2.59,-.545,Math.min(1.915,w-.103),.246,'white','#193851');
 b.box(0,2.755,-.625,w-.129,.01,.056,jade);
 if(full){
   b.sign('03    CMM',-1.622,2.59,-.545,.783,.132,'#c4fffa','#193851');
   b.sign('01    BENCH',1.622,2.59,-.545,.976,.132,'#c4fffa','#193851');
   b.sign('02    PROFILE',out+positions.optical-x,.036,1.08,1.127,.206,'white','#204d78',0,true);
   for(const d of [-1,1]){
     b.box(0,.881,.231*d,w,.045,.055,steel);
     b.box(0,.907,.231*d,w,.004,.033,0xb4c0c7)
   }
 }
 measuringTable(b,hand,z);
 wall(hand,z,1.676,1.31,1.853,'qc')
}

// The primary inspector walks with the transfer to review the comparator
// or CMM readout. Manual work uses the actual top width of the part.
export function qualityDepartment(p,scene,add,moving,wall){
 const b=new Parts(),s=p.shop,z=-p.depth*ft/2+pitch/2+gateZ,full=qcActive(p);
 const room=metrologyRoom(p,scene,add,wall,z,full);
 lab(b,z,full,wall);
 const lens=full?comparator(b,out+positions.optical,z,add):null;
 const cmm=full?inspectionMachine(out+positions.cmm,z,'cmm','RUBY CMM',add):null;
 if(full){
   wall(out+positions.optical,z,1.217,1.112,2.383,'qc');
   wall(out+positions.cmm,z,1.154,1.34,2.44,'qc')
 }
 const inspector=person(2),gage=handGage();
 // Leave the caliper in its rest when using another instrument.
 add(gage.tool);add(inspector.root);
 const hand=out+positions.direct;
 b.at(hand,z);
 for(const d of [-1,1]){
   b.box(.107*d,.966,.326,.022,.088,.019,steel);
   b.box(.107*d,1.044,.326,.019,.078,.048,ink)
 }
 const update=(kind='direct',state=null)=>{
   room.pose(kind,state);
   lens?.(kind==='optical'?state:null);
   cmm?.('cmm',kind==='cmm'&&state?.shape?state:null);
   const manual=kind==='direct'||!state,u=state?.slide||0;
   const path=manual?0:state.step,walk=(positions[kind]-positions.direct+.34)*path;
   const motion=manual?0:Math.min(1,1.83*Math.sin(Math.PI*path)),hands=1-ease(u,0,.15);
   inspector.root.position.set(hand+walk,0,z+.704+.249*path+.144*motion);
   inspector.root.rotation.y=manual?0:state.heading;
   const worker=workerFor(p,'qc:0');
   inspector.root.visible=!!worker;
   if(worker)inspector.dress(worker);
   const key=kind==='cmm'?ease(state?.u||0,.02,.057)-ease(state?.u||0,.092,.134):0;
   const left=[-.135,1.082,-.343*hands],right=[.198-.118*key,1.093+.108*key,-.343*hands-.301*key];
   gage.pose(inspector,state?.width||.26,manual&&state&&inspector.root.visible?state.u:0,scene.time,
     manual?{jawDepth:state?.depth}:{walk:state.walk/1.23,stride:motion,stepZ:-1,bend:.137-.104*path,look:.508-(kind==='optical'?.716:.251)*path,turn:.24*path,left,right});
   gage.tool.position.x+=hand;gage.tool.position.z+=z+.704
 };
 update();scene.gateQC={owner:null,queue:[],pose:update,walkers:[],room};
 if(p.bays.some(m=>!m.outside&&!m.route.some(isQC))){
   // The far stop is reserved for failed pieces, past every gauge.
   const x=out+quarantine;
   b.at(x,z);b.shadow(0,0,1.33,1.381);
   b.fold(0,.432,0,.912,.818,.919,0xa72e41);
   b.box(0,.861,0,.915,.08,.848,ink);
   b.box(-.427,.961,0,.06,.148,.882,0xdf4253);
   b.box(0,.945,-.404,.903,.128,.05,0xdf4253);
   for(let j=0;j<5;j++)b.tube(-.298+j*.156,.879,0,.056,.686,steel,'z');
   b.sign('QC HOLD',0,.685,.464,.734,.141,'white','#892438');
   b.sign('QUARANTINE',0,.912,.011,.746,.139,'white','#892438',0,true);
   wall(x,z,.925,.933,1.277,'qc')
 }
 scene.sim.push(()=>{
   if(!scene.gateQC.owner)update()
 });
 if(s.personnel?.flex)samplePosts(p,scene,moving,wall,b);
 else if(s.qc.people>1&&p.bays.length)patrols(p,scene,add,moving,wall,b);
 add(b.done())
}

function sampleBench(b,m,x,z){
 b.at(x,z);b.shadow(0,0,1.067,1.354);
 b.fold(0,.476,0,.694,.763,.765,blue);
 b.box(0,.118,0,.71,.067,.775,ink);
 b.fold(0,.853,0,.752,.108,.886,steel);
 b.box(.355,.672,0,.018,.217,.64,ink);
 b.sign('IPQC   /   '+tag(m),.365,.673,0,.621,.143,'white','#1d4c68',Math.PI/2);
 b.box(.366,.546,0,.017,.021,.626,jade);
 b.sign('IPQC    '+tag(m),.058,.023,.691,.978,.197,'white','#146e83',Math.PI/2,true)
}

// The travelling worker is drawn by the shared crew system until arrival.
// Each covered nest gets a local measuring pose only while it is occupied.
function samplePosts(p,scene,moving,wall,b){
 const s=p.shop,x=sampleX(p),carts=s.transport==='cart';
 p.bays.forEach((m,i)=>{
   const post='round:'+m.id;
   if(!coversPost(s,post))return;
   const z=center(p,i),shape=features(m);
   sampleBench(b,m,x,z);
   wall(x,z,.759,.882,1.295,'qc');
   const pending=()=>s.qc.lanes.find(v=>v.id===m.id&&v.batch===m.batch)?.pending;
   const piece=workpiece(m);piece.position.set(x,seat,z);
   piece.rotation.y=carts?0:Math.PI/2;
   moving(piece,o=>{o.visible=!!pending()&&scene.layers.flow});
   const who=person(i+1),gage=handGage(),walkers=scene.gateQC.walkers;
   who.root.add(gage.tool);who.root.visible=false;
   who.root.position.set(carts?x:x+.704,0,carts?z+.704:z);
   who.root.rotation.y=carts?0:Math.PI/2;
   moving(who.root,o=>{
     const worker=workerFor(p,post);
     o.visible=!!worker;
     if(!worker){
       const n=walkers.indexOf(o);
       if(n>=0)walkers.splice(n,1);
       return
     }
     if(!walkers.includes(o))walkers.push(o);
     who.dress(worker);
     const u=scene.layers.flow?(pending()?.elapsed||0)/sampleSeconds:0;
     gage.pose(who,shape.measure*shape.scale,u,scene.time,{jawDepth:shape.depth})
   })
 })
}

function patrols(p,scene,add,moving,wall,b){
 // The sample nests sit outside the guards on the pedestrian side of
 // each line. A sample represents a check on the current lot, not a
 // second produced part. Only rostered rounds need these extensions.
 const s=p.shop,x=out+.829,checking=[];
 p.bays.forEach((m,i)=>{
   const z=center(p,i);
   sampleBench(b,m,x,z);
   const piece=workpiece(m);piece.position.set(x,seat,z);
   piece.rotation.y=Math.PI/2;
   moving(piece,o=>{o.visible=scene.layers.flow&&onShift(s)&&checking[floorWalker(p,m)]?.id===m.id});
   wall(x,z,.759,.882,1.295,'qc')
 });
 const walkers=Math.min(p.bays.length,s.qc.people-1);
 for(let j=0;j<walkers;j++){
   const who=person(j+1),gage=handGage();
   who.root.visible=false;
   who.root.add(gage.tool);scene.gateQC.walkers.push(who.root);
   const initial=p.bays.indexOf(assigned(p,j));
   const first=roundBay(p,j,0),last=Math.floor(p.bays.length*(j+1)/walkers)-1;
   let pos=center(p,initial)-1.01,az=Math.PI,walk=0,elapsed=0;
   let dest=center(p,initial),patrol=false,bay=initial,seen=null;
   moving(who.root,o=>{
     const worker=workerFor(p,'qc:'+(j+1));
     o.visible=!!worker;
     if(!worker){checking[j]=null;return}
     who.dress(worker);
     // Finish walking to the nest and gauging one piece before turning
     // towards another. Inspect each sample only once.
     const latest=currentSample(p,j);
     if(checking[j]&&elapsed>=5.4)checking[j]=null;
     const start=!checking[j]&&latest&&latest!==seen;
     if(start)seen=checking[j]=latest;
     const sample=checking[j];
     const m=sample?p.bays.find(b=>b.id===sample.id):assigned(p,j),index=p.bays.indexOf(m);
     const z=center(p,index);
     // New picks override the idle patrol, even on the same machine.
     if(start||index!==bay||elapsed>(patrol?1.6:8.8)){
       patrol=!sample&&index===bay&&!patrol;bay=index;elapsed=0;
       const far=index-first>last-index?center(p,first)-1.26:center(p,last)+1.26;
       dest=patrol?far:z
     }
     const dt=scene.delta;
     const diff=dest-pos,step=Math.sign(diff)*Math.min(Math.abs(diff),1.18*dt);
     pos+=step;walk+=Math.abs(step)/1.23;
     if(Math.abs(diff)>.01)elapsed=0;
     else elapsed+=dt;
     const stride=Math.min(1,Math.abs(diff)*2.8);
     const desired=interpolate(Math.PI/2,diff>0?Math.PI:0,stride);
     az+=Math.max(-dt*4.5,Math.min(dt*4.5,desired-az));
     o.rotation.y=az;o.position.set(x+.704+.23*stride,0,pos);
     const u=sample&&scene.layers.flow?Math.max(0,Math.min(1,(elapsed-.54)/4.7)):0;
     const shape=features(m);gage.pose(who,shape.measure*shape.scale,u,scene.time,{walk,stride,jawDepth:shape.depth})
   })
 }
}
