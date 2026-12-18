import {Parts} from './models.js';
import {pickBox} from './picking.js';
import {swissTray} from './swiss-tray.js';
import {laneFor} from './conveyor.mjs';
import {sampleX} from './cart-floor.mjs';
import {roundStation,sampleCup} from './crew-path.mjs';
import {metrologyRoom} from './metrology-room.js';
import {person} from './people.js';
import {inspectionMachine,workpiece,fixture} from './inspection.js';
import {features,seat,top} from './probing.mjs';
import {samplingTable} from './tool-furniture.js';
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

const ink=0x1b2d40,steel=0x758d9c,jade=0x19b8a6;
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
 pickBox(b.root,'qc','Final quality control',x,2.583,z-.625,w,.336,.16);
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
 wall(hand,z,1.676,1.31,1.853,'qc','Final QC · Inspection table')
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
   wall(out+positions.optical,z,1.217,1.112,2.383,'qc','Final QC · Optical comparator');
   wall(out+positions.cmm,z,1.154,1.34,2.44,'qc','Final QC · Bridge CMM')
 }
 const inspector=person(2),gage=handGage();
 // One fixed support per bench. Switch the locating head to match
 // the drawing. Swiss indexing trays already have their own lift pin.
 const rests=new Map();
 for(const m of p.bays){
   if(m.outside)continue;
   const key=m.inspection,job=features(m).job;
   if(!rests.has(key))rests.set(key,new Map());
   const variants=rests.get(key);
   if(variants.has(job))continue;
   const rest=fixture(m);
   rest.position.set(out+positions[key],seat,z);
   rest.visible=!m.tray&&variants.size===0;
   variants.set(job,rest);add(rest)
 }
 // Leave the caliper in its rest when using another instrument.
 add(gage.tool);add(inspector.root);
 const hand=out+positions.direct;
 b.at(hand,z);
 for(const d of [-1,1]){
   b.box(.107*d,.966,.326,.022,.088,.019,steel);
   b.box(.107*d,1.044,.326,.019,.078,.048,ink)
 }
 const update=(kind='direct',state=null)=>{
   if(state)rests.get(kind)?.forEach((rest,job)=>{
     if(state.tray||state.shape)rest.visible=!state.tray&&job===state.shape.job
   });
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
   const jobs=p.bays.filter(m=>m.tray&&!m.outside&&!m.route.some(isQC));
   // One labelled hold tray per Swiss job. The cabinet gains another
   // open shelf for every nine inserts, within the same footprint.
   const levels=Math.max(1,Math.ceil(jobs.length/9)),gap=.178;
   const h=.818-gap*(levels-1);
   b.fold(0,.023+h/2,0,.912,h,.919,0xa72e41);
   for(let i=0;i<levels;i++){
     b.box(0,seat-.019-i*gap,0,.915,.038,.848,ink);
     for(const d of [-1,1])b.box(d*.439,seat-.055-i*gap,0,.032,.162,.844,0xa72e41)
   }
   b.box(-.427,.961,0,.06,.148,.882,0xdf4253);
   b.box(0,.945,-.404,.903,.128,.05,0xdf4253);
   b.sign('QC HOLD',0,h-.128,.464,.734,.141,'white','#892438');
   if(!jobs.length)b.sign('QUARANTINE',0,seat+.001,.011,.746,.139,'white','#892438',0,true);
   jobs.forEach((m,i)=>{
     const tray=swissTray(m,true,'hold'),slot=i%9,level=Math.floor(i/9);
     const count=Math.min(9,jobs.length-9*level),row=Math.floor(slot/3);
     const col=slot%3-(Math.min(3,count-row*3)-1)/2;
     const index=p.bays.indexOf(m);
     tray.position.set(x+.02+col*.228,seat-tray.bottom-level*gap,z+.016+(row-Math.floor((count-1)/3)/2)*.228);
     moving(tray,o=>{
       // Cutoff has already counted bad parts which have not reached
       // final inspection. They must stay in the production tray until QC.
       const t=m.tray,{gate,dwell}=laneFor(p,m,index);
       let held=m.held-t.held-t.picks.filter(a=>a.h).length-(t.buffer?.filter(a=>a.h).length??0);
       for(const a of t.loads)if(a.waiting||a.t<gate+dwell-1e-7)held-=a.bad;
       o.fill(held>0?1+(held-1)%t.size:0)
     })
   });
   wall(x,z,.925,.933,1.277,'qc','Final QC · Quarantine')
 }
 scene.sim.push(()=>{
   if(!scene.gateQC.owner)update()
 });
 samplePosts(p,scene,moving,wall,b);
 add(b.done())
}

