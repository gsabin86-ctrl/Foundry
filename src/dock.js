import {Parts,release} from './models.js';
import {doorZ} from './handling.mjs';
import {out} from './shop.mjs';
import {lotName,cellName,padZ,sumLots} from './shipping.mjs';

const white=0xf7fafb,slate=0x243a51,steel=0x586f84,mint=0x008a78,orange=0xf5b832;
const colors=['#2776da','#d88223','#009481','#8159c6','#d45568','#248497'];
function pallet(){
 const b=new Parts(),boxes=[];
 for(const z of [-.525,0,.525])b.box(0,.077,z,1.28,.153,.106,0xab7440);
 for(let j=0;j<7;j++)b.box(-.552+j*.184,.174,0,.154,.069,1.22,0xe1ac70);
 const root=b.done();
 for(let j=0;j<12;j++){
   const x=(j%3-1)*.408,z=(Math.floor(j/3)%2-.5)*.588,y=.213+.478*Math.floor(j/6);
   const box=new Parts();
   box.soft(x,y+.23,z,.396,.46,.567,j%2?0xd19a5a:0xdaaa6c);
   box.box(x,y+.46,z,.068,.008,.565,0xf2c987);
   box.box(x,y+.46,z-.114,.188,.015,.164,white);
   for(let i=0;i<6;i++)box.box(x-.066+i*.025,y+.47,z-.122,.011,.01,.103,slate);
   for(const sign of [-1,1]){
    box.box(x,y+.38,z+sign*.284,.068,.159,.008,0xf2c987);
    box.box(x+sign*.198,y+.23,z,.012,.149,.212,white)
   }
   const o=box.done();boxes.push(o);root.add(o)
 }
 let label,key;
 return {root,update(a){
  root.visible=!!a;
  if(!a)return;
  boxes.forEach((box,i)=>box.visible=i<a.count);
  const code=lotName(a);
  if(code!==key){
    if(label)release(label);
    const b=new Parts(),color=colors[a.id%colors.length];
    b.sign(code,.659,.374,0,1.13,.25,'#ffffff',color,Math.PI/2);
    b.sign(code,0,.386,.632,1.162,.253,'#ffffff',color);
    b.sign(code,0,.01,0,1.21,.362,'#ffffff',color,0,true);
    label=b.done();root.add(label);key=code
  }
  label.children.at(-1).position.y=a.count>6?1.18:.699
 }}
}
export function makeDock(p,add,wall){
 const b=new Parts(),e=p.width*.1524,d=doorZ(p),w=e*2,c=p.shop.shipping;
 b.at(e,d);
 // Paved cross aisle around the back wall, then the shipping apron.
 b.box(-w/2-2.372,-.252,-10.48,w+17.99,.479,4.35,0x8598a6);
 b.box(-w/2-5.5,-.257,-7.5,w+11,.47,1.7,0x8598a6);
 for(const a of [-1,1])b.box(-w/2-2.36,.006,-10+a*1.81,w+17.59,.023,.072,white);
 for(let i=0;i<w+5;i+=2.08)b.box(-w-1+i,.008,-10,.944,.018,.083,white);
 b.sign('FORKLIFT   /   CROSS AISLE',-e,.029,-10,8.64,.612,'#e8f0f5','#465e74',0,true);
 b.box(6.784,-.256,1,13.568,.477,31.812,0x92a4af);
 b.box(6.784,-.369,1,13.57,.16,31.82,0x445e79);
 b.box(11.4,.001,1,3.79,.027,31.8,0x536a7b);
 for(const x of [9.63,13.17]){
  b.box(x,.03,1,.082,.024,31.65,white);
  for(let i=0;i<27;i++)b.box(x+(x<11?.215:-.215),.029,-14.27+i*1.151,.339,.021,.112,orange,0,.346)
 }
 b.sign('CUSTOMER PICKUP',11.4,.035,0,10.36,1.05,'#effaff','#245a70',Math.PI/2,true);
 for(let j=0;j<14;j++)b.box(6.8,.016,-8.42+1.836*j,.083,.024,.929,white);
 for(const x of [5.04,8.57])b.box(x,.009,2,.089,.026,23.97,0xf8ca51);
 b.box(2.483,.003,3.244,4.935,.029,12.114,0x405e71);
 b.sign('LOT STAGING',2.531,.034,10.047,4.649,.769,'#ffffff','#007f74',0,true);
 b.sign('6 CELLS  /  12 PER PALLET',2.531,.032,10.792,4.653,.515,'#ffffff','#405e71',0,true);
 const roller=(x,z,w,l)=>{
   b.box(x,.766,z,w,.185,l,slate);
   const vert=l>w;
   for(let k=.074;k<Math.max(w,l);k+=.157){
    if(vert)b.tube(x,.877,z-l/2+k,.121,w-.083,0xbfcbd4,'x');
    else b.tube(x-w/2+k,.877,z,.121,l-.083,0xbfcbd4,'z')
   }
 };
 roller(.552,-3.686,1.105,.941);roller(1.082,2.202,.902,12.637);
 for(let j=0;j<=8;j++)b.box(1.08,.363,-3.648+j*1.452,.623,.72,.108,steel);
 wall(e+1.08,d+2.202,.902,12.637,1.2,'shipping');
 const pads=c.slots.map((a,i)=>{
   const z=padZ(i),x=2.86;
   b.box(x,.023,z,2.172,.025,1.84,0x557c88);
   for(const side of [-1,1]){
     b.box(x,.044,z+.872*side,2.162,.035,.064,white);
     b.box(x+1.061*side,.044,z,.059,.034,1.748,white)
   }
   b.sign(cellName(i),4.464,.054,z,1.492,.638,'white','#007f74',Math.PI/2,true);
   b.box(1.686,.53,z,.253,1.06,1.021,mint);
   b.box(1.688,1.066,z,.265,.056,.473,0x76ffbf);
   wall(e+x,d+z,2.172,1.84,1.235,'shipping');
   const pad=pallet();add(pad.root);return pad
 });
 add(b.done());
 return (r,path,pos)=>{
   pads.forEach((pad,i)=>{
     const a=c.slots[i];pad.update(a);
     if(!a)return;
     const it=path?.items.find(t=>t.type==='order'&&t.index===i);
     const o=pad.root;o.rotation.y=0;
     if(!it||r.time<it.pick)o.position.set(e+2.86,.055,d+padZ(i));
     else if(r.time>=it.place)o.position.set(it.dst[0]-e,it.dst[2],d+it.dst[1]+pos.truckZ);
     else{
       o.position.set(pos.x-e+pos.reach*Math.cos(pos.a),pos.l-.05,d+pos.z+pos.reach*Math.sin(pos.a));o.rotation.y=-pos.a
     }
   })
 }
}

