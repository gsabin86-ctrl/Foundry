import {ft} from './floor.mjs';
import {amenityShift} from './pack-layout.mjs';

// Reserve the east wall from both ends. Packing overflow moves the wet
// rooms south; the office doors and staff destinations stay together.
export const officeKeys=['office:plan','office:buy','office:accounts'];
const closet=1.89,single=1.90,minMen=3.36,minOffice=2.65;
const roomRun=p=>p.depth*ft-.219-8.16-amenityShift(p)-closet;
function deskCount(run){
 if(run<minMen+single+minOffice)return Number(run>=single+minOffice);
 return Math.min(officeKeys.length,Math.floor((run-minMen-single)/minOffice))
}
export const officeCount=p=>deskCount(roomRun(p));

export function facilityLayout(p){
 const east=p.width*ft/2-.235,south=p.depth*ft/2-.219;
 const run=roomRun(p),north=south-run;
 const span=east-9.24,room=Math.min(span,4.18);
 const bay=(from,w,d)=>({x:east-w/2,z:from+d/2,w,d});
 const janitor=bay(north-closet,Math.min(span,2.79),closet);
 // Very short legacy buildings retain their shared WC. Once there's
 // room for a desk and separate washrooms, expand into a full suite.
 const paired=run>=minMen+single+minOffice;
 const count=deskCount(run);
 const first=paired?Math.min(4.18,run-single-count*minOffice):0;
 const second=paired?Math.min(2.18,run-first-count*minOffice):single;
 const depth=first+second;
 const d=count?Math.min(3.42,(run-depth)/count):0;
 const offices=officeKeys.slice(0,count).map((key,i)=>{
   const {x,z,w}=bay(south-(count-i)*d,Math.min(span,3.85),d);
   return {key,x,z,w,d,seat:[x+.21,z+.03],door:[x-w/2,z+d/2-.69],yaw:0}
 });
 const reserve=run-count*d-depth;
 const extra=Math.max(0,Math.floor((reserve+.0001)/single));
 const washrooms=paired?
  [{...bay(north,room,first),type:'men'},{...bay(north+first,room,second),type:'women'}]:
  [{...bay(north,Math.min(span,2.79),single),type:'shared'}];
 for(let i=0;i<extra&&washrooms.length<12;i++){
   washrooms.push({...bay(north+depth+i*single,Math.min(span,2.79),single),type:'shared'})
 }
 return {janitor,washrooms,paired,maxRooms:washrooms.length,offices}
}
