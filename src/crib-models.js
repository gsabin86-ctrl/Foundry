import * as T from 'three';
import {Parts} from './models.js';
import {cribName} from './tooling.mjs';

const ink=0x12212b,navy=0x223346,steel=0x93a4b2,silver=0xd7dfe4,white=0xe8eef1,
 blue=0x1668b5,deep=0x124680,mint=0x11af99,live=0x52ffca,brass=0xf0b445,red=0xd04a36;
const paint=[blue,brass,mint,red],rows='ABCDEF',sides=[-1,1],tau=Math.PI*2;
const ramp=(p,start,end)=>T.MathUtils.smoothstep(p,start,end);
const id=n=>String(n).padStart(2,'0');

function chassis(b,height,automated,index,used,capacity){
 b.shadow(0,0,1.5,.82);
 for(const side of sides){
   for(const dz of [-.298,.26]){
     b.tube(.622*side,.027,dz,.104,.054,ink);
     b.tube(.622*side,.064,dz,.061,.046,steel)
   }
   b.fold(.715*side,(height+.09)/2,-.03,.046,height-.09,.744,automated?white:blue);
   b.box(.738*side,.26,-.018,.008,.227,.583,navy);
   b.box(.74*side,height-.224,.157,.006,.09,.237,navy);
   b.box(.744*side,height-.224,.223,.003,.064,.081,mint);
   for(const y of [.201,.224,.247])b.box(.744*side,height-y,.117,.003,.008,.088,silver);
   for(let j=0;j<8;j++)b.box(.742*side,.164+j*.027,-.018,.01,.013,.555,steel,0,0,.18*side)
 }
 b.box(0,.098,-.036,1.412,.086,.689,ink);
 b.box(0,height/2+.048,-.385,1.408,height-.10,.04,navy);
 const z=automated?.34:-.122,y=height-.097;
 b.fold(0,y,z-.118,1.457,.193,.236,navy);
 b.box(0,y-.08,z,1.437,.015,.009,mint);
 b.sign('TOOL CRIB',-.337,y+.006,z+.003,.663,.125,'white','#223346');
 b.sign((automated?'AUTO  ':'HAND  ')+cribName(index),.176,y+.009,z+.005,.339,.077,'#8effe3','#153846');
 b.sign(used+' / '+capacity,.512,y+.009,z+.005,.264,.077,'white','#1a4656');
 b.box(.34,y-.046,z+.01,.606,.011,.005,ink);
 const f=used/capacity;
 if(f)b.glow(.037+.303*f,y-.046,z+.014,.606*f,.011,.006,f>=1?brass:live)
}

// A stepped cutting-tool stand. Dark lands between the flutes make each
// drill readable from the aisle, including the shorter TiN-coated set.
function cutters(b,x,y,z,n,step,mill){
 b.fold(x+(n-1)*step/2,y+.032,z,n*step+.02,.063,.099,navy);
 for(let i=0;i<n;i++){
   const cx=x+i*step,d=.017+.0018*i,h=(mill?.063:.106)+.005*i;
   b.tube(cx,y+.066,z,d+.008,.012,steel);
   b.tube(cx,y+.069+h/2,z,d,h,mill?brass:silver);
   const slice=h*.72/12;
   for(let j=0;j<12;j++)b.box(cx,y+.069+h-(j+.5)*slice,z,d+.001,slice*1.04,d*.23,mill?0x94511c:navy,0,j*.32);
   if(!mill)b.tube(cx,y+.07+h,z,d*.52,.007,silver)
 }
}

function insertCase(b,x,y,z){
 b.fold(x,y,z,.099,.018,.078,brass);
 b.box(x,y+.009,z,.092,.002,.072,ink);
 for(const s of [-1,0,1])for(const t of sides){
   const a=x+s*.029,c=z+t*.016;
   b.box(a,y+.013,c,.017,.005,.017,brass,0,.785);
   b.tube(a,y+.016,c,.006,.002,ink)
 }
}

