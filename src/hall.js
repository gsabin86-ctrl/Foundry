import * as T from 'three';
import {pickBox} from './picking.js';
import {Parts} from './models.js';
import {ft,pitch} from './shop.mjs';

// Metres, +Z facing the interior of the shop from the production board.
const wall=0xd7e0e4,upper=0xe6eef0,flashing=0x9baeb8,frame=0x334b5c,steel=0x637989,base=0x223645;
const amber=0xf5ad28,teal=0x13988b,white=0xdde8e9,glass=0x83b1c5;
const half=Math.PI/2;
const spanCount=w=>Math.max(1,Math.round(w/pitch));
const edgeStart=s=>s<0?8.48:pitch+2.013;
// The south receiving jamb shares the chip-yard post. Long stock
// enters broadside, so leave space for the entire 12 ft bundle.
export const receivingRadius=2.095;

function backWall(b,W,D){
 const n=spanCount(W),bay=W/n;
 b.at(0,-D/2);
 b.box(0,2.006,0,W,4.012,.184,wall);
 b.box(0,.573,.096,W-.016,1.146,.044,steel);
 b.box(0,1.176,.128,W,.067,.046,teal);
 b.box(0,.095,.129,W-.03,.19,.087,base);
 b.box(0,4.039,0,W+.22,.227,.356,frame);
 b.box(0,4.155,0,W+.256,.041,.401,flashing);
 // Top glazing runs between the structural columns. The glass and mullions are recessed.
 for(let j=0;j<=n;j++){
   const x=-W/2+bay*j;
   b.box(x,2.01,.146,.129,4.022,.239,frame);
   b.box(x,2.025,.271,.227,4.059,.039,steel);
   b.box(x,.569,.176,.29,1.138,.289,amber);
   for(const y of [.213,.927])b.box(x,y,.179,.302,.116,.3,base);
   b.box(x,.047,.185,.404,.094,.358,base);
   if(j===n)continue;
   const mid=x+bay/2;
   b.box(mid,2.955,.099,bay-.124,1.391,.03,glass);
   b.box(mid,3.508,.126,bay-.153,.213,.014,0xdce6e7);
   b.box(mid,2.434,.127,bay-.153,.312,.018,0x8c9da8);
   for(const y of [2.251,2.635,3.415,3.669])b.box(mid,y,.154,bay-.141,.059,.082,white);
   for(let k=1;k<8;k++){
     const a=x+bay*k/8;
     b.box(a,1.169,.105,.026,2.129,.049,flashing);
     if(k%2===0)b.box(a,2.953,.161,.066,1.452,.089,white)
   }
   // A service drop, its junction box, and a legible control face.
   const X=x+.316;
   b.tube(X,2.423,.188,.046,2.814,flashing);
   b.soft(X,1.432,.204,.292,.442,.152,base);
   b.box(X,1.44,.284,.228,.364,.028,white);
   b.box(X,1.503,.31,.119,.04,.033,frame);
   b.tube(X,1.376,.313,.067,.045,0xd74232,'z');
   for(const side of [-1,1])b.box(X,2+side*.272,.161,.089,.042,.104,frame);
   if(Math.abs(mid)>3.9){
     b.box(mid,3.883,.239,2.412,.123,.173,base);
     b.glow(mid,3.824,.291,2.285,.041,.112,0xeafaff)
   }
 }
 for(const y of [3.764,3.835])b.tube(0,y,.183,.048,W,flashing,'x')
}

// Build view follows a cutaway at the kick rail, with full-height walls only in walk mode.
export function shell(b,W,D){
 backWall(b,W,D);
 for(const s of [-1,1]){
   const start=edgeStart(s),length=D-start;
   b.at(s*W/2,0);
   b.box(0,.317,start/2,.186,.634,length,frame);
   b.box(0,.655,start/2,.219,.064,length-.012,flashing);
   b.box(-s*.094,.104,start/2,.054,.201,length-.022,base);
   const pier=s<0?pitch/2+.16-receivingRadius:1.306;
   b.box(0,1.98,-D/2+pier/2,.182,3.959,pier,wall);
   if(s>0)b.box(0,1.98,-D/2+5.02,.18,3.959,.315,wall);
   for(let z=-D/2+start;z<D/2-.15;z+=pitch){
     b.box(0,.486,z,.25,.962,.223,steel);
     b.box(0,.419,z,.275,.786,.253,amber);
     b.box(0,.067,z,.289,.117,.28,base)
   }
 }
 b.at(0,0)
}