export function finalGate(p,scene,add,moving,wall){
 const b=new Parts(),z=doorZ(p)-2.096,c=p.shop.shipping;
 const routes=p.bays.filter(m=>!m.outside);
 const qc=routes.some(m=>m.inspection!=='direct')||sumLots(c,'check'),spur=routes.some(m=>m.assembly)||sumLots(c,'hold');
 if(!qc&&!spur)return;
 b.at(out,z);
 if(qc){
   for(const a of [-1,1])if(a===1||!spur)b.box(.583*a,1.314,0,.128,1.943,.644,slate);
   if(spur)b.box(.583,1.437,0,.184,1.493,.672,slate);
   b.soft(0,2.218,0,1.409,.287,.802,0x2077d1);
   b.sign('FINAL QC',0,2.216,.408,1.297,.251,'white','#1458ac');
   b.sign('FINAL QC',0,2.367,0,1.353,.506,'white','#1458ac',0,true);
   const head=new Parts();
   head.tube(0,.122,0,.194,.491,steel);head.tube(0,-.245,0,.05,.269,slate);head.tube(0,-.389,0,.088,.073,0xe31c57);
   const light=new Parts();light.glow(0,0,0,.036,.015,.724,0x15fffc);
   moving(head.done(),(o,t)=>{o.position.set(out,1.868-.242*Math.sin(t*2.32),z);o.visible=routes.some(m=>m.inspection==='cmm')||c.lots.some(v=>v.inspection==='cmm'&&v.check)});
   moving(light.done(),(o,t)=>{o.position.set(out+.253*Math.sin(t*3.1),1.225,z);o.visible=routes.some(m=>m.inspection==='optical')||c.lots.some(v=>v.inspection==='optical'&&v.check)});
   wall(out,z,1.466,.838,2.42,'shipping')
 }
 if(spur){
   b.box(-1.65,.768,0,2.346,.251,.909,steel);
   b.box(-2.62,.416,0,1.048,.815,1.18,0xcd7621);
   b.sign('ASSEMBLY',-2.32,1.105,.554,1.553,.32,'white','#a8530b');
   b.sign('HOLD',-2.62,.876,0,1.026,.437,'white','#a8530b',0,true);
   for(let i=0;i<3;i++){
    const box=new Parts();box.box(0,0,0,.728,.201,.648,orange);
    moving(box.done(),o=>{o.visible=sumLots(c,'hold')>i;o.position.set(out-2.61,1.01+i*.237,z)})
   }
   wall(out-1.68,z,2.884,1.21,1.679,'shipping')
 }
 add(b.done())
}