function hutch(b,used){
 b.box(0,1.419,-.344,1.398,.795,.038,navy);
 for(let j=0;j<5;j++){
   const y=1.185+j*.108;
   b.box(0,y,-.318,1.383,.017,.012,ink);
   b.box(0,y+.01,-.316,1.383,.004,.017,steel)
 }
 b.box(0,1.78,-.201,1.341,.029,.119,ink);
 b.glow(0,1.764,-.208,1.273,.007,.078,0xe3f8ff);
 // The upper bins store tooling supplies separately from the indexed drawers.
 for(let i=0;i<9;i++){
   const x=(i-4)*.146,c=[blue,blue,blue,mint,mint,brass,brass,red,red][i];
   b.box(x,1.538,-.218,.135,.029,.2,c);
   b.box(x,1.578,-.124,.135,.062,.014,c);
   b.box(x,1.58,-.298,.135,.113,.021,c);
   for(const s of sides)b.box(x+s*.062,1.585,-.218,.011,.091,.191,c,.18);
   b.box(x,1.579,-.115,.087,.031,.007,white);
   b.box(x,1.578,-.11,.062,.009,.004,navy);
   if(used&&i%3!==1)for(const s of sides)b.tube(x+.023*s,1.595,-.219,.036,.091,silver)
 }
 // Rack of square shanks with indexable tips.
 for(let i=0;i<8;i++){
   const x=-.61+i*.06;
   b.box(x,1.323,-.279,.025,.23,.029,steel);
   b.box(x+.004,1.428,-.26,.021,.022,.009,brass,0,0,.63);
   b.tube(x+.005,1.43,-.253,.006,.004,ink,'z')
 }
 b.box(-.402,1.227,-.258,.483,.082,.079,blue);
 b.sign('TURNING',-.402,1.227,-.216,.275,.053,'white','#104d88');
 for(const [i,name] of ['DRILLS','END MILLS'].entries()){
   const x=.063+i*.411,y=1.206;
   b.fold(x,y,-.228,.367,.074,.164,deep);
   cutters(b,x-.129,y+.03,-.202,7,.043,!!i);
   b.sign(name,x,y,-.144,.23,.044,'white','#124680')
 }
 // Maple worktop, removable sorting tray and reference samples.
 b.fold(0,1.019,-.012,1.479,.055,.768,0xc7925c);
 for(let j=0;j<11;j++)b.box(0,1.046,-.35+.067*j,1.457,.004,.066,[0xd6a36c,0xe2b179,0xdbac77][j%3]);
 b.fold(-.3,1.063,.11,.643,.028,.331,navy);
 b.box(-.3,1.077,.11,.618,.004,.304,ink);
 b.sign('INSERTS',-.3,1.065,.278,.137,.025,'white','#152b3f');
 for(let i=0;i<5;i++){
   insertCase(b,-.537+i*.119,1.088,.18);
   b.fold(-.537+i*.119,1.093,.041,.102,.03,.082,paint[i%4]);
   b.box(-.537+i*.119,1.109,.041,.063,.002,.045,white)
 }
 cutters(b,.183,1.049,.047,8,.057,false);
 cutters(b,.183,1.049,.163,8,.057,true)
}

function pull(b,x,y,z,width){
 b.box(x,y,z,width,.029,.027,ink);
 b.box(x,y+.011,z+.006,width,.009,.041,silver);
 b.box(x,y+.004,z+.019,width-.016,.006,.008,steel)
}