export function doorway(b,x,z,loading,vendor=false){
 const side=x<0?1:-1,c=vendor?0x8857ca:loading?amber:0x1dbda0;
 const h=vendor?2.966:3.425,r=vendor?1.31:loading?receivingRadius:1.84;
 const name=vendor?'OUTSOURCE':loading?'RECEIVING':'SHIPPING';
 b.at(x,z);
 const id=vendor?'pack:-1':loading?'stock':'shipping',label=vendor?'Outside processing':loading?'Receiving':'Shipping';
 pickBox(b.root,id,label,x,h+.27,z,.51,.555,r*2+.37);
 for(const t of [-1,1])pickBox(b.root,id,label,x,h/2,z+t*r,.32,h,.247);
 // Overhead rolling door with guide rails, lower slats, hood, drive drum and motor.
 b.box(0,h+.27,0,.439,.537,r*2+.297,base);
 b.box(0,h+.511,0,.485,.068,r*2+.371,steel);
 b.box(0,h+.037,0,.491,.084,r*2+.266,c);
 for(const t of [-1,1]){
   b.box(t*.225,h+.297,0,.038,.295,r*2+.248,frame);
   b.sign(name,t*.249,h+.281,0,vendor?2.169:2.825,.312,'white','#1c3342',t*half);
   b.box(t*.249,h+.281,-t*(r-.164),.034,.28,.128,c);
   b.box(t*.264,h+.355,t*(r-.232),.057,.108,.367,base);
   b.glow(t*.296,h+.355,t*(r-.232),.012,.061,.31,0x85f5c7);
   b.box(0,h/2,t*r,.311,h,.225,frame);
   b.box(0,h/2,t*(r-.116),.18,h-.008,.057,flashing);
   b.box(0,h/2,t*(r-.146),.089,h,.021,base);
   b.box(0,.728,t*r,.347,1.456,.239,c);
   for(let j=0;j<4;j++)b.box(0,.186+j*.337,t*r,.356,.134,.257,base);
   b.box(0,.026,t*r,.465,.052,.329,base);
   if(!vendor){
     const X=(loading&&t<0?.443:.643)*side,Z=t*(r-(loading?.026:.298));
     b.box(X,.026,Z,.333,.052,.329,base);
     b.tube(X,.476,Z,.169,.934,amber);
     b.tube(X,.947,Z,.176,.023,base);
     for(const Y of [.632,.816])b.tube(X,Y,Z,.173,.076,white);
   }
 }
 const a=-side*.235;
 b.tube(a,h+.088,r+.078,.226,.444,steel);
 b.tube(a,h+.251,r+.078,.241,.086,flashing);
 b.tube(side*.174,(h+1.502)/2,-r,.037,h-1.502,flashing);
 b.box(side*.196,1.454,-r,.084,.313,.169,steel);
 for(let k=0;k<3;k++)b.tube(side*.251,1.533-.08*k,-r,.044,.036,[0x37d9af,amber,0xe43e3e][k],'x');
 for(let i=0;i<4;i++)b.box(0,h-.036-.052*i,0,.09,.049,r*2-.269,flashing);
 b.box(0,h-.241,0,.134,.074,r*2-.259,base);
 b.box(0,.008,0,.398,.015,r*2-.277,steel);
 for(const s of [-1,1])b.box(.153*s,.017,0,.014,.006,r*2-.278,base)
}

