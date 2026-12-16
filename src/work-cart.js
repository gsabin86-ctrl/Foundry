import * as T from 'three';
import {Parts} from './models.js';
import {metals,work} from './ops.mjs';
import {drawing} from './workpieces.mjs';
import {finishedTurn} from './turning-metal.js';
import {finishedMill} from './mill-stock.js';
import {millScale} from './mill-path.mjs';
import {swissTray} from './swiss-tray.js';
import {person} from './people.js';
import {workerFor} from './presence.mjs';
import {cartTrip} from './cart-path.mjs';
import {cartLayout,deckSlot,deckCount,deckInspection} from './carts.mjs';
import {pickBox} from './picking.js';
import {tag} from './shop.mjs';

const steel=0xa0a39b,zinc=0x878e8e,rim=0xc6cbc7,iron=0x535c5f,rubber=0x20272d;
const deck=.9,gripY=1.014,gripZ=.665,radius=.014;
const pi=Math.PI;
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=(v,a,b)=>T.MathUtils.smoothstep(v,a,b);

// Three shallow folded pans, angle uprights and a continuous bent handle.
// Cart-local -Z points along the long side, away from the person.
function frame(m){
 const b=new Parts();
 b.shadow(0,0,1.6,2.03);
 for(const y of [.192,.539,deck]){
   b.fold(0,y-.008,0,.633,.016,.984,steel);
   for(const d of [-1,1]){
     b.box(d*.31,y+.014,0,.012,.064,.98,zinc);
     b.box(d*.31,y+.047,0,.014,.004,.982,rim);
     b.box(0,y+.014,d*.483,.627,.063,.01,zinc);
     b.box(0,y+.047,d*.483,.632,.004,.012,rim);
     b.box(d*.207,y-.028,0,.027,.026,.963,iron);
     b.box(0,y-.028,d*.401,.594,.026,.034,zinc)
   }
   // Stamped drain holes. Recess them optically instead of cutting
   // hundreds of through-holes into the shared sheet geometry.
   for(let i=-5;i<=5;i++)for(let j=-8;j<=8;j++){
     const x=i*.053,z=j*.053;
     b.box(x,y+.0004,z,.004,.0006,.004,iron,0,pi/4)
   }
   for(let j=0;j<25;j++){
     const x=Math.cos(j*23.5)*.254,z=Math.sin(j*50.1)*.407;
     b.box(x,y+.0004,z,.001,.0007,.04+.057*Math.abs(x),j%2?zinc:rim,0,j)
   }
 }
 for(const a of [-1,1])for(const d of [-1,1]){
   b.box(.316*a,.549,.465*d,.009,.804,.065,zinc);
   b.box(.288*a,.548,.492*d,.061,.806,.009,steel);
   b.box(.32*a,.547,.44*d,.003,.792,.005,rim);
   for(const y of [.205,.55,.909,.934]){
     b.tube(.323*a,y,.462*d,.014,.007,iron,'x');
     b.tube(.326*a,y,.462*d,.01,.007,rim,'x');
     b.tube(.278*a,y,.498*d,.011,.008,iron,'z')
   }
   b.box(a*.257,.152,d*.406,.095,.015,.106,zinc);
   b.tube(a*.257,.14,d*.406,.082,.011,iron);
   b.tube(a*.257,.13,d*.406,.071,.014,rim)
 }
 // U-shaped tube with rolled elbows, clamped into the rear uprights.
 for(const d of [-1,1]){
   b.tube(d*.28,.936,.509,.037,.097,zinc);
   b.box(d*.28,.911,.5,.046,.051,.027,iron);
   b.tube(d*.28,.954,.509,2*radius,.044,rim);
   for(let i=0;i<9;i++){
     const u=(i+.5)*pi/18;
     b.part('cyl',d*.28,.974+.04*Math.sin(u),.549-.04*Math.cos(u),.028,.009,.028,rim,u);
     b.part('cyl',d*(.238+.042*Math.cos(u)),gripY,.623+.042*Math.sin(u),.028,.009,.028,rim,pi/2,0,d*u)
   }
   b.tube(.28*d,gripY,.586,2*radius,.08,rim,'z')
 }
 b.tube(0,gripY,gripZ,2*radius,.478,rim,'x');
 for(const d of [-1,1]){
   b.sign('WIP  /  '+String(m.id).padStart(2,'0'),d*.317,.913,.239*d,.147,.044,'#111e24','#ff8e3b',d*pi/2);
   b.box(d*.317,.909,-.117,.002,.013,.187,iron)
 }
 const root=b.done();root.name='Work cart · '+work(null,m);
 return root
}

