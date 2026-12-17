import * as T from 'three';
import {Parts} from './models.js';
import {groundMetal} from './finish.js';

const black=0x141619,cap=0x24272c,iron=0x455059,steel=0x8c9ba6,light=0xc5cbd1,
 bronze=0xc59853,brass=0xe0b879,up=new T.Vector3(0,1,0),tau=2*Math.PI;

function metal(g,geo,color,metalness=.67,roughness=.33){
 const mat=new T.MeshStandardMaterial({color,metalness,roughness});
 if(metalness>.5)groundMetal(mat);
 const o=new T.Mesh(geo,mat);o.userData.own=true;o.receiveShadow=true;g.add(o);return o
}
function line(g,points,color,r){
 const pts=points.map(a=>new T.Vector3(...a));
 return metal(g,new T.TubeGeometry(new T.CatmullRomCurve3(pts),24,r,12,false),color,.24)
}
function bellows(g,count,r){
 const pts=[new T.Vector2(0,0)];
 for(let i=0;i<count;i++){
   pts.push(new T.Vector2(r-.011,i/count),new T.Vector2(r,(i+.43)/count),new T.Vector2(r,(i+.57)/count))
 }
 pts.push(new T.Vector2(r-.011,1),new T.Vector2(0,1));
 const o=metal(g,new T.LatheGeometry(pts,22),0x17191c,.05,.67);
 o.name='Flexible drive cover';
 return o
}
// The two links and the smaller feed tube pivot between the X and Y
// carriages. This keeps the entire line above the flexible way covers.
function arm(g){
 const a=new Parts();
 a.tube(0,.5,0,.022,1,black);
 a.tube(.019,.5,0,.008,.993,steel);
 for(const h of [.068,.906]){
   a.tube(0,h,0,.029,.067,iron);a.tube(.019,h,0,.011,.039,bronze)
 }
 const root=a.done();g.add(root);
 const dir=new T.Vector3();
 return (from,to)=>{
   dir.subVectors(to,from);
   root.position.copy(from);
   root.scale.y=dir.length();
   root.quaternion.setFromUnitVectors(up,dir.normalize())
 }
}
function drive(){
 const b=new Parts();
 b.fold(0,1.361,-.953,.185,.37,.371,cap);
 b.fold(0,1.557,-.937,.189,.172,.265,black);
 b.fold(0,1.62,-.959,.156,.076,.263,iron);
 b.tube(0,1.67,-.931,.067,.097,black);
 b.tube(0,1.711,-.931,.06,.084,iron,'x');
 b.tube(0,1.375,-.792,.314,.104,black,'z');
 b.tube(0,1.375,-.744,.32,.021,cap,'z');
 for(let i=0;i<7;i++)b.box(0,1.538+.014*i,-.799,.146,.006,.01,iron);
 for(const sign of [-1,1]){
   b.tube(sign*.096,1.37,-.951,.29,.024,black,'x');
   b.tube(sign*.083,1.63,-.85,.019,.033,light,'x')
 }
 return b.done()
}
function carriage(){
 const b=new Parts();
 b.tube(0,1.375,.009,.281,.292,cap,'z');
 b.tube(0,1.375,-.127,.301,.025,black,'z');
 b.tube(0,1.375,.154,.287,.026,black,'z');
 b.tube(0,1.375,.169,.262,.008,cap,'z');
 for(let i=0;i<8;i++)b.tube(.12*Math.cos(tau*i/8),1.375+.12*Math.sin(tau*i/8),.174,.009,.004,iron,'z');
 b.sign('OMAX',0,1.401,.174,.224,.068,'#f7f7f7','#24272c');
 b.sign('55100',0,1.347,.174,.119,.036,'#a9b4bd','#24272c');
 b.box(0,1.298,.179,.084,.042,.007,0xffc516);
 b.sign('⚠',0,1.298,.184,.065,.035,'#151818','#ffc516');
 b.fold(0,1.274,-.029,.138,.305,.116,iron);
 b.fold(0,1.168,-.006,.124,.073,.098,cap);
 b.tube(0,1.122,0,.09,.046,iron);
 b.tube(0,1.097,0,.092,.011,black);
 b.tube(0,1.514,-.069,.087,.091,iron);
 b.tube(0,1.555,-.069,.048,.071,iron,'x');
 b.tube(.165,1.31,-.071,.053,.097,steel,'x');
 // Metering chamber, abrasion-resistant hose and vent.
 b.tube(.202,1.318,-.071,.087,.181,0x814934);
 b.tube(.202,1.411,-.071,.101,.032,cap);
 b.tube(.202,1.441,-.071,.031,.044,steel);
 b.tube(.202,1.222,-.071,.096,.021,iron);
 b.tube(.202,1.202,-.071,.053,.022,bronze);
 b.box(.202,1.313,-.027,.026,.123,.007,0xb3784c);
 b.box(.208,1.314,-.022,.004,.12,.002,0xe0c3a8);
 for(let i=0;i<9;i++)b.box(.193,1.361-i*.012,-.022,i%4?.007:.016,.002,.002,0xe4d4b9);
 line(b.root,[[.202,1.463,-.071],[.201,1.488,-.071],[.121,1.527,-.071],[.037,1.515,-.071]],black,.01);
 line(b.root,[[.202,1.193,-.071],[.201,1.167,-.071],[.159,1.143,-.022],[.113,1.164,.007],[.085,1.196,.009]],steel,.009);
 b.tube(.08,1.218,.011,.026,.059,iron);
 b.tube(.08,1.197,.011,.033,.011,bronze);
 b.tube(.061,1.214,.011,.024,.05,iron,'x');
 return b.done()
}
function focuser(){
 const b=new Parts(),g=b.root;
 // The orifice body, hex unions, carbide mixing tube and wear tip share
 // the same tool axis. The pressure line and abrasive enter separately.
 const ring=(lo,hi,bot,top,col,n=36)=>{
   const o=metal(g,new T.CylinderGeometry(top/1000,bot/1000,(hi-lo)/1000,n),col,.8,.26);
   o.position.y=(lo+hi)/2000
 };
 ring(0,7,1.8,3.6,iron);
 ring(7,23,3.6,3.6,steel);
 ring(23,26,3.6,6.6,light);
 ring(26,39,6.6,8.2,steel,6);
 ring(39,55,10.3,10.3,light,6);
 ring(55,59,10.1,12.3,iron);
 ring(59,87,12.3,12.3,steel);
 ring(87,102,15.5,15.5,light,6);
 ring(102,107,13.4,13.4,black);
 ring(107,226,18,18,steel);
 for(const h of [.024,.037,.062,.084,.109,.111])b.tube(0,h,0,h<.03?.01:h<.039?.017:h<.087?.025:.037,.0016,iron);
 b.tube(.021,.073,0,.014,.022,bronze,'x');
 b.tube(.027,.073,0,.019,.008,brass,'x');
 line(g,[[.031,.073,0],[.068,.076,.003],[.081,.095,.008],[.08,.119,.011]],steel,.005);
 b.tube(.08,.119,.011,.018,.024,bronze);
 b.tube(.08,.123,.011,.02,.005,iron);
 b.tube(.08,.192,.011,.012,.149,steel);
 line(g,[[-.012,.081,0],[-.044,.085,0],[-.053,.117,-.004],[-.031,.153,-.027]],black,.005);
 return b.done()
}