function sideWall(b,s,W,D){
 const start=edgeStart(s),run=D-start;
 b.at(s*W/2,0);
 b.box(0,3.535,start/2,.148,5.785,run,wall);
 b.box(0,5.163,-D/2+start/2,.15,2.601,start,upper);
 b.box(0,3.691,-D/2+(s<0?6.731:6.598),.173,s<0?.443:.639,s<0?3.543:3.736,wall);
 b.box(-s*.074,.933,start/2,.056,.518,run,steel);
 b.box(-s*.087,1.222,start/2,.063,.079,run,teal);
 const n=Math.ceil(run/.77);
 for(let i=0;i<n;i++){
   const z=-D/2+start+i*run/n;
   b.box(-s*.089,3.733,z,.041,4.884,.034,flashing)
 }
 for(const y of [3.212,4.162,5.587]){
   b.box(-s*.117,y,start/2,.083,.117,run,frame)
 }
 for(let z=-D/2+start;z<D/2-.15;z+=pitch){
   b.box(-s*.062,3.619,z,.239,5.509,.104,frame);
   b.box(-s*.199,3.616,z,.042,5.494,.241,steel);
   const len=Math.min(D/2-z,pitch)-.398;
   if(len<1.4)continue;
   const mid=z+.188+len/2;
   b.box(-s*.129,4.866,mid,.057,1.178,len,glass);
   b.box(-s*.153,5.211,mid,.024,.43,len,0xdce6e7);
   for(const y of [4.274,4.984,5.466])b.box(-s*.176,y,mid,.064,.064,len,white);
   for(let j=-2;j<=2;j++)b.box(-s*.17,4.863,mid+len*j/4,.061,1.247,.058,white);
   b.box(-s*.174,3.118,mid,.141,.138,1.91,base);
   b.glow(-s*.211,3.047,mid,.089,.036,1.818,0xe8f6ff)
 }
 for(const y of [3.515,3.636])b.tube(-s*.159,y,start/2,.068,run,flashing,'z')
}

function endWall(b,W,D){
 b.at(0,D/2);
 b.box(0,3.22,0,W,6.44,.151,wall);
 b.box(0,.577,-.085,W,1.154,.041,steel);
 b.box(0,1.202,-.121,W,.085,.04,teal);
 b.box(0,.107,-.133,W,.206,.084,frame);
 const n=spanCount(W);
 for(let j=0;j<n;j++){
   const mid=W*((j+.5)/n-.5);
   b.box(mid,4.46,-.102,W/n-.33,1.721,.078,glass);
   b.box(mid,4.997,-.145,W/n-.312,.604,.032,0xdce6e7);
   for(const y of [3.569,4.711,5.328])b.box(mid,y,-.176,W/n-.317,.076,.068,white);
   for(let i=-2;i<=2;i++)b.box(mid+(W/n-.32)*i/4,4.449,-.18,.073,1.784,.074,white);
   b.box(mid-W/n/2,3.132,-.165,.208,6.252,.163,frame);
   b.box(mid-W/n/2,.672,-.167,.242,1.344,.204,amber)
 }
 // Recessed personnel door between the cell line and the last return aisle.
 const x=3.926;
 b.box(x,1.176,-.152,1.316,2.352,.105,frame);
 b.box(x,1.14,-.209,1.204,2.275,.066,steel);
 b.box(x,1.628,-.251,.679,.638,.053,base);
 b.box(x,1.628,-.282,.589,.546,.018,glass);
 b.box(x,1.079,-.297,.998,.073,.102,flashing);
 b.box(x,2.563,-.201,.855,.324,.156,base);
 b.sign('EXIT',x,2.563,-.284,.769,.269,'white','#087257',Math.PI);
 for(const a of [-1,1])b.glow(x+a*.308,2.778,-.233,.15,.085,.074,0xffefcb)
}

