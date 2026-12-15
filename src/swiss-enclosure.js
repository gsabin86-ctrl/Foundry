import {Parts,socket} from './turning-metal.js';
import {machineSize} from './sizes.mjs';

const casting=0x414e59,liner=0x82919b,iron=0x273441,dark=0x101c26,alloy=0xbecbd1;
// All coordinates are relative to the spindle axis. The guide and casting
// stay fixed while the coaxial inner liner travels with the spindle.
export function swissPartition(m,centerline){
 const fixed=new Parts(),shield=new Parts(),nose=new Parts();
 const spec=machineSize(m),left=-spec.w/2,width=-.25-left,mid=left+width/2;
 const front=spec.d/2-.09,top=spec.h-1.57,bottom=-.61;
 // Four webs around the guide support leave a clear bore through the casting.
 for(const s of [-1,1]){
   fixed.fold(-.306,0,s*(front+.182)/2,.099,.419,front-.182,casting);
   fixed.fold(-.271,0,s*(front+.182)/2,.052,.447,front-.182,liner);
   for(const z of [s*.24,s*(front-.043)]){
     for(const y of [-.168,.168])socket(fixed,-.242,y,z,.021)
   }
 }
 for(const [lo,hi] of [[bottom,-.191],[.191,top]]){
   fixed.fold(-.304,(lo+hi)/2,0,.103,hi-lo,2*front,casting);
   fixed.fold(-.272,(lo+hi)/2,0,.053,hi-lo,2*front-.012,liner);
   for(const z of [-.39,-.26,.26,.39])socket(fixed,-.243,(lo+hi)/2,z,.018)
 }
 fixed.fold(-.326,-.495,0,.168,.213,front*1.92,iron);
 fixed.fold(-.283,-.005,front,.073,top-bottom,.057,iron);
 // Carry the Z1 ways on the bed casting. The screw clears the channel
 // between the raised rail seats. The near lip supports the fixed scale.
 fixed.fold(-.705,-.392,0,.693,.185,.391,iron);
 for(const side of [-1,1]){
   fixed.fold(-.705,-.289,side*.121,.698,.046,.089,casting);
   fixed.fold(-.705,-.269,side*.121,.695,.008,.062,liner);
   fixed.fold(-.705,-.28,side*.181,.678,.07,.031,iron)
 }
 fixed.fold(-.705,-.341,.197,.664,.078,.023,casting);
 for(let i=0;i<5;i++){
   const x=-.986+i*.14;
   socket(fixed,x,-.345,.21,.014,'z');
   fixed.fold(x,-.421,.199,.023,.092,.022,iron)
 }
 // The inner guard is concealed with the moving service skin.
 shield.fold(mid,(bottom+top)/2,front-.009,width,top-bottom,.057,casting);
 shield.fold(mid,(bottom+top)/2,front+.023,width-.043,top-bottom-.045,.016,liner);
 shield.fold(mid,top-.025,0,width,.05,2*front,casting);
 for(const x of [left+.063,-.32]){
   for(const y of [bottom+.079,-.144,.147,top-.08])socket(shield,x,y,front+.033,.021,'z')
 }
 // The fixed outer tube ends in a wiper. The sliding section extends into
 // it throughout Z1 motion, avoiding an open gap between feeder and spindle.
 fixed.tube(-1.242,0,0,.163,.357,liner,'x');
 for(const x of [-1.402,left-.019,-1.082]){
   fixed.tube(x,0,0,.194,.036,iron,'x');
   fixed.tube(x+.014,0,0,.197,.006,alloy,'x')
 }
 fixed.tube(-1.061,0,0,.155,.015,dark,'x');
 nose.tube(-1.219,0,0,.119,.353,alloy,'x');
 nose.tube(-1.054,0,0,.159,.026,iron,'x');
 nose.tube(-1.033,0,0,.178,.027,liner,'x');
 const cover=shield.done(),tube=nose.done(),bulkhead=fixed.done();
 cover.name='Headstock service cover';tube.name='Z1 telescoping feed tube';bulkhead.name='Guide bushing casting';
 centerline.add(cover,tube,bulkhead);
 return {cover,tube,update(head){tube.position.x=head}}
}
