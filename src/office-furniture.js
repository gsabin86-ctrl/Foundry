import {Group,Mesh,MeshStandardMaterial,DoubleSide,PlaneGeometry,InstancedMesh,LatheGeometry,Matrix4,Vector2} from 'three';
import {Parts} from './models.js';
import {pickBox} from './picking.js';
import {person} from './people.js';
import {officeAt} from './office.mjs';

const ink=0x1d3243,slate=0x415968,metal=0xa9b6b7,white=0xe6eeed,
 wood=0xc69159,edge=0x94603c,teal=0x199b91,blue=0x3576a3,amber=0xdf9a42;
export const departments={
 'office:plan':['Production planning','PLANNING',teal],
 'office:buy':['Purchasing','PURCHASING',blue],
 'office:accounts':['Shipping & accounts','ACCOUNTS',amber]
};

// The low sills keep the line of sight open from seated height. The
// glazing is one plane per span, independent of the instanced frames.
export function officeGlass(b,x,z,w,turn=0){
 const mat=new MeshStandardMaterial({color:0x87bed1,opacity:.165,transparent:true,
   roughness:.22,metalness:.21,side:DoubleSide,forceSinglePass:true,depthWrite:false});
 const glass=new Mesh(new PlaneGeometry(w,1.33),mat);
 glass.position.set(b.dx+x,1.475,b.dz+z);glass.rotation.y=turn;
 glass.userData.own=true;b.root.add(glass);
 b.box(x,.419,z,w,.777,.086,white,0,turn);
 b.box(x,.807,z,w+.012,.053,.112,slate,0,turn);
 b.box(x,1.475,z,.043,1.36,.068,slate,0,turn);
 b.box(x,2.155,z,w,.048,.078,metal,0,turn)
}

function chair(b){
 b.tube(0,.274,0,.075,.321,metal);
 b.tube(0,.148,0,.105,.118,ink);
 for(let i=0;i<5;i++){
   const t=i*Math.PI*.4,x=.282*Math.sin(t),z=.282*Math.cos(t);
   b.beam([0,.19,0],[x,.139,z],.048,.046,slate);
   b.box(x,.089,z,.05,.077,.074,ink,0,t)
 }
 b.soft(0,.443,0,.492,.096,.471,slate);
 b.box(0,.618,.234,.087,.439,.046,ink);
 b.soft(0,.796,.234,.468,.456,.082,slate,.11);
 for(const s of [-1,1]){
   b.box(s*.256,.542,.022,.039,.24,.08,ink);
   b.fold(s*.256,.673,.022,.066,.033,.24,ink)
 }
}

// Keep the entire parked quad, including its contact shadow, together.
// Its origin is the launch point and its camera faces the office doorway.
function whoop(desk,door){
 const quad=new Group(),b=new Parts(),carbon=0x1c2027,rim=0x11151a,graphite=0x373f4a;
 quad.name='Mini Whoop';
 quad.position.set(desk.dx+.49,.811,desk.dz-.48);
 quad.rotation.y=Math.atan2(door[0]+.055-quad.position.x,door[1]-quad.position.z);
 b.root.position.y=-quad.position.y;
 b.shadow(.002,.002,.19,.19,.7867);
 const profile=[[27,0],[29,0],[29,14],[29.5,14],[29.5,16],[27,16],[27,0]];
 const ducts=new InstancedMesh(new LatheGeometry(profile.map(([r,h])=>new Vector2(r/1000,h/1000)),40),
   new MeshStandardMaterial({color:carbon,roughness:.39}),4);
 ducts.userData.own=true;
 ducts.position.y=.786;b.root.add(ducts);
 let index=0;
 for(const x of [-.03,.03])for(const z of [-.03,.03]){
   ducts.setMatrixAt(index++,new Matrix4().makeTranslation(x,0,z));
   b.beam([0,.789,0],[x,.789,z],.006,.003,carbon);
   for(let i=0;i<3;i++){
     const a=i*2*Math.PI/3+index*.83,u=Math.sin(a),v=Math.cos(a);
     b.beam([x,.788,z],[x+.028*u,.788,z+.028*v],.0016,.0016,graphite);
     b.part('ball',x+.013*u,.799,z+.013*v,.007,.0015,.025,0x626c76,0,a,.32*Math.sign(x*z))
   }
   b.tube(x,.792,z,.012,.011,rim);
   b.tube(x,.794,z,.0123,.002,0xb56937);
   b.tube(x,.799,z,.006,.005,graphite);
   b.tube(x,.802,z,.002,.001,metal)
 }
 // Stacked flight controller, arched canopy and forward camera.
 b.box(0,.791,0,.017,.009,.036,graphite);
 b.box(0,.798,0,.023,.002,.029,0x22574f);
 for(const s of [-1,1]){
   b.beam([s*.011,.798,-.013],[s*.01,.81,.023],.003,.003,carbon);
   b.tube(s*.009,.802,-.011,.002,.009,metal)
 }
 b.part('ball',0,.806,.001,.024,.025,.039,carbon);
 b.soft(0,.811,.021,.024,.021,.014,rim);
 b.tube(0,.812,.03,.016,.008,graphite,'z');
 b.tube(0,.812,.034,.012,.003,rim,'z');
 b.part('ball',0,.812,.035,.009,.009,.004,0x174365);
 b.tube(-.001,.814,.037,.0018,.0006,white,'z');
 b.beam([0,.805,-.01],[0,.839,-.043],.002,.002,rim);
 b.beam([0,.833,-.037],[0,.844,-.048],.006,.006,carbon);
 b.beam([0,.804,-.014],[0,.816,-.036],.002,.002,rim);
 b.tube(0,.816,-.036,.002,.087,carbon,'x');
 b.beam([.008,.8,-.012],[.01,.816,-.019],.002,.002,0xbe3424);
 b.box(.01,.819,-.02,.008,.009,.006,0xffb324,-.36);
 quad.add(b.done());
 pickBox(quad,'whoop','Fly Mini Whoop · FPV',0,.004,0,.119,.058,.119).maxReach=.075;
 desk.root.add(quad)
}