function caster(root,x,z){
 const mount=new Parts(),hub=new Parts();
 for(const d of [-1,1]){
   mount.box(d*.022,.094,.014,.007,.073,.044,zinc,-.33);
   mount.tube(d*.027,.055,.024,.019,.011,iron,'x');
   mount.tube(d*.032,.055,.024,.013,.005,rim,'x');
   hub.tube(.015*d,0,0,.077,.007,zinc,'x');
   for(let i=0;i<6;i++)hub.tube(.019*d,.026*Math.cos(i*pi/3),.026*Math.sin(i*pi/3),.008,.002,iron,'x')
 }
 hub.tube(0,0,0,.11,.032,rubber,'x');
 const yoke=mount.done(),wheel=hub.done();
 wheel.position.set(0,.055,.024);yoke.position.set(x,0,z);
 yoke.add(wheel);root.add(yoke);
 return pose=>{yoke.rotation.y=pose.swivel;wheel.rotation.x=-pose.roll/.055}
}

// A bright green protective document wallet identifies the load even
// when two identical jobs leave neighbouring cells at the same time.
function traveler(m){
 const b=new Parts(),paper=0xf7f5eb,ink=0x354657;
 b.fold(0,.002,0,.334,.004,.235,0x80d647);
 b.box(0,.005,0,.308,.002,.21,paper);
 b.box(0,.006,-.114,.314,.002,.005,0x436b34);
 b.sign(work(null,m),-.052,.0064,-.076,.188,.035,'#182831','#f7f5eb',0,true);
 b.sign(drawing(m).code,.113,.0064,-.074,.071,.024,'#3c1307','#f16936',0,true);
 for(let j=0;j<9;j++){
   const l=.133+.07*Math.abs(Math.sin(j*1.634)),z=j*.0145-.04;
   b.box(0,.0064,z,.29,.0005,.0012,zinc);
   b.box((l-.283)*.5,.0065,z+.006,l,.0006,.002,iron)
 }
 for(let i=0;i<26;i++)b.box(.071+.0028*i,.0066,.012,i%2?.001:.002,.0006,.038,ink);
 const sleeve=b.done();sleeve.name='Work order · '+drawing(m).code;
 sleeve.position.set(.087,deck,.345);sleeve.rotation.y=-.041;
 return sleeve
}

