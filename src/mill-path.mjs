// Program X/Y describe the drawing, in mm, with Y away from the operator.
// Scene +Y is up. All linear axes use the same scale as the stock.
import {millScale,cutData,flutes,rapidLimit,traverse,removal} from './mill-rates.mjs';
import {machineSize} from './sizes.mjs';
export {millScale};
const rad=Math.PI/180,tau=Math.PI*2,park=112.5,pivot=79;
const clamp=x=>Math.max(0,Math.min(1,x));
const lerp=(x,y,t)=>x+(y-x)*t;
const centers=(x,y)=>[[-x,-y],[x,-y],[x,y],[-x,y]];
function ellipse(x,y,rx,ry=rx,c=0){
 const a=Math.cos(c),b=Math.sin(c);
 return Array.from({length:64},(_,i)=>{
   const t=tau*i/64,u=rx*Math.cos(t),v=ry*Math.sin(t);
   return [x+u*a-v*b,y+v*a+u*b]
 })
}
// The same cutter envelope supplies the CAM trace, drawings, workpiece
// surface and inspection targets. Straight and tangent arc speeds match.
function loop(x,y,hx,hy,r,tool,depth){
 const sx=2*(hx-r),sy=2*(hy-r),arc=r*Math.PI/2,length=2*(sx+sy)+4*arc;
 function trace(f,offset=0){
   let v=clamp(f)*length;
   for(let j=0;j<4;j++){
     const sign=j<2?1:-1,len=j%2?sy:sx;
     if(v<len)return j%2?[x+sign*(hx+offset),y+sign*(v-sy/2)]:[x+sign*(v-sx/2),y-sign*(hy+offset)];
     v-=len;
     if(v<arc||j===3){
       const a=(j-1)*Math.PI/2+v/r;
       return [x+(j<2?1:-1)*sx/2+(r+offset)*Math.cos(a),
         y+(j===1||j===2?1:-1)*sy/2+(r+offset)*Math.sin(a)]
     }
     v-=arc
   }
 }
 const ring=offset=>Array.from({length:144},(_,i)=>trace(i/144,offset));
 const island=tool<Math.min(hx,hy)?ring(-tool):null;
 const area=island?length*tool*2:4*(hx+tool)*(hy+tool)-(4-Math.PI)*(r+tool)**2;
 return {x,y,type:island?'channel':'pocket',length,trace,depth,diameter:2*tool,
   outline:ring(tool),island,volume:area*depth}
}
function slot(x,y,half,r,depth){
 const trace=(t,offset=0)=>[x+half*(2*t-1),y-offset];
 const outline=[];
 for(const sign of [1,-1])for(let j=0;j<=32;j++){
   const t=Math.PI*(j/32-.5);
   outline.push([x+sign*(half+r*Math.cos(t)),y+sign*r*Math.sin(t)])
 }
 return {type:'slot',x,y,length:2*half,depth,diameter:2*r,volume:depth*(4*half*r+Math.PI*r*r),outline,trace}
}
function hole(x,y,r,depth,angle=0,C=0){
 // Blind 140-degree twist-drilled hole on a flat plate. A split-point
 // flat-bottom drill starts the inclined holes without a sloping pilot.
 const point=angle?0:r/Math.tan(70*rad);
 const outline=ellipse(x,y,r/Math.cos(angle*rad),r,-C*rad);
 return {type:'hole',x,y,outline,point,depth,diameter:r*2,angle,C,volume:Math.PI*r*r*(depth-point*2/3)}
}
function part(name,paths,holes){
 const cuts=[...paths,...holes],removed=cuts.reduce((v,c)=>v+c.volume,0);
 const endmill='Ø'+paths[0].diameter+' mm carbide end mill';
 const drill='Ø'+holes[0].diameter+(holes[0].angle?' mm flat-bottom drill':' mm 140° twist drill');
 return {name,width:180,height:124,thickness:40,cuts,paths,holes,tools:['T01 · '+endmill,'T02 · '+drill],
   removed,datums:[[-78,-50],[78,-50],[0,51]]}
}
const recipes={
 mill:[
   part('Avionics cover plate',[loop(0,0,55,32,14,6,5)],
     centers(70,38).map(([x,y])=>hole(x,y,5,23))),
   part('Sensor mounting plate',[-25,25].map(y=>slot(0,y,52,9,13)),
     [-47,0,47].map(x=>hole(x,0,6,21))),
   part('Hinge mounting block',[-37,37].map(x=>loop(x,0,10,27,10,10,10)),
     centers(69,29).map(([x,y])=>hole(x,y,5,24)))
 ],
 five:[
   part('Gimbal seat block',[loop(0,0,31,31,31,8,11)],
     centers(57,18).map(([x,y])=>hole(x,y,6,20,22*Math.sign(x)))),
   part('Instrument saddle',[loop(0,0,49,9,9,9,12)],
     centers(29,43).map(([x,y])=>hole(x,y,5,18,-18*Math.sign(y),90))),
   part('Optical baseplate',[loop(0,0,28,28,28,6,7),loop(0,0,6,6,6,6,12)],
     [0,120,240].map(c=>hole(49*Math.cos(c*rad),-49*Math.sin(c*rad),5,19,15,c)))
 ]
};
export function millFeatures(m){return recipes[m.kind][m.job??0]}
export function millTools(m){
 const [end,drill]=millFeatures(m).tools;
 return [end.replace('carbide',flutes(m)+'-flute carbide'),drill]
}