function workstation(b,key,accent){
 // Oak laminate, steel pedestal with drawer pulls, writing pad and mouse.
 b.box(0,.762,-.682,1.716,.048,.79,wood);
 b.box(0,.727,-.682,1.693,.036,.766,edge);
 b.box(.61,.375,-.684,.41,.665,.676,slate);
 for(let j=0;j<3;j++){
   b.box(.61,.177+.208*j,-.338,.387,.187,.024,metal);
   b.box(.61,.226+.208*j,-.31,.144,.026,.032,slate)
 }
 for(const z of [-.39,-.95])b.box(-.77,.38,z,.06,.679,.06,slate);
 b.box(0,.793,-.494,.757,.013,.34,slate);
 b.box(-.039,.81,-.47,.434,.021,.145,ink);
 for(const z of [-.51,-.47,-.43])b.box(-.039,.825,z,.403,.012,.025,metal);
 b.soft(.244,.82,-.476,.069,.045,.11,ink);
 const double=key==='office:plan';
 for(const x of double?[-.309,.309]:[0]){
   b.box(x,.801,-.889,.229,.023,.186,ink);
   b.box(x,.923,-.944,.048,.247,.036,slate);
   b.fold(x,1.113,-.911,.597,.349,.049,ink);
   b.box(x,1.114,-.883,.567,.314,.011,0x24425b);
   // Different charts for the dispatch board, orders, and the ledger.
   b.box(x,1.241,-.873,.552,.041,.009,accent);
   for(let i=0;i<5;i++){
     const w=.13+(i*7%5)*.049;
     if(x<0)b.box(x-.196+.097*i,.996+w*.25,-.872,.067,w*.5,.01,i%2?teal:amber);
     else{
       b.box(x-.249+w*.5,1.181-.043*i,-.872,w,.017,.01,i%2?white:metal);
       b.box(x+.193,1.181-.043*i,-.872,.089,.019,.01,i===2?amber:accent)
     }
   }
 }
 b.box(-.59,.803,-.513,.278,.024,.347,accent,0,-.09);
 b.box(-.59,.821,-.513,.248,.014,.316,white,0,-.09);
 b.box(-.59,.839,-.641,.12,.024,.033,metal);
 if(key==='office:accounts'){
   // Shipping label printer with a projecting label.
   b.fold(.583,.898,-.817,.332,.221,.359,slate);
   b.box(.583,.965,-.63,.279,.027,.026,ink);
   b.box(.583,.945,-.572,.177,.012,.11,white,-.21)
 }else{
   b.shadow(.647,-.53,.174,.167,.7867);
   const handle=t=>[.681+.032*Math.sin(t),.845+.034*Math.cos(t),-.53];
   for(let i=0;i<10;i++)b.beam(handle(i*Math.PI/10),handle((i+1)*Math.PI/10),.009,.012,white);
   b.tube(.642,.844,-.53,.087,.116,white);
   b.tube(.642,.904,-.53,.07,.006,0x503329)
 }
}