// The actual finished drawing at shop scale. A Swiss tray retains its
// occupied wells. Loose mills and turned parts occupy one layer each.
function load(m){
 const cargo=new T.Group(),job=drawing(m),metal=metals[m.material].metal;
 cargo.name='Lot · '+job.code;
 if(m.tray&&m.tray.size>1){
   const tray=swissTray(m,true);
   tray.position.set(0,-tray.bottom,-.113);cargo.add(tray);
   return {cargo,fill:n=>tray.fill(n,-1,0,1,m.tray.size)}
 }
 const turned=job.round,part=turned?finishedTurn(m,metal):finishedMill(m,metal);
 const spec=job.geometry,s=turned?1:.001/millScale;
 const layout=cartLayout(m),{capacity,rotated}=layout;
 const size=new T.Vector3(s,s,s);
 const slots=Array.from({length:capacity},(_,j)=>{
   const matrix=new T.Matrix4(),[x,z]=deckSlot(layout,j);
   if(turned)matrix.makeRotationZ(pi/2);
   else matrix.makeRotationY(rotated?pi/2:0);
   return matrix.scale(size).setPosition(x,turned?.001:spec.thickness*.001+.001,z)
 });
 const children=turned?[part]:part.children;
 for(const mesh of children){
   const copies=new T.InstancedMesh(mesh.geometry,mesh.material,capacity);
   slots.forEach((matrix,j)=>copies.setMatrixAt(j,matrix));
   copies.computeBoundingSphere();copies.receiveShadow=true;copies.userData.own=true;
   cargo.add(copies)
 }
 // Keep unmeasured parts in their original pockets. As each part
 // passes, the inspector sets it in the first available cleared slot.
 let first=0,skip=0;
 return {cargo,fill(n,check){
   const passed=check?.passed??0,gap=(check?.next??0)-passed;
   const count=Math.min(capacity,n);
   for(const mesh of cargo.children){
     if(first!==passed||skip!==gap){
       for(let j=0;j<capacity;j++)mesh.setMatrixAt(j,slots[j<passed||j>=count?j:j+gap]);
       mesh.instanceMatrix.needsUpdate=true
     }
     mesh.count=count
   }
   first=passed;skip=gap
 }}
}

export function workCart(p,m,i,b,scene,moving,add,wall,flag){
 const root=frame(m),paper=traveler(m),{cargo,fill}=load(m),wheels=[];
 const label=tag(m)+' · Parts cart';
 pickBox(root,'transport:'+m.id,label,0,.486,0,.655,.95,1.004);
 pickBox(root,'transport:'+m.id,label,0,.989,.584,.59,.09,.201);
 root.add(cargo,paper);
 for(const x of [-.257,.257])for(const z of [-.406,.406])wheels.push(caster(root,x,z));
 const handler=person(m.id),key='cart:'+m.id;
 handler.root.name='Cart handler · '+m.id;
 add(handler.root);
 moving(root,(o,t)=>{
   const c=m.cart,a=c?.from??-1,to=c?.to??a;
   const leg=cartTrip(p,m,a,to),at=leg.at(c?.elapsed??0);
   root.position.set(at.x,0,at.z);root.rotation.y=at.yaw;
   for(const rotate of wheels)rotate(at);
   const check=deckInspection(m),qc=m.route.length;
   const stacked=check?.qty??(!m.tray&&a===qc?c.qty:deckCount(p,m));
   cargo.visible=!!(stacked||at.loaded&&c?.qty);
   if(cargo.visible){
     fill(stacked||c.qty,check);
     const take=stacked?0:1-smooth(c.elapsed,leg.pickup,leg.launch);
     const give=a===to||!m.tray&&to===qc?0:smooth(c.elapsed,leg.drop,leg.duration);
     // A slight lift over the pan lip at each handoff.
     const side=to===m.route.length||m.assembly&&!m.outside?-1:1;
     const reach=a===-1?.42:.245;
     cargo.position.set(give*side*.345-take*reach,deck+.132*Math.sin((give+take)*pi*.5),0)
   }
   const employee=workerFor(p,key);
   handler.root.visible=!!employee;
   if(!employee)return;
   handler.dress(employee);
   const u=at.turn,ca=Math.cos(u),sa=Math.sin(u),reach=1.05-gripZ;
   const stride=at.stride,phase=at.walk;
   const release=smooth(u,.08,.67);
   // Track both hands in the local frame of the moving grip. On an
   // empty return, turn in place and trail the cart in the right hand.
   handler.root.position.set(at.hx,0,at.hz);handler.root.rotation.y=at.yaw+u;
   handler.pose({time:t,walk:phase,stride,bend:.082+.06*stride,look:.132,
     left:u>.67?undefined:[mix(-.194,-.263,release),mix(gripY,.747,release),mix(-reach,-.063,release)],
     right:[.194*ca*ca+reach*sa,gripY,.194*sa*ca-reach*ca],
     barGrip:{radius,closed:1-.74*sa,rightOnly:u>.18}})
 });
 return {root,handler:handler.root,cargo}
}