// Only the walk camera sees the surroundings beyond the two yard aprons.
// The physical walls and door openings remain the cutaway model used by Build.
function surroundings(b,W,D){
 const sky=new T.SphereGeometry(172,40,48);
 const light=new T.Color(),horizon=new T.Color(),zenith=new T.Color();
 const vertices=sky.getAttribute('position'),colors=new T.BufferAttribute(new Float32Array(vertices.count*3),3);
 sky.setAttribute('color',colors);
 const dome=new T.Mesh(sky,new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide,depthWrite:false,toneMapped:false}));
 let theme;
 dome.userData.own=true;
 dome.renderOrder=-1;
 dome.onBeforeRender=()=>{
   const dark=document.documentElement.dataset.theme==='dark';
   if(theme===dark)return;
   theme=dark;
   horizon.set(dark?0x8aa5b8:0xf1f5f3);
   zenith.set(dark?0x152943:0x5482ab);
   for(let j=0;j<vertices.count;j++){
     const u=Math.max(0,vertices.getY(j)/172);
     light.copy(horizon).lerp(zenith,1-Math.exp(-u*4.2));
     colors.setXYZ(j,light.r,light.g,light.b)
   }
   colors.needsUpdate=true
 };
 b.root.add(dome);
 b.at(0,0);b.box(0,-.348,0,354,.426,354,0x687d8f);
 const road=-D/2+6.734;
 for(const s of [-1,1]){
   const edge=s*(W/2+23.5);
   b.at(edge,road);
   b.box(0,.087,0,.282,.406,62,steel);
   for(let j=-5;j<=5;j++){
     const z=j*5.833;
     b.box(0,.865,z,.134,1.716,.136,frame);
     if(j%2)continue;
     b.tube(s*.413,3.268,z,.133,6.676,steel);
     b.tube(s*.413,.693,z,.271,1.421,frame);
     b.beam([s*.411,6.166,z],[-s*.256,6.812,z],.092,.089,steel);
     b.box(-s*.564,6.817,z,.867,.114,.38,frame);
     b.glow(-s*.58,6.751,z,.783,.033,.34,0xe6f5ff)
   }
   for(const y of [.846,1.579])b.box(0,y,0,.067,.074,61.1,steel);
   for(let j=-1;j<=1;j++){
     const x=s*(36+6*Math.cos(j*5+s)),z=j*34+5*s,h=6.141+2.155*Math.cos(j*2.47);
     b.box(x,h/2,z,18,h,32,0x8c9da8);
     b.box(x,h,z,18.321,.176,32.121,frame);
     b.box(x,h+.643,z-4.112,3.884,1.193,2.876,steel);
     b.box(x-s*9,h*.701,z,.087,.941,30.192,0x536a7b);
     for(let i=-4;i<=4;i++){
       b.box(x-s*9.041,h*.701,z+3.333*i,.079,1.074,.121,flashing);
       if((j+i)%3===0)b.glow(x-s*9.069,h*.702,z+3.333*i+1.571,.024,.655,2.727,0xdbd7bb)
     }
   }
 }
 b.at(0,0)
}

// One batched plane mesh for all panes. A milk-glass gradient keeps
// the high windows readable without a second render of the yard.
function glazing(b,W,D){
 const vertices=[],colors=[];
 function pane(x,z,dx,dz,y,height){
   const lo=new T.Color(0xa5c6d8),hi=new T.Color(0x698caa);
   for(const [s,t] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
     vertices.push(x+dx*s,y+height*t,z+dz*s);
     const v=t?hi:lo;
     colors.push(v.r,v.g,v.b)
   }
 }
 const n=spanCount(W),length=W/n;
 for(let j=0;j<n;j++){
   const x=-W/2+length*j;
   pane(x+.136,-D/2+.15,length-.276,0,2.256,1.413);
   pane(x+.178,D/2-.18,length-.356,0,3.588,1.735)
 }
 for(const s of [-1,1]){
   const x=s*(W/2-.181);
   for(let z=-D/2+edgeStart(s);z<D/2-.15;z+=pitch){
     const len=Math.min(D/2-z,pitch)-.398;
     if(len>1.4)pane(x,z+.188,0,len,4.279,1.182)
   }
 }
 const panels=new T.BufferGeometry();
 panels.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 panels.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 const light=new T.Mesh(panels,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,toneMapped:false}));
 light.userData.own=true;
 light.onBeforeRender=(_,scene)=>light.material.color.setScalar(T.MathUtils.lerp(document.documentElement.dataset.theme==='dark'?.423:1.27,.019,scene.userData.night||0));
 b.root.add(light)
}

// Very soft spill around each LED diffuser. A single draw call covers the hall.
function lights(b,rows,girders,W,D){
 const map=document.createElement('canvas');map.width=256;map.height=96;
 const c=map.getContext('2d');
 c.shadowBlur=15;c.shadowColor='#c4ecff';c.fillStyle='#d8f3ff';
 for(let i=0;i<3;i++)c.fillRect(31,38,194,20);
 const tex=new T.CanvasTexture(map);tex.colorSpace=T.SRGBColorSpace;
 const card=new T.MeshBasicMaterial({map:tex,transparent:true,opacity:.27,blending:T.AdditiveBlending,depthWrite:false});
 const halos=new T.InstancedMesh(new T.PlaneGeometry(4.198,1.67),card,girders*rows);
 halos.userData.own=true;halos.userData.releaseGeometry=true;
 const matrix=new T.Matrix4().makeRotationX(half);
 for(let i=0;i<rows;i++)for(let k=0;k<girders;k++){
   const z=D*((i+.5)/rows-.5),x=W*((k+.5)/girders-.5);
   halos.setMatrixAt(i*girders+k,matrix.setPosition(x,5.298,z))
 }
 halos.onBeforeRender=(_,scene)=>{card.opacity=.27*(1-(scene.userData.night||0))};
 b.root.add(halos)
}

