// Axial stations in mm from the front face, with *diameters* in mm.
// The drawing, blank, turning pass, transfer, and inspection use these same
// surfaces. A short chamfer at either end is included in the finished length.
const forms={
 swiss:[
  {stock:12.7,bore:6,contour:[[0,9.4],[.3,10],[9.8,10],[10,11],[18.8,11],[19,12],[24.7,12],[25,11.4]]},
  {stock:6.35,bore:0,contour:[[0,2.8],[.4,3.6],[14,3.6],[14.15,5],[19.85,5],[20,6],[23.75,6],[24,5.5]]},
  {stock:12.7,bore:6,contour:[[0,8.7],[.4,9.5],[11.8,9.5],[12,12],[15.6,12],[16,11.2]]}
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
   if(swiss||roller){
     ops.push(['drill',d.bore-.2,'Carbide drill'],['ream',d.bore,'Machine reamer'])
   }else{
     ops.push(['pilot',8,'Pilot drill'],['drill',d.bore-1,'Core drill'],['bore',d.bore,'ID boring bar'])
   }
 }
 ops.push(['od',0,roller?'Round profiling insert':swiss?'35° OD profiling insert':'55° OD turning insert']);
 ops.push(['cutoff',swiss?1.5:3,'Parting blade']);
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
 const radius=swiss?(job===1?.022:job===0?.04:.046):.094,scale=2*radius/mm;
 const form=d.contour.map(([x,od])=>[x/lengthMM,od/mm]);
 const length=lengthMM*scale,kerf=ops.at(-1).size*scale,cut=swiss?-.16:-.317;
 const base=cut+kerf/2,front=base+length;
 return {swiss,mm,radius,length,form,boreMM:d.bore,bore:d.bore*scale/2,lengthMM,diameterMM,scale,
    cut,base,front,tilt:swiss?0:-.44,roller,kerf,safe:swiss?.128:.179,
    ops,tools:ops.map(a=>a.label),axials:ops.length-2,noseGrip:Math.min(.029,length*.22)}
}

// Integer turns close the loop, including acceleration and coast-down.
export function spindleAngle(q,t){
 const begin=.032,brake=.853,stop=.91,total=(brake+stop-begin)*.5;
 const area=t<begin?t*t/(2*begin):t<brake?t-begin/2:
    total-Math.max(0,stop-t)**2/(2*(stop-brake));
 return Math.PI*2*(q.swiss?25:20)*area/total
}

