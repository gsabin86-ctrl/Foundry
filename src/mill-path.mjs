// Program X/Y describe the drawing, in mm, with Y away from the operator.
// Scene +Y is up. The stock and tool train are magnified together 2:1.
export const millScale=.002;
const rad=Math.PI/180,tau=Math.PI*2,park=112.5,pivot=79;
const firstSwap=.445,drillStart=.543,lastSwap=.893;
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
// Integrate a short linear speed ramp at either end of the cut.
// Whole clockwise turns leave the spindle oriented for the changer.
function turns(t,n){
 const k=.07,v=Math.min(t,1-t);
 const a=(v<k?v*v/(2*k):v-k/2)/(1-k);
 return -tau*n*(t<.5?a:1-a)
}
function timeline(spec){
 const segments=[];
 let time=0,done=0,at={X:0,Y:0,Z:park,B:0,C:0},tool=0;
 const move=(end,target,stage,params={})=>{
   const to={...at,...target};
   segments.push({start:time,end,from:at,to,stage,tool,done,...params});at=to;time=end
 };
 const exchange=end=>{
   move(end,{Z:park},'Exchange tool',{exchange:true});tool=1-tool
 };
 const {paths,holes}=spec;
 for(let i=0;i<paths.length;i++){
   const c=paths[i],pos=frame(c),start=time;
   const finish=i===paths.length-1?firstSwap:.262;
   const startCut=i?start+.04:.122,stopCut=finish-(i===paths.length-1?.041:.019);
   move(i?start+.021:.076,{...pos,Z:i?20:38},'Position table');
   move(i?start+.03:.104,{Z:0},'Approach stock');
   move(startCut,{Z:-c.depth},'Plunge',{op:i,plunge:true});
   const [X,Y]=c.trace(1);
   move(stopCut,{X,Y},c.type==='slot'?'Slot mill':c.type==='pocket'?'Mill recess':'Contour mill',{op:i,mill:true});
   done++;
   move(finish,{Z:i===paths.length-1?park:20},'Retract spindle')
 }
 exchange(drillStart);
 for(let i=0;i<holes.length;i++){
   const c=holes[i],pos=frame(c),j=paths.length+i,section=(lastSwap-drillStart)/holes.length;
   const moveStart=time,end=moveStart+section;
   const index=pos.B!==at.B||pos.C!==at.C;
   const entry=c.diameter*.5*Math.abs(Math.tan(pos.B*rad));
   move(moveStart+section*.31,{...pos,Z:park},index?'Index trunnion':'Position table');
   move(moveStart+section*.49,{Z:pos.Z+entry},'Approach stock');
   move(moveStart+section*.8,{Z:pos.Z-c.depth},c.angle?'Drill inclined hole':'Drill blind hole',{op:j,plunge:true});
   done++;
   move(end,{Z:park},'Retract spindle')
 }
 exchange(.952);
 move(1,{X:0,Y:0,Z:park,B:0,C:0},'Return to datum');
 return segments
}
for(const recipe of Object.values(recipes).flat())recipe.segments=timeline(recipe);

// Retain bool as shorthand for the first job on each machine in test rigs.
export function millPose(phase,m=false){
 if(typeof m==='boolean')m={kind:m?'five':'mill',job:0};
 const spec=millFeatures(m),five=m.kind==='five',u=clamp(phase);
 const idx=spec.segments.findIndex(q=>u<=q.end),s=spec.segments[idx];
 const t=clamp((u-s.start)/(s.end-s.start)),mix=s.mill?t:ease(t);
 const axes={};
 for(const a of five?['X','Y','Z','B','C']:['X','Y','Z'])axes[a]=lerp(s.from[a],s.to[a],mix);
 if(s.mill)[axes.X,axes.Y]=spec.cuts[s.op].trace(t);
 const toolIndex=s.exchange&&t>.5?1-s.tool:s.tool;
 const contact=(s.plunge&&t>0)||!!s.mill;
 const spin=u<firstSwap?turns(u/firstSwap,22):u>drillStart&&u<lastSwap?turns((u-drillStart)/(lastSwap-drillStart),15):0;
 const {X,Y,Z,B,C}=axes;
 return {axes,table:[-X*millScale,0,Y*millScale],tip:Z*millScale,tilt:five?-B*rad:0,rotate:five?C*rad:0,
   tool:spec.tools[toolIndex],toolIndex,spin,contact,stage:s.stage,progress:clamp(u/lastSwap),
   surface:s.op!=null?frame(spec.cuts[s.op]).Z*millScale:0,done:s.done,op:s.op,travel:s.mill?t:0,depth:s.plunge?mix:s.mill?1:0,
   exchange:s.exchange?t:null,returning:s.exchange&&s.tool===1}
}