export function walkRoof(p){
 const b=new Parts(),W=p.width*ft,D=p.depth*ft;
 surroundings(b,W,D);glazing(b,W,D);
 sideWall(b,-1,W,D);sideWall(b,1,W,D);
 const end=new Parts();endWall(end,W,D);
 b.root.endWall=end.done();b.root.add(b.root.endWall);
 b.at(0,0);
 b.box(0,6.49,0,W,.163,D,upper);
 b.box(0,5.233,-D/2,W,2.399,.164,upper);
 // Cable conduits wrap around the entrance headers and meet the rear service spine.
 for(const h of [4.774,4.919])b.tube(0,h,-D/2+.176,.079,W-.379,flashing,'x');
 for(let x=-W/2+.449;x<W/2-.195;x+=1.527){
   b.box(x,5.28,-D/2+.093,.027,2.222,.047,flashing);
   b.box(x,4.837,-D/2+.146,.116,.331,.176,frame)
 }
 for(const s of [-1,1]){
   const z=-D/2+3.088;
   b.box(s*(W/2-.149),4.372,z,.132,.261,4.481,base);
   for(let j=0;j<3;j++)b.box(s*(W/2-.219),4.281+.082*j,z,.059,.029,4.31,flashing);
   for(let x=-4.112;x<3.861;x+=.598)b.box(s*(W/2-.099),5.216,-D/2+4.226+x,.062,2.282,.039,flashing);
   for(const a of [1.245,4.922,8.316])b.box(s*(W/2-.083),5.127,-D/2+a,.168,2.572,.144,frame);
   b.tube(s*(W/2-.207),4.774,-D/2+4.198,.077,8.149,flashing,'z');
   b.tube(s*(W/2-.207),4.116,-D/2+8.26,.079,1.382,flashing)
 }
 const girders=spanCount(W);
 const duct=W*(Math.round(girders*.829)/girders-.5);
 for(let i=0;i<girders*4;i++)b.box(W*(i/(girders*4)-.5),6.361,0,.063,.161,D,steel);
 // Longitudinal ventilation trunks, air drops, joint bands and suspended cable trays.
 for(const s of [-1,1]){
   const x=s*duct;
   b.box(x,5.736,0,.694,.574,D-.232,flashing);
   b.box(x+.298,5.421,0,.079,.029,D-.24,steel);
   for(let z=-D/2+1;z<D/2-.35;z+=pitch/2){
     b.box(x,5.726,z,.73,.628,.053,steel);
     for(const a of [-1,1])b.tube(x+a*.358,6.02,z,.023,.74,frame)
   }
   const tray=girders===4?s*.279:s*W*(Math.round(girders*.671)/girders-.5);
   for(const a of [-1,1])b.box(tray+a*.197,5.741,0,.049,.107,D,steel);
   b.box(tray,5.747,0,.369,.049,D,base);
   for(let z=-D/2+1;z<D/2;z+=pitch*.25)b.box(tray,5.685,z,.414,.033,.042,flashing)
 }
 // Exposed web and chord, pendant rods and twin strip luminaires.
 const rows=Math.max(2,Math.round(D/(pitch*.74))),length=D/rows;
 lights(b,rows,girders,W,D);
 for(let j=0;j<rows;j++){
   const z=(j+.5)*length-D/2;
   b.box(0,6.209,z,W,.327,.097,frame);
   for(const h of [6.032,6.371])b.box(0,h,z,W,.039,.239,steel);
   for(let k=0;k<girders;k++){
     const x=W*((k+.5)/girders-.5),width=Math.min(3.25,W/girders-.88);
     for(const a of [-1,1])b.tube(x+a*width*.364,5.721,z,.023,.641,steel);
     b.box(x,5.429,z,width,.114,.387,base);
     b.box(x,5.406,z,width-.049,.094,.411,flashing);
     for(const a of [-1,1])b.glow(x,5.338,z+.094*a,width-.154,.04,.148,0xf5fbff)
   }
   for(const s of [-1,1]){
     const x=s*duct;
     b.box(x,5.406,z-.811,.491,.126,.957,steel);
     b.box(x,5.337,z-.811,.422,.019,.867,base);
     for(let i=-3;i<=3;i++)b.box(x,5.316,z-.811+.113*i,.41,.051,.036,flashing,-.297)
   }
 }
 return b.done()
}
