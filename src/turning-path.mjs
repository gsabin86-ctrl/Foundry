import {turnRate,turnLimits} from './turn-rates.mjs';
import {machineSize} from './sizes.mjs';
import {swissWorkholding} from './swiss-workholding.mjs';
import {rollerPath,rollerPosition,leadingArc} from './roller-offset.mjs';
import {travel,position as run,velocity,spindle,shiftSpeed,profileCuts,landMM} from './turn-motion.mjs';
// Axial stations in mm from the front face, with *diameters* in mm.
// The drawing, blank, turning pass, transfer, and inspection use these same
// surfaces. A short chamfer at either end is included in the finished length.
const forms={
 swiss:[
  {stock:12.7,bore:6,contour:[[0,9.4],[.3,10],[9.8,10],[10,11],[18.8,11],[19,12],[24.7,12],[25,11.4]]},
  {stock:6.35,bore:0,contour:[[0,2.8],[.4,3.6],[14,3.6],[14.15,5],[19.85,5],[20,6],[23.75,6],[24,5.5]]},
  {stock:12.7,bore:6,edge:.4,contour:[[0,8.7],[.4,9.5],[11.8,9.5],[12,12],[15.6,12],[16,11.2]]}
 ],
 turn:[
  {stock:38.1,bore:20,contour:[[0,30.2],[.65,31.5],[13.7,31.5],[14,37],[23.3,37],[24,35.6]]},
  {stock:38.1,bore:27,contour:[[0,32.6],[.7,34],[5.4,34],[5.6,37],[8.35,37],[10,33.7]]},
  {stock:38.1,bore:10,contour:[[0,35.5],[.75,37],[5.8,37],[6.7,35.2],
    ...Array.from({length:21},(_,j)=>[14-7*Math.cos(Math.PI*j/20),33-12*Math.sin(Math.PI*j/20)]),
    [21.3,35.2],[22.2,37],[27.25,37],[28,35.5]]}
 ]
};
const clamp=t=>Math.min(1,Math.max(0,t));
const slide=(t,a,b)=>{const x=clamp((t-a)/(b-a));return x*x*(3-2*x)};
const mix=(a,b,t)=>a+(b-a)*t;

// X2 crosses the operator side of the casting. The first row is on the
// guide centreline at home. Y2 raises the whole slide to select row two.
const pitch=.08;
const backStations=Array.from({length:8},(_,i)=>({
  y:-Math.floor(i/4)*pitch,z:.262+(i%4)*pitch
}));
const rearTool=backStations[5]; // 90° countersink, lower row, second column

