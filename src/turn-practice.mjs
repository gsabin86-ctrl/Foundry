import {turningSpec,pathAt,spindleAngle,lowerPark} from './turning-path.mjs';

// These are the same local, tool-offset coordinates as the cycle DRO.
// The Swiss X2 pickup slide reads true travel. Both turret X slides and
// the Swiss gang read diameters, so a 2 mm command moves the slide 1 mm.
export function turnAxes(q,a){
 if(!q.swiss)return a.axes;
 const k=q.scale;
 return {X1:2*a.x/k,Y1:a.gangY/k,Z1:-a.head/k,X2:-a.subY/k,
   Y2:a.backY/k,Z2:(a.chuck-q.subHome)/k}
}

export function turnPractice(m){
 const q=turningSpec(m),{swiss,twin,duration,scale}=q;
 const parked=pathAt(q,0),origin=turnAxes(q,parked);
 const dual=swiss||twin;
 // Restrict independent positioning to an air-cut envelope. On the Swiss
 // keep the OD inserts clear and the end drills above the advancing bar.
 // The rear tools can index through one pitch with the pickup pulled back.
 // On a turret lathe keep the pilot ahead of the bar, and leave a gap
 // between the parked lower tools and the W chuck even at opposite limits.
 // The front socket casting extends 8 mm below its drill center. Allow
 // another 2 mm to the bar, including on the short-lift 8 and 12 mm slides.
 const limits=swiss?{
   X1:[q.mm+4,2*q.safe/scale],
   Y1:[Math.max(-q.gangPitch/scale,q.mm/2+10-q.frontOffset/scale),q.gangPitch/scale],
   Z1:[-q.lengthMM,0],
   X2:[-q.dropZ/scale,0],Y2:[0,-q.rearTool.y/scale],Z2:[-8,(q.dropX-q.subHome)/scale]
 }:{X:[0,200],Z:[3,150]};
 if(twin)Object.assign(limits,{X2:[0,2*lowerPark],Z2:[-220,-110],W:[-70,0]});
 const axes=Object.keys(limits);
 const home=Object.fromEntries(axes.map(a=>[a,limits[a][1]]));
 if(swiss)home.Y1=home.Y2=0;
 if(twin)home.Z2=limits.Z2[0];
 const homeOrder=swiss?['Z2','X1','Y1','Z1','X2','Y2']:twin?['W','Z','X','Z2','X2']:['Z','X'];
 const diameterAxes=swiss?['X1']:twin?['X','X2']:['X'];
 // Preserve the source blocks. The compiled turning path uses their
 // object identity when deciding stock contact and which insert is active.
 const blocks=q.blocks.map(b=>{
   const a=pathAt(q,(b.start+b.seconds/2)/duration);
   return {...b,stage:a.stage,tool:a.toolIndex,motion:!!b.axis}
 });
 const program={blocks,duration,limits:q.limits,tools:q.tools};
 function manual(positions,rpm,spin){
   const a={...parked,axes:{...positions},spin,mainSpin:spin,rpm,stage:'Dry jog',
     contact:false,rapid:false,feedRate:0,ipr:0,ipm:0,mrr:0,pressure:null};
   if(swiss){
     const {X1,Y1,Z1,X2,Y2,Z2}=positions;
     a.x=a.toolX=X1*scale/2;
     a.gangY=Y1*scale;a.axialY=q.frontOffset+a.gangY;
     // Z1 feeds the stock through the stationary bushing. The front
     // drills stay on the gang. Only the pickup carriage travels on X2.
     a.head=-Z1*scale;
     a.xTip=a.end=q.base+a.head;
     a.subY=-X2*scale;a.backY=Y2*scale;a.chuck=q.subHome+Z2*scale
   }else{
     const {X,Z,X2,Z2,W}=positions;
     a.x=a.toolX=X*scale/2;
     a.z=a.toolZ=a.axialZ=q.front+Z*scale;
     if(twin){
       a.lowerX=X2*scale/2;a.lowerZ=q.subHome+Z2*scale;
       a.chuck=q.subHome+W*scale
     }
   }
   return a
 }
 function auto(seconds,index){
   const b=blocks[index];
   // On a single-block stop, retain the departing tool and its endpoint.
   const t=b&&seconds===b.end&&seconds<duration?seconds-1e-10:
     b&&index&&seconds===b.start?seconds+1e-10:seconds;
   const phase=t/duration,a=pathAt(q,phase);
   a.axes=turnAxes(q,a);
   a.mainSpin=spindleAngle(q,phase);
   a.onSub=dual&&a.detached;
   a.spin=a.onSub?a.subAngle:a.mainSpin;
   return a
 }
 return {program,axes,limits,origin,home,homeOrder,diameterAxes,maxRPM:q.limits.rpm,manual,auto}
}