// Turn the bar under stationary drills. The Swiss drills at the bushing,
// then feeds that same drilled length through it for OD turning. The fixed
// headstock lathe extends the blank first and traverses the turret instead.
export function pathAt(q,t){
 t=clamp(t);
 const {swiss,radius:r,length:L,cut,kerf,safe,axials,base,front,bore,scale}=q;
 const park=swiss?base+.04:front+.05;
 const odStart=axials?.462:.084,odEnd=.655;
 const feed=clamp((t-odStart)/(odEnd-odStart));
 const shape=profile(q,feed);
 const partOff=slide(t,.776,.853),neck=mix(r,bore,partOff);
 const pickup=slide(t,.679,.756)-slide(t,.863,.925);
 const shift=slide(t,.694,.731)-slide(t,.916,.989);
 const zOD=swiss?base:front-L*feed;
 let xTip=swiss?base+L*feed:front;
 let x=safe,z=swiss?base:park,index=0,axialZ=park,axialY=-.28;
 let prior=bore,width=bore,depth=L,point=0,toolIndex=axials,contact=false,stage;
 let axial=false;
 if(axials&&t<.436){
   const step=.405/axials,i=Math.min(axials-1,Math.floor(t/step));
   const u=clamp(t/step-i),seek=slide(u,0,.19),retract=slide(u,.746,.91);
   const op=q.ops[i];
   axial=true;toolIndex=i;
   const face=swiss?base:front;
   prior=i?q.ops[i-1].size*scale*.5:0;width=op.size*scale*.5;
   // Program from the drill point. Continue until the full cutting
   // diameter clears the back face of the finished part.
   if(op.type==='pilot'||op.type==='drill')point=.31*width;
   const reach=L+point+kerf*.22;
   const motion=slide(u,.29,.746);
   depth=motion*reach;
   const approach=mix(park,face,slide(u,.244,.29));
   axialZ=mix(approach-depth,park,retract);
   if(swiss){
     axialY=mix(i?0:-.28,.107*i,seek);
     if(i===axials-1)axialY=mix(axialY,-.28,slide(t,.405,.436))
   }else{
     index=-(axials-i)*Math.PI/3;
     if(i)index-=Math.PI/3*(1-seek);
     index*=1-slide(t,.405,.436);
     x=safe*(1-slide(u,.19,.244)+slide(u,.914,.965));
     z=axialZ
   }
   contact=u>=.29&&u<.746&&depth>=point*prior/width;
   stage=u<.19?(swiss?'Align end tool':'Index turret'):u<.746&&!contact?'Axial approach':
     contact?({pilot:'Pilot hole',drill:'Drill bore',ream:'Ream to size',bore:'Finish bore'})[op.type]:
     t>.395?'Select OD tool':'Axial retract'
 }else if(t<odEnd){
   const begin=axials?.436:.018;
   z=mix(swiss?base:park,zOD,slide(t,begin,odStart));
   x=mix(safe,shape,slide(t,begin,odStart));
   contact=t>=odStart;
   stage=!contact?'OD approach':swiss?'Slide headstock · turn OD':q.roller?'Contour roller groove':'Turn OD · axial feed'
 }else{
   x=mix(profile(q,1),safe,slide(t,odEnd,.676));
   if(t>.731)x=neck+(safe-r)*(1-slide(t,.739,.776))+(safe-bore)*slide(t,.853,.889);
   z=swiss?mix(base,cut,shift):
     mix(base,park,slide(t,.676,.694))+(cut-park)*(slide(t,.731,.749)-slide(t,.889,.916));
   if(!swiss){
     index=Math.PI/3*shift;
     if(axials)index-=axials*Math.PI/3*slide(t,.916,.989)
   }
   contact=t>=.776&&t<.853;
   if(t>.694)toolIndex=axials+1;
   stage=t<.694?'Tool retract':t<.731?(swiss?'Select cutoff blade':'Index turret'):
     t<.776?(swiss?'Sub-spindle pickup':'Position catcher'):t<.853?'Part off':
     t<.923?(swiss?'Transfer to sub-spindle':'Catch part'):(swiss?'Eject · reset headstock':'Feed next blank')
 }
 const detached=t>=.853;
 const reach=swiss?.283:0,delivery=slide(t,.863,.925);
 const chuck=swiss?front-q.noseGrip+reach*(1-pickup):0;
 const grip=swiss?slide(t,.756,.773)-slide(t,.925,.936):0;
 const release=slide(t,.936,.953),fall=clamp((t-(swiss?.946:.853))/(swiss?.051:.062));
 if(detached&&swiss)xTip+=reach*delivery-.051*release;
 const reset=slide(t,.929,.988);
 const end=detached?cut-kerf*.5+(swiss?kerf:kerf+L)*reset:zOD;
 const radial=width===0?0:q.ops[toolIndex].type==='bore'?width:0;
 const axes=axial?{X:radial*2/scale,Z:(axialZ-(swiss?base:front))/scale}:
    {X:2*x/scale,Z:swiss?-L*feed*(1-reset)/scale:(z-front)/scale};
 return {stage,axes,contact,toolIndex,tool:q.tools[toolIndex],
   feed,shift,index,x,z,xTip,detached,fall,chuck,pickup,end,grip,axial,axialZ,axialY,depth,width,prior,point,
   head:swiss?L*feed*(1-reset):0,catchZ:slide(t,.688,.758)-slide(t,.916,.995),
   neck,radius:shape,open:slide(t,.916,.929)-slide(t,.988,1)}
}

// A closed radial section with the nose at x=0. While drilling, the
// point cuts a cone between the pilot and the full tool diameter.
export function turnSection(q,state){
 const {length:L,radius:r}=q;
 const {feed=1,depth=L,prior=q.bore,width=q.bore,point=0}=state||{};
 const full=depth-point,tip=point?depth-point*prior/width:depth;
 const inside=point?Math.max(prior,width*clamp(depth/point)):depth>0?width:prior;
 const section=[[0,inside]];
 function push(x,y){
   const [a,b]=section.at(-1);
   if(Math.abs(a-x)+Math.abs(b-y)>1e-10)section.push([x,y])
 }
 if(feed>0){
   for(const [u,k] of q.form){
     if(u>=feed)break;
     push(-u*L,r*k)
   }
   push(-feed*L,profile(q,feed))
 }
 if(feed<1){push(-feed*L,r);push(-L,r)}
 const rear=full>=L?width:tip<=L?prior:width*(depth-L)/point;
 push(-L,rear);
 if(full<L&&tip>0&&width>prior){
   if(tip<L)push(-tip,prior);
   if(full>0)push(-full,width)
 }
 if(inside>0)push(0,inside);
 return section
}
