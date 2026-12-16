import {millFeatures,millPose,millProgram,millScale} from './mill-path.mjs';

const rad=Math.PI/180,datum=79,air=2;

// Work Z is measured from the level blank, 79 mm above the B journals.
// Bound every C orientation by a cylinder around the platter normal. The
// upper ring of the blank also clears the jaws. The other two rings cover
// the platter and the underside of the cradle when tilted past 90 degrees.
function trunnion(width,height){
 const rings=[[Math.hypot(width,height)/2,datum],[211,12],[211,-70]];
 // On a coordinated straight move Z varies linearly with B. For a ring
 // edge the clearance requirement is ±r sin(B) + h cos(B) + air - datum.
 // Check endpoints AND each interior maximum after subtracting Z(B).
 function requiredZ(a,b,slope){
   const lift=t=>Math.max(...rings.map(([r,h])=>r*Math.abs(Math.sin(t))+h*Math.cos(t)));
   let high=Math.max(lift(a),lift(b)-slope*(b-a));
   if(a!==b)for(const [r,h] of rings){
     const radius=Math.hypot(r,h);
     if(Math.abs(slope)>=radius)continue;
     const shift=Math.asin(slope/radius);
     for(const sign of [-1,1]){
       const peak=Math.atan2(sign*r,h)-shift;
       if(peak>a&&peak<b)high=Math.max(high,radius*Math.cos(shift)-slope*(peak-a))
     }
   }
   return high+air-datum
 }
 return (from,to)=>{
   const [low,high]=from.B<=to.B?[from,to]:[to,from];
   const a=low.B*rad,b=high.B*rad;
   const slope=a===b?0:(high.Z-low.Z)/(b-a);
   const start=a===b?Math.min(low.Z,high.Z):low.Z;
   if(requiredZ(a,b,slope)>start+1e-8)
     return 'Keep Z at or above '+Math.ceil(requiredZ(a,b,0))+' mm to clear the tilted table.';
   return null
 }
}

export function millPractice(m){
 const five=m.kind==='five',program=millProgram(m);
 const axes=five?['X','Y','Z','B','C']:['X','Y','Z'];
 const {width,height,paths}=millFeatures(m),diameter=paths[0].diameter;
 // Keep dry positioning within the setup around the blank. Z reference
 // is the actual modeled high stop, distinct from the program start.
 const x=(width-diameter)/2,y=(height-diameter)/2;
 const limits={X:[-x,x],Y:[-y,y],Z:[air,program.zHome]};
 if(five)Object.assign(limits,{B:[-35,110],C:[-360,360]});
 const origin=millPose(0,m).axes,home={...origin,Z:program.zHome};
 const sweep=five?trunnion(width,height):null;
 function validate(from,to){
   for(const a of axes){
     const [min,max]=limits[a];
     if(!Number.isFinite(to[a])||to[a]<min||to[a]>max)return a+' travel is limited to '+min+' through '+max+'.'
   }
   return five?sweep(from,to):null
 }
 function manual(position,rpm,spin){
   const {X,Y,Z,B,C}=position;
   // Same sign convention and kinematic chain as the cutting program.
   // Start at the first tool with all swept stock surfaces still covered.
   return {...millPose(0,m),axes:{...position},table:[-X*millScale,0,Y*millScale],
     tip:Z*millScale,tilt:five?-B*rad:0,rotate:five?C*rad:0,
     spin,rpm,stage:'Dry jog',rapid:false,ipm:0,rotaryDps:0}
 }
 const auto=seconds=>millPose(seconds/program.duration,m);
 return {program,axes,limits,home,origin,maxRPM:8100,manual,auto,validate}
}
