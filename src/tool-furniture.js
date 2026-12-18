import * as T from 'three';
import {Parts} from './models.js';
import {surfaceCart,heightGauge} from './granite.js';
import {tag} from './shop.mjs';
import {millFeatures} from './mill-path.mjs';
import {drawing} from './workpieces.mjs';
import {toolKey,spareAt} from './tooling.mjs';

const rubber=0x17242e,black=0x0e1821,slate=0x344d62,iron=0x53697a,steel=0x94a6b4,
 chrome=0xd8e4e8,white=0xeff3f6,teal=0x00a999,gold=0xf3af1d,blue=0x226bbb,red=0xcf3032;
const pi=Math.PI,tau=2*pi;
function finish(b,name){
 const o=b.done();o.name=name;return o
}

// Swivels, forks and hubs sit under the frame, with toe brakes in front.
function casters(b,x,z){
 for(const side of [-1,1])for(const end of [-1,1]){
   const a=side*x,c=end*z;
   b.tube(a,.052,c,.104,.034,rubber,'x');
   b.tube(a,.052,c,.071,.036,steel,'x');
   b.tube(a,.052,c,.046,.038,slate,'x');
   for(const s of [-1,1])b.beam([a+s*.022,.052,c],[a+s*.022,.114,c-.022],.007,.028,steel);
   b.tube(a,.052,c,.018,.054,chrome,'x');
   b.tube(a,.116,c-.022,.065,.014,iron);
   b.fold(a,.126,c-.022,.071,.01,.076,steel);
   if(end>0)b.fold(a,.099,c+.037,.047,.008,.044,red,.24)
 }
}

// An issued spare occupies its drawing's numbered pocket. Preserve the
// ordering when a tool is returned. Allow six positions for a Swiss job.
function spares(b,m){
 const tools=drawing(m).tools;
 b.fold(.181,.967,-.048,.366,.018,.318,blue);
 b.box(.181,.977,-.048,.354,.004,.305,slate);
 tools.forEach((name,i)=>{
   const issued=spareAt(m,i),pitch=.35/Math.max(5,tools.length),x=.006+(i+.5)*pitch;
   b.fold(x,.98,-.066,pitch-.009,.005,.242,black);
   b.sign(toolKey(i),x,.98,.079,pitch-.008,.022,issued?'white':'#c0cbd3',issued?'#008878':'#263747',0,true);
   if(!issued)return;
   const dia=Number(name.match(/Ø([\d.]+)/)?.[1]||12)/1000,y=.983+dia/2;
   if(name.includes('insert')){
     b.fold(x,.989,-.108,.047,.014,.079,iron);
     if(name.startsWith('Round'))b.tube(x,.999,-.108,.029,.006,gold);
     else b.fold(x,.999,-.108,.023,.006,.023,gold,0,pi/4);
     b.tube(x,1.002,-.108,.008,.002,black)
   }else if(name.includes('blade')){
     b.fold(x,.989,-.062,.029,.013,.187,steel);
     b.box(x+.01,.996,-.15,.007,.003,.012,gold)
   }else if(name.includes('boring')){
     b.tube(x,y,-.059,dia,.199,iron,'z');
     b.fold(x+.006,y,-.156,dia*.84,.013,.022,steel);
     b.fold(x+.014,y+.008,-.157,.012,.005,.012,gold,0,pi/4)
   }else{
     const drill=name.includes('drill'),mill=name.includes('mill'),ream=name.includes('reamer');
     const h=drill?.085:ream?.06:.047,r=dia/2;
     b.tube(x,y,-.027,dia,.13,steel,'z');
     b.tube(x,y,-.092-h/2,dia,h,mill?0xe6b75c:chrome,'z');
     if(ream)for(let j=-1;j<=1;j++)b.box(x+j*r*.63,y+r*(j?.78:1),-.092-h/2,.001,.001,h,iron);
     else for(let j=0;j<6;j++){
       const z=-.092-h*(j+.5)/6;
       b.box(x,y+r*.86,z,r*1.51,.0016,h*.043,mill?0x725629:iron,0,-.49)
     }
   }
 });
 const count=m.spares?.length||0;
 b.sign(tag(m)+'   /   SPARES   '+count+' OF '+tools.length,.181,.959,.162,.357,.059,'white','#273d4b',0,true)
}