// Cases use a consistent color for each cutter family. An assignment
// keeps its address even when its spare has gone to the cell.
function packets(parent,entries,count,auto){
 const b=new Parts(),slots=[];
 let cursor=0;
 for(let i=0;i<count;i++){
   const entry=entries[i],name=entry?.name||'';
   const color=/drill|reamer/i.test(name)?blue:/insert/i.test(name)?brass:
     /mill/i.test(name)?mint:/bar|blade/i.test(name)?red:paint[i%4];
   const first=cursor;
   function block(x,y,z,w,h,d,c){b.box(x,y,z,w,h,d,c);cursor++}
   block(0,0,0,.099,.139,.028,color);
   block(0,-.002,.015,.085,.116,.004,ink);
   if(color===brass){
     for(const x of [-.02,.02])for(const y of [-.029,.004,.037]){
       block(x,y,.018,.023,.023,.003,brass);block(x,y,.02,.006,.006,.002,ink)
     }
   }else{
     for(const x of [-.019,.019]){
       block(x,0,.018,.012,.087,.004,silver);
       for(let k=0;k<6;k++)block(x,.003+k*.007,.021,.013,.003,.002,color===mint?brass:steel)
     }
   }
   block(0,-.046,.023,.085,.034,.003,white);
   for(let j=0;j<8;j++)block(-.033+j*.009,-.045,.025,j%3?.003:.006,.017,.002,ink);
   slots.push({first,last:cursor,issued:entry?.issued??false})
 }
 if(!count)return ()=>{};
 // One draw for all cases. Only the selected packet changes transform.
 const rack=b.done(),mesh=rack.children[0];
 parent.add(rack);
 mesh.frustumCulled=false;
 const base=Array.from({length:cursor},(_,j)=>{const t=new T.Matrix4();mesh.getMatrixAt(j,t);return t});
 function set(i,x,y,z,shown){
   const t=new T.Matrix4().makeRotationX(auto?0:-Math.PI/2).setPosition(x,y,z);
   if(!shown)t.makeScale(.001,.001,.001).setPosition(0,.112,0);
   const slot=slots[i],matrix=new T.Matrix4();
   for(let j=slot.first;j<slot.last;j++)mesh.setMatrixAt(j,matrix.multiplyMatrices(t,base[j]));
   mesh.instanceMatrix.needsUpdate=true
 }
 function pose(i,p,travel){
   const active=p>0&&p<1;
   const out=slots[i].issued||!entries[i]&&active;
   if(auto){
     const [x,y]=bay(i);
     // A returned case is checked in at its reserved slot via the
     // service door. The dispensing helix only runs on withdrawal.
     const advance=ramp(p,.1,.42),fall=ramp(p,.42,.65)**2;
     const leaving=out&&active;
     const z=leaving?.132+.146*advance+.103*ramp(p,.772,.872):.132;
     set(i,x,leaving?y+(.305-y)*fall:y,z,out?active&&p<.872:!active||p>.52)
   }else{
     const r=Math.floor(i/5),lift=ramp(p,.38,.62);
     set(i,-.554+.18*(i%5),.905-.142*r+(active?.103*(out?lift:1-lift):0),.177+travel,
       out?active&&p<.62:!active||p>.38)
   }
 }
 for(let i=0;i<count;i++)pose(i,0,0);
 let previous=-1;
 return (p,i,travel=0)=>{
   if(previous!==i&&previous!==-1)pose(previous,0,0);
   if(auto){
     if(i<count)pose(i,p,0)
   }else{
     for(let k=0;k<count;k++)pose(k,k===i?p:0,Math.floor(k/5)===Math.floor(i/5)?travel:0)
   }
   previous=i<count?i:-1
 }
}

function manual(b,used,entries){
 b.box(0,.569,-.055,1.409,.873,.697,navy);
 b.fold(-.689,.56,.296,.049,.864,.076,blue);
 b.fold(.302,.56,.296,.049,.864,.076,blue);
 b.fold(.688,.56,.296,.049,.864,.076,blue);
 // The narrow supply cupboard has a continuous hinge and a keyed latch.
 b.fold(.493,.563,.306,.318,.826,.048,deep);
 b.box(.493,.564,.332,.281,.761,.012,blue);
 b.tube(.646,.561,.335,.012,.772,silver);
 b.soft(.396,.786,.344,.054,.125,.019,ink);
 b.tube(.396,.817,.359,.031,.018,steel,'z');
 b.box(.396,.817,.37,.005,.018,.005,ink);
 b.box(.396,.763,.364,.03,.061,.031,steel);
 b.sign('SUPPLIES',.5,.908,.34,.241,.053,'white','#114078');
 for(let j=0;j<5;j++)b.box(.494,.246+.024*j,.342,.201,.011,.009,navy);
 hutch(b,used);
 const drawers=[];
 for(let r=0;r<6;r++){
   const d=new Parts(),y=.917-.142*r;
   d.fold(-.195,y,.31,.923,.133,.042,blue);
   pull(d,-.196,y+.03,.349,.875);
   d.sign(rows[r]+'1  –  '+rows[r]+'5',-.489,y-.023,.333,.212,.046,'#192b38','#e5eced');
   for(let k=0;k<5;k++)d.box(-.066+.048*k,y-.018,.334,.033,.014,.003,r*5+k<used?mint:deep);
   d.box(-.195,y-.046,.144,.909,.019,.303,steel);
   for(let j=0;j<=5;j++)d.box(-.644+j*.18,y+.002,.143,.008,.08,.302,steel);
   for(let j=0;j<5;j++){
     const x=-.554+j*.18;
     d.box(x,y-.034,.143,.167,.008,.291,ink);
   }
   const drawer=d.done();drawers.push(drawer);b.root.add(drawer)
 }
 const shift=packets(b.root,entries,used,false);
 const accent=new Parts();accent.glow(0,0,0,.151,.009,.01,live);
 const light=accent.done();light.position.y=.15;light.visible=false;b.root.add(light);
 return (p,slot=0)=>{
   const r=Math.floor(slot/5);
   const travel=.278*(ramp(p,.05,.32)-ramp(p,.74,.99));
   shift(p,slot,travel);
   drawers.forEach((d,i)=>d.position.z=i===r?travel:0);
   light.visible=travel>.016;
   light.position.set(-.554+.18*(slot%5),.974-.142*r,.338+travel)
 }
}

