import {seated} from './people.js';
import {CylinderGeometry} from 'three';
import {Parts,textPlane} from './models.js';
import {pickBox} from './picking.js';
import {capacity} from './ops.mjs';
import {pitch,ft} from './shop.mjs';
import {amenityShift} from './pack-layout.mjs';
import {switchboard} from './utilities.js';
export {airX,airZ} from './utility-layout.mjs';
const ink=0x203455,white=0xf0f6fb,pipe=0x78899b,water=0x0a9ed5,green=0x11816b,yellow=0xf7b335;
function tap(b,x,y,z,c){
 b.tube(x,y,z,.042,.338,pipe);b.tube(x,y+.162,z+.079,.036,.191,pipe,'z');
 b.tube(x,y+.133,z+.166,.039,.08,pipe);b.box(x,y+.231,z,.106,.035,.052,c)
}
function rooms(b,p,wall,wc){
 const D=p.depth*ft,W=p.width*ft,X=W/2-1.611,z0=-D/2+9.131+amenityShift(p);
 for(let i=0;i<=wc;i++){
   const z=z0+i*1.945;
   b.at(X,z);b.box(0,.037,0,2.794,.068,1.93,0xc9dfe1);
   b.box(0,1.142,-.932,2.75,2.294,.077,0xe1e8f0);
   b.box(1.354,1.152,0,.107,2.294,1.907,white);
   b.box(0,2.219,-.932,2.813,.208,.096,i?green:ink);
   b.sign(i?'WC  '+i:'JANITOR',-.062,2.22,-.872,2.381,.235,'white',i?'#11816b':'#243750');
   b.box(-1.312,.972,-.597,.116,1.928,.652,0xc6d5db);
   b.box(-1.312,.972,.818,.117,1.928,.235,0xc6d5db);
   b.box(-1.312,1.995,0,.134,.19,1.958,i?green:ink);
   const id=i?'crew':'fluid',room=i?'Restroom '+i:'Janitor closet · Water supply';
   wall(X,z-.927,2.856,.091,2.29,id,room);
   wall(X+1.357,z,.135,1.913,2.29,id,room);
   pickBox(b.root,id,room,X,.037,z,2.794,.068,1.93);
   pickBox(b.root,id,room,X-1.312,1.995,z,.134,.19,1.958);
   if(i===wc){b.box(0,.52,.95,2.782,1.02,.079,white);wall(X,z+.948,2.89,.105,1.03,id,room)}
   if(!i){
    b.soft(.549,.211,-.107,1.033,.293,1.048,white);
    b.soft(.549,.361,-.107,.856,.039,.844,p.shop.water?water:pipe);
    b.box(.549,.918,-.847,.077,1.378,.094,pipe);
    tap(b,.549,1.294,-.757,p.shop.water?water:0xef4646);
    b.box(-.476,.101,-.108,.452,.118,.254,pipe);
    b.beam([-.476,.117,-.108],[-.787,1.888,-.723],.042,.044,yellow);
    b.tube(.021,.303,.601,.435,.46,yellow);b.tube(.021,.538,.601,.366,.018,ink);
    wall(X+.51,z-.119,1.143,1.176,.597,'fluid','Mop sink · Water supply')
   }else{
    b.soft(.643,.553,-.606,.659,.944,.368,white);
    b.tube(.642,.289,-.024,.426,.434,white);b.soft(.642,.558,-.106,.631,.172,.69,white);
    b.tube(.642,.65,-.077,.417,.034,0x87b3ca);
    b.soft(-.547,.627,-.623,.665,.94,.475,green);b.box(-.547,1.115,-.623,.688,.098,.523,white);
    b.tube(-.547,1.169,-.614,.346,.028,0x8ebcca);tap(b,-.547,1.225,-.823,water);
    b.box(-.547,1.738,-.873,.629,.583,.048,0x95bfc8);
    wall(X+.621,z-.395,.767,1.054,.969,id,room);wall(X-.547,z-.64,.673,.512,1.198,id,room)
   }
 }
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
 rooms(b,p,wall,wc);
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
 driver.position.set(-.165,1.066,.016);driver.rotation.y=-Math.PI/2;
 fork.add(driver);return driver
}
