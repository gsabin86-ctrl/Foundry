import {timeCuts,materialRate} from './cut-time.mjs';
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
function operations(d,swiss,roller){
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
 ops.push(['od',0,roller?'Round profiling insert':swiss?'35° OD profiling insert':'55° OD turning insert']);
 ops.push(['cutoff',swiss?1.5:3,'Parting blade']);
 if(d.edge)ops.push(['chamfer',0,'Rear chamfer mill · 90°']);
 return ops.map(([type,size,name],i)=>({
   type,size,label:'T0'+(i+1)+' · '+name+(size?' · '+(type==='cutoff'?'':'Ø')+size+' mm':'')
 }))
}
export function turningTools(m){return turningSpec(m).tools}
export function turningSpec(m){
 const swiss=m.kind==='swiss',job=m.job??0,d= forms[m.kind]?.[job];
 if(!d)throw Error('Invalid turning job');
 const roller=!swiss&&job===2,ops=operations(d,swiss,roller);
 const mm=d.stock,lengthMM=d.contour.at(-1)[0],diameterMM=Math.max(...d.contour.map(a=>a[1]));
 // Use one Swiss scale so the same stock and tool spacing stay the same
 // across jobs. The conventional turning center has its own magnification.
 const scale=swiss?.0064:.188/mm,radius=mm*scale/2;
 const form=d.contour.map(([x,od])=>[x/lengthMM,od/mm]);
 const length=lengthMM*scale,kerf=ops.find(op=>op.type==='cutoff').size*scale,cut=swiss?-.16:-.317;
 const base=cut+kerf/2,front=base+length;
 const q={swiss,mm,radius,length,form,boreMM:d.bore,bore:d.bore*scale/2,lengthMM,diameterMM,scale,
    cut,base,front,tilt:swiss?0:-.44,roller,kerf,safe:swiss?.128:.179,
    // The main gang carries the profile tool at Y1 zero, the parting blade
    // below it, and the two main-facing sockets above it. Z1 feeds the bar.
    frontOffset:.154,frontPitch:.09,gangPitch:.088,drillZ:base+.024,
    // X2 crosses to the independent backworking post only after pickup.
    backStations,rearTool,subHome:.26,rearTip:.021,dropZ:.385,dropX:.389,
    edge:(d.edge||0)*scale,
    ops,tools:ops.map(a=>a.label),axials:ops.findIndex(op=>op.type==='od'),noseGrip:Math.min(.029,length*.22)};
 return Object.assign(q,program(q,m))
}
// Tool blocks carry real event times in seconds. Each profile pass is
// interpolated by its true arc length, including shoulders and chamfers.
function program(q,m){
 const {swiss,ops,axials,scale,lengthMM:L}=q,grade=materialRate(m);
 const blocks=[],strokes=[],passes=[];
 const hold=seconds=>{const b={seconds};blocks.push(b);return b};
 const feed=(length,rate,chapter)=>{
   const b={length,rate:rate*grade,chapter};blocks.push(b);return b
 };
 let prior=0;
 for(let i=0;i<axials;i++){
   const op=ops[i],boring=op.type==='bore';
   for(const size of boring?[op.size-(swiss?.14:.4),op.size]:[op.size]){
     const finish=boring&&size===op.size,ream=op.type==='ream';
     const point=['pilot','drill'].includes(op.type)?.31*size/2:0;
     const label=boring?finish?'Finish bore':'Rough bore':ream?'Finish ream':op.type==='pilot'?'Pilot drill':'Drill bore';
     const chapter=boring?finish?'Finish ID':'Rough ID':ream?'Ream':op.type==='pilot'?'Pilot':'Drill';
     const current=strokes.at(-1);
     const index=hold(finish?.32:swiss?.73:1.25),align=hold(.49),approach=hold(.43);
     const cut=feed(L+point+q.kerf*.22/scale,boring?finish?87:136:ream?100:148,chapter);
     const relief=boring?hold(.14):null,retract=hold(.95),clear=hold(.61);
     strokes.push({index,align,approach,cut,relief,retract,clear,tool:i,prev:current?.tool??-1,
       prior,width:size*scale/2,point:point*scale,label,finish:finish||ream});
     prior=size*scale/2
   }
 }
 const select=hold(swiss?.94:1.49);
 const allowance=swiss?.12:.22,doc=swiss?.86:2.05;
 const min=Math.min(...q.form.map(a=>a[1]))*q.mm/2;
 const rough=Math.max(1,Math.ceil((q.mm/2-min-allowance)/doc));
 for(let p=1;p<=rough+1;p++){
   const finish=p>rough;
   const form=q.form.map(([u,k])=>[u,finish?k:mix(1,Math.min(1,k+allowance*2/q.mm),p/rough)]);
   const distance=[0];
   for(let j=1;j<form.length;j++){
     const [a,b]=form[j-1],[x,y]=form[j];
     distance.push(distance.at(-1)+Math.hypot((x-a)*L,(y-b)*q.mm/2))
   }
   const start=hold(.51);
   const cut=feed(distance.at(-1),finish?105:181,finish?'Finish OD':p===1?'Rough OD':null);
   const retract=hold(.54),clear=hold(finish?.45:.86);
   passes.push({form,distance,start,cut,retract,clear,finish})
 }
 const collect=hold(swiss?1.31:.72),clamp=hold(.46);
 const part=feed((q.mm-q.boreMM)/2,swiss?58:79,'Part off');
 const pull=hold(1.13),cross=hold(.91);
 let rear;
 if(q.edge){
   const approach=hold(.75),chamfer=feed(q.edge/scale,24,'Back work');
   const retract=hold(.61),align=hold(.78);
   rear={approach,chamfer,retract,align}
 }
 const open=hold(.23),eject=hold(.19),fall=hold(.257),send=hold(.76),reset=hold(1.02);
 if(swiss)open.chapter='Eject';
 const target=(swiss?[90,60,80]:[145,108,170])[m.job??0];
 const duration=timeCuts(blocks,Math.max(target,m.cycle||0));
 const stop=part.end+.53;
 // An integer number of turns before release avoids an angular jump on reset.
 const rpm=Math.round((stop-.53)*(swiss?2700:1280)*grade/60)*60/(stop-.53);
 return {blocks,strokes,passes,select,collect,clamp,part,pull,cross,rear,open,eject,fall,send,reset,duration,rpm,stop}
}
export const turnSeconds=m=>turningSpec(m).duration;