const bay=i=>[-.578+i%6*.15,1.741-Math.floor(i/6)*.207];
function vendingPanel(b,index,used,capacity,entries){
 const x=.508;
 b.fold(x,1.046,.282,.409,1.882,.143,navy);
 b.fold(x,1.514,.36,.354,.52,.034,ink);
 const canvas=document.createElement('canvas');
 canvas.width=384;canvas.height=552;
 const g=canvas.getContext('2d'),tex=new T.CanvasTexture(canvas);
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 const panel=new T.Mesh(new T.PlaneGeometry(.318,.457),new T.MeshBasicMaterial({map:tex,toneMapped:false}));
 panel.userData.own=true;panel.position.set(x,1.516,.38);b.root.add(panel);
 const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
 const type=(s,x,y,size,color='#f8ffff')=>{
   g.fillStyle=color;g.font='bold '+size+'px Segoe UI, sans-serif';g.fillText(s,x,y,336)
 };
 let previous=-2;
 function screen(slot){
   if(slot===previous)return;
   previous=slot;
   const a=entries[slot],code=slot<0?'':rows[Math.floor(slot/6)]+(slot%6+1);
   rect(0,0,384,552,'#102231');rect(0,0,384,63,'#00b69a');
   type(cribName(index)+'   /   TOOL CRIB',21,43,31,'#102231');
   type(slot<0?'ASSIGNED':a?.issued?'ISSUING':'RETURNING',23,114,27,'#70e8d8');
   type(slot<0?used+' / '+capacity:code,19,184,67);
   for(let i=0;i<36;i++){
     rect(22+(i%6)*58,215+Math.floor(i/6)*40,49,31,i===slot?'#ffc45d':i>=used?'#294054':entries[i]?.issued?'#41637c':'#1cb89d')
   }
   type(a?.name||'SELECT TOOL',22,510,a?25:31,'#c5eef5');
   tex.needsUpdate=true
 }
 screen(-1);
 b.box(x,1.027,.359,.297,.349,.028,ink);
 for(let j=0;j<12;j++){
   const dx=x+(j%3-1)*.086,dy=1.144-Math.floor(j/3)*.078;
   b.soft(dx,dy,.377,.073,.059,.025,j===11?mint:j===9?red:steel);
   b.box(dx,dy,.392,.013,.021,.004,ink)
 }
 b.fold(x,.724,.359,.288,.121,.056,ink);
 b.box(x,.731,.383,.242,.039,.023,navy);
 b.glow(x,.731,.397,.196,.009,.003,live);
 b.sign('SCAN BADGE',x,.617,.359,.227,.046,'white','#223346');
 for(let j=0;j<13;j++)b.box(x,.211+j*.023,.357,.284,.009,.023,ink);
 return screen
}