function storage(b,w,d,key,accent){
 // East wall credenza. Samples and incoming parcels sit with purchasing,
 // binders with accounts; planning has a wall-mounted schedule board.
 const x=w-.331,z=d/2;
 b.box(x,.414,z,.411,.737,1.726,slate);
 b.box(x,.807,z,.442,.05,1.77,wood);
 for(let i=-1;i<=1;i++){
   b.box(x-.214,.425,z+i*.563,.03,.674,.533,metal);
   b.box(x-.247,.646,z+i*.563,.041,.032,.202,slate)
 }
 if(key==='office:buy'){
   for(const [dz,h] of [[-.27,.33],[.186,.246]]){
     b.box(x,.832+h/2,z+dz,.337,h,.401,0xb68351);
     b.box(x,.837+h,z+dz,.345,.013,.058,0xe2bb81);
     b.box(x-.178,.829+h*.55,z+dz,.014,.093,.173,white)
   }
 }else{
   for(let j=0;j<6;j++){
     const at=z-.631+j*.093;
     b.box(x,.987,at,.244,.314,.086,j%2?ink:accent);
     b.box(x-.129,1.041,at,.017,.107,.053,white)
   }
 }
 const board=w-.128;
 b.box(board,1.642,z,.064,.796,1.407,ink);
 b.box(board-.039,1.642,z,.026,.739,1.348,key==='office:plan'?white:wood);
 for(let i=0;i<4;i++){
   const at=z-.498+.33*i;
   if(key==='office:plan'){
     b.box(board-.061,1.92,at,.018,.07,.292,accent);
     for(let j=0;j<3;j++)b.box(board-.061,1.763-.146*j,at,.018,.089,.265,(i+j)%3===1?amber:metal)
   }else{
     b.box(board-.066,1.61+.105*(i%2),at,.023,.363,.254,i===1?0xf2d496:white);
     b.box(board-.087,1.755+.105*(i%2),at,.022,.036,.036,accent)
   }
 }
}

export function officeFurniture(b,p,room,index,count,block,moving){
 const {w,d,key,seat}=room,accent=departments[key][2];
 if(w>3.22){
   storage(b,w,d,key,accent);
   block(w-.34,d/2,.52,1.8,.84)
 }
 if(w>3.4&&d>2.93){
   // Low planter tucked away from the door.
   b.tube(.437,.243,.445,.341,.414,slate);
   b.tube(.437,.46,.445,.363,.043,metal);
   for(let j=0;j<7;j++){
     const x=Math.cos(j*2.4),z=Math.sin(j*2.4);
     b.beam([.437,.46,.445],[.437+x*.21,.926+.082*(j%3),.445+z*.21],.086,.067,j%2?0x498465:0x276457)
   }
   block(.437,.445,.374,.374,.93)
 }
 b.at(...seat);
 workstation(b,key,accent);chair(b);
 const sx=seat[0]-room.x+w/2,sz=seat[1]-room.z+d/2;
 // Retain the desk's Walk footprint. Picking needs the actual worktop
 // and screen heights so small objects on the desk can be selected.
 const planner=key==='office:plan';
 block(sx,sz-.682,1.721,.793,planner?.84:1.29,!planner);
 if(planner){
   block.above?.(sx,sz-.911,1.215,.11,.46,.84);
   block.above?.(sx+.642,sz-.53,.119,.091,.08,.84);
   const [x,z]=seat,name=departments[key][0];
   pickBox(b.root,key,name,x,.393,z-.682,1.716,.786,.79);
   pickBox(b.root,key,name,x,1.113,z-.911,1.215,.349,.049);
   pickBox(b.root,key,name,x+.642,.844,z-.53,.087,.116,.087);
   whoop(b,room.door)
 }
 block(sx,sz,.58,.57,1.02);
 const worker=person(index);
 worker.root.position.set(seat[0],.488,seat[1]);
 let frame;
 moving(worker.root,(o,time)=>{
   const employee=officeAt(p,index,count);
   o.visible=!!employee;
   if(!employee)return;
   if(o.userData.workerId!==employee.id){worker.dress(employee);frame=null}
   const tick=Math.floor(time*10);
   if(frame===tick)return;
   frame=tick;
   const t=time+index,busy=p.shop.personnel.service[employee.at]>0;
   const typing=busy?.004*(1+Math.sin(t*8)):0,reach=busy?.022*Math.sin(t*1.6):0;
   worker.pose({sitting:true,keyboard:true,left:[-.119+reach,.364+typing,-.397],right:[.244,.378,-.449],
     time,look:.118+.071*Math.sin(t*.79),turn:.099*Math.sin(t*.58)})
 })
}