// A rolling chest with full travel drawer pulls, label pockets and a lock.
export function toolbox(m){
 const b=new Parts(),id=tag(m),enamel=0xa41d2a;
 b.shadow(0,0,.908,.494);
 casters(b,.339,.161);
 b.fold(-.027,.151,-.003,.85,.04,.472,black);
 b.fold(-.027,.538,-.008,.839,.741,.446,enamel);
 b.box(-.027,.514,.217,.795,.683,.016,black);
 let bottom=.18;
 for(const [i,h] of [.171,.125,.101,.085,.069,.069,.061].entries()){
   const top=bottom+h;
   b.fold(-.027,bottom+h/2,.224,.771,h-.005,.02,red);
   b.box(-.027,top-.017,.235,.755,.022,.004,rubber);
   b.fold(-.027,top-.012,.241,.754,.009,.014,chrome);
   b.box(-.318,top-.04,.235,.113,.021,.003,enamel);
   b.box(-.318,top-.04,.237,.103,.014,.002,white);
   b.box(-.357,top-.04,.239,.016,.011,.001,[gold,teal,blue][i%3]);
   for(let j=0;j<3;j++)b.box(-.314+j*.018,top-.04,.239,.014,.002,.001,iron);
   bottom=top
 }
 for(const s of [-1,1]){
   b.fold(-.027+s*.406,.519,.215,.028,.691,.031,enamel);
   b.box(-.027+s*.408,.518,.232,.012,.676,.006,rubber);
   b.fold(-.027+s*.411,.528,-.211,.019,.71,.038,rubber);
   b.fold(.41,.824,.148*s,.094,.022,.026,steel);
   b.tube(.387,.825,.148*s,.045,.022,rubber,'x')
 }
 b.tube(.441,.824,0,.031,.303,rubber,'z');
 b.tube(.327,.883,.218,.031,.018,chrome,'z');
 b.box(.327,.883,.229,.004,.017,.003,black);
 b.fold(-.188,.882,.228,.418,.048,.024,slate);
 b.sign(id+'   /   TOOLS',-.189,.882,.241,.409,.045,'#ffffff','#691d2b');
 b.fold(-.027,.918,-.002,.851,.025,.475,black);
 b.fold(-.027,.939,-.002,.854,.026,.477,0xc29463);
 b.fold(-.027,.955,-.002,.826,.006,.45,rubber);
 // Socket rail and a nested row of L keys on a non-slip liner.
 b.fold(-.234,.964,-.135,.363,.012,.06,iron);
 for(let i=0;i<9;i++){
   const d=.021+i*.0026,h=.031+i*.002,x=-.391+i*.031+i*i*.00117;
   b.tube(x,.97+h/2,-.135,d,h,chrome);
   b.tube(x,.979,-.135,d+.001,.003,iron);
   b.tube(x,.97+h,-.135,d*.67,.001,black)
 }
 b.fold(-.256,.966,.069,.053,.015,.181,red);
 for(let i=0;i<7;i++){
   const z=-.009+i*.026,r=.005+i*.0013,x=-.19+i*.014;
   b.tube(-.295+i*.007,.978,z,r,.21+i*.014,chrome,'x');
   b.tube(x,.978, z,r,.008,iron,'x');
   b.tube(-.4,.995,z,r,.034,chrome)
 }
 spares(b,m);
 return finish(b,id+' rolling toolbox')
}

// Turn one continuous profile for each holder, including the pull stud,
// taper, V flange and nose. All dimensions below are in millimetres.
function turnedSet(b,profile,positions,color){
 const shape=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r*.001,y*.001)),24);
 const mat=new T.MeshStandardMaterial({color,metalness:.72,roughness:.24});
 const mesh=new T.InstancedMesh(shape,mat,positions.length),place=new T.Matrix4();
 positions.forEach(([x,y,z],i)=>mesh.setMatrixAt(i,place.makeTranslation(x,y,z)));
 mesh.castShadow=mesh.receiveShadow=true;mesh.userData.own=true;b.root.add(mesh)
}