function spirals(parent){
 const points=[];
 for(let j=0;j<=80;j++){
   const angle=tau*j/20;
   points.push(new T.Vector3(.051*Math.cos(angle),.051*Math.sin(angle),.193-.0057*j))
 }
 const geometry=new T.TubeGeometry(new T.CatmullRomCurve3(points),64,.0038,5,false);
 const wire=new T.InstancedMesh(geometry,new T.MeshStandardMaterial({color:0xbac9d2,roughness:.285,metalness:.71}),36);
 wire.userData.own=true;
 parent.add(wire);
 const m=new T.Matrix4();
 function position(i,p){
   const [x,y]=bay(i);
   wire.setMatrixAt(i,m.makeRotationZ(tau*p).setPosition(x,y-.018,0));
   wire.instanceMatrix.needsUpdate=true
 }
 for(let i=0;i<36;i++)position(i,0);
 let previous=-1;
 return (slot,u)=>{
   if(previous!==slot&&previous>=0)position(previous,0);
   position(slot,u);previous=slot
 }
}

function vending(b,index,used,capacity,entries){
 b.box(0,2.059,-.197,1.389,.198,.361,navy);
 b.fold(-.196,.555,.095,1.003,.032,.179,ink);
 for(const x of [-.675,.282]){
   b.box(x,1.262,.305,.052,1.466,.114,navy);
   b.glow(x+(x>0?-.018:.024),1.255,.365,.006,1.355,.006,0xbcfaff)
 }
 for(let r=0;r<6;r++){
   const y=bay(r*6)[1];
   b.box(-.202,y-.091,-.076,.91,.03,.526,steel);
   b.box(-.202,y-.099,.189,.91,.032,.012,ink);
   b.sign(rows[r],-.681,y,.371,.128,.044,'white');
   for(let j=0;j<6;j++){
     const i=r*6+j,x=bay(i)[0];
     b.box(x-.075,y,-.061,.005,.176,.483,navy);
     b.box(x,y-.099,.197,.068,.017,.007,i<used?white:steel);
     b.box(x-.016,y-.099,.202,.026,.009,.003,ink);
     if(i<used)b.glow(x+.052,y-.099,.197,.015,.009,.005,entries[i]?.issued?brass:live)
   }
 }
 const pane=new T.Mesh(new T.PlaneGeometry(.911,1.32),new T.MeshPhysicalMaterial({
   color:0x6390a4,metalness:.15,roughness:.17,clearcoat:1,transparent:true,opacity:.116,depthWrite:false
 }));
 pane.userData.own=true;pane.position.set(-.198,1.239,.354);b.root.add(pane);
 b.fold(-.202,1.925,.305,.936,.125,.118,navy);
 b.glow(-.202,1.863,.341,.88,.008,.008,white);
 b.sign('1          2          3          4          5          6',-.202,1.923,.368,.904,.067,'#aef9ee','#223346');
 b.fold(-.198,.168,.305,.993,.097,.128,white);
 b.box(-.196,.205,.163,.961,.032,.397,ink);
 b.box(-.196,.315,-.036,.966,.231,.019,ink);
 b.fold(-.198,.49,.31,.989,.122,.133,navy);
 b.sign('PICKUP',-.198,.491,.379,.257,.062,'white','#223346');
 for(const x of [-.67,.275])b.fold(x,.321,.312,.05,.231,.118,navy);
 for(const x of [-.487,.087])b.glow(x,.49,.378,.28,.008,.004,live);
 const panel=new Parts();
 panel.fold(-.196,-.102,0,.89,.2,.019,steel);
 panel.box(-.196,-.159,.018,.854,.019,.028,ink);
 const door=panel.done();door.position.set(0,.429,.344);b.root.add(door);
 const active=new Parts();active.glow(0,0,0,.131,.013,.008,brass);
 const light=active.done();light.position.y=.15;light.visible=false;b.root.add(light);
 const screen=vendingPanel(b,index,used,capacity,entries),rotate=spirals(b.root),move=packets(b.root,entries,used,true);
 return (p,slot=0)=>{
   const selected=p>0&&p<1&&slot<used;
   const out=entries[slot]?.issued??true;
   const [x,y]=bay(slot);
   light.position.set(x,y-.1,.21);light.visible=selected;
   screen(selected?slot:-1);
   rotate(slot,selected&&out?ramp(p,.1,.42):0);
   move(p,slot);
   door.position.y=.429+(selected&&out?.208*(ramp(p,.65,.77)-ramp(p,.88,.99)):0)
 }
}

