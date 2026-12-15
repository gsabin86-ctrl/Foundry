import {ease} from './transfer.mjs';

// Dimensions in metres relative to the machine centre, +Z toward the aisle.
export const fixture={base:.823,shoulder:1.248,offset:.151,arm:.901,fore:.932,tool:.327,
 railZ:2.26,railLeft:-4.50,guardZ:2.86};
const {arm,fore,tool,offset,shoulder,railZ}=fixture;
const deg=180/Math.PI,half=Math.PI/2;

// Redundancy from the external linear axis lets the wrist stay perpendicular
// to the stock. Offset the carriage on withdrawal to fold the elbow sideways,
// clear of both the front fence and the overhead door frame.
export function pose({tcp:[x,y,z],gap,yaw:partYaw=0,cartReach=0}){
 const regular=.206+(.153+.071*ease(x,-3.69,-2.51))*ease(z,.81,1.72);
 const lead=regular+(1.345-regular)*cartReach;
 // Let the shoulder swing over the outer column without running the
 // carriage into its end stop. Use the actual offset for both joints.
 const rail=Math.max(fixture.railLeft+.45,x-lead);
 const yaw=Math.atan2(railZ-z,x-rail);
 const span=Math.hypot(railZ-z,x-rail)-offset,h=y+tool-shoulder;
 const cosine=(span*span+h*h-arm*arm-fore*fore)/(2*arm*fore);
 const bend=Math.acos(Math.max(-1,Math.min(1,cosine)));
 const lift=Math.atan2(h,span)+Math.atan2(fore*Math.sin(bend),arm+fore*Math.cos(bend));
 // Hold J4 neutral for the vertical approach. J5 cancels incidence and
 // J6 counters base yaw to keep the parallel fingers on the two X faces.
 const roll=0,pitch=bend-lift-half,twist=half-yaw+partYaw;
 return {rail,yaw,lift,bend,roll,pitch,twist,gap,
  axes:{J1:deg*(yaw-half),J2:deg*(lift-half),J3:deg*(half-bend),J4:deg*roll,J5:deg*pitch,J6:deg*twist}}
}