// The helical relief on each spare follows the cutter type in this job.
function flutes(b,positions,diameter,drill,point){
 const pts=[],tri=[],r=diameter*.0005,h=drill?.053:.037,n=drill?2:4;
 const width=n*6,steps=16;
 for(let k=0;k<=steps;k++){
   const t=k/steps;
   for(let j=0;j<width;j++){
     const a=t*h*.52/r+j*tau/width,rad=r*[1,1,.78,.46,.58,.81][j%6];
     pts.push(Math.cos(a)*rad,t*h,Math.sin(a)*rad);
     const i=k*width+j,next=k*width+(j+1)%width;
     if(k<steps)tri.push(i,i+width,next,next,i+width,next+width);
     else tri.push(i,(steps+1)*width,next)
   }
 }
 pts.push(0,h+point*.001,0);
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setIndex(tri);g.computeVertexNormals();
 const mat=new T.MeshStandardMaterial({color:drill?0xb6cbd2:0xe7bb65,metalness:.67,roughness:.24});
 const mesh=new T.InstancedMesh(g,mat,positions.length);
 positions.forEach(([x,y,z],i)=>mesh.setMatrixAt(i,new T.Matrix4().makeTranslation(x,y,z)));
 mesh.castShadow=mesh.receiveShadow=true;mesh.userData.own=true;b.root.add(mesh)
}

export function holderCart(m){
 const b=new Parts(),id=tag(m),head=m.kind==='five'?'BT40':'CT40',job=millFeatures(m);
 b.shadow(0,0,.727,.443);
 casters(b,.275,.14);
 for(const y of [.149,.448]){
   b.fold(0,y,0,.697,.035,.424,blue);
   b.box(0,y+.021,0,.646,.008,.384,rubber);
   for(const s of [-1,1])b.box(0,y+.025,s*.206,.676,.026,.012,blue)
 }
 for(const s of [-1,1]){
   for(const d of [-1,1]){
     b.fold(.325*s,.505,.177*d,.038,.72,.044,blue);
     for(const y of [.165,.462,.787])b.tube(.325*s,y,.199*d,.014,.008,chrome,'z')
   }
   b.beam([.325*s,.719,.177],[.325*s,.851,-.177],.031,.038,blue);
   b.fold(.325*s,.896,0,.029,.028,.371,chrome);
   b.tube(.325*s,.896,0,.037,.229,black,'z');
   b.fold(.325*s,.844,-.176,.036,.097,.038,chrome);
   b.fold(.325*s,.844,.176,.036,.097,.038,chrome)
 }
 // Store two short steel tool cases below the spare taper rack.
 for(const side of [-1,1]){
   const x=side*.154;
   b.fold(x,.213,-.01,.255,.079,.263,slate);
   b.fold(x,.266,-.01,.26,.034,.269,iron);
   b.box(x,.203,.13,.083,.017,.022,black);
   for(const d of [-1,1])b.box(x+.079*d,.248,.127,.025,.039,.013,steel)
 }
 const all=[],seats=[],mills=[],drills=[];
 for(let j=0;j<3;j++){
   const z=.135-j*.135,y=.751+j*.065;
   b.fold(0,y-.023,z,.625,.046,.126,slate);
   b.box(0,y-.008,z,.627,.012,.13,steel);
   for(let i=0;i<5;i++){
     const x=(i-2)*.118;
     seats.push([x,y,z]);
     if((j===1&&i===3)||(j===0&&i===1))continue;
     all.push([x,y,z]);
     const k=(i+j)%3;
     if(!k)continue;
     const dia=(k===1?job.paths[0]:job.holes[0]).diameter;
     const h=k===1?.015:.027;
     b.tube(x,y+.099+h/2,z,dia*.001,h+.002,k===1?0xe6bb63:steel);
     (k===1?mills:drills).push([x,y+.099+h,z])
   }
 }
 turnedSet(b,[[0,-87],[6,-87],[8,-85],[8,-80],[5,-77],[5,-72],[9,-71],[9,-64],[13,-63],
   [22,-3],[22,6],[31,6],[32,7],[32,10],[28,13],[28,16],[32,19],[32,24],[31,25],
   [22,25],[20,28],[16,44],[16,73],[14,75],[14,79],[0,79]],all,chrome);
 turnedSet(b,[[0,76],[18,76],[21,79],[21,93],[17,98],[11,100],[0,100]],all,iron);
 turnedSet(b,[[26,0],[43,0],[43,4],[41,7],[26,7],[26,0]],seats,gold);
 for(const [x,y,z] of seats){
   b.tube(x,y+.001,z,.051,.002,black);
   b.box(x,y-.038,z+.064,.045,.011,.002,white)
 }
 for(const [x,y,z] of all){
   for(const sign of [-1,1])b.box(x+sign*.03,y+.017,z,.005,.016,.014,black);
   b.tube(x,y+.082,z,.043,.004,rubber);
   b.tube(x,y+.1,z,.021,.0015,black)
 }
 flutes(b,mills,job.paths[0].diameter,false,0);
 flutes(b,drills,job.holes[0].diameter,true,job.holes[0].point);
 b.fold(0,.606,.179,.616,.091,.033,blue);
 b.sign(id+'    /    '+head+'    HOLDERS',0,.605,.197,.521,.063,'white','#185289');
 return finish(b,id+' '+head+' holder cart')
}