const progress=(t,b)=>clamp((t-b.start)/b.seconds);
const run=(t,b)=>slide(t,b.start,b.end);
function motor(q,t){
 const ramp=.53,v=Math.min(t,q.stop-t),rpm=q.rpm;
 const area=t<ramp?t*t/(2*ramp):v<ramp?q.stop-ramp-Math.max(0,v)**2/(2*ramp):t-ramp/2;
 return {angle:2*Math.PI*rpm*area/60,rpm:rpm*clamp(v/ramp)}
}
export function spindleAngle(q,phase){return motor(q,clamp(phase)*q.duration).angle}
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
 const spin=motor(q,t);
 let rpm=spin.rpm,subAngle=spin.angle;
 let x=safe,z=swiss?base:park,index=0,axialZ=park,axialY=-.28;
 let prior=bore,width=bore,depth=L,point=0,toolIndex=axials,stage;
 let axial=false,gangY=0,subY=0,head=0,pass=0,feed=0,swept=0,shift=0;
 let back=false,backDepth=0,backLift=0,pickup=0,chuck=swiss?q.subHome:0;
 let rate=0,finish=false,stroke=-1;
 const detached=t>=q.part.end,neck=mix(r,bore,progress(t,q.part));
 const gripAt=front-q.noseGrip;
 const slot=i=>swiss?i<0?0:-(q.frontOffset+i*q.frontPitch):i<0?0:-(axials-i)*Math.PI/3;
 if(axials&&t<q.select.end){
   stroke=q.strokes.findIndex(s=>t<s.clear.end);
   if(stroke<0)stroke=q.strokes.length-1;
   const s=q.strokes[stroke];
   axial=true;toolIndex=s.tool;prior=s.prior;width=s.width;point=s.point;finish=s.finish;
   const op=q.ops[toolIndex],u=progress(t,s.cut),release=run(t,s.retract);
   const start=slot(s.prev<0?(swiss?-1:0):s.prev);
   const station=mix(start,slot(toolIndex),run(t,s.index))*(1-slide(t,q.select.start,q.select.end-.05));
   depth=u*s.cut.length*scale;
   const approach=run(t,s.approach);
   // Both boring strokes use the same insert. Move the cross slide to
   // the requested ID, then back the edge off before the return stroke.
   const engaged=run(t,s.align)-run(t,s.clear);
   const boreOffset=op.type==='bore'?(width-bore)*engaged-
      (swiss?.05:.1)*scale*(run(t,s.relief)-run(t,s.clear)):0;
   if(swiss){
     x=safe+boreOffset;
     gangY=station;
     head=((q.drillZ-base)*approach+depth)*(1-release)
   }else{
     x=safe*(1-engaged)+boreOffset;
     axialZ=mix(mix(park,front,approach)-depth,park,release);
     z=axialZ;index=station
   }
   if(t>=s.cut.start&&t<s.cut.end&&depth>=point*prior/width)rate=s.cut.rate;
   stage=t>=q.select.start?'Select OD tool':t<s.index.end?(swiss?'Y1 · index front tool':'Index turret'):
     t<s.cut.start?(swiss?'Z1 · approach':'Axial approach'):
     t<s.cut.end?(swiss?'Z1 · ':'')+s.label:t<s.retract.start?'Clear bore wall':swiss?'Z1 · retract stock':'Axial retract'
 }else if(t<q.collect.start){
   pass=q.passes.findIndex(s=>t<s.clear.end);
   const s=q.passes[pass];
   finish=s.finish;
   swept=along(s,progress(t,s.cut));
   feed=swept*(s.finish?1:1-run(t,s.clear));
   const shape=passRadius(q,pass,swept);
   x=mix(safe,shape,run(t,s.start)-run(t,s.retract));
   if(swiss)head=L*feed;
   else z=mix(park,front-L*feed,run(t,s.start)-run(t,s.clear));
   if(t>=s.cut.start&&t<s.cut.end)rate=s.cut.rate;
   stage=t<s.cut.start?'OD approach':t>=s.cut.end?'Clear OD tool':
     finish?'Finish OD':('Rough OD · '+(pass+1)+'/'+(q.passes.length-1))
 }else{
   pass=q.passes.length-1;feed=swept=1;
   const blade=slide(t,q.collect.start,q.collect.end-.05),clear=run(t,q.pull);
   shift=blade-clear;
   const reset=run(t,q.cross);
   if(swiss){
     head=L*(1-reset);gangY=q.gangPitch*shift;
     // The headstock carries the work until cutoff. The subspindle
     // withdraws beyond the foremost back tool before traversing X2.
     pickup=blade-clear;
     chuck=mix(q.subHome,gripAt,blade)+(q.dropX-gripAt)*clear+(q.subHome-q.dropX)*run(t,q.reset);
     const rear=q.rear;
     subY=(rear?q.rearTool.z:q.dropZ)*run(t,q.cross)-q.dropZ*run(t,q.reset);
     if(rear){
       subY+=(q.dropZ-q.rearTool.z)*run(t,rear.align);
       const land=q.rearTip-bore+L-q.noseGrip;
       // Both cross axes index only with Z2 fully withdrawn.
       backLift=run(t,q.cross)-run(t,rear.align);
       backDepth=q.edge*progress(t,rear.chamfer);
       chuck+=(land-q.dropX)*run(t,rear.approach)-backDepth+(q.dropX-land+q.edge)*run(t,rear.retract);
       const local=t-q.cross.start,span=rear.retract.end-q.cross.start;
       if(local>0){
         const rearSpin=motor({stop:span,rpm:Math.round((span-.53)*20)*60/(span-.53)},Math.min(local,span));
         subAngle+=rearSpin.angle;rpm=rearSpin.rpm
       }
       back=t>=rear.chamfer.start&&t<rear.chamfer.end;
       if(back)rate=rear.chamfer.rate
     }
     z=mix(base,cut,shift)
   }
   // Keep the turret at clearance until indexing and Z positioning
   // are complete, and clear the blade before traversing back out.
   if(!swiss){
     index=Math.PI/3*(blade-slide(t,q.pull.start+.72,q.pull.end))+slot(0)*reset;
     z=mix(park,cut,slide(t,q.clamp.start,q.clamp.start+.21)-slide(t,q.pull.start+.38,q.pull.start+.72))
   }
   x=mix(safe,neck,slide(t,q.clamp.start+.21,q.clamp.end)-slide(t,q.pull.start,q.pull.start+.38));
   if(t>=q.part.start&&t<q.part.end)rate=q.part.rate;
   if(t>=q.collect.start)toolIndex=axials+1;
   stage=t<q.collect.end?(swiss?'Sub-spindle pickup':'Position catcher'):t<q.part.start?'Select cutoff blade':
      t<q.part.end?'Part off':swiss?'Z2 · clear guide':'Catch part';
   if(swiss&&t>=q.cross.start){
     const rear=q.rear;
     if(rear&&t<rear.align.start){
       toolIndex=axials+2;
       stage=t<q.cross.end?'X2 / Y2 · index back tools':t<rear.approach.end?'Z2 · approach':
         back?'Chamfer rear bore':'Z2 · withdraw'
     }else stage=t<q.open.start?'X2 · move to parts chute':t<q.send.start?'Eject into chute':
       t<q.reset.start?'Slide to conveyor':'Return sub-spindle'
   }else if(!swiss&&t>=q.cross.start)stage='Feed next blank'
 }
 const grip=swiss?run(t,q.clamp)-run(t,q.open):0;
 const release=run(t,q.eject),fall=swiss?progress(t,q.fall):clamp((t-q.part.end)/.26);
 const discharge=swiss?run(t,q.send):run(t,q.cross);
 const catchZ=run(t,q.collect)-run(t,q.cross);
 const receiveZ=swiss&&t>=q.fall.start?q.dropZ:subY;
 let xTip=swiss?base+head:front;
 if(swiss){
   if(detached)xTip=(t>=q.fall.start?q.dropX:chuck)+q.noseGrip-.057*release;
   axialZ=q.drillZ;axialY=gangY+q.frontOffset
 }
 const end=detached?cut-kerf*.5+(swiss?kerf:kerf+L)*run(t,q.cross):xTip;
 const radial=axial&&q.ops[toolIndex].type==='bore'?width:0;
 const axes=axial?{X:radial*2/scale,Z:swiss?-head/scale:(axialZ-front)/scale}:
    {X:2*x/scale,Z:swiss?-head/scale:(z-front)/scale};
 return {stage,axes,contact:rate>0,feedRate:rate,rpm:Math.round(rpm),toolIndex,tool:q.tools[toolIndex],
   feed,swept,pass,stroke,finish,shift,index,x,z,xTip,detached,fall,chuck,pickup,end,grip,axial,axialZ,axialY,depth,width,prior,point,
   head,gangY,subY,subAngle,back,backY:-q.rearTool.y*backLift,backDepth,catchZ,receiveZ,discharge,
   neck,radius:passRadius(q,pass,swept),open:slide(t,q.stop,q.pull.end)-run(t,q.cross)}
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
 if(feed>0){
   for(const [u,k] of q.passes[pass].form){
     if(u>=feed)break;
     push(-u*L,r*k)
   }
   push(-feed*L,passRadius(q,pass,feed))
 }
 if(feed<1){
   push(-feed*L,passRadius(q,pass-1,feed));
   if(!pass)push(-L,r);
   else for(const [u,k] of q.passes[pass-1].form)if(u>feed)push(-u*L,r*k)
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