// A cart aisle and a conveyor aisle approach the same station from
// different sides. Turn the entire stand while retaining its floor space.
const benchWidth=.752,benchDepth=.886;
export function sampleBench(b,m,x,z,yaw=Math.PI/2){
 const table=yaw?samplingTable(m,benchDepth,benchWidth,seat):samplingTable(m,benchWidth,benchDepth,seat);
 const rest=fixture(m);
 rest.position.y=seat;table.add(rest);
 table.position.set(x,0,z);table.rotation.y=yaw;
 b.root.add(table);
 b.at(x,z);b.shadow(0,0,1.067,1.354);
 b.sign('IPQC    '+tag(m),yaw?0:.558,.023,yaw?-.612:0,.738,.137,'white','#146e83',yaw+Math.PI/2,true);
 return table
}

// Keep the loose sampled part in the machinist's hands on a trip from
// their cell. Ease it onto the locator as they turn to face the plate.
function atCup(piece,shape,cup){
 piece.position.set(cup.x,seat+(cup.single?0:.12-shape.base),cup.z);
 piece.rotation.y=0
}
function carrySample(piece,shape,rig,pose,w,time){
 const {round,base}=shape,t=ease(w.walk-w.travel,-.63,0);
 const grip=base+(top-base)*(round?.8:.5),x=round?.154*(1-t):0;
 if(pose.cup){
   const {cup,reach,lift}=pose;
   atCup(piece,shape,cup);
   const y=interpolate(piece.position.y+grip,1.112,lift)+.055*Math.sin(lift*Math.PI);
   const z=interpolate(-cup.reach,-.354,lift);
   if(lift>0)piece.position.set(cup.grip,y-grip,z).applyQuaternion(rig.root.quaternion).add(rig.root.position);
   rig.pose({time,walk:pose.walk,stride:pose.stride,bend:.14+.29*reach*(1-lift),look:.46,
     right:[cup.grip,interpolate(.89,y,reach)+.097*Math.sin(reach*Math.PI),interpolate(-.12,z,reach)],
     packing:{pinch:2*piece.gripRadius+.024*(1-reach),tilt:0,elbow:-.76}});
   return
 }
 const y=interpolate(1.112,seat+grip,t)+.07*Math.sin(t*Math.PI),z=-interpolate(.354,.704,t);
 piece.position.set(x,y-grip,z).applyQuaternion(rig.root.quaternion).add(rig.root.position);
 piece.rotation.y=pose.yaw;
 const side=piece.gripRadius+.021;
 rig.pose({time,walk:pose.walk,stride:pose.stride,bend:.14+.44*t,look:.48,
   left:round?undefined:[-side,y,z],right:[round?x:side,y,z],
   packing:{pinch:round?2*piece.gripRadius:0,tilt:0,elbow:-.76}})
}