// The caliper slider carries the outside and inside moving jaws together.
function caliper(b,x,y,z){
 const opening=.064;
 b.fold(x+.171,y,z,.365,.014,.026,steel);
 b.box(x+.173,y+.008,z,.359,.003,.017,chrome);
 b.box(x+.375,y,z,.066,.006,.009,chrome);
 for(let i=0;i<=65;i++){
   const size=i%10?.004:.01;
   b.box(x+.005*i,y+.01,z+.007-size/2,.001,.001,size,iron)
 }
 for(const sign of [-1,1]){
   const a=x+(sign>0?opening:0);
   b.fold(a+.009*sign,y,z+.022,.019,.016,.051,steel);
   b.beam([a+.009*sign,y,z+.037],[a+.003*sign,y,z+.071],.009,.012,chrome);
   b.box(a+.003*sign,y,z+.078,.006,.011,.022,chrome);
   b.fold(a+.005*sign,y,z-.024,.011,.016,.042,steel);
   b.box(a+.009*sign,y,z-.043,.015,.009,.005,chrome)
 }
 const a=x+opening+.035;
 b.soft(a,y+.006,z,.113,.028,.061,black);
 b.fold(a,y+.021,z-.005,.091,.005,.033,0x9fbbbe);
 b.sign('64.00',a,y+.024,z-.005,.081,.028,'#102426','#b6c8c0',0,true);
 b.tube(a-.011,y,z-.037,.018,.013,steel,'z');
 b.tube(a+.018,y,z+.036,.018,.03,chrome,'x');
 for(let i=0;i<3;i++)b.fold(a-.031+i*.022,y+.022,z+.02,.014,.006,.009,[red,teal,gold][i])
}

function micrometer(b,x,y,z,r,color){
 // C-frame, fixed anvil, carbide contact pads and a coaxial spindle.
 for(let j=0;j<18;j++){
   const angle=pi*(j+.5)/18;
   b.box(x+r*Math.cos(angle),y,z+.013+r*Math.sin(angle),.19*r,.014,.014,color,0,pi/2-angle)
 }
 for(const s of [-1,1]){
   b.fold(x+s*r,y,z+.007,.016,.014,.029,color);
   b.tube(x+s*r,y,z,.019,.024,iron,'x')
 }
 b.fold(x,y,z+.012+r,r,.017,.018,black);
 b.box(x,y+.009,z+.012+r,.024,.002,.008,steel);
 b.tube(x-r+.016,y,z,.01,.018,chrome,'x');
 b.tube(x+r-.002,y,z,.01,.063,chrome,'x');
 b.tube(x+r+.027,y,z,.017,.043,steel,'x');
 b.tube(x+r+.068,y,z,.021,.044,chrome,'x');
 b.tube(x+r+.1,y,z,.013,.022,iron,'x');
 b.tube(x+r+.111,y,z,.015,.006,chrome,'x');
 b.tube(x+r+.049,y,z,.022,.005,iron,'x');
 b.box(x+r+.026,y+.009,z,.04,.001,.001,black);
 for(let j=0;j<9;j++){
   b.box(x+r+.011+j*.004,y+.0085,z+.002,.001,.001,j%4?.004:.009,black);
   b.tube(x+r+.063+j*.003,y,z,.0214,.001,steel,'x')
 }
 b.box(x+r+.005,y,z-.012,.006,.009,.016,black)
}

