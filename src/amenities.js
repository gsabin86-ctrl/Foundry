import {seated} from './people.js';
import {cab} from './lift-pose.mjs';
import {CylinderGeometry} from 'three';
import {Parts,textPlane} from './models.js';
import {pickBox} from './picking.js';
import {capacity} from './ops.mjs';
import {pitch,ft} from './shop.mjs';
import {facilityLayout} from './facility-layout.mjs';
import {departments,officeGlass,officeFurniture} from './office-furniture.js';
import {roomFloor} from './room-floor.js';
import {switchboard} from './utilities.js';
export {airX,airZ} from './utility-layout.mjs';
const ink=0x203455,white=0xf0f6fb,pipe=0x78899b,water=0x0a9ed5,green=0x11816b,yellow=0xf7b335;
function tap(b,x,y,z,c){
 b.tube(x,y,z,.042,.338,pipe);b.tube(x,y+.162,z+.079,.036,.191,pipe,'z');
 b.tube(x,y+.133,z+.166,.039,.08,pipe);b.box(x,y+.231,z,.106,.035,.052,c)
}
const frame=0x273e50,porcelain=0xf0f2ed,glaze=0xc8d9d9,chrome=0xa2b3bd;
const uses={
 janitor:['Janitor closet · Water supply','JANITOR',ink],
 men:["Men's restroom",'MEN',0x217a86],
 women:["Women's restroom",'WOMEN',0x217a86],
 shared:['Shared restroom','WC',0x217a86]
};

// Local origin at the northwest corner of each room. A single partition
// separates adjoining rooms. Only the office suite has a south cutaway.
function shell(b,wall,room,next,glazed){
 const {x,z,w,d,key,type}=room,west=x-w/2,north=z-d/2;
 const [name,title,accent]=key?departments[key]:uses[type];
 const id=key||(type==='janitor'?'fluid':'crew');
 const block=(cx,cz,width,depth,h,selectable=true)=>wall(west+cx,north+cz,width,depth,h,selectable?id:null,name);
 block.above=(cx,cz,w,d,h,base)=>wall.above?.(west+cx,north+cz,w,d,h,base);
 const height=2.45;
 b.at(west,north);
 b.box(.055,.018,d/2,.112,.026,d-.021,pipe);
 pickBox(b.root,id,name,x,.024,z,w,.036,d);
 if(glazed){
   officeGlass(b,w/2,.052,w-.246);
   b.box(w/2,2.301,.052,w-.178,.294,.093,white)
 }else{
   b.box(w/2,1.244,.052,w-.186,2.406,.095,glaze);
   b.box(w/2,2.251,.103,w-.181,.199,.032,accent);
   b.box(w/2,.142,.109,w-.263,.196,.03,frame)
 }
 block(w/2,.052,w-.17,.095,height);
 b.box(w-.053,1.244,d/2,.099,2.405,d-.006,white);
 b.box(w-.11,.116,d/2,.03,.148,d-.028,frame);
 b.box(w-.053,2.477,d/2,.118,.058,d-.004,frame);
 b.box(w/2,2.477,.052,w-.128,.056,.111,frame);
 block(w-.053,d/2,.099,d,height);
 const tail=next?Math.max(0,w-next.w):w;
 if(tail>0&&!key){
   // Close the exposed return even when the next WC is narrower.
   const edge=next?tail+.106:w-.054,mid=(.054+edge)/2,span=edge-.054;
   b.box(mid,1.244,d-.053,span,2.406,.095,glaze);
   b.box(mid,.122,d-.112,span,.152,.03,frame);
   b.box(mid,2.477,d-.053,span,.056,.111,frame);
   if(next)b.box(tail+.055,1.252,d,.115,2.422,.097,frame);
   block(mid,d-.053,span,.095,height)
 }else if(tail>.1){
   b.box(tail/2,.502,d-.053,tail-.036,.925,.094,glaze);
   b.box(tail/2,.988,d-.053,tail-.025,.051,.111,frame);
   block(tail/2,d-.053,tail,.094,1.014)
 }
 // Clear aisle-facing doorway with separate lintel hit box. Windows run
 // down the office frontage; washroom fronts are opaque for privacy.
 const entry=key?room.door[1]-north:type==='men'?2.13:d/2;
 const start=entry-.517,end=entry+.517;
 for(const [a,c] of [[.007,start],[end,d-.007]]){
   const span=c-a,mid=(a+c)/2;
   if(key&&a<.01)officeGlass(b,.055,mid,span,-Math.PI/2);
   else b.box(.055,1.107,mid,.098,2.133,span,glaze);
   b.box(.048,.122,mid,.12,.152,span-.02,frame);
   block(.055,mid,.098,span,2.17)
 }
 for(const at of [.043,start,end])b.box(.055,1.12,at,.123,2.168,.071,frame);
 b.box(.055,2.285,d/2,.126,.323,d-.008,frame);
 b.box(.055,2.477,d/2,.125,.059,d-.006,accent);
 b.sign(title,-.022,2.281,d/2,Math.min(1.94,d-.19),.272,'white','#273e50',-Math.PI/2);
 pickBox(b.root,id,name,west+.055,2.285,z,.126,.323,d);
 block.above(.055,d/2,.16,d,.39,2.12);
 return block
}

