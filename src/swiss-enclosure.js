import {Parts,socket} from './turning-metal.js';
import {machineSize} from './sizes.mjs';

const casting=0x414e59,liner=0x82919b,iron=0x273441,dark=0x101c26,alloy=0xbecbd1;
// Reserve the side panel and a gap behind the Z1 slide. Trim only the
// feeder end of the casting, ways and motor, keeping the spindle face fixed.
export function swissMount(m){
 const {w,d,h}=machineSize(m),left=-w/2;
 const trim=Math.max(0,left+.1035+1.0545);
 return {left,front:d/2-.09,top:h-1.57,trim}
}

// All coordinates are relative to the spindle axis. The guide and casting
// stay fixed while the coaxial inner liner travels with the spindle.
export function swissPartition(m,centerline){
 const fixed=new Parts(),shield=new Parts(),nose=new Parts();
 const {left,front,top,trim}=swissMount(m),bottom=-.61;
 // Four webs around the guide support leave a clear bore through the casting.
 for(const s of [-1,1]){
   fixed.fold(-.306,0,s*(front+.182)/2,.099,.419,front-.182,casting);
   fixed.fold(-.271,0,s*(front+.182)/2,.052,.447,front-.189,liner);
   for(const z of [s*Math.min(.24,front-.087),s*(front-.043)]){
     for(const y of [-.168,.168])socket(fixed,-.242,y,z,.021)
   }
 }
 for(const [lo,hi] of [[bottom,-.191],[.191,top]]){
   fixed.fold(-.304,(lo+hi)/2,0,.103,hi-lo,2*front,casting);
   fixed.fold(-.272,(lo+hi)/2,0,.053,hi-lo-.006,2*front-.012,liner);
   for(const z of [-.75,-.5,.5,.75])socket(fixed,-.243,(lo+hi)/2,z*front,.018)
 }
 fixed.fold(-.326,-.495,0,.168,.213,front*1.92,iron);
 fixed.fold(-.283,-.005,front,.073,top-bottom,.057,iron);
 // Carry the Z1 ways on the bed casting. The screw clears the channel
 // between the raised rail seats. The near lip supports the fixed scale.
 const bed=-.705+trim/2;
 fixed.fold(bed,-.392,0,.693-trim,.185,.391,iron);
 for(const side of [-1,1]){
   fixed.fold(bed,-.289,side*.121,.698-trim,.046,.089,casting);
   fixed.fold(bed,-.269,side*.121,.695-trim,.008,.062,liner);
   fixed.fold(bed,-.28,side*.181,.678-trim,.07,.031,iron)
 }
 fixed.fold(bed,-.341,.197,.664-trim,.078,.023,casting);
 for(let i=0;i<5;i++){
   const x=-.426-i*(.56-trim)/4;
   socket(fixed,x,-.345,.21,.014,'z');
   fixed.fold(x,-.421,.199,.023,.092,.022,iron)
 }
 // The inner guard is concealed with the moving service skin.
 const inside=left+.09,width=-.25-inside,mid=inside+width/2;
 shield.fold(mid,(bottom+top)/2,front-.009,width,top-bottom,.057,casting);
 shield.fold(mid,(bottom+top)/2,front+.023,width-.043,top-bottom-.045,.016,liner);
 shield.fold(mid,top-.025,0,width,.05,2*front,casting);
 for(const x of [inside+.063,-.32]){
   for(const y of [bottom+.079,-.144,.147,top-.08])socket(shield,x,y,front+.033,.021,'z')
 }
 // The fixed outer tube ends in a wiper. The sliding section extends into
 // it throughout Z1 motion, avoiding an open gap between feeder and spindle.
 // The 12 ft magazine always ends at X = -1.415 m.
 fixed.tube(-1.242+trim/2,0,0,.163,.357+trim,liner,'x');
 for(const x of [-1.402,left-.019,-1.082+trim]){
   fixed.tube(x,0,0,.194,.036,iron,'x');
   fixed.tube(x+.014,0,0,.197,.006,alloy,'x')
 }
 fixed.tube(-1.061+trim,0,0,.155,.015,dark,'x');
 nose.tube(-1.219+trim/2,0,0,.119,.353+trim,alloy,'x');
 nose.tube(-1.054+trim,0,0,.159,.026,iron,'x');
 nose.tube(-1.033+trim,0,0,.178,.027,liner,'x');
 const cover=shield.done(),tube=nose.done(),bulkhead=fixed.done();
 cover.name='Headstock service cover';tube.name='Z1 telescoping feed tube';bulkhead.name='Guide bushing casting';
 centerline.add(cover,tube,bulkhead);
 return {cover,tube,update(head){tube.position.x=head}}
}
