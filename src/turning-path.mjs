// The small workpiece and cutter are magnified together in the cutaway.
// Lengths on the HUD use the specified stock diameter, in diameter mode for X.
const clamp=t=>Math.min(1,Math.max(0,t));
const slide=(t,a,b)=>{const x=clamp((t-a)/(b-a));return x*x*(3-2*x)};
const mix=(a,b,t)=>a+(b-a)*t;
const forms=[
 [[0,.59],[.045,.69],[.34,.69],[.36,.78],[.72,.78],[.74,.93],[.95,.93],[1,.88]],
 [[0,.42],[.04,.51],[.49,.51],[.52,.63],[.66,.63],[.685,.81],[.95,.81],[1,.74]],
 [[0,.68],[.045,.80],[.22,.80],[.32,.58],[.66,.58],[.78,.89],[.94,.89],[1,.83]]
];
export function profile(q,f){
 const path=q.form;
 for(let j=1;j<path.length;j++){
   const [x,r]=path[j],[a,b]=path[j-1];
   if(f<=x)return q.radius*mix(b,r,clamp((f-a)/(x-a)))
 }
 return q.radius*path.at(-1)[1]
}
export function turningSpec(m){
 const swiss=m.kind==='swiss',mm=(m.stock?.diameter||(swiss?.5:1.5))*25.4;
 const radius=swiss?Math.min(.043,.026+mm*.00078):Math.min(.082,.043+mm*.0006);
 const length=(swiss?.191:.265)*[1,1.05,.97][m.job||0];
 return {swiss,mm,radius,length,form:forms[m.job||0],cut:swiss?-.16:-.317,tilt:swiss?0:-.44,
    kerf:swiss?.009:.014,safe:swiss?.126:.153}
}
// Integrate ramp-up, constant spindle speed for the illustrative pass,
// then coast to a stop before the chuck opens. Integer turns close the loop.
export function spindleAngle(q,t){
 const begin=.05,brake=.79,stop=.855,total=(brake+stop-begin)*.5;
 const area=t<begin?t*t/(2*begin):t<brake?t-begin/2:
    total-Math.max(0,stop-t)**2/(2*(stop-brake));
 return Math.PI*2*(q.swiss?25:20)*area/total
}
export function pathAt(q,t){
 const {swiss,mm,radius:r,length:L,cut,kerf,safe}=q;
 const feed=clamp((t-.096)/.414),base=cut+kerf*.5,front=base+L;
 const finished=profile(q,1),shape=profile(q,feed);
 const partOff=slide(t,.696,.79),pickup=slide(t,.561,.666)-slide(t,.802,.896);
 const shift=slide(t,.563,.611)-slide(t,.842,.912);
 // The axial feed is carried by the headstock on the Swiss. Only the
 // conventional turret traverses the stationary length of stock.
 const zOD=swiss?base:front-L*feed;
 const zIndex=swiss?0:.074;
 let xTip=swiss?base+L*feed:front,z=zOD;
 let x=mix(safe,shape,slide(t,.026,.096));
 if(t>.51){
   x=mix(finished,safe,slide(t,.51,.55));
   if(t>=.613)x=Math.max(0,mix(safe,r,slide(t,.613,.689))-r*partOff)+safe*slide(t,.79,.828);
   z=mix(base,cut,shift)+zIndex*(slide(t,.545,.565)-slide(t,.612,.65));
   if(t>.828)z=mix(cut,swiss?base:front,slide(t,.828,.94))
 }
 const detached=t>=.79;
 const reach=swiss?.283:0,delivery=slide(t,.802,.896);
 const chuck=swiss?front-.029+reach*(1-pickup):0;
 const grip=swiss?slide(t,.666,.686)-slide(t,.896,.904):0;
 const release=slide(t,.904,.928),fall=clamp((t-(swiss?.92:.79))/(swiss?.074:.071));
 if(detached&&swiss)xTip+=reach*delivery-.051*release;
 const reset=slide(t,.887,.987);
 const end=detached?cut-kerf*.5+(swiss?kerf:kerf+L)*reset:zOD;
 const index=swiss?0:Math.PI/3*shift;
 const scale=mm/(2*r);
 const contact=(t>=.096&&t<.51)||(t>=.689&&t<.79);
 const stage=t<.096?'Approach':t<.51?(swiss?'Slide headstock · turn OD':'Turn OD · axial feed'):
   t<.565?'Tool retract':t<.61?(swiss?'Select cutoff blade':'Index turret'):
   t<.689?(swiss?'Sub-spindle pickup':'Position catcher'):t<.79?'Part off':
   t<.89?(swiss?'Transfer to sub-spindle':'Catch part'):(swiss?'Eject · reset headstock':'Feed next blank');
 return {stage,axes:{X:x*2*scale,Z:swiss?-L*feed*(1-reset)*scale:(z-front)*scale},contact,
   feed,shift,index,x,z,xTip,detached,fall,chuck,pickup,end,grip,
   head:swiss?L*feed*(1-reset):0,
   catchZ:slide(t,.575,.669)-slide(t,.86,.983),
   neck:r*(1-partOff),radius:shape,open:slide(t,.86,.887)-slide(t,.988,1)}
}
