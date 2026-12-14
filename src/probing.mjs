// Local axes use scene coordinates. Positions are sphere centres relative
// to the moving pallet. The body, seat and inspection use the same dimensions.
export const seat=.908,top=.358,ruby=.011,side=.298,land=.223;
export function features(m){
 const round=m.kind==='swiss'||m.kind==='turn';
 const x=round?(m.kind==='swiss'?[.118,.091,.127]:[.164,.151,.142])[m.job]:.18;
 const z=round?x:.124;
 const bore=round&&!(m.kind==='swiss'&&m.job===1)?Math.min(x*.51,.072):0;
 return {round,x,z,bore}
}
// The park position lets the roller transfer move through the bridge.
// Rise before lateral travel across stock, except when centred in a bore.
export const park={x:0,y:.516,z:-.351};
const up=.438;
export function inspectionProgram(m,kind,final=false){
 const {round,x,z,bore}=features(m),optical=kind==='optical',seq=[];
 const home=final?{x:park.z,y:park.y,z:0}:park;
 let t=0,at=home,point=0;
 function line(seconds,target,stage,contact=false){
   seq.push({start:t,end:t+seconds,from:at,to:target,stage,point,contact});at=target;t+=seconds
 }
 const travel=(x,z,y=up)=>line(.17+Math.hypot(at.x-x,at.z-z,at.y-y)*.55,{x,y,z},'Position');
 const lift=()=>line(.17,{...at,y:up},'Retract');
 // Contact is approached along the surface normal. Only move laterally
 // over a feature after pulling off along the same normal.
 function touch(pos,dx,dy,dz,label){
   const before={x:pos.x+dx*.018,y:pos.y+dy*.018,z:pos.z+dz*.018};
   line(.17,before,'Approach');
   line(.235,pos,label);
   line(.155,pos,label,true);
   line(.14,before,'Back off')
 }
 if(optical){
   // Optical stations use a non-contact camera and coaxial ring light.
   for(const [i,[a,b]] of [[-1,-1],[1,-1],[1,1],[-1,1]].entries()){
     point=i+1;
     const pos={x:a*x*(round?.55:.8),y:.472,z:b*z*(round?.55:.8)};
     line(i===0?.55:.395,pos,'Index camera');
     line(.29,pos,'Capture image',true)
   }
 }else{
   for(let j=0;j<3;j++){
     point++;
     const theta=2*Math.PI*j/3+Math.PI/6;
     const r=round?(bore+x)*.5:0;
     const a=round?r*Math.cos(theta):x*[-.84,.84,0][j];
     const b=round?r*Math.sin(theta):z*[-.8,-.8,.81][j];
     travel(a,b);
     touch({x:a,y:top+ruby,z:b},0,1,0,'Datum plane');
     lift()
   }
   if(bore){
     travel(0,0);
     line(.295,{x:0,y:side,z:0},'Enter bore')
   }
   for(const [a,b] of [[1,0],[0,1],[-1,0],[0,-1]]){
     point++;
     if(bore){
       const r=bore-ruby;
       touch({x:a*r,y:side,z:b*r},-a,0,-b,'Bore diameter');
       line(.145,{x:0,y:side,z:0},'Centre in bore')
     }else{
       const pos={x:a*(x+ruby),y:round?side:top-.04,z:b*(z+ruby)};
       travel(pos.x+a*.04,pos.z+b*.04);
       line(.22,{...at,y:pos.y},'Lower past edge');
       touch(pos,a,0,b,round?'Outer diameter':a?'X faces':'Y faces');
       lift()
     }
   }
   if(bore)line(.3,{x:0,y:up,z:0},'Clear bore')
 }
 line(.54,home,'Park bridge');
 const total=point;
 return {kind,total,duration:t,seq,at(time){
   const v=seq.find(q=>time<q.end)||seq.at(-1);
   const u=Math.min(1,Math.max(0,(time-v.start)/(v.end-v.start)));
   const f=u*u*(3-2*u);
   const lerp=k=>v.from[k]+(v.to[k]-v.from[k])*f;
   return {x:lerp('x'),y:lerp('y'),z:lerp('z'),stage:v.stage,point:v.point,total,contact:v.contact}
 }}
}