function dial(b,x,y,z){
 // The indicator stem follows the vertical plunger down to a test block.
 b.fold(x,y+.0265,z-.128,.114,.052,.109,iron);
 b.tube(x,y+.1465,z-.128,.018,.21,chrome);
 b.fold(x,y+.1475,z-.13,.051,.039,.045,slate);
 b.tube(x+.039,y+.1475,z-.129,.031,.036,black,'x');
 b.tube(x,y+.1475,z-.063,.012,.136,chrome,'z');
 b.fold(x,y+.0205,z,.087,.04,.068,steel);
 b.tube(x,y+.0815,z,.008,.083,chrome);
 b.tube(x,y+.0955,z,.015,.042,iron);
 b.tube(x,y+.1595,z,.101,.041,black,'z');
 b.tube(x,y+.1595,z+.021,.094,.006,chrome,'z');
 b.tube(x,y+.1595,z+.025,.086,.003,white,'z');
 for(let i=0;i<32;i++){
   const a=i*pi/16;
   b.box(x+.037*Math.sin(a),y+.1595+.037*Math.cos(a),z+.027,.0015,i%4?.004:.009,.001,black,0,0,-a)
 }
 b.box(x+.006,y+.1715,z+.028,.0024,.045,.001,red,0,0,-.464);
 b.tube(x,y+.1595,z+.028,.009,.004,black,'z')
}

function inspectionStand(b,w,d,y,label){
 surfaceCart(b,w,d,y,.117);
 b.sign(label,0,y-.167,d/2-.027,.304,.037,'#f7ffff','#126765')
}

function masters(b,x,y,z){
 for(let i=0;i<2;i++){
   const a=x+i*.095;
   b.tube(a,y+.0195,z,.081,.039,steel);
   b.tube(a,y+.0395,z,.071,.003,chrome);
   b.tube(a,y+.0415,z,.024+i*.018,.002,rubber)
 }
}

// The floor inspector needs the centre free for the lot's locator and
// a clear approach from +Z. All the tall instruments stay at the rear.
export function samplingTable(m,w,d,y){
 const b=new Parts(),id=tag(m);
 inspectionStand(b,w,d,y,'IPQC   /   '+id);
 heightGauge(b,.184,y,-.231);
 dial(b,-.259,y,-.125);
 masters(b,-.149,y,-.248);
 const front=d/2-.146;
 b.fold(0,y+.0045,front,.674,.009,.178,black);
 caliper(b,-.302,y+.017,front-.021);
 micrometer(b,.176,y+.02,front-.026,.044,teal);
 return finish(b,id+' in-process sampling table')
}

export function gaugeTable(m){
 const b=new Parts(),id=tag(m);
 b.shadow(0,0,.995,.565);
 inspectionStand(b,1,.57,.9765,id+'    /    INSPECTION');
 // Leave the middle of the granite clear for the removable locator.
 heightGauge(b,-.292,.9765,-.082);
 b.fold(-.244,.981,.146,.455,.009,.173,black);
 b.fold(.25,.981,.146,.437,.009,.173,black);
 caliper(b,-.432,.995,.127);
 micrometer(b,.098,.997,.106,.049,teal);
 micrometer(b,.316,.997,.121,.036,gold);
 dial(b,.39,.9765,-.057);
 masters(b,.185,.9765,-.167);
 return finish(b,id+' in-process gauge table')
}