export function profile(q,f){
 const path=q.form;
 for(let j=1;j<path.length;j++){
   const [x,r]=path[j],[a,b]=path[j-1];
   if(f<=x)return q.radius*mix(b,r,clamp((f-a)/(x-a)))
 }
 return q.radius*path.at(-1)[1]
}
function operations(d,swiss,roller,rougher,twin){
 const ops=[];
 if(d.bore){
   if(swiss&&d.edge){
     ops.push(['drill',5.4,'Carbide drill'],['bore',d.bore,'Micro boring bar'])
   }else if(swiss||roller){
     ops.push(['drill',d.bore-.2,'Carbide drill'],['ream',d.bore,'Machine reamer'])
   }else{
     ops.push(['pilot',8,'Pilot drill'],['drill',d.bore-2,'Core drill'],['bore',d.bore,'ID boring bar'])
   }
 }
 if(rougher)ops.push(['od',0,'55° OD roughing insert']);
 ops.push(['od',0,roller?'Round profiling insert':swiss?'35° OD profiling insert':'55° OD turning insert']);
 ops.push(['cutoff',swiss?1.5:3,'Parting blade']);
 if(d.edge)ops.push(['chamfer',0,'Rear chamfer mill · 90°']);
 if(twin)ops.push(['chamfer',d.bore+2,'Lower turret · 90° countersink']);
 return ops.map(([type,size,name],i)=>({
   type,size,label:'T0'+(i+1)+' · '+name+(size?' · '+(type==='cutoff'?'':'Ø')+size+' mm':'')
 }))
}
// Bolt-on turret tooling, in millimetres from the turret's front face to
// the cutting point. Face-slot OD and parting tools sit just proud of the
// face. Drills, bars and reamers stand out from perimeter ID holders.
export function turretReach(op){
 if(op.type==='od')return 26;
 if(op.type==='cutoff')return 28;
 if(op.type==='bore')return 76;
 if(op.type==='drill'&&op.size>12)return Math.round(30+3*op.size);
 return 104
}
export function turningTools(m){return turningSpec(m).tools}
export function turningSpec(m){
 const swiss=m.kind==='swiss',job=m.job??0,d= forms[m.kind]?.[job];
 if(!d)throw Error('Invalid turning job');
 const twin=!!machineSize(m).twin,roller=!swiss&&job===2;
 const mm=d.stock,lengthMM=d.contour.at(-1)[0],diameterMM=Math.max(...d.contour.map(a=>a[1]));
 // The cutting models have their own local units per millimetre. All
 // stock, tooling and slides share a single model-to-metres transform.
 const scale=swiss?.0064:.188/mm,radius=mm*scale/2;
 const form=d.contour.map(([x,od])=>[x/lengthMM,od/mm]);
 const shape={swiss,mm,radius,form,lengthMM};
 const passes=profileCuts(shape,m.material??1,u=>profile(shape,u)/radius);
 const rougher=swiss&&passes.some(p=>!p.finish);
 const ops=operations(d,swiss,roller,rougher,twin),cutoff=ops.findIndex(op=>op.type==='cutoff');
 const length=lengthMM*scale,kerf=ops[cutoff].size*scale,cut=swiss?-.16:-.317;
 const base=cut+kerf/2,front=base+length;
 const holding=swiss?swissWorkholding[machineSize(m).id]:null;
 const q={...shape,holding,twin,length,boreMM:d.bore,bore:d.bore*scale/2,diameterMM,scale,
    cut,base,front,tilt:swiss?0:twin?-.78:-.58,roller,kerf,safe:swiss?.128:.179,
    // Five radial pockets. Finish is at Y1 zero, rough is one pitch up
    // and cutoff one pitch down. End-working sockets share the Y1 slide.
    // Keep the axial bank clear of the larger pickup nose while Y1
    // indexes and Z2 closes. Its additional travel is part of the rapid.
    frontOffset:.154+(swiss?holding.lift*scale:0),frontPitch:.09,gangPitch:.088,drillZ:base+.024,
    // X2 crosses to the independent backworking post only after pickup.
    backStations,rearTool,subHome:twin?-.365+860*scale:.26,rearTip:.021,dropZ:.385,dropX:.389,
    edge:(twin?.35:d.edge||0)*scale,
    ops,passes,cutoff,rougher,tools:ops.map(a=>a.label),axials:ops.findIndex(op=>op.type==='od'),noseGrip:twin?Math.min(5,lengthMM*.38)*scale:Math.min(.029,length*.22),
    reach:ops.map(op=>swiss?0:turretReach(op))};
 return Object.assign(q,program(q,m))
}
// Millimetres. Usable lower X stroke is 141, upper X stroke is 207.
export const partingLift=118,lowerPark=140,lowerTravel=182;
// Feed segments move by a fixed distance per workpiece revolution.
// The spindle changes speed during clear travel. Only its remaining
// acceleration holds the next cut. The last actual move ends the cycle.
function program(q,m){
 const {swiss,twin,ops,axials,passes,cutoff,scale,lengthMM:L,safe,front,base,cut,bore}=q;
 const limits=turnLimits(m),accel=swiss?10500:4200,blocks=[],strokes=[],main=[],sub=[];
 const X=swiss?'X1':'X',Z=swiss?'Z1':'Z',park=front+.05;
 const slot=i=>swiss?i<0?0:-(q.frontOffset+i*q.frontPitch):-(axials-i)*Math.PI/3;
 let clock=0,cutting=0,firstRapid=true;
 function move(seconds,params={}){
   const b={start:clock,seconds,end:clock+=seconds,...params};
   if(seconds>0)blocks.push(b);
   return b
 }
 const hold=seconds=>move(Math.max(0,seconds));
 const rapid=offsets=>{
   const delta={};
   for(const [axis,d] of Object.entries(offsets))delta[axis]=d/scale;
   const a=travel(limits,delta,swiss);
   if(firstRapid&&a.mm>1){a.chapter='Rapid';firstRapid=false}
   return move(a.seconds,a)
 };
 const indexes=[],top=Math.max(...q.reach)+5;
 // Back the turret away in Z before it indexes, until every tool on the
 // way round clears the face of the work. Then lower the new tool to the
 // same park point. Tool length offsets keep the face position continuous.
 const indexTool=(angle,from,to)=>{
   if(!angle||swiss)return move(angle?.19+Math.abs(angle)*.155:0,{index:true});
   const rise=(top-q.reach[from])*scale,fall=(top-q.reach[to])*scale;
   const up=rapid({Z:rise}),index=move(.19+Math.abs(angle)*.155,{index:true}),down=rapid({Z:-fall});
   indexes.push({up,index,down,from,to,rise,fall,shift:(q.reach[from]-q.reach[to])*scale});
   return index
 };
 const feed=(length,data,chapter)=>move(60*length/data.rate,{length,...data,chapter});
 const set=data=>shiftSpeed(main,clock,data.rpm,accel);
 let prior=0;
 for(let i=0;i<axials;i++){
   const op=ops[i],boring=op.type==='bore';
   for(const size of boring?[op.size-(swiss?.14:.4),op.size]:[op.size]){
     const finish=boring&&size===op.size,ream=op.type==='ream';
     const point=['pilot','drill'].includes(op.type)?.31*size/2:0;
     const label=boring?finish?'Finish bore':'Rough bore':ream?'Finish ream':op.type==='pilot'?'Pilot drill':'Drill bore';
     const chapter=boring?finish?'Finish ID':'Rough ID':ream?'Ream':op.type==='pilot'?'Pilot':'Drill';
     const data=turnRate(m,op,size,finish),ready=set(data);
     const prev=strokes.at(-1)?.tool??(swiss?-1:0);
     const from=slot(prev),to=slot(i),offset=boring?(size*scale/2-bore):0;
     const index=swiss?rapid({Y1:to-from}):indexTool(to-from,strokes.at(-1)?.tool??0,i);
     const align=rapid({[X]:swiss?offset:offset-safe});
     const approachMM=(swiss?q.drillZ-base:park-front)/scale;
     const approach=rapid({[Z]:(approachMM-.25)*scale});
     hold(ready-clock);
     const entry=feed(.25,data);
     const cut=feed(L+point+q.kerf*.22/scale,data,chapter);
     // A drill following a pilot engages only once the lips reach the
     // previous bore. The same threshold drives tool contact in pathAt.
     cutting+=cut.seconds-Math.min(cut.length,point*prior/(size*scale/2))*60/data.rate;
     const relief=boring?rapid({[X]:(swiss?.05:.1)*scale}):null;
     const retract=rapid({[Z]:(cut.length+approachMM)*scale});
     const clear=rapid({[X]:(swiss?0:safe)-offset+(boring?(swiss?.05:.1)*scale:0)});
     strokes.push({index,align,approach,entry,cut,relief,retract,clear,tool:i,from,to,approachMM,
       prior,width:size*scale/2,point:point*scale,label,finish:finish||ream});
     prior=size*scale/2
   }
 }
 const last=strokes.at(-1);
 const selectedY=swiss&&last&&!passes[0].finish?-q.gangPitch:0;
 const select=swiss?rapid({Y1:selectedY-(last?.to||0)}):indexTool(last.to,last.tool,axials);
 let gangY=selectedY;
 for(const p of passes){
   const {finish,previous,lo,hi}=p;
   const before=previous<0?q.radius:q.radius*passes[previous].form[0][1];
   const target=q.radius*p.form[0][1],end=q.radius*p.form.at(-1)[1];
   const diameter=previous<0?q.mm:q.mm*Math.max(...passes[previous].form.map(v=>v[1]));
   const tool=finish?cutoff-1:axials;
   const data=turnRate(m,ops[tool],diameter,finish),ready=set(data);
   // Retract X1 and complete the short Z1 return before changing Y1.
   // Never sweep an idle insert through the bar during a tool change.
   const from=gangY,to=swiss&&!finish?-q.gangPitch:0;
   const index=rapid({Y1:to-from});
   gangY=to;
   const path=q.roller?rollerPath(q,p):null;
   if(path)p.roller=path;
   const approachX=swiss?before+.2*scale:path?path.first.x*scale:target;
   const lead=path?path.entry-path.first.z:.25;
   const start=rapid({[X]:safe-approachX,[Z]:swiss?0:park-front-lead*scale});
   hold(ready-clock);
   // Enter each new Swiss section at feed before traversing the contour.
   const entry=feed(swiss?(approachX-target)/scale:path?.entry??.25,data);
   const chapter=p.section?p.number===1?'Section '+(p.section+1):null:
     finish?'Finish OD':p.number===1?'Rough OD':null;
   const cut=feed(path?.length??p.distance.at(-1),data,chapter);
   // The Swiss radial feed starts 0.2 mm clear of the remaining OD.
   cutting+=cut.seconds+(swiss?Math.max(0,entry.length-.2)*60/data.rate:0);
   const retract=rapid({[X]:safe-(path?path.last.x*scale:end)});
   const clear=rapid({[Z]:swiss?(finish?0:(hi-lo)*q.length):park-front+(path?path.last.z*scale:hi*q.length)});
   Object.assign(p,{tool,from,to,index,start,entry,cut,retract,clear,approachX,docMM:(before-target)/scale})
 }
 const partData=turnRate(m,ops[cutoff],q.mm);
 const synced=set(partData);
 const subReady=swiss||twin?shiftSpeed(sub,clock,partData.rpm,accel):0;
 const gripAt=front-q.noseGrip;
 const collect=swiss?rapid({Y1:q.gangPitch,Z2:q.subHome-gripAt}):indexTool(Math.PI/3,axials,cutoff);
 hold(Math.max(synced,subReady,swiss?0:collect.start+.65)-clock);
 // The raised parting block keeps the entire upper drum over the
 // opposite chuck. Raise the slide while still clear in Z.
 const raise=twin?rapid({X:partingLift*scale}):null;
 const clamp=hold(swiss?.25:0);
 const locate=rapid({Z:swiss?0:park-cut});
 const pick=twin?rapid({W:q.subHome-gripAt-6*scale}):null;
 if(twin)pick.chapter='Pickup';
 const seat=twin?move(.22):null,close=twin?hold(.25):null;
 const blade=rapid({[X]:safe-q.radius-.2*scale});
 const enterPart=feed(.2,partData);
 const part=feed((q.mm-q.boreMM)/2,partData,'Part off');
 const subOffset=swiss||twin?spindle(main,clock).angle-spindle(sub,clock).angle:0;
 const stop=shiftSpeed(main,clock,0,accel);
 const backData=q.edge?turnRate(m,ops[cutoff+1],q.boreMM+2*q.edge/scale,true):null;
 const backReady=swiss||twin?shiftSpeed(sub,clock,backData?.rpm||0,accel):0;
 const withdraw=rapid({[X]:safe-bore});
 const separate=twin?rapid({W:q.subHome-gripAt}):null;
 if(twin)separate.chapter='Transfer';
 const returnZ=swiss?rapid({Y1:q.gangPitch,Z2:q.dropX-gripAt}):rapid({Z:park-cut});
 const lower=twin?rapid({X:-partingLift*scale}):null;
 const rotation=swiss?0:slot(0)-Math.PI/3;
 const returnAngle=rotation< -Math.PI?rotation+2*Math.PI:rotation;
 const turret=swiss?null:indexTool(returnAngle,cutoff,0);
 hold(stop-clock);
 const jaws=hold(swiss?0:.19);
 const pull={start:part.end,end:clock,seconds:clock-part.end};
 const cross=swiss?rapid({X2:q.edge?q.rearTool.z:q.dropZ,Y2:q.edge?q.rearTool.y:0,Z1:q.length}):hold(.68);
 const open=swiss?null:hold(.21);
 let rear;
 if(twin){
   // At home on W, the rear face is length minus grip behind the jaws.
   // Index T on the lower drum, align to centre and feed the 90° point
   // to the bore radius plus the edge break. Stop before unclamping.
   const index=move(.4,{index:true,chapter:'Lower turret'});
   const align=rapid({X2:lowerPark*scale});
   const approach=rapid({Z2:lowerTravel*scale});
   hold(backReady-clock);
   const entry=feed(.2,backData);
   const chamfer=feed(q.edge/scale,backData,'Back work');
   const slow=shiftSpeed(sub,clock,0,accel);
   const retract=rapid({Z2:(lowerTravel+.2)*scale+q.edge});
   const clear=rapid({X2:lowerPark*scale});
   const home=move(.4,{index:true});
   hold(slow-clock);
   rear={index,align,approach,entry,chamfer,retract,clear,home}
 }else if(q.edge){
   const land=q.rearTip-bore+q.length-q.noseGrip;
   const approach=rapid({Z2:q.dropX-land-.2*scale});
   hold(backReady-clock);
   const entry=feed(.2,backData);
   const chamfer=feed(q.edge/scale,backData,'Back work');
   const slow=shiftSpeed(sub,clock,0,accel);
   const retract=rapid({Z2:q.dropX-land+q.edge});
   const align=rapid({Y2:q.rearTool.y,X2:q.dropZ-q.rearTool.z});
   hold(slow-clock);
   rear={approach,entry,chamfer,retract,align,land}
 }else hold(backReady-clock);
 const release=twin?move(.21,{chapter:'Eject'}):null;
 const barClamp=swiss?hold(.23):open;
 const eject=hold(twin||swiss?.19:0),fall=hold(twin?.103:swiss?.257:0),send=hold(twin?.57:swiss?.76:0);
 const reset=swiss?rapid({X2:q.dropZ,Z2:q.dropX-q.subHome}):hold(0);
 if(swiss)barClamp.chapter='Eject';
 cutting+=part.seconds+(rear?.chamfer.seconds||0);
 return {blocks,strokes,select,selectedY,collect,clamp,locate,blade,enterPart,part,withdraw,returnZ,turret,returnAngle,jaws,indexes,
   pull,cross,rear,open:barClamp,eject,fall,send,reset,raise,pick,seat,close,separate,lower,release,cutting,duration:clock,limits,main,sub,subOffset,stop}
}
export const turnSeconds=m=>turningSpec(m).duration;
const progress=(t,b)=>t<b.start?0:t>=b.end?1:(t-b.start)/b.seconds;
export function spindleAngle(q,phase){return spindle(q.main,clamp(phase)*q.duration).angle}
function along(pass,u){
 const {form,distance}=pass,travel=u*distance.at(-1);
 for(let i=1;i<distance.length;i++){
   if(distance[i]>=travel)return mix(form[i-1][0],form[i][0],(travel-distance[i-1])/(distance[i]-distance[i-1]))
 }
 return 1
}
export function passRadius(q,index,u){
 if(index<0)return q.radius;
 const {form}=q.passes[index];
 return profile({form,radius:q.radius},u)
}
// Each block uses seconds from the same drawing-specific clock. A Swiss
// advances the bar through the guide. A fixed headstock uses turret Z.
export function pathAt(q,phase){
 const t=clamp(phase)*q.duration;
 const {swiss,radius:r,length:L,cut,kerf,safe,axials,base,front,bore,scale}=q;
 const park=swiss?q.drillZ:front+.05;
 const spin=spindle(q.main,t),sub=swiss||q.twin?spindle(q.sub,t):spin;
 const subAngle=sub.angle+q.subOffset;
 const block=q.blocks.find(b=>t<b.end)??{};
 let x=safe,z=swiss?base:park,index=0,axialZ=park,axialY=-.28,toolX,toolZ;
 let prior=bore,width=bore,depth=L,point=0,toolIndex=axials,stage;
 let axial=false,gangY=0,subY=0,head=0,pass=0,feed=0,swept=0,shift=0;
 let back=false,backDepth=0,backLift=0,pickup=0,chuck=swiss?q.subHome:0;
 let contact=false,finish=false,stroke=-1,entry=false,docMM=0,section=0,sections=0,direct=false;
 const detached=t>=q.part.end,neck=mix(r,bore,progress(t,q.part));
 const gripAt=front-q.noseGrip;
 if(axials&&t<q.select.end){
   stroke=q.strokes.findIndex(s=>t<s.clear.end);
   if(stroke<0)stroke=q.strokes.length-1;
   const s=q.strokes[stroke];
   axial=true;toolIndex=s.tool;prior=s.prior;width=s.width;point=s.point;finish=s.finish;
   const op=q.ops[toolIndex],release=run(t,s.retract);
   const station=mix(mix(s.from,s.to,run(t,s.index)),q.selectedY,run(t,q.select));
   depth=progress(t,s.cut)*s.cut.length*scale;
   const approach=((s.approachMM-.25)*run(t,s.approach)+.25*progress(t,s.entry))*scale;
   const engaged=run(t,s.align)-run(t,s.clear);
   const boreOffset=op.type==='bore'?(width-bore)*engaged-
      (swiss?.05:.1)*scale*(run(t,s.relief)-run(t,s.clear)):0;
   if(swiss){
     x=safe+boreOffset;gangY=station;
     head=(approach+depth)*(1-release)
   }else{
     x=safe*(1-engaged)+boreOffset;
     axialZ=park-(approach+depth)*(1-release);
     z=axialZ;index=station
   }
   contact=block===s.cut&&depth>=point*prior/width;
   docMM=(width-prior)/scale;
   stage=t>=q.select.start?'Select OD tool':t<s.index.end?(swiss?'Y1 · index front tool':'Index turret'):
     t<s.cut.start?(swiss?'Z1 · approach':'Axial approach'):
     t<s.cut.end?(swiss?'Z1 · ':'')+s.label:t<s.retract.start?'Clear bore wall':swiss?'Z1 · retract stock':'Axial retract'
 }else if(t<q.collect.start){
   pass=q.passes.findIndex(s=>t<s.clear.end);
   // The turret backs away from the last pass before it indexes.
   if(pass<0)pass=q.passes.length-1;
   const s=q.passes[pass];
   toolIndex=s.tool;gangY=mix(s.from,s.to,run(t,s.index));
   finish=s.finish;section=s.section+1;sections=s.sections;direct=s.direct;
   const u=progress(t,s.cut),nose=s.roller?rollerPosition(s.roller,u):null;
   swept=nose?nose.at/q.lengthMM:along(s,u);
   feed=swiss&&!finish?mix(swept,s.lo,run(t,s.clear)):swept;
   const shape=passRadius(q,pass,swept);
   const begin=mix(safe,s.approachX,run(t,s.start));
   x=mix(mix(begin,shape,progress(t,s.entry)),safe,run(t,s.retract));
   if(swiss)head=L*feed;
   else if(nose){
     // Keep the edge and the slide distinct. On a steep groove wall
     // the chip can be almost a full nose radius ahead of the tool.
     const lead=s.roller.entry-s.roller.first.z;
     const travel=(park-front-lead*scale)*run(t,s.start)+s.entry.length*scale*progress(t,s.entry);
     z=park-(travel+(nose.z-s.roller.first.z)*scale)*(1-run(t,s.clear));
     x=mix(mix(safe,nose.x*scale,run(t,s.start)),safe,run(t,s.retract));
     if(block===s.cut){toolX=x;toolZ=z;x=shape;z=front-L*swept}
   }else z=park-((park-front-.25*scale)*run(t,s.start)+.25*scale*progress(t,s.entry)+L*swept)*(1-run(t,s.clear));
   const before=passRadius(q,s.previous,swept);
   docMM=Math.max(0,(before-shape)/scale);
   entry=block===s.entry;
   contact=block===s.cut||entry&&swiss&&x<before;
   stage=block===s.index?(finish?'Y1 · index finisher':'Y1 · index rougher'):
     t<s.cut.start?(entry?'Enter OD':'OD approach'):t>=s.cut.end?(block===s.clear?'Return for next pass':'Clear OD tool'):
     direct?'Turn to size':finish?'Finish OD':swiss?'Rough OD':('Rough OD · '+s.number+'/'+s.rough)
 }else{
   pass=q.passes.length-1;feed=swept=1;toolIndex=q.cutoff;
   const blade=run(t,q.collect),clear=run(t,q.returnZ);
   shift=blade-clear;
   if(swiss){
     head=L*(1-run(t,q.cross));gangY=q.gangPitch*shift;
     pickup=shift;
     chuck=mix(q.subHome,gripAt,blade)+(q.dropX-gripAt)*clear+(q.subHome-q.dropX)*run(t,q.reset);
     const rear=q.rear;
     subY=(rear?q.rearTool.z:q.dropZ)*run(t,q.cross)-q.dropZ*run(t,q.reset);
     if(rear){
       subY+=(q.dropZ-q.rearTool.z)*run(t,rear.align);
       backLift=run(t,q.cross)-run(t,rear.align);
       backDepth=q.edge*progress(t,rear.chamfer);
       chuck+=(rear.land+.2*scale-q.dropX)*run(t,rear.approach)-.2*scale*progress(t,rear.entry)-
         backDepth+(q.dropX-rear.land+q.edge)*run(t,rear.retract);
       back=block===rear.chamfer
     }
     z=mix(base,cut,shift)
   }else{
     index=Math.PI/3*blade+q.returnAngle*run(t,q.turret);
     z=mix(park,cut,run(t,q.locate)-clear)
   }
   x=mix(safe,r+.2*scale,run(t,q.blade))-.2*scale*progress(t,q.enterPart)+(neck-r)+(safe-bore)*run(t,q.withdraw);
   contact=block===q.part||back;
   stage=t<q.collect.end?(swiss?'Sub-spindle pickup':'Index cutoff tool'):t<q.part.start?'Select cutoff blade':
      t<q.part.end?'Part off':swiss?'Z2 · clear guide':'Catch part';
   if(swiss&&t>=q.cross.start){
     const rear=q.rear;
     if(rear&&t<rear.align.start){
       toolIndex=q.cutoff+1;
       stage=t<q.cross.end?'X2 / Y2 · index back tools':t<rear.chamfer.start?'Z2 · approach':
         back?'Chamfer rear bore':'Z2 · withdraw'
     }else stage=t<q.open.start?'X2 · move to parts chute':t<q.send.start?'Eject into chute':
       t<q.reset.start?'Slide to conveyor':'Return sub-spindle'
   }else if(!swiss&&t>=q.turret.start)stage=t<q.turret.end?'Index turret':t<q.cross.start?'Release jaws':
      t<q.open.start?'Feed next blank':'Clamp bar';
   if(t>=q.duration){stage='At home';toolIndex=0}
 }
 const {twin}=q;
 let lowerX=0,lowerZ=0,lowerIndex=0;
 const lift=twin?partingLift*scale*(run(t,q.raise)-run(t,q.lower)):0;
 if(twin){
   const rear=q.rear;
   const approach=run(t,q.pick),seat=run(t,q.seat),transfer=run(t,q.separate);
   chuck=q.subHome+(gripAt-q.subHome)*(approach-transfer)+6*scale*(approach-seat);
   // The extended cutoff holder changes the slide position, not the cutting radius.
   toolX=(toolX??x)+lift;
   lowerX=lowerPark*scale*(1-run(t,rear.align)+run(t,rear.clear));
   lowerIndex=-Math.PI/3*(run(t,rear.index)-run(t,rear.home));
   backDepth=q.edge*progress(t,rear.chamfer);
   const initial=q.subHome+q.noseGrip-L+bore-(lowerTravel+.2)*scale;
   lowerZ=initial+lowerTravel*scale*run(t,rear.approach)+.2*scale*progress(t,rear.entry)
     +backDepth-((lowerTravel+.2)*scale+q.edge)*run(t,rear.retract);
   back=block===rear.chamfer;
   if(t>=q.pick.start&&t<q.blade.start)stage=t<q.seat.start?'W · match spindles':t<q.close.start?'Seat pickup jaws':'Grip with both chucks';
   if(t>=q.part.end&&t<q.turret.start)stage=t<q.separate.start?'Clear parting blade':t<q.separate.end?'W · transfer to sub-spindle':'Park upper turret';
   if(t>=rear.index.start&&t<q.duration){
     toolIndex=q.cutoff+1;contact=back;
     stage=t<rear.align.start?'Index lower turret':t<rear.approach.start?'X2 · center countersink':
       t<rear.chamfer.start?'Z2 · rear approach':back?'Chamfer rear bore':t<rear.clear.start?'Z2 · retract':
       t<q.release.start?'Clear lower turret':t<q.eject.start?'Release pickup jaws':t<q.send.start?'Eject part':'Retract catcher'
   }
 }
 const grip=twin?run(t,q.close)-run(t,q.release):swiss?run(t,q.clamp)-run(t,q.open):0;
 const release=run(t,q.eject),fall=swiss||twin?progress(t,q.fall):clamp((t-q.part.end)/.103);
 const discharge=swiss||twin?run(t,q.send):run(t,q.cross);
 const catchZ=twin?run(t,q.rear.home)-discharge:(swiss?run(t,q.collect):slide(t,q.collect.start,q.collect.start+.65))-run(t,q.cross);
 const catchTravel=swiss?0:1.23*(1-catchZ);
 const receiveZ=swiss&&t>=q.fall.start?q.dropZ:subY;
 let xTip=swiss?base+head:front;
 if(twin&&detached)xTip=chuck+q.noseGrip-42*scale*release;
 if(swiss){
   if(detached)xTip=(t>=q.fall.start?q.dropX:chuck)+q.noseGrip-.057*release;
   axialZ=q.drillZ;axialY=gangY+q.frontOffset
 }
 const end=detached?cut-kerf*.5+(swiss?kerf:kerf+L)*run(t,q.cross):xTip;
 // The turret backs away for each index. Z follows the cutting point of
 // the tool on station, and that tool changes halfway round.
 let reach=swiss?0:q.reach[0]*scale;
 if(!swiss)for(const k of q.indexes){
   if(t<k.up.start)break;
   const turn=run(t,k.index);
   z+=k.rise*run(t,k.up)+k.shift*turn-k.fall*run(t,k.down);
   reach-=k.shift*turn
 }
 const radial=axial&&q.ops[toolIndex].type==='bore'?bore:0;
 toolX??=x;toolZ??=z;
 const axes={X:2*(toolX-lift+radial)/scale,Z:swiss?-head/scale:(toolZ-front)/scale};
  if(twin)Object.assign(axes,{X2:lowerX*2/scale,Z2:(lowerZ-q.subHome)/scale,W:(chuck-q.subHome)/scale});
 const rpm=(swiss||twin)&&detached?sub.rpm:spin.rpm;
 const rapid=!!block.axis,rate=block.rate||0;
 // Chip cross section follows the actual active edge. On a taper only
 // the axial component of path feed advances the annular cut.
 let area=0,diameter=0;
 if(contact){
   if(axial){
     const lip=point?width*Math.min(1,depth/point):width;
     area=Math.PI*(lip*lip-prior*prior);
     diameter=2*width
   }else if(back){
     diameter=2*(bore+backDepth);
     area=Math.PI*backDepth*(2*bore+backDepth)
   }else if(block===q.part){
     diameter=2*neck;area=Math.PI*diameter*kerf
   }else{
     diameter=2*x;
     if(!entry){
       const p=q.passes[pass],before=passRadius(q,p.previous,swept);
       const j=Math.max(1,p.form.findIndex(([u])=>u>=swept));
       const dz=(p.form[j][0]-p.form[j-1][0])*q.length;
       area=Math.PI*(before*before-x*x)*dz/((p.distance[j]-p.distance[j-1])*scale)
     }
   }
 }
 const mrr=Math.max(0,area*rate/(scale*scale*25.4**3));
 const sfm=Math.PI*diameter*rpm/(scale*304.8);
 // A return for another pass cannot put the turned OD back on the bar.
 // Count only the uncut length still inside the guide, including on entry.
 const boundary=section&&q.passes[pass].previous>=0?q.passes[pass].hi:swept;
 const supported=section?landMM-Math.max(0,(boundary*L-head-(base+.178))/scale):landMM;
 return {stage,axes,contact,pressure:contact?block.pressure:null,feedRate:rate,ipr:block.ipr||0,ipm:rapid?velocity(t,block):rate/25.4,
   rapid,rapidAxis:block.axis,rapidIPM:q.limits.axes[block.axis]||q.limits.rapidIPM,
   turning:true,lowerX,lowerZ,lowerIndex,release,docMM,section,mrr,sfm,sections,direct,entry,supportMM:swiss?supported:0,
   rpm:Math.round(rpm),toolIndex,tool:q.tools[toolIndex],
   feed,swept,pass,stroke,finish,shift,index,reach,x,z,toolX,toolZ,xTip,detached,fall,chuck,pickup,end,grip,axial,axialZ,axialY,depth,width,prior,point,
   head,gangY,subY,subAngle,back,backY:-q.rearTool.y*backLift,backDepth,catchZ,catchTravel,receiveZ,discharge,
   neck,radius:passRadius(q,pass,swept),open:swiss?0:run(t,q.jaws)-run(t,q.open)}
}