// Every line owns a bench. Staffing controls the inspector and sample only.
function samplePosts(p,scene,moving,wall,b){
 const s=p.shop,x=sampleX(p),carts=s.transport==='cart';
 const flex=s.personnel?.flex,checking=[];
 scene.sampleCarry=new Map();
 p.bays.forEach((m,i)=>{
   const z=center(p,i),yaw=carts?0:Math.PI/2;
   sampleBench(b,m,x,z,yaw);
   wall(x,z,benchWidth,benchDepth,seat+.55,'sample:'+m.id,tag(m)+' · In-process inspection');
   const post='round:'+m.id,staffed=flex?coversPost(s,post):s.qc.people>1;
   const pending=()=>s.qc.lanes.find(v=>v.id===m.id&&v.batch===m.batch)?.pending;
   if(!staffed&&(!flex||!pending()))return;
   const piece=workpiece(m);
   piece.position.set(x,seat,z);piece.rotation.y=yaw;
   if(!flex){
     moving(piece,o=>{o.visible=onShift(s)&&checking[floorWalker(p,m)]?.id===m.id});
     return
   }
   // The same sample can be gauged beside the machine. Its removable
   // locator is shorter here so the jaws still meet the same top datum.
   const cell=roundStation(p,i,{localRound:true}),shape=features(m);
   const rest=cell.local?fixture(m,.9765-seat):null;
   if(rest){
     rest.position.set(cell.x,.9765,cell.z);rest.rotation.y=cell.yaw;
     rest.visible=false;b.root.add(rest);
     scene.sampleCarry.set(m.id,(rig,pose,w,time)=>{
       if(w.to!==post||!pending())return false;
       carrySample(piece,shape,rig,pose,w,time);
       return true
     })
   }
   moving(piece,o=>{
     const a=pending();
     // An older save may have already sent the sample down the line.
     o.visible=!!a&&(m.tray?!!m.tray.buffer?.some(v=>v.sampled&&v.n===a.part):
       a.part>(m.conveyor?.sent??0));
     if(rest&&o.visible){
       const inspector=s.personnel.workers.find(w=>(w.to??w.at)===post);
       const local=inspector?.to===post?inspector.nextLocalRound:inspector?.localRound;
       rest.visible=!!local;
       // Dispatch can take another shop tick after cutoff. Keep the
       // sample at the machine until a destination has been assigned.
       if(!inspector&&m.tray&&!a.elapsed){atCup(o,shape,sampleCup(m,z));return}
       if(local&&inspector.at===m.id&&onShift(s)&&scene.crewWalkers)return;
       o.position.set(local?cell.x:x,seat,local?cell.z:z);
       o.rotation.y=local?cell.yaw:yaw
     }else if(rest)rest.visible=false
   });
   if(!staffed)return;
   const who=person(i+1),gage=handGage(),walkers=scene.gateQC.walkers;
   who.root.add(gage.tool);who.root.visible=false;
   moving(who.root,o=>{
     const worker=workerFor(p,post);
     o.visible=!!worker;
     if(!worker){
       const n=walkers.indexOf(o);
       if(n>=0)walkers.splice(n,1);
       return
     }
     if(!walkers.includes(o))walkers.push(o);
     const bench=worker.localRound?cell:{x,z,yaw};
     o.position.set(bench.x+.704*Math.sin(bench.yaw),0,bench.z+.704*Math.cos(bench.yaw));
     o.rotation.y=bench.yaw;
     who.dress(worker);
     const u=(pending()?.elapsed||0)/sampleSeconds;
     gage.pose(who,shape.measure*shape.scale,u,scene.time,{jawDepth:shape.depth})
   })
 });
 if(!flex)patrols(p,scene,moving,checking)
}

function patrols(p,scene,moving,checking){
 const s=p.shop,x=sampleX(p),carts=s.transport==='cart';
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
     const desired=interpolate(carts?0:Math.PI/2,diff>0?Math.PI:0,stride);
     az+=Math.max(-dt*4.5,Math.min(dt*4.5,desired-az));
     o.rotation.y=az;
     o.position.set(x+(carts?.934*stride:.704+.23*stride),0,pos+(carts?.704:0));
     const u=sample?Math.max(0,Math.min(1,(elapsed-.54)/4.7)):0;
     const shape=features(m);gage.pose(who,shape.measure*shape.scale,u,scene.time,{walk,stride,jawDepth:shape.depth})
   })
 }
}