function janitor(b,waterOn,{w,d},block){
 const x=w-.79;
 b.soft(x,.211,.851,1.033,.293,1.048,white);
 b.soft(x,.361,.851,.856,.039,.844,waterOn?water:pipe);
 b.box(x,.918,.148,.077,1.378,.094,pipe);
 tap(b,x,1.294,.213,waterOn?water:0xef4646);
 b.box(.921,.101,.815,.452,.118,.254,pipe);
 b.beam([.921,.117,.815],[.61,1.888,.216],.042,.044,yellow);
 b.tube(1.354,.278,d-.29,.435,.46,yellow);b.tube(1.354,.517,d-.29,.366,.018,ink);
 block(x,.85,1.066,1.079,.54)
}

function toilet(b,x){
 b.soft(x,.631,.259,.461,.434,.234,porcelain);
 b.fold(x,.859,.259,.477,.039,.246,white);
 b.tube(x,.883,.259,.053,.013,chrome);
 b.part('cyl',x,.221,.542,.302,.352,.39,porcelain);
 b.part('cyl',x,.371,.575,.385,.123,.523,porcelain);
 b.part('cyl',x,.451,.575,.403,.05,.546,white);
 b.part('cyl',x,.48,.575,.263,.015,.369,0x89b5c5)
}

function vanity(b,x,z,n,dir,block){
 const width=n*.668;
 b.box(x,.452,z,width,.757,.452,0x40717a);
 b.box(x,.832,z,width+.053,.078,.521,porcelain);
 for(let i=0;i<n;i++){
   const at=x+(i-(n-1)/2)*.668;
   b.part('cyl',at,.875,z+dir*.045,.426,.023,.282,0x92b4bd);
   b.tube(at,.94,z-dir*.164,.036,.136,chrome);
   b.tube(at,1.001,z-dir*.093,.039,.177,chrome,'z');
   b.box(at,.638,z+dir*.232,.176,.029,.023,chrome);
   // The twin vanity backs onto the adjoining single-stall room.
   const back=z-dir*(dir>0?.253:.349);
   b.box(at,1.531,back,.621,.819,.041,frame);
   b.box(at,1.536,back+dir*.026,.576,.764,.018,0x90b5c2);
   b.box(at,1.992,back+dir*.024,.61,.045,.082,white)
 }
 block(x,z,width+.055,.52,.9)
}

