// Work coordinates in millimetres. The dry reference is the top of a
// single plate near the front of the slats. Work +Y points to the rear.
// 55100 travel and maximum speed from the supplied MKT038 rev. 3 sheet.
export const jetLimits={X:[-820,1720],Y:[-100,1290],Z:[0,203]};
const rapidIPM=180,rapid=rapidIPM*25.4,standoff=1.5,clear=14;
const width=180,height=124,thickness=12,kerf=.9;
const tau=2*Math.PI;
const polar=(r,a,x=0,y=0)=>[x+r*Math.cos(a),y+r*Math.sin(a)];
function arc(r,a,b,count,x=0,y=0){
 return Array.from({length:count+1},(_,i)=>polar(r,a+(b-a)*i/count,x,y))
}
function wheel(){
 const ring=[];
 for(let i=0;i<20;i++){
   // Five points on each outer arc, including a tip on the X and Y axes.
   const a=i*tau/20,d=tau/80;
   ring.push(...arc(54,a-d,a+d,4),...arc(43,a+d,a+3*d,4))
 }
 // Start in the middle of a tooth, clear of the two sharp shoulders.
 return ring.slice(2).concat(ring.slice(0,2))
}
function flange(){
 const ring=[];
 for(let i=0;i<4;i++)ring.push(...arc(14,i*tau/4,(i+1)*tau/4,12,i===0||i===3?59:-59,i<2?31:-31));
 return ring
}
const link=()=>[...arc(24,-tau/4,tau/4,32,52),...arc(24,tau/4,3*tau/4,32,-52)];
function hole(x,y,diameter){
 return {x,y,diameter,outline:arc(diameter/2,0,tau,diameter>10?64:32,x,y).slice(0,-1)}
}
function area(ring){
 return ring.reduce((a,[x,y],i)=>{
   const [u,v]=ring[(i+1)%ring.length];
   return a+(x*v-y*u)/2
 },0)
}
// Cut through the inside features before freeing the outside profile.
// CCW outlines are shared by the blueprint, kerf, finished mesh and QC.
function plate(name,grade,outline,holes,datums,note){
 const contours=[...holes.map(h=>h.outline),outline];
 const xs=outline.map(p=>p[0]),ys=outline.map(p=>p[1]);
 const finished=[Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys),thickness];
 const net=area(outline)-holes.reduce((a,h)=>a+area(h.outline),0);
 return {name,grade,width,height,thickness,finished,kerf,outline,holes,contours,datums,note,
   removed:(width*height-net)*thickness,paths:[],tools:['Abrasive nozzle · 0.9 mm kerf','Mixing tube','Water orifice']}
}
const parts=[
 plate('Index wheel',1,wheel(),[hole(0,0,24),...[-1,0,1].map(i=>hole(...polar(31,i*tau/10),6.5))],
    [[-31,0],[13,-26],[13,26]],'Ø24 + 3× Ø6.5'),
 plate('Pump flange',0,flange(),[hole(0,0,44),hole(59,31,9),hole(-59,31,9),hole(-59,-31,9),hole(59,-31,9)],
    [[-42,-21],[0,33],[42,-21]],'Ø44 + 4× Ø9'),
 plate('Link plate',3,link(),[hole(-52,0,18),hole(52,0,18)],
    [[-26,-12],[0,12],[26,-12]],'2× Ø18')
];
export const jetFeatures=m=>parts[m.job??0];

// Move the nozzle centre half a kerf into the scrap. Intersect adjacent
// offset lines to preserve sharp corners. All nominal contours are CCW.
function offset(ring,d){
 const normals=ring.map(([x,y],i)=>{
   const [u,v]=ring[(i+1)%ring.length],s=Math.hypot(u-x,v-y);
   return [(v-y)/s,(x-u)/s]
 });
 return ring.map(([x,y],i)=>{
   const [ax,ay]=normals[(i+ring.length-1)%ring.length],[bx,by]=normals[i];
   const k=d/(1+ax*bx+ay*by);
   return [x+(ax+bx)*k,y+(ay+by)*k]
 })
}

