import * as T from 'three';
import {work} from './ops.mjs';
import {padZ,sumLots} from './shipping.mjs';
import {Parts,worker,crate} from './models.js';
import {rackX,rackZ,roundStock,sawBay,sawHead,sawing} from './drive.mjs';
import {staffed,driveOK,onShift,perBar,batch,hasOperator,sourceOf} from './materials.mjs';
import {ft,mx,center,tag,out,catalog} from './shop.mjs';
import {metals} from './ops.mjs';
import {home,doorZ} from './handling.mjs';
const steel=0x74899a,dark=0x203448,nav=0x334e69,silver=0xc1ced6,blue=0x2766db,
 mint=0x12a48e,white=0xf7f9f8,amber=0xffab29,wood=0xb77b43,card=0xd99c5c;
const pi=Math.PI,clamp=f=>Math.min(1,Math.max(f,0));
export const packX=out+2.38,packZ=p=>-p.depth*ft/2+3.048;
const condense=o=>{o.traverse(t=>t.castShadow=false);return o};
function slats(b,x,z,y){
 for(const dx of [-.432,0,.432])b.box(x+dx,y+.065,z,.116,.122,1.087,wood);
 for(let k=-3;k<=3;k++)b.box(x,y+.147,z+k*.159,1.139,.059,.142,card)
}
function blanks(b,x,y,z,metal){
 b.box(x,y+.07,z,.944,.114,.84,wood);
 for(const side of [-1,1]){
  b.box(x+side*.462,y+.223,z,.052,.338,.875,card);
  b.box(x,y+.225,z+side*.419,.911,.342,.044,card)
 }
 for(let i=0;i<4;i++)for(let j=-1;j<=1;j++)b.soft(x+.214*(i-1.5),y+.25,z+.251*j,.184,.305,.221,metal)
}
function staffedSign(b,x,y,z,title,c){
 b.box(x,y,z,1.727,.321,.073,dark);
 b.sign(title,x,y,z+.042,1.684,.294,'white',c);
 b.sign(title,x,y,z-.042,1.684,.294,'white',c,pi)
}
function shelfDisplay(p,m,i,moving){
 const canvas=document.createElement('canvas');canvas.width=640;canvas.height=132;
 const ctx=canvas.getContext('2d'),tex=new T.CanvasTexture(canvas);
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 const face=new T.Mesh(new T.PlaneGeometry(2.47,.51),new T.MeshBasicMaterial({map:tex}));
 face.userData.own=true;face.position.set(rackX(p)-.355,i===sawBay(p)?2.84:2.49,rackZ(p,i));
 face.rotation.set(-.39,Math.PI/2,0,'YXZ');
 let last;
 moving(face,()=>{
   const a=m.stock,qty=roundStock(m)?a.round+' BARS':a.method==='saw'?a.square+' LONG / '+a.cut+' CUT':a.bought+' BLANKS';
   if(qty===last)return;last=qty;
   ctx.fillStyle='#132636';ctx.fillRect(0,0,640,132);
   ctx.fillStyle=metals[m.material].color;ctx.fillRect(0,0,12,132);
   ctx.fillStyle='#f0f6fb';ctx.font='bold 43px Segoe UI, sans-serif';
   ctx.fillText('R'+(i+1)+'   '+work(p.shop,m)+'   '+tag(m),33,53,585);
   ctx.fillStyle='#6fe0d4';ctx.font='bold 39px Segoe UI, sans-serif';
   ctx.fillText(metals[m.material].short+'   /   '+qty,33,108,585);
   tex.needsUpdate=true
 })
}
function rack(p,m,i,b,x,z,moving,wall,flag){
 const bar=roundStock(m),raw=sawing(p,m),a=m.stock;
 const metal=metals[m.material];
 b.at(x,z);b.shadow(0,0,2.35,bar||raw?5.248:2.873);
 if(bar||raw){
  for(const k of [-1,1]){
   b.box(-.506,1.213,k*1.742,.116,2.426,.138,nav);
   b.box(0,.106,k*1.742,1.281,.144,.19,dark);
   b.box(-.5,.714,k*1.742,.127,1.355,.149,steel)
  }
  b.box(-.516,2.235,0,.08,.168,3.674,nav);
  for(let h=0;h<3;h++){
   const y=.384+.646*h;
   for(const dz of [-1.614,-.824,.824,1.614])b.box(0,y,dz,1.017,.123,.118,amber);
   for(let j=0;j<4;j++){
    const item=new Parts();
    if(bar)item.tube(0,0,0,.128,3.658,j===0?silver:metal.metal,'z');
    else item.soft(0,0,0,.171,.179,3.658,metal.metal);
    const part=item.done();part.position.set(x+.288-.197*j,y+.167,z);
    moving(part,o=>o.visible=a[bar?'round':'square']>h*4+j)
   }
  }
  staffedSign(b,0,2.203,1.893,tag(m)+(bar?'  •  BAR':'  •  SQUARE'),'#253c50');
  b.sign(metal.short,.031,1.84,1.891,1.11,.26,'white',metal.color);
  wall(x,z,1.11,3.848,2.349,'rack:'+m.id)
 }else{
  slats(b,0,0,0);
  for(let k=0;k<4;k++){
    const item=new Parts();blanks(item,0,0,0,metal.metal);
    const part=item.done();part.position.set(x,.208+k*.467,z);
    moving(part,o=>o.visible=a.bought>k*batch)
  }
  for(const side of [-1,1])b.box(-.556,.991,side*.53,.077,1.98,.075,steel);
  b.box(-.55,2.01,0,.116,.206,1.171,nav);
  staffedSign(b,0,1.876,.62,tag(m)+(a.method==='machined'?'  •  MACHINED':'  •  BLANKS'),'#91562c');
  b.sign(metal.short,.034,1.566,.626,1.032,.25,'white',metal.color);
  wall(x,z,1.32,1.35,2.1,'rack:'+m.id)
 }
}
function bandsaw(p,i,b,scene,moving,wall,flag){
 const x=rackX(p)+.46,z=rackZ(p,i),s=p.shop,l=s.line,head=sawHead(i);
 const job=()=>p.bays.find(m=>m.id===l.sawId),busy=()=>!!l.sawId&&staffed(s,'attendant');
 b.at(x,z);b.shadow(0,-.383,2.921,5.71);
 // One magazine alongside the roller infeed, with a short take-off table.
 for(const dz of [-2.18,-.45,1.53]){
  b.box(-.646,.152,dz,1.345,.246,.203,dark);
  b.box(-1.038,.63,dz,.12,1.109,.111,nav);
  b.box(-.783,.745,dz,.641,.138,.142,amber)
 }
 for(let j=0;j<3;j++){
   const bundle=new Parts();bundle.soft(0,0,0,.233,.217,3.658,j===2?steel:silver);
   const obj=bundle.done();obj.position.set(x-.746,.931+.235*j,z-.369);
   moving(obj,o=>o.visible=p.bays.some(m=>sawing(p,m)&&m.stock.square>j))
 }
 for(const a of [-1,1]){
   b.box(.356*a,.657,-.983,.084,.178,3.503,nav);
   for(const dz of [-2.422,-1,.2,1.658])b.box(.355*a,.325,dz,.114,.65,.125,steel);
 }
 for(let k=0;k<19;k++)b.tube(0,.759,-2.581+.18*k,.123,.662,steel,'x');
 b.at(x,z+head-.442);
 b.soft(0,.388,.32,1.276,.744,1.008,blue);
 b.box(0,.361,.841,.967,.399,.032,dark);
 b.sign('CNC BANDSAW',0,.368,.861,.935,.214,'white','#112a46');
 b.box(-.532,1.278,.392,.152,1.249,.208,dark);
 for(const side of [-1,1]){
  b.soft(.219*side,.913,.192,.112,.284,.34,nav);
  b.tube(.368*side,.924,.192,.106,.211,silver,'x')
 }
 b.box(.623,1.082,-.122,.091,1.119,.09,dark);
 b.soft(.659,1.551,-.121,.167,.491,.453,nav);
 b.glow(.748,1.591,-.091,.018,.258,.273,0x77e5ee);
 b.box(.621,1.938,-.12,.068,.341,.068,dark);
 b.tube(.62,2.11,-.12,.128,.201,mint);
 b.at(x,z);
 b.box(0,.694,1.382,1.112,.138,1.151,steel);
 b.box(-.01,.498,1.947,1.125,.29,.071,blue);
 b.sign('CUT BLANKS',0,.5,1.985,1.02,.256,'white','#125585');
 staffedSign(b,0,2.194,head-.059,'CNC BANDSAW','#1756b7');
 const saw=new Parts();
 saw.soft(0,.171,0,1.432,.433,.436,white);
 saw.soft(0,.183,.215,1.241,.241,.074,blue);
 saw.box(0,-.121,0,1.121,.042,.021,silver);
 for(const side of [-1,1]){
  saw.soft(side*.542,-.007,0,.321,.451,.393,blue);
  saw.tube(side*.536,.139,.247,.279,.036,dark,'z');
  saw.tube(side*.536,.139,.268,.138,.034,silver,'z')
 }
 const feed=new Parts();feed.soft(0,0,0,.221,.204,1,silver);
 const billet=new Parts();billet.soft(0,0,0,.216,.221,.266,silver);
 const cut=new Parts();
 cut.box(0,.074,0,.939,.071,.865,wood);
 for(const side of [-1,1]){
   cut.box(0,.19,side*.421,.934,.263,.023,card);
   cut.box(.46*side,.19,0,.041,.263,.839,card)
 }
 const collected=()=>p.bays.some(m=>sawing(p,m)&&m.stock.cut>0);
 for(let k=0;k<batch;k++){
   const unit=new Parts();
   unit.soft(0,0,0,.187,.245,.24,k%2?silver:0x9cabb7);
   moving(unit.done(),o=>{
     o.visible=collected()||Math.floor(l.cutTime/l.cutSec)>k;
     o.position.set(x+(k%4-1.5)*.216,1.023,z+1.38+(Math.floor(k/4)-1)*.263)
   })
 }
 const phase=()=>l.cutTime/l.cutSec%1;
 moving(saw.done(),o=>{const u=phase();o.position.set(x,1.524-(l.sawId?Math.sin(u*pi)**4*.592:0),z+head)});
 moving(feed.done(),o=>{
   const d=3.658*(1-Math.floor(l.cutTime/l.cutSec)/batch);
   o.visible=!!job();o.scale.z=d;o.position.set(x,.93,z+head-d/2+.27*clamp(phase()*3))
 });
 moving(billet.done(),o=>{const u=clamp((phase()-.53)*2.17);o.visible=!!job()&&u>0;o.position.set(x,1.04+.22*Math.sin(pi*u),z+head+.13+u*(1.232-head))});
 moving(condense(cut.done()),o=>{o.visible=collected()||!!l.sawId;o.position.set(x,.793,z+1.38)});
 moving(worker(),(o,t)=>{o.visible=staffed(s,'attendant');o.rotation.y=-pi/2+(busy()?.178*Math.cos(t*1.3):0);o.position.set(x+1.371,0,z-.426)});
 wall(x-.212,z-.369,1.849,4.665,2.186,'stock');
 flag(x+.46,2.75,z,'Saw operator','stock',()=>!staffed(s,'attendant')&&p.bays.some(m=>sawing(p,m)&&m.done<m.target))
}
function packaging(p,b,scene,moving,wall,flag){
 const s=p.shop,l=s.line,x=packX,z=packZ(p),ready=()=>staffed(s,'packer');
 b.at(x,z);
 for(const side of [-1,1]){
  b.box(.683*side,1.383,-.505,.092,2.758,.088,dark);
  b.box(.683*side,1.383,.481,.092,2.758,.088,dark);
  b.box(.683*side,2.741,0,.111,.11,1.023,dark)
 }
 b.soft(0,2.738,0,1.581,.217,.985,mint);
 b.glow(0,2.613,0,1.26,.047,.746,white);staffedSign(b,0,2.73,.539,'PACK & SHIP','#007565');
 b.box(0,.771,.483,1.473,.195,.408,steel);
 b.box(1.508,.446,1.006,1.301,.881,1.041,nav);
 b.box(1.514,.91,1.006,1.405,.117,1.094,silver);
 b.sign('CARTONS',1.514,.558,1.54,1.116,.299,'white','#26394e');
 b.soft(-.911,1.188,.513,.396,.512,.157,nav);b.glow(-.91,1.197,.601,.303,.335,.012,0x6fe7d6);
 b.box(-.925,.722,.528,.092,.669,.087,nav);
 for(let j=0;j<7;j++){
   const cardboard=new Parts();
   cardboard.box(0,0,0,1.109,.073,.732,j%2?wood:card);
   const obj=cardboard.done();obj.position.set(x+1.515,1.01+.082*j,z+1.009);
   moving(obj,o=>{o.visible=l.cartons>j*8})
 }
 let last=l.packed,cycle=5,cell=0;
 const carton=new Parts();crate(carton,0,0,0,.694);
 carton.box(.154,.568,.033,.193,.017,.245,white);
 for(let k=0;k<7;k++)carton.box(.111+k*.015,.579,.032,.008,.014,.143,nav);
 const fold=new Parts();
 fold.box(0,0,0,.691,.053,.614,card);
 for(const a of [-1,1]){
  fold.box(a*.327,.21,0,.039,.423,.61,card);fold.box(0,.21,a*.307,.672,.423,.044,card)
 }
 const waiting=new Parts();waiting.box(0,.076,0,.625,.129,.668,mint);waiting.tube(0,.183,0,.383,.158,silver);waiting.tube(0,.303,0,.2,.12,silver);
 const item=waiting.done();
 moving(item,o=>{o.visible=sumLots(s.shipping,'ready')>0||cycle<1.4;o.position.set(x-.82*(cycle<1.4?1-clamp(cycle/.94):1),.913,z)});
 const open=fold.done();
 const arm=new Parts();arm.box(0,0,0,.107,.099,.564,dark);
 arm.box(0,0,-.261,.134,.117,.134,card);
 const hand=arm.done();
 moving(worker(),(o,t)=>{
   if(l.packed>last&&cycle>4.76&&ready()){last=l.packed;cycle=0;cell=s.shipping.lastCell}
   if(cycle<5.2&&(ready()||cycle>=1.75))cycle+=scene.delta;
   const reach=clamp(1-cycle/1.44);
   o.visible=ready();o.position.set(x+.448*reach,0,z+1.084);
   o.rotation.y=-1.385*reach+.119*Math.cos(t*1.1)
 });
 moving(hand,o=>{o.visible=ready()&&cycle<1.78;o.rotation.y=-clamp(1-cycle/1.47);o.position.set(x+.177+.663*clamp(1-cycle/1.44),1.096,z+.562+.423*clamp(1-cycle/1.44))});
 moving(open,o=>{const u=clamp(cycle/1.61);o.visible=scene.layers.flow&&cycle<1.76;o.scale.set(1,Math.max(.12,u),1);o.position.set(x+(1-u)*1.512,1.577-.633*u+.132*Math.sin(u*pi),z+(1-u)*1.007)});
 moving(carton.done(),o=>{
   const east=p.width*ft/2+1.086,span=east-x,bend=3.686+padZ(cell),travel=(cycle-1.75)/3*(span+bend+1.752);
   o.visible=scene.layers.flow&&travel>=0&&cycle<4.75;
   o.position.set(x+Math.min(span,travel)+Math.max(0,travel-span-bend),.923,z+Math.max(0,Math.min(bend,travel-span)))
 });
 for(let j=0;j<3;j++){
   const bin=new Parts();bin.box(0,0,0,.64,.267,.592,mint);bin.box(0,.14,0,.574,.047,.54,dark);
   for(const a of [-1,1])bin.tube(.136*a,.197,0,.211,.116,silver);
   moving(bin.done(),o=>{o.visible=sumLots(s.shipping,'ready')>1+6*j;o.position.set(x-1.46-j*.721,1.047,z)})
 }
 wall(x+1.506,z+1.02,1.382,1.061,1.559,'pack');wall(x,z+.06,1.474,1.32,2.864,'pack');wall(x,z+1.09,.633,.59,1.791,'pack');
 flag(x,3.32,z+.506,'Packer','pack',()=>!ready()&&(l.queue||p.bays.some(m=>!m.outside&&m.done<m.target)))
}
export function stations(p,scene,add,moving,wall,flag){
 const b=new Parts(),s=p.shop,j=sawBay(p);
 if(j>=0)bandsaw(p,j,b,scene,moving,wall,flag);
 p.bays.forEach((m,i)=>{
   const z=center(p,i),bar=roundStock(m);
   shelfDisplay(p,m,i,moving);
   if(i!==j)rack(p,m,i,b,rackX(p),rackZ(p,i),moving,wall,flag);
   if(bar){
     const crate=new Parts();
     crate.box(0,.1,0,3.846,.126,.84,wood);
     for(const j of [-1,1]){
       crate.box(0,.22,j*.405,3.846,.214,.062,card);
       crate.box(j*1.898,.224,0,.06,.214,.859,card)
     }
     moving(crate.done(),o=>{o.visible=m.stock.staged>0;o.position.set(-4.64,0,z+1.24)});
     for(let k=0;k<12;k++){
       const item=new Parts();item.tube(0,0,0,.104,3.658,metals[m.material].metal,'x');
       moving(item.done(),o=>{o.visible=k<m.stock.staged;o.position.set(-4.64,.221+Math.floor(k/6)*.106,z+1.24+(k%6-2.5)*.119)})
     }
     for(let n=0;n<10;n++){
      const bars=new Parts();bars.tube(0,0,0,.058,3.658,n?metals[m.material].metal:silver,'x');
      moving(bars.done(),o=>{const a=m.stock.local,full=perBar(m);
        o.visible=a>n*full;
        o.scale.y=1;o.scale.x=n===0&&a?((a-1)%full+1)/full:1;
        o.position.set(-2.811-1.829*o.scale.x,1.305,z-.121+n*.062)})
     }
   }else{
     for(let k=0;k<3;k++){
       const spare=new Parts();blanks(spare,0,0,0,metals[m.material].metal);
       moving(spare.done(),o=>{o.visible=m.stock.staged>k*batch;o.position.set(-5.065,.02+.464*k,z+1.97)})
     }
     const pallet=new Parts();pallet.box(0,.079,0,.944,.135,.867,wood);
     for(const side of [-1,1]){
       pallet.box(side*.46,.197,0,.056,.282,.882,card);
       pallet.box(0,.197,side*.413,.901,.282,.057,card)
     }
     moving(pallet.done(),o=>{o.visible=m.stock.local>0;o.position.set(-5.065,.998,z)});
     for(let k=0;k<batch;k++){
       const block=new Parts();block.soft(0,0,0,.183,.284,.222,metals[m.material].metal);
       moving(block.done(),o=>{o.visible=m.stock.local>k;o.position.set(-5.065+.214*(k%4-1.5),1.282,z+.251*(Math.floor(k/4)-1))})
     }
   }
   const h=catalog[m.kind].h;
   flag(mx,h+.674,z,tag(m)+' operator','crew',()=>!hasOperator(s,m)&&m.done<m.target);
   flag(mx,h+.674,z,tag(m)+' stock','rack:'+m.id,()=>hasOperator(s,m)&&!m.stock.ordered&&!m.stock.staged&&!m.stock.local&&m.done<m.target&&s.line.haul?.id!==m.id&&!m.stock[sourceOf(p,m)]&&(!sawing(p,m)||!m.stock.square&&s.line.sawId!==m.id))
 });
 flag(home,2.578,doorZ(p),'Driver','crew',()=>!driveOK(s)&&p.bays.length);
 packaging(p,b,scene,moving,wall,flag);add(b.done())
}
