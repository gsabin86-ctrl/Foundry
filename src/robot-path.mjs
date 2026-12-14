// Metres in the cell frame. The wrist centre travels over the actual pallet
// pocket. J1 swings only after the part has cleared the adjacent billets.
export const fixture={
 base:.823,shoulder:1.248,offset:.151,arm:.901,fore:.932,tool:.402,
 trayX:-5.065,stockY:1.282,width:.183,height:.284,depth:.222,
 tableY:1.441
};
const {shoulder,offset,arm,fore,tool,stockY,tableY,depth}=fixture;
const pi=Math.PI,deg=180/pi;
export function pocket(k){
 // Index the most accessible pocket first on a full tray.
 const j=k===7?11:k===11?7:k;
 return {x:fixture.trayX+.214*(j%4-1.5),z:.251*(Math.floor(j/4)-1)}
}
function ease(v){
 const t=Math.min(1,Math.max(0,v));
 return t*t*t*(10+t*(6*t-15))
}
export function pose(t,source,dest){
 const ramp=(start,end)=>ease((t-start)/(end-start));
 const take=ramp(.015,.106)-ramp(.152,.244);
 const sweep=ramp(.291,.502)-ramp(.708,.891);
 const index=ramp(.219,.323)-ramp(.862,.982);
 const place=ramp(.502,.573)-ramp(.621,.703);
 const close=ramp(.107,.137)-ramp(.587,.618);
 const empty=ramp(.704,.761)-ramp(.808,.873);
 const yaw=(pi+Math.atan2(source.z,-source.x))*(1-sweep);
 const radial=Math.hypot(source.x,source.z);
 const r=radial+(.9-radial)*index+(dest-.9)*(ramp(.397,.461)-ramp(.757,.818));
 const y=stockY+.333*(1-take)+.022*index+(tableY-stockY-.355)*place;
 const h=y+tool-shoulder,span=r-offset;
 const bend=Math.acos(Math.max(-1,Math.min(1,(span*span+h*h-arm*arm-fore*fore)/(2*arm*fore))));
 const lift=Math.atan2(h,span)+Math.atan2(fore*Math.sin(bend),arm+fore*Math.cos(bend));
 const roll=-.32*empty,pitch=bend-lift-pi/2;
 const twist=(pi-yaw)*(1-index)+pi/2*sweep;
 const gap=depth/2+.008*(1-close)+.026*empty;
 const stage=t<.107?'Approach blank':t<.152?'Clamp blank':t<.29?'Lift clear':t<.502?'Transfer to mill':
    t<.587?'Seat on shuttle':t<.621?'Open jaws':t<.708?'Withdraw':t<.891?'Return to tray':'Index pocket';
 const held=t>=.137&&t<.587;
 const door=ramp(.318,.485)-ramp(.817,.913);
 const shuttle=ramp(.365,.5)-ramp(.682,.808);
 return {yaw,lift,bend,roll,pitch,twist,gap,r,y,stage,held,door,shuttle,
  removed:t>=.137&&t<.87,loaded:t>=.587&&t<.87,
  axes:{J1:deg*(yaw-pi/2),J2:deg*(lift-pi/2),J3:deg*(pi/2-bend),J4:deg*roll,J5:deg*pitch,J6:deg*twist}}
}
