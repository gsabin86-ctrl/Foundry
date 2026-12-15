import assert from 'node:assert/strict';
import {stockPath,receivingInset,vendorDeck,millDock,sawStation} from '../src/drive.mjs';
import {doorZ,forkLength,gap,pickupRate,pathFor,sackPath,bayZ} from '../src/handling.mjs';
import {schedule,deckY,truckX,shippingX} from '../src/freight.mjs';
import {initial,readPlan,mx} from '../src/shop.mjs';
import {sizes} from '../src/sizes.mjs';
import {dispatch} from '../src/materials.mjs';

const near=(a,b)=>assert(Math.abs(a-b)<1e-7,a+' != '+b);
let samples=0;
// Swept oriented truck rectangles vs. stationary trailer and cargo.
// Cab includes the mirrors, rail includes the hubs and reflectors.
function sweep(pose,x,z,t){
 const {a,l,tip=forkLength}=pose,c=Math.cos(a),s=Math.sin(a),C=Math.abs(c),S=Math.abs(s);
 const parts=[];
 samples++;
 function add(name,lo,hi,half,bottom,top){
   parts.push({name,h:(hi-lo)/2,half,bottom,top,
     x:pose.x+(lo+hi)*c/2,z:pose.z+(lo+hi)*s/2})
 }
 function miss(object,x,z,w,d,bottom,top,pockets=false){
   for(const part of parts){
     if(part.bottom>=top-1e-7||part.top<=bottom+1e-7)continue;
     const {h,half}=part,dx=x-part.x,dz=z-part.z;
     if(Math.abs(dx)>=w+h*C+half*S||Math.abs(dz)>=d+h*S+half*C||
       Math.abs(dx*c+dz*s)>=h+w*C+d*S||Math.abs(dz*c-dx*s)>=half+w*S+d*C)continue;
     if(pockets&&part.name==='tines'&&S<1e-7&&Math.abs(dz)<1e-7&&
       part.bottom>=bottom+.068&&part.top<=bottom+.127)continue;
     assert.fail(pose.label+' at '+t.toFixed(3)+' s · '+part.name+' intersected '+object)
   }
 }
 add('truck and carriage',-1.255,.69,.63,0,3.8);
 add('tines',.675,tip,.352,l+.0205,l+.0755);
 if(x==null)return {add,miss};
 miss('tractor',x,z-10.89,1.54,2.74,0,3.72);
 miss('deck',x,z+.46,1.33,8.03,0,deckY);
 // The frame needs a real gap even when its forks overlap the deck.
 parts[0].h+=.06;
 miss('rail clearance',x,z+.46,1.33,8.03,0,deckY);
 parts[0].h-=.06;
 return {add,miss}
}

