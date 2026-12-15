// Program X/Y describe the drawing, in mm, with Y away from the operator.
// Scene +Y is up. The stock and tool train are magnified together 2:1.
import {timeCuts,materialRate} from './cut-time.mjs';
import {handlingSeconds} from './transfer.mjs';
export const millScale=.002;
const rad=Math.PI/180,tau=Math.PI*2,park=112.5,pivot=79;
const clamp=x=>Math.max(0,Math.min(1,x));
function ease(v){v=clamp(v);return v*v*(3-2*v)}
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
export const millTools=m=>millFeatures(m).tools;

// Resolve machine X/Y/Z after B and C rotate the part about the actual
// pivot. The spindle remains vertical. Positive Z is above the flat blank.
function frame(c){
 const [x,y]=c.trace?c.trace(0):[c.x,c.y];
 const C=c.C||0,B=-(c.angle||0),a=C*rad,b=-B*rad;
 const rx=x*Math.cos(a)-y*Math.sin(a),ry=y*Math.cos(a)+x*Math.sin(a);
 return {X:rx*Math.cos(b)-pivot*Math.sin(b),Y:ry,
    Z:pivot*(Math.cos(b)-1)+rx*Math.sin(b),B,C}
}
// Rough full-width slots in depth steps, retaining a thin floor for the
// last cut. A straight slot returns above the work, while a closed contour
// can step down at the same XY position. All interpolated cutting moves
// run at constant path speed. Only clear rapid moves use the ease curve.
function timeline(m){
 const {paths,holes}=millFeatures(m),grade=materialRate(m);
 const blocks=[];
 let done=0,at={X:0,Y:0,Z:park,B:0,C:0},tool=0;
 const move=(seconds,target,stage,params={})=>{
   const to={...at,...target};
   blocks.push({seconds,from:at,to,stage,tool,done,...params});
   at=to
 };
 const rapid=(target,stage,params={})=>{
   // Limit even an eased rapid to 150 mm/s or 90 degrees/s on rotary axes.
   const time=Math.max(.45,...Object.keys(target).map(k=>Math.abs(target[k]-at[k])/('BC'.includes(k)?60:100)));
   move(time,target,stage,params)
 };
 const exchange=()=>{
   move(3.8,{Z:park},'Exchange tool',{exchange:true});tool=1-tool
 };
 const rpm=Math.round(3400*grade),drillRpm=Math.round(1780*grade);
 for(const [i,c] of paths.entries()){
   const pos=frame(c),slot=c.type==='slot',count=c.levels.length;
   for(const [pass,depth] of c.levels.entries()){
     const finish=pass===count-1,previous=pass?c.levels[pass-1]:0;
     const info={op:i,pass,finish,rpm};
     if(!pass||slot){
       rapid({...pos,Z:pass||i?20:38},'Position table',info);
       rapid({Z:-previous},'Approach stock',info)
     }
     move(0,{Z:-depth},finish?'Enter floor allowance':'Step down',{...info,
        plunge:true,length:depth-previous,rate:78*grade});
     const [X,Y]=c.trace(1);
     const label=(finish?'Finish ':'Rough ')+(slot?'slot':c.type==='pocket'?'recess':'channel');
     move(0,{X,Y},label+(finish?' floor':' · '+(pass+1)+'/'+(count-1)),{...info,
       chapter:i===0&&(finish||!pass)?finish?'Finish':'Rough':null,
       mill:true,length:c.length,rate:(finish?285:425)*grade});
     if(!finish&&slot)rapid({Z:20},'Clear slot',{...info,swept:true})
   }
   done++;
   rapid({Z:i===paths.length-1?park:20},'Retract spindle')
 }
 exchange();
 for(const [i,c] of holes.entries()){
   const pos=frame(c),j=paths.length+i;
   const index=pos.B!==at.B||pos.C!==at.C;
   const entry=c.diameter*.5*Math.abs(Math.tan(pos.B*rad));
   rapid({...pos,Z:park},index?'Index trunnion':'Position table');
   rapid({Z:pos.Z+entry},'Approach stock');
   move(0,{Z:pos.Z-c.depth},c.angle?'Drill inclined hole':'Drill blind hole',
     {op:j,plunge:true,length:c.depth+entry,rate:147*grade,rpm:drillRpm,chapter:i===0?'Drill':null});
   done++;
   rapid({Z:park},'Retract spindle')
 }
 exchange();
 rapid({X:0,Y:0,Z:park,B:0,C:0},'Return to datum');
 const target=(m.kind==='five'?[360,305,400]:[225,215,250])[m.job??0];
 const duration=timeCuts(blocks,Math.max(target,m.cycle||0),handlingSeconds)-handlingSeconds;
 const [first,last]=blocks.filter(b=>b.exchange);
 // Ramp to a whole turn across each tool window so the holder keys line
 // up at the changer. Ramps occur entirely in air, clear of the material.
 const motor=(start,stop,rpm)=>{
   const ramp=.4,turns=Math.round((stop-start-ramp)*rpm/60);
   return {start,stop,ramp,rpm:60*turns/(stop-start-ramp)}
 };
 return {blocks,duration,first,last,motors:[motor(0,first.start,rpm),motor(first.end,last.start,drillRpm)]}
}
for(const recipe of Object.values(recipes).flat())for(const c of recipe.paths){
 const rough=c.depth-.35,count=Math.max(1,Math.ceil(rough/(.36*c.diameter)));
 c.levels=Array.from({length:count},(_,i)=>rough*(i+1)/count).concat(c.depth)
}
const programs=new Map();
export function millProgram(m){
 const key=[m.kind,m.job??0,m.material,m.cycle].join('/');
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
export function millPose(phase,m=false){
 if(typeof m==='boolean')m={kind:m?'five':'mill',job:0};
 const spec=millFeatures(m),five=m.kind==='five',u=clamp(phase);
 const {blocks,duration,motors,last}=millProgram(m),time=u*duration;
 const s=blocks.find(q=>time<=q.end)||blocks.at(-1);
 const t=clamp((time-s.start)/s.seconds),mix=s.rate?t:ease(t);
 const axes={};
 for(const a of five?['X','Y','Z','B','C']:['X','Y','Z'])axes[a]=lerp(s.from[a],s.to[a],mix);
 const c=spec.cuts[s.op];
 if(s.mill)[axes.X,axes.Y]=c.trace(t);
 const toolIndex=s.exchange&&t>.5?1-s.tool:s.tool;
 const contact=(s.plunge&&t>0)||!!s.mill;
 const {spin,rpm}=spindle(motors[toolIndex],time);
 const {X,Y,Z,B,C}=axes;
 const depth=c?.levels?clamp(-Z/c.depth):s.plunge?mix:0;
 return {axes,table:[-X*millScale,0,Y*millScale],tip:Z*millScale,tilt:five?-B*rad:0,rotate:five?C*rad:0,
   tool:spec.tools[toolIndex],toolIndex,spin,contact,stage:s.stage,progress:clamp(time/last.start),
   surface:c?frame(c).Z*millScale:0,done:s.done,op:s.op,travel:s.mill?t:s.swept?1:0,depth,
   pass:s.pass,finish:s.finish,plunge:s.plunge?t:s.mill||s.swept?1:0,
   rpm:Math.round(rpm),feedRate:contact?s.rate:0,exchange:s.exchange?t:null,returning:s.exchange&&s.tool===1}
}