// Gameplay estimates for 12 mm plate, by alloy. These feed and pierce
// times are illustrative, not OMAX machining recommendations. Slow down
// for tight holes and abrupt direction changes. Only travel uses 180 ipm.
const feeds=[510,155,305,195],pierces=[.8,1.9,1.1,1.6];
const park=[-125,75,42];
function timeline(features,grade){
 const moves=[],chapters=[],feed=feeds[grade],pierce=pierces[grade];
 let [x0,y0,z0]=park,duration=0,cutting=0,length=0;
 function move(kind,x,y,z,stage,contour,rate=0){
   const distance=Math.hypot(x-x0,y-y0,z-z0);
   const jet=kind!=='rapid',cut=kind==='cut',seconds=kind==='pierce'?pierce:distance*60/(rate||rapid);
   if(seconds<=1e-10)return;
   const start=duration;
   duration+=seconds;
   if(jet)cutting+=seconds;
   if(cut)length+=distance;
   moves.push({x0,y0,z0,x,y,z,from:{X:x0,Y:y0,Z:z0},to:{X:x,Y:y,Z:z},kind,jet,stage,contour,rate,
     seconds,start,end:duration,tool:0,motion:!jet});
   x0=x;y0=y;z0=z
 }
 for(const [i,ring] of features.contours.entries()){
   const h=features.holes[i],name=h?'Ø'+h.diameter+' hole '+(i+1):'Outer profile';
   const path=offset(ring,h?-kerf/2:kerf/2),[x,y]=path[0];
   const lead=h?Math.max(h.x,x-2.5):x+3;
   const start=duration;
   move('rapid',lead,y,z0,'Position · '+name,i);
   move('rapid',lead,y,standoff,'Lower head',i);
   chapters.push([h?'Hole '+(i+1):'Profile',start,duration]);
   move('pierce',lead,y,standoff,'Pierce · '+name,i);
   const rate=feed*(h?.diameter<12?.55:h?.diameter<25?.78:1);
   move('cut',x,y,standoff,'Lead in · '+name,i,rate*.65);
   for(let k=1;k<=path.length;k++){
     const [u,v]=path[k%path.length],[a,b]=path[(k+1)%path.length];
     const bend=((u-x0)*(a-u)+(v-y0)*(b-v))/(Math.hypot(u-x0,v-y0)*Math.hypot(a-u,b-v));
     move('cut',u,v,standoff,name,i,bend<.8?rate*.6:rate)
   }
   move('rapid',x,y,clear,'Raise head',i)
 }
 const last=features.holes.length;
 chapters.push(['Park',duration,duration]);
 move('rapid',x0,y0,park[2],'Retract',last);
 move('rapid',...park,'Park head',last);
 return {features,moves,blocks:moves,chapters,duration,cutting,rapidIPM,length,feed,pierce}
}
const programs=new Map();
export function jetProgram(m){
 const features=jetFeatures(m),grade=m.material??features.grade,key=(m.job??0)*4+grade;
 if(!programs.has(key))programs.set(key,timeline(features,grade));
 return programs.get(key)
}
export function jetAt(m,phase){
 const {moves,duration}=jetProgram(m);
 const t=Math.max(0,Math.min(1,phase))*duration;
 let lo=0,hi=moves.length-1;
 while(lo<hi){
   const mid=(lo+hi)>>1;
   if(t>=moves[mid].end)lo=mid+1;else hi=mid
 }
 const b=moves[lo],progress=Math.min(1,(t-b.start)/b.seconds);
 const x=b.x0+progress*(b.x-b.x0),y=b.y0+progress*(b.y-b.y0),z=b.z0+progress*(b.z-b.z0);
 const feedRate=b.rate||(!b.jet&&t<duration?rapid:0);
 return {x,y,z,axes:{X:x,Y:y,Z:z},index:lo,progress,stage:b.stage,kind:b.kind,contour:b.contour,
   jet:b.jet,contact:b.jet,rapid:!b.jet&&t<duration,ipm:feedRate/25.4,feedRate,tool:0,toolIndex:0,rpm:0,spin:0}
}