// A closed radial section with the nose at x=0. While drilling, the
// point cuts a cone between the pilot and the full tool diameter.
export function turnSection(q,state){
 const {length:L,radius:r}=q;
 const {swept:feed=1,pass=q.passes.length-1,depth=L,prior=q.bore,width=q.bore,point=0}=state||{};
 const full=depth-point,tip=point?depth-point*prior/width:depth;
 const inside=point?Math.max(prior,width*clamp(depth/point)):depth>0?width:prior;
 const section=[[0,inside]];
 function push(x,y){
   const [a,b]=section.at(-1);
   if(Math.abs(a-x)+Math.abs(b-y)>1e-10)section.push([x,y])
 }
 // Preserve the finished nose, then draw just the swept portion of
 // this section. Beyond its far shoulder the bar is still full stock.
 const current=q.passes[pass];
 const span=(form,lo,hi)=>{
   if(hi<=lo)return;
   if(!form){push(-lo*L,r);push(-hi*L,r);return}
   const at=u=>profile({form,radius:r},u);
   push(-lo*L,at(lo));
   for(const [u,k] of form)if(u>lo&&u<hi)push(-u*L,r*k);
   push(-hi*L,at(hi))
 };
 if(feed===1&&current.finish)span(q.form,0,1);
 else{
   span(q.form,0,current.lo);
   span(current.form,current.lo,feed);
   const leading=current.roller&&state?.contact&&!state.axial&&feed<1?
     leadingArc(q,state,u=>passRadius(q,current.previous,u),push):feed;
   span(q.passes[current.previous]?.form,leading,current.hi);
   span(null,current.hi,1)
 }
 const rear=full>=L?width:tip<=L?prior:width*(depth-L)/point;
 const edge=state?state.backDepth||0:q.edge;
 push(-L,rear+edge);
 if(edge)push(-L+edge,rear);
 if(full<L&&tip>0&&width>prior){
   if(tip<L)push(-tip,prior);
   if(full>0)push(-full,width)
 }
 if(inside>0)push(0,inside);
 return section
}
