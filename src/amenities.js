import {Parts,worker} from './models.js';
import {capacity} from './ops.mjs';
import {pitch,ft} from './shop.mjs';
const ink=0x203455,white=0xf0f6fb,pipe=0x78899b,water=0x0a9ed5,green=0x11816b,yellow=0xf7b335;
function tap(b,x,y,z,c){
 b.tube(x,y,z,.042,.338,pipe);b.tube(x,y+.162,z+.079,.036,.191,pipe,'z');
 b.tube(x,y+.133,z+.166,.039,.08,pipe);b.box(x,y+.231,z,.106,.035,.052,c)
}
function rooms(b,p,wall){
 const D=p.depth*ft,W=p.width*ft,X=W/2-1.611,z0=-D/2+9.131,{wc}=capacity(p);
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
   wall(X,z-.927,2.856,.091,2.29,'crew');wall(X+1.357,z,.135,1.913);
   if(i===wc){b.box(0,.52,.95,2.782,1.02,.079,white);wall(X,z+.948,2.89,.105)}
   if(!i){
    b.soft(.549,.211,-.107,1.033,.293,1.048,white);
    b.soft(.549,.361,-.107,.856,.039,.844,p.shop.water?water:pipe);
    b.box(.549,.918,-.847,.077,1.378,.094,pipe);
    tap(b,.549,1.294,-.757,p.shop.water?water:0xef4646);
    b.box(-.476,.101,-.108,.452,.118,.254,pipe);
    b.beam([-.476,.117,-.108],[-.787,1.888,-.723],.042,.044,yellow);
    b.tube(.021,.303,.601,.435,.46,yellow);b.tube(.021,.538,.601,.366,.018,ink);
    wall(X+.51,z-.119,1.143,1.176,.597,'fluid')
   }else{
    b.soft(.643,.553,-.606,.659,.944,.368,white);
    b.tube(.642,.289,-.024,.426,.434,white);b.soft(.642,.558,-.106,.631,.172,.69,white);
    b.tube(.642,.65,-.077,.417,.034,0x87b3ca);
    b.soft(-.547,.627,-.623,.665,.94,.475,green);b.box(-.547,1.115,-.623,.688,.098,.523,white);
    b.tube(-.547,1.169,-.614,.346,.028,0x8ebcca);tap(b,-.547,1.225,-.823,water);
    b.box(-.547,1.738,-.873,.629,.583,.048,0x95bfc8);
    wall(X+.621,z-.395,.767,1.054,.969,'crew');wall(X-.547,z-.64,.673,.512,1.198,'crew')
   }
 }
}
export function services(p,wall){
 const b=new Parts(),s=p.shop,back=-p.depth*ft/2+pitch/2;
 rooms(b,p,wall);
 b.at(0,back);
 b.shadow(.444,-.214,3.04,2.57);
 // Oil and concentrate stores beside the metered proportioner.
 b.box(.606,.12,-.304,2.093,.226,1.456,0xb78544);
 for(let k=0;k<9;k++)b.box(-.352+k*.239,.244,-.304,.184,.05,1.466,0xe2ad69);
 const drum=(x,z,c,caption)=>{
   b.tube(x,.768,z,.607,1.01,c);
   for(const h of [.298,.519,1.032,1.251])b.tube(x,h,z,.624,.036,ink);
   b.tube(x+.127,1.284,z,.106,.034,pipe);b.sign(caption,x,.792,z+.312,.502,.166,'white','#182d41')
 };
 for(let i=0;i<Math.min(4,Math.ceil(s.fluids.oil/55));i++)drum(-.062+.666*(i%2),.039-.714*Math.floor(i/2),0xcf7f12,'OIL');
 for(let i=0;i<Math.min(2,Math.max(1,Math.ceil(s.fluids.concentrate/55)));i++)drum(1.285,.039-.714*i,green,'MIX');
 b.tube(1.412,1.413,.039,.1,.264,pipe);
 b.soft(1.412,1.561,.039,.37,.186,.212,ink);
 b.glow(1.413,1.561,.153,.19,.082,.017,s.water?0x29e7c7:0xff4d2c);
 b.tube(1.138,1.56,.039,.091,.209,water,'x');
 b.tube(2.962,1.116,-.438,.114,2.232,pipe);
 b.sign('WATER',2.964,1.778,-.369,.809,.235,'white','#18546d');
 b.tube(2.961,1.415,-.272,.104,.389,water,'z');
 for(let k=0;k<20;k++){
    const pt=i=>[1.57+1.39*i,1.562-.15*i-.85*Math.sin(Math.PI*i),.048-.15*i];
    b.beam(pt(k/20),pt((k+1)/20),.05,.05,water)
 }
 for(let k=0;k<54;k++){
    const pt=i=>[2.485+.414*Math.sin(i),.782+.414*Math.cos(i),-.162+i*.009];
    b.beam(pt(k*.34),pt((k+1)*.34),.052,.052,green)
 }
 b.soft(4.697,1.047,-.648,1.413,2.056,.861,pipe);
 b.box(4.697,1.022,-.2,1.189,1.872,.075,ink);
 for(let i=0;i<2;i++)for(let j=0;j<6;j++)b.box(4.406+.562*i,.489+.199*j,-.142,.351,.109,.048,white);
 b.sign('POWER',4.697,1.808,-.153,1.137,.241,ink,'#ffb621');
 wall(1.414,back-.412,4.273,1.675,2.21,'fluid');wall(4.697,back-.638,1.457,.863,2.065,'power');
 return b.done()
}
export function driver(fork){
 const b=new Parts();
 for(const z of [-.482,.482])for(const x of [-.481,.329])b.box(x,1.456,z,.056,1.433,.053,ink);
 b.soft(-.083,2.205,0,1.009,.094,1.094,yellow);
 b.soft(-.234,1.206,.062,.364,.593,.535,ink);
 b.soft(-.094,1.409,.06,.341,.533,.399,yellow);
 b.part('ball',-.082,1.812,.06,.335,.39,.311,0xc68b5c);
 b.tube(-.06,1.933,.06,.369,.149,yellow);b.tube(-.017,1.891,.06,.424,.044,yellow);
 for(const z of [-.139,.245]){
   b.beam([-.088,1.573,z],[.326,1.40,z],.103,.11,ink);
   b.box(.148,1.078,z,.416,.211,.191,ink)
 }
 const person=b.done();fork.add(person);return person
}