function restroom(b,{type,w,d},block){
 if(type!=='men'){
   toilet(b,w-.664);block(w-.664,.474,.508,.773,.862);
   vanity(b,.694,.388,1,1,block);
   const divider=w-1.245;
   b.box(divider,.958,.615,.051,1.832,1.019,0x699297);
   b.tube(divider+.087,.675,.809,.125,.107,white,'x');
   b.box(w-.215,.871,.676,.044,.044,.648,chrome);
   for(const at of [.391,.961])b.box(w-.161,.871,at,.11,.04,.04,chrome);
   block(divider,.615,.051,1.019,1.88);
   b.box(1.259,1.298,.207,.222,.359,.171,white);
   b.box(1.259,1.198,.298,.16,.042,.021,frame);
   return
 }
 // Three individual stalls along the plumbing wall. Short doors and
 // gaps under the dividers preserve a readable overhead cutaway.
 const pitch=(w-.264)/3;
 for(let i=0;i<3;i++){
   const x=.132+(i+.5)*pitch;
   toilet(b,x);
   b.box(x,.898,1.509,pitch-.092,1.33,.035,0x507e82);
   b.box(x+pitch*.32,1.032,1.541,.066,.102,.046,chrome);
   if(i>0){
     b.box(x-pitch/2,.967,.801,.047,1.556,1.389,0x7e9d9e);
     b.box(x-pitch/2,.865,1.509,.071,1.634,.067,frame)
   }
 }
 block(w/2,.807,w-.24,1.475,1.65);
 const mid=(1.59+d)/2;
 for(const off of [-.396,.396]){
   const z=mid+off;
   b.soft(w-.225,.853,z,.229,.654,.347,porcelain);
   b.soft(w-.358,.611,z,.376,.167,.349,white);
   b.tube(w-.392,.705,z,.222,.024,0x97bec9);
   b.tube(w-.215,1.278,z,.037,.203,chrome);
   b.box(w-.215,1.366,z,.082,.069,.076,chrome)
 }
 b.box(w-.376,.989,mid,.537,1.221,.043,0x507e82);
 block(w-.357,mid,.534,1.443,1.598);
 vanity(b,.906,d-.377,2,-1,block)
}

function rooms(b,p,wall,wc,moving){
 const {janitor:closet,washrooms,offices}=facilityLayout(p);
 const wet=[{...closet,type:'janitor'},...washrooms.slice(0,wc)];
 roomFloor(b.root,[...wet,...offices]);
 wet.forEach((room,i)=>{
   const block=shell(b,wall,room,wet[i+1]);
   if(i===0)janitor(b,p.shop.water,room,block);
   else restroom(b,room,block)
 });
 offices.forEach((room,i)=>{
   const block=shell(b,wall,room,offices[i+1],i>0);
   officeFurniture(b,p,room,i,offices.length,block,moving)
 })
}
// Both pallet faces line up with the receiving doorway. Offsets are from
// its centreline, in metres. The mixer and hose reel stay behind the loads.
// Slide the utilities toward Power to reserve a contiguous wall for
// the receiving crib. Preserve both straight approaches from the dock.
export const drums={x:-1.75,length:1.18,width:1.224,rail:.542,railWidth:.092,deck:.157,
  bays:[{key:'oil',offset:-.681,count:4},{key:'concentrate',offset:.681,count:2}]};