export function jetGantry(root){
 const movingX=drive(),movingY=carriage(),head=focuser();
 movingX.name='X carriage';movingY.name='Y arm';head.name='Abrasive mixing head';
 root.add(movingX);movingX.add(movingY);movingY.add(head);
 const left=bellows(root,60,.136),right=bellows(root,68,.136),armCover=bellows(movingX,52,.134);
 left.position.set(-1.171,1.37,-.951);right.position.set(2.043,1.37,-.951);
 left.rotation.z=-Math.PI/2;right.rotation.z=Math.PI/2;
 armCover.position.set(0,1.375,-.735);armCover.rotation.x=Math.PI/2;
 const rear=arm(movingX),front=arm(movingX);
 const a=new T.Vector3(0,1.711,-.931),hinge=new T.Vector3(),c=new T.Vector3();
 const joint=metal(movingX,new T.CylinderGeometry(.029,.029,.062,18),iron);
 joint.rotation.z=Math.PI/2;
 return (x,y,z)=>{
   movingX.position.x=x;movingY.position.z=z;head.position.y=y;
   left.scale.y=Math.max(.001,x-.104-left.position.x);
   right.scale.y=Math.max(.001,right.position.x-x-.104);
   armCover.scale.y=Math.max(.001,z-.134-armCover.position.z);
   c.set(0,1.555,z-.069);
   const dy=c.y-a.y,dz=c.z-a.z,d=Math.hypot(dy,dz);
   const height=Math.sqrt(1.466**2-d*d/4);
   hinge.set(0,(a.y+c.y)/2+height*dz/d,(a.z+c.z)/2-height*dy/d);
   joint.position.copy(hinge);rear(a,hinge);front(hinge,c)
 }
}