for(const width of [80,100,200])for(const [kind,method] of [['swiss','buy'],['turn','buy'],['mill','saw'],['five','buy']]){
 const p={width,depth:100,bays:[{kind,id:1,stock:{method}}],shop:{line:{saw:method==='saw'}}};
 const route=stockPath(p,{id:1,source:'inbound'});
 const load=-width*.1524+vendorDeck.loadX,door=doorZ(p)-receivingInset;
 const start=route.at(route.pick);
 near(start.x-gap,load);near(start.z,door);near(start.l,deckY);
 assert(vendorDeck.offset+.463<1.2575);
 function check(time){
   const q=route.at(time),bed=load-vendorDeck.offset;
   sweep(q,bed,door-vendorDeck.loadZ+q.truckZ,time*60);
   if(time>=route.pick&&time<route.drop&&q.x-gap<bed+1.33+.463)assert(q.l>=deckY)
 }
 check(route.pick);
 for(let t=0;t<route.duration;t+=pickupRate*.04)check(t)
}
const size=type=>type==='bag'?[.531,.531,1.15]:type==='order'?[.646,.615,1.6]:[1.234,1.229,1.84];
for(const width of [80,200])for(const n of [-1,0,1,2,3,4]){
 const customer=n<0,grades=Array.from({length:Math.max(n,0)},(_,j)=>j);
 const rig={kind:customer?'customer':'scrap',width,grades,returns:[],binSlots:[0,1,2,3],
   pallets:Array.from({length:customer?6:0},(_,index)=>({id:index+1,index})),
   bags:Array.from({length:customer?0:Math.min(18,2*Math.floor((15.96-n*2.49)/1.15))},
     (_,j)=>({grade:0,col:5-Math.floor(j/3),tier:2-j%3}))};
 const path=schedule(rig),truck=customer?width*.3048+shippingX:truckX;
 for(const item of path.items)for(const [time,point] of [[item.pick,item.src],[item.place,item.dst]]){
   const v=path.at(time);
   near(v.x+v.reach*Math.cos(v.a),point[0]);
   near(v.z,point[1]);near(v.l-.05,point[2]);
   assert(v.tip>=v.reach+.499);
   if(point[2]===deckY)near(Math.abs(truck-v.x),2.22)
 }
 for(let t=0;t<path.duration;t+=.035){
   const v=path.at(t),{add,miss}=sweep(v,truck,v.truckZ,t);
   const lifted=path.items.find(it=>t>=it.pick&&t<it.place);
   if(lifted){
     const [w,d,height]=size(lifted.type);
     add(lifted.type,v.reach-w,v.reach+w,d,v.l-.05,v.l-.05+height);
     miss('deck',truck,v.truckZ+.46,1.33,8.03,0,deckY);
     miss('tractor',truck,v.truckZ-10.89,1.54,2.74,0,3.72)
   }
   for(const it of path.items){
     if(lifted===it)continue;
     const [x,z,h]=t<it.pick?it.src:it.dst,[w,d,height]=size(it.type);
     miss(it.type+' at '+x+','+z,x,z+(h===deckY?v.truckZ:0),w,d,h,h+height,true)
   }
 }
}
// The rear pickup lane runs behind the receiving end of the mill
// shuttle. Check the truck tail and forks on both sides of the turn.
const w=Math.max(...Object.values(sizes).flat().map(m=>m.w))/2;
const d=Math.max(...Object.values(sizes).flat().map(m=>m.d))/2;
for(const width of [80,100,200]){
 const p={width,depth:100,bays:Array.from({length:4},(_,id)=>({id:id+1,kind:'mill',stock:{method:'saw'}})),
   shop:{line:{saw:true},freight:{binSlots:[0,1,2,3]}}};
 const station=sawStation(p,p.bays[0]);
 for(const i of [0,1,3])for(const bag of [false,true]){
   const path=bag?sackPath(p,{id:i+1,index:i,grade:0,pad:5,level:2}):pathFor(p,{id:i+1,grade:0});
   for(let t=0;t<path.duration;t+=.035*pickupRate){
     const v=path.at(t),{add,miss}=sweep(v,null,null,t*60);
     if(t>=path.pick&&t<path.place)add('cargo',gap-.54,gap+.59,.54,v.l-.05,v.l+1.2);
     miss('saw bay 1 pickup rack',station.x,station.z,.536,.52,0,2.07);
     for(let j=0;j<p.bays.length;j++){
       const z=bayZ(p,j),low=z+millDock.z-.46,high=z+.64;
       miss('mill shuttle',millDock.x,(low+high)/2,.72,(high-low)/2,0,1.23);
       miss('machine',mx,z,w,d,0,3.2)
     }
   }
 }
}
// Revision R startup order. The short old route lifted the first skid
// at 40.37 s and set it down at 47.89 s. A reload must keep that event.
for(const [time,phase] of [[37,'before'],[43,'lifting'],[49,'on deck']]){
 const p=initial();dispatch(p);
 const r=p.shop.freight.rig;r.time=time;delete p.shop.routeVersion;
 const q=readPlan(p),rig=q.shop.freight.rig,item=schedule(rig).items[0];
 assert.equal(rig.time<item.pick?'before':rig.time<item.place?'lifting':'on deck',phase);
 near(readPlan(q).shop.freight.rig.time,rig.time)
}
console.log('PASS · '+samples+' vendor, customer and scrap vehicle poses, including near and far sack rows and mill docks')