// Resolve machine X/Y/Z after B and C rotate the part about the actual
// pivot. The spindle remains vertical. Positive Z is above the flat blank.
function frame(c){
 const [x,y]=c.trace?c.trace(0):[c.x,c.y];
 const C=c.C||0,B=-(c.angle||0),a=C*rad,b=-B*rad;
 const rx=x*Math.cos(a)-y*Math.sin(a),ry=y*Math.cos(a)+x*Math.sin(a);
 return {X:rx*Math.cos(b)-pivot*Math.sin(b),Y:ry,
    Z:pivot*(Math.cos(b)-1)+rx*Math.sin(b),B,C}
}
// These mills all have the 40-taper side-mount double arm. Haas lists
// 2.8 s tool-to-tool for this option. Presenting and stowing the pocket
// takes part of that interval. Only the middle half-second is the swap.
const changeSeconds=2.8,engage=.61,ungrip=2.19;
function changer(t){
 const motion=(a,b)=>{const u=clamp((t-a)/(b-a));return u*u*(3-2*u)};
 const flip=Math.PI*motion(1.15,1.65);
 const stage=t<.15?'Open magazine shutter':t<engage?'Present tool pocket':t<.9?'Grip holders':t<.98?'Release drawbar':
   t<1.15?'Withdraw tools':t<1.65?'Swap tools':t<1.82?'Seat tools':
   t<1.9?'Clamp drawbar':t<ungrip?'Clear changer arm':t<2.65?'Stow tool pocket':'Close magazine shutter';
 return {stage,flip,
   arm:flip+Math.PI/2*(1-motion(engage,.9)+motion(1.9,ungrip)),
   // Both pull studs must clear the seats before the 180° swing.
   drop:.064*(motion(.98,1.15)-motion(1.65,1.82)),
   shutter:motion(0,.15)-motion(2.65,2.8),
   pocket:-Math.PI/2*(1-motion(.15,.55)+motion(2.25,2.65)),
   manifold:Math.PI/2*(motion(.045,.47)-motion(2.33,2.755))}
}
// A 30 + 1 random-pocket magazine. The two-tool jobs alternate identical
// sister sets A and B. Each pickup leaves the old holder in the vacated
// pocket, so the next cutter can be called up while the spindle works.
// Reconstruct from the completed part count to support scrubbing and saves.
export const pocketCount=30,jobPockets=[4,14,24]; // zero-based, 120° apart
const pitch=tau/pocketCount,indexSeconds=1.24;
function magazineAt({first,last,duration},part,time){
 const change=time<first.end?first:last;
 const serial=part*2+Number(change===last);
 const returned=Number(time>change.start+change.seconds/2);
 const step=serial+returned,spindle=step%4;
 const slots=jobPockets.map((_,i)=>(spindle+1+(i-step%3+3)%3)%4);
 const stowed=time>=last.end?2:time>=first.end?1:0;
 const next=2*part+stowed,slot=next%3;
 const begin=stowed===2?last.end:stowed?first.end:first.retract-indexSeconds;
 const span=stowed===2?Math.min(indexSeconds,duration-last.end):indexSeconds;
 const u=!stowed&&part?1:clamp((time-begin)/span);
 const pocket=jobPockets[slot],distance=next?pocketCount/jobPockets.length:pocket;
 const angle=-pitch*(pocket-distance*(1-u*u*(3-2*u)));
 return {slot,slots,spindle,angle,pocket:pocket+1,indexing:u<1&&time>=begin,
   incoming:(next+1)%4,outgoing:next%4}
}
// The enclosure aperture, port and Z motion use one height reference.
export function millLayout(m){
 const {h,w,travel}=machineSize(m),stockY=m.kind==='five'?1.191:1.073;
 const zHome=Math.min(travel[2]-40,Math.floor((h-stockY-.851-.285)/millScale));
 const exchangeZ=zHome-25,changeY=stockY+exchangeZ*millScale;
 return {stockY,zHome,exchangeZ,changeY,wallX:-w/2+.133,
   windowBottom:changeY-.14,windowTop:changeY+.871,windowWidth:.842}
}
// Compile the actual block times. The spindle starts during the first
// positioning move. Every engagement begins at full spindle speed, and
// the spindle stops at an integral turn before the changer takes over.
function timeline(m){
 const {paths,holes}=millFeatures(m),speeds=cutData(m,paths[0],holes[0]);
 const blocks=[],motors=[],rapidIPM=rapidLimit(m);
 const {stockY,zHome,exchangeZ}=millLayout(m);
 let clock=0,done=0,at={X:0,Y:0,Z:park,B:0,C:0},tool=0;
 const move=(seconds,target,stage,params={})=>{
   if(seconds<=0)return;
   const to={...at,...target};
   blocks.push({seconds,start:clock,end:clock+=seconds,from:at,to,stage,tool,done,...params});
   at=to
 };
 const rapid=(target,stage,params={})=>{
   const motion=traverse(at,{...at,...target},rapidIPM);
   move(motion.seconds,target,stage,{motion,...params})
 };
 const feed=(target,stage,rate,length,params)=>{
   move(length*60/rate,target,stage,{rate,length,...params})
 };
 const start=rpm=>motors.push({start:tool?clock-changeSeconds+ungrip:clock,rpm,ramp:.16+rpm/10100});
 const exchange=()=>{
   const motor=motors[tool],retract=clock;
   const turns=(retract-motor.start)*motor.rpm/60;
   motor.stop=motor.start+Math.ceil(turns)*60/motor.rpm+motor.ramp;
   rapid({Z:zHome},'Rapid to Z home');
   move(motor.stop-clock,{},'Orient spindle');
   rapid({Z:exchangeZ},'Position for tool change');
   move(changeSeconds,{},'Exchange tool',{exchange:true,retract,chapter:tool?null:'Tool change'});
   tool=1-tool
 };
 const approach=(z,rate,info,xy)=>{
   // End G00 in air. The last millimetre into the stock is a feed move.
   rapid({...xy,Z:z+1},'Approach stock',info);
   const motor=motors[tool];
   move(motor.start+motor.ramp-clock,{},'Spindle up to speed',info);
   feed({Z:z},'Feed to entry',rate,1,info)
 };
 start(speeds.rpm);
 for(const [i,c] of paths.entries()){
   const pos=frame(c),slot=c.type==='slot',count=c.levels.length;
   for(const [pass,depth] of c.levels.entries()){
     const finish=pass===count-1,previous=pass?c.levels[pass-1]:0;
     const info={op:i,pass,finish},step=depth-previous;
     if(!pass||slot){
       rapid({...pos,Z:pass||i?20:38},'Position table',{...info,chapter:!pass&&!i?'Rapid':null});
       approach(-previous,speeds.plunge,info)
     }
     feed({Z:-depth},finish?'Enter floor allowance':'Step down',speeds.plunge,step,{...info,plunge:true});
     const [X,Y]=c.trace(1);
     const label=(finish?'Finish ':'Rough ')+(slot?'slot':c.type==='pocket'?'recess':'channel');
     feed({X,Y},label+(finish?' floor':' · '+(pass+1)+'/'+(count-1)),
       finish?speeds.finish:speeds.rough,c.length,{...info,mill:true,docMM:step,
       chapter:i===0&&(finish||!pass)?finish?'Finish':'Rough':null});
     if(!finish&&slot)rapid({Z:20},'Clear slot',{...info,swept:true})
   }
   done++;
   if(i<paths.length-1)rapid({Z:20},'Retract spindle')
 }
 exchange();
 start(speeds.drillRpm);
 for(const [i,c] of holes.entries()){
   const pos=frame(c),j=paths.length+i;
   const index=pos.B!==at.B||pos.C!==at.C;
   const entry=c.diameter*.5*Math.abs(Math.tan(pos.B*rad));
   // Over the flat blank, move to the first hole during the clear Z
   // approach. A trunnion index needs full retraction until it ends.
   const together=!i&&m.kind==='mill';
   if(!together)rapid({...pos,Z:park},index?'Index trunnion':'Position table');
   approach(pos.Z+entry,speeds.drill,null,together?pos:undefined);
   feed({Z:pos.Z-c.depth},c.angle?'Drill inclined hole':'Drill blind hole',
     speeds.drill,c.depth+entry,{op:j,plunge:true,pressure:speeds.pressure,chapter:i===0?'Drill':null});
   done++;
   if(i<holes.length-1)rapid({Z:park},'Retract spindle')
 }
 exchange();
 rapid({X:0,Y:0,Z:park,B:0,C:0},'Return to datum');
 // The last rapid ends the program. Entry feeds in air, index moves
 // and tool changes count toward elapsed time but not cutting contact.
 const cutting=blocks.reduce((s,b)=>s+(b.plunge||b.mill?b.seconds:0),0);
 const [first,last]=blocks.filter(b=>b.exchange);
 return {blocks,duration:clock,cutting,first,last,zHome,exchangeZ,stockY,motors,rapidIPM,tools:millTools(m)}
}
for(const recipe of Object.values(recipes).flat())for(const c of recipe.paths){
 const rough=c.depth-.35,count=Math.max(1,Math.ceil(rough/(.5*c.diameter)));
 c.levels=Array.from({length:count},(_,i)=>rough*(i+1)/count).concat(c.depth)
}
const programs=new Map();
export function millProgram(m){
 const key=[m.kind,m.size,m.job??0,m.material,!!m.highPressure].join('/');
 if(!programs.has(key)){
   if(programs.size>128)programs.clear();
   programs.set(key,timeline(m))
 }
 return programs.get(key)
}
export const millCutSeconds=m=>millProgram(m).duration;
function spindle({start,stop,ramp,rpm},t){
 const x=t-start,duration=stop-start;
 const v=Math.min(x,duration-x);
 if(v<=0)return {spin:0,rpm:0};
 const area=x<ramp?x*x/(2*ramp):v<ramp?duration-ramp-v*v/(2*ramp):x-ramp/2;
 return {spin:-tau*area*rpm/60,rpm:rpm*Math.min(1,v/ramp)}
}