function drumBay(b,s,back,wall,moving){
 const {x,length,width,rail,railWidth,deck,bays}=drums;
 for(const {key,offset,count} of bays){
   const mix=key==='concentrate',c=mix?green:0xcf7f12,z=back+offset;
   b.at(x,z);b.shadow(0,0,1.98,1.998);
   // Stringers run in the direction of entry, leaving open slots for
   // the two tines at travel height. Neither pallet blocks the other.
   for(const dz of [-rail,0,rail]){
     b.box(0,deck/2,dz,length,deck,railWidth,0xaf763c);
     b.box(-length/2,.082,dz+.001,.006,.062,.085,yellow)
   }
   for(let k=-3;k<=3;k++)b.box(k*.169,deck+.022,0,.158,.044,width,0xe2ad69);
   for(let i=0;i<count;i++){
     const d=new Parts(),label=mix?'MIX':'OIL';
     d.tube(0,.65,0,.56,.9,c);
     for(const y of [.219,.464,.83,1.086])d.tube(0,y,0,.579,.031,ink);
     d.tube(0,1.102,0,.53,.009,c);
     d.tube(.114,1.122,0,.085,.038,pipe);d.tube(-.171,1.115,0,.049,.02,ink);
     for(const angle of [-Math.PI/2,0]){
       const decal=textPlane(label,.389,.11,'white','#182d41',73);
       decal.geometry.dispose();
       decal.geometry=new CylinderGeometry(.282,.282,.11,16,1,true,-.673,1.346);
       decal.position.y=.648;decal.rotation.y=angle;d.root.add(decal)
     }
     const drum=d.done();
     // Dispense from the drum closest to the mixer. Additional reserves
     // beyond the displayed pallet capacity stay in inventory.
     const rear=mix?i===0:i>=2;
     drum.position.set(x+(rear?.291:-.291),0,z+(mix?0:i%2?-.304:.304));
     moving(drum,o=>o.visible=s.fluids[key]>i*55)
   }
   wall(x,z,length,width,1.152,'fluid',mix?'Coolant concentrate':'Cutting oil')
 }
 const post=x+1.134,mixZ=back+bays[1].offset;
 b.at(post,back);
 b.box(0,1.013,0,.15,2.026,1.979,ink);
 b.box(-.086,1.445,0,.047,1.078,1.924,pipe);
 b.sign('COOLANT',-.114,1.816,0,1.808,.286,'white','#193753',-Math.PI/2);
 b.tube(-.129,.77,-.192,.755,.141,ink,'x');
 for(let k=0;k<54;k++){
   const point=t=>[-.22-t*.009,.77+.298*Math.cos(t),-.192+.298*Math.sin(t)];
   b.beam(point(k*.34),point((k+1)*.34),.047,.047,green)
 }
 // Mount the proportioner on a concentrate drum and disconnect the
 // short water line when the pallet is empty.
 const pump=new Parts();
 pump.tube(0,1.219,0,.088,.178,pipe);
 pump.soft(0,1.354,0,.173,.158,.269,ink);
 pump.glow(-.091,1.355,0,.013,.068,.176,s.water?0x29e7c7:0xff4d2c);
 pump.tube(.12,1.354,0,.072,.093,water,'x');
 pump.tube(.159,1.354,0,.079,.036,0xd7a451,'x');
 pump.tube(.627,1.354,0,.081,.046,0xd7a451,'x');
 for(let k=0;k<14;k++){
   const point=t=>[.163+.466*t,1.354+.084*Math.sin(Math.PI*t),0];
   pump.beam(point(k/14),point((k+1)/14),.041,.041,water)
 }
 const mixer=pump.done();mixer.position.set(x+.405,0,mixZ);
 pickBox(mixer,'fluid','Coolant mixer',.292,1.305,0,.76,.32,.269);
 moving(mixer,o=>o.visible=s.fluids.concentrate>0);
 wall(post-.158,back,.502,1.99,2.034,'fluid','Coolant station')
}
export function services(p,wall,moving){
 const b=new Parts(),s=p.shop,back=-p.depth*ft/2+pitch/2;
 const {wc,power}=capacity(p);
 rooms(b,p,wall,wc,moving);
 drumBay(b,s,back,wall,moving);
 switchboard(b,p,power,wall);
 return b.done()
}
export function driver(fork){
 const b=new Parts();
 for(const z of [-.482,.482])for(const x of [-.481,.329])b.box(x,1.456,z,.056,1.433,.053,ink);
 b.soft(-.083,2.205,0,1.009,.094,1.094,yellow);
 fork.add(b.done());
 const driver=seated(3);
 driver.position.set(cab.x,cab.y,cab.z);driver.rotation.y=-Math.PI/2;
 fork.add(driver);return driver
}