// Front is +Z. 'used' is the number of positions assigned on this unit.
// Apply issue() to a newly configured module after a spare is moved.
// The model reflects the saved checkout state at both endpoints.
export function cribModule(automated,index,total,used,capacity,entries=[]){
 const b=new Parts();
 chassis(b,automated?2.18:1.98,automated,index,used,capacity);
 const issue=automated?vending(b,index,used,capacity,entries):manual(b,used,entries);
 const root=b.done();
 root.name=cribName(index)+' / '+id(total)+(automated?' · Tool vending':' · Tool cabinet');
 root.userData.issue=issue;
 return root
}

// Receiving check-in. The small parcels and packing list illustrate
// tool deliveries independently of the customer's carton inventory.
export function receivingBench(){
 const b=new Parts();
 b.shadow(0,0,1.66,.72);
 for(const s of sides){
   for(const t of sides){
     b.fold(.746*s,.446,.268*t,.066,.874,.066,navy);
     b.tube(.746*s,.025,.268*t,.09,.05,ink)
   }
   b.box(.746*s,.23,0,.047,.09,.578,navy);
   b.fold(0,.792,s*.326,1.55,.162,.054,blue);
   b.sign('TOOL  CHECK-IN',0,.788,s*.355,1.08,.132,'white','#164676',s<0?Math.PI:0);
   for(const t of sides)b.box(.678*t,.79,s*.354,.078,.127,.004,brass)
 }
 b.fold(0,.212,0,1.448,.055,.547,steel);
 b.fold(0,.881,0,1.65,.054,.71,ink);
 b.fold(0,.927,0,1.654,.051,.718,0xdda663);
 function parcel(x,base,z,w,d,h){
   const y=base+h/2;
   b.fold(x,y,z,w,h,d,0xb77b47);
   b.box(x,y+h/2,z,w*.985,.005,d*.982,0xd29b64);
   b.box(x,y+h/2+.004,z,w*.99,.004,.042,0xf5c98b);
   for(const side of sides)b.box(x+side*w*.5,y+h*.31,z,.005,h*.39,.042,0xe8b87a);
   b.box(x+.035,base+h+.007,z+.032,.179,.003,.098,white);
   for(let j=0;j<19;j++)b.box(x-.039+j*.005,base+h+.009,z+.03,j%4?.002:.004,.002,.052,ink);
   b.box(x+.094,base+h+.009,z+.027,.038,.002,.033,blue)
 }
 parcel(.52,.954,-.086,.441,.318,.288);
 parcel(.139,.954,-.102,.261,.253,.162);
 parcel(.354,.241,.016,.52,.424,.29);
 // Reusable insert cases, an opened drill sleeve and the packing list.
 for(let j=0;j<3;j++){
   const x=.137+j*.156;
   b.fold(x,.968,.193,.131,.027,.167,paint[j]);
   b.box(x,.982,.18,.115,.005,.117,navy);
   for(const dx of [-1,1])for(const dz of [-1,1]){
     b.box(x+.028*dx,.988,.18+.028*dz,.031,.008,.031,brass,0,.63);
     b.tube(x+.028*dx,.993,.18+.028*dz,.011,.003,ink)
   }
 }
 for(let j=0;j<3;j++){
   const z=.164+.039*j;
   b.tube(-.212,.966,z,.022,.232,steel,'x');
   b.tube(-.282,.966,z,.023,.093,brass,'x')
 }
 b.fold(-.596,.963,.012,.282,.015,.377,navy);
 b.box(-.596,.972,.012,.25,.004,.332,white);
 b.box(-.596,.978,-.144,.115,.01,.031,steel);
 b.sign('PACKING LIST',-.596,.976,-.087,.218,.04,'#142e41','white',0,true);
 for(let i=0;i<6;i++){
   b.box(-.62,.977,-.034+.029*i,.142,.003,.005,steel);
   b.box(-.508,.977,-.034+.029*i,.025,.003,.01,mint)
 }
 return b.done()
}

export function receivingHeader(){
 const b=new Parts();
 // Two separate legends stay readable in the wide shot and Walk.
 b.fold(0,2.443,0,3.164,.367,.08,ink);
 b.box(0,2.284,.045,3.14,.041,.012,brass);
 b.sign('RECEIVING',-.753,2.47,.042,1.582,.243,'#182937','#efb341');
 b.sign('TOOL CRIB',.801,2.47,.042,1.356,.241,'white','#12212b');
 return b.done()
}