// Retain bool as shorthand for the first job on each machine in test rigs.
export function millPose(phase,m=false,part=m.done??0){
 if(typeof m==='boolean')m={kind:m?'five':'mill',job:0};
 const spec=millFeatures(m),five=m.kind==='five',u=clamp(phase);
 const program=millProgram(m),{blocks,duration,motors,last,tools,rapidIPM}=program,time=u*duration;
 const s=blocks.find(q=>time<=q.end)||blocks.at(-1);
 const elapsed=time-s.start,t=u===1?1:clamp(elapsed/s.seconds),rapid=u<1&&!!s.motion;
 const mix=rapid?s.motion.linear.at(elapsed):t,tilt=rapid?s.motion.rotary.at(elapsed):t;
 const axes={};
 for(const a of five?['X','Y','Z','B','C']:['X','Y','Z'])axes[a]=lerp(s.from[a],s.to[a],'BC'.includes(a)?tilt:mix);
 const c=spec.cuts[s.op];
 if(s.mill)[axes.X,axes.Y]=c.trace(t);
 const toolIndex=s.exchange&&t>.5?1-s.tool:s.tool;
 const change=s.exchange?changer(elapsed):null;
 const contact=(s.plunge&&t>0)||!!s.mill;
 const {spin,rpm}=spindle(motors[toolIndex],time);
 const {X,Y,Z,B,C}=axes;
 const depth=c?.levels?clamp(-Z/c.depth):s.plunge?mix:0;
 const feedRate=s.rate||0;
 return {axes,table:[-X*millScale,0,Y*millScale],tip:Z*millScale,tilt:five?-B*rad:0,rotate:five?C*rad:0,
   tool:tools[toolIndex],toolIndex,spin,contact,pressure:contact?s.pressure:null,stage:change?.stage||s.stage,progress:clamp(time/last.start),
   surface:c?frame(c).Z*millScale:0,done:s.done,op:s.op,travel:s.mill?t:s.swept?1:0,depth,
   pass:s.pass,finish:s.finish,plunge:s.plunge?t:s.mill||s.swept?1:0,
   rpm:Math.round(rpm),feedRate,rapid,rapidIPM,ipm:(rapid?s.motion.linear.speed(elapsed)*60:feedRate)/25.4,
   rotaryDps:rapid?s.motion.rotary.speed(elapsed):0,
   docMM:s.docMM||0,widthMM:s.mill?c.diameter:0,mrr:contact?removal(c,s,t):0,
   magazine:magazineAt(program,part,time),change,changeSeconds,exchange:s.exchange?t:null,returning:s.exchange&&s.tool===1}
}
