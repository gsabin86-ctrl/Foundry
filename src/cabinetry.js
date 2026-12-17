import * as T from 'three';
import {millLayout} from './mill-path.mjs';
import {catalog,tag,installed} from './shop.mjs';
import {swissFeeder} from './swiss-workholding.mjs';

const black=0x10161c,rubber=0x1d252d,carbon=0x273341,iron=0x44505c,steel=0x9eaab4,
 silver=0xc8d0d6,white=0xe7ebec,ivory=0xf3f4ef,seal=0x151b20,amber=0xf7b316;
const glass=new T.MeshPhysicalMaterial({color:0x4d7a85,metalness:.26,roughness:.118,clearcoat:.9,clearcoatRoughness:.082,transparent:true,opacity:.238,side:T.DoubleSide,depthWrite:false,forceSinglePass:true});
// Dried coolant on the lower edge of the window and narrow reflections
// across the top of the glass. Positions stay attached to the door.
glass.onBeforeCompile=shader=>{
 shader.vertexShader='varying vec2 glassPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n glassPoint=position.xy;');
 shader.fragmentShader='varying vec2 glassPoint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 cells=glassPoint*vec2(68.,59.);
   vec2 id=floor(cells);
   vec2 f=fract(sin(vec2(dot(id,vec2(12.31,34.7)),dot(id,vec2(35.62,19.28))))*43451.98);
   vec2 p=fract(cells)-.15-.7*f;
   float fade=1.-smoothstep(.1,.38,fwidth(cells.y));
   float wet=fade*step(.66,f.x)*(1.-smoothstep(-.55,.22,glassPoint.y));
   float edge=1.-smoothstep(.065,.118,length(p));
   float bead=edge*wet;
   diffuseColor.a+=bead*.22;
   diffuseColor.rgb+=vec3(.69,.827,.9)*bead*(.58+p.y*5.);
 `).replace('#include <opaque_fragment>',`
   vec3 ray=reflect(-normalize(vViewPosition),normal);
   float band=smoothstep(.36,.385,ray.y)*(1.-smoothstep(.395,.408,ray.y));
   outgoingLight+=vec3(.54,.68,.81)*band*.52;
   #include <opaque_fragment>
 `)
};
const painted=new T.MeshStandardMaterial({color:white,roughness:.36,metalness:.15});
const enamel=new T.MeshStandardMaterial({color:carbon,metalness:.24,roughness:.31});
const gasket=new T.MeshStandardMaterial({color:seal,roughness:.69});
const satin=new T.MeshStandardMaterial({color:silver,metalness:.83,roughness:.26});
const sides=[-1,1];
function fastener(b,x,y,z,r=.018){
 b.tube(x,y,z,r,.006,steel,'z');b.tube(x,y,z+.003,r*.54,.003,rubber,'z')
}
function slot(b,x,y,z,w,n,step=.028){
 for(let i=0;i<n;i++){
   b.box(x,y+i*step,z,w,.009,.009,black);
   b.box(x,y+i*step+.007,z+.006,w+.003,.008,.017,iron,.37)
 }
}
function rounded(path,x,y,w,h,r){
 const l=x-w/2,t=y+h/2,b=y-h/2,a=x+w/2;
 path.moveTo(l+r,b);path.lineTo(a-r,b);path.quadraticCurveTo(a,b,a,b+r);
 path.lineTo(a,t-r);path.quadraticCurveTo(a,t,a-r,t);
 path.lineTo(l+r,t);path.quadraticCurveTo(l,t,l,t-r);
 path.lineTo(l,b+r);path.quadraticCurveTo(l,b,l+r,b);
 return path
}
function fitted(parent,shape,material,x,y,z,depth=0){
 const geo=depth?new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSegments:3,bevelThickness:.003,bevelSize:.004,curveSegments:6}):new T.ShapeGeometry(shape);
 const mesh=new T.Mesh(geo,material);
 mesh.position.set(x,y,z);mesh.castShadow=mesh.receiveShadow=!!depth;
 parent.add(mesh);return mesh
}
// Front-facing coordinates for the left service panel. The complete
// assembly turns with the opening so +Z on the glass faces the aisle.
const plexi=new T.MeshPhysicalMaterial({color:0x85b7c3,metalness:.04,roughness:.12,clearcoat:.84,
 clearcoatRoughness:.07,transparent:true,opacity:.14,side:T.DoubleSide,depthWrite:false,forceSinglePass:true});
function magazineSide(m,Parts){
 const {w,h,d,color}=installed(m),{windowBottom,windowTop,windowWidth}=millLayout(m);
 const side=new Parts(),cx=.024,y=(windowBottom+windowTop)/2,a=windowWidth,b=windowTop-windowBottom;
 // Stamp the actual aperture through the liner and skin, then add the
 // recessed clear panel, retainer, gasket and captive screws.
 const panel=rounded(new T.Shape(),0,(h+.578)/2,d-.012,h-.589,.014);
 panel.holes.push(rounded(new T.Path(),cx,y,a+.049,b+.049,.081));
 fitted(side.root,panel,painted,0,0,-.074,.079);
 for(const [mat,gap,lip,z] of [[enamel,.03,.052,.007],[satin,.021,.012,.019],[gasket,0,.022,.013]]){
   const rim=rounded(new T.Shape(),cx,y,a+gap+lip,b+gap+lip,.057+(gap+lip)/2);
   rim.holes.push(rounded(new T.Path(),cx,y,a+gap,b+gap,.057+gap/2));
   fitted(side.root,rim,mat,0,0,z,.014)
 }
 const pane=fitted(side.root,rounded(new T.Shape(),cx,y,a+.012,b+.012,.061),plexi,0,0,.01);
 pane.name='Magazine window';
 // Fold the reveal back to the compartment on all four sides so
 // looking up from the aisle can't expose the surrounding cabinet.
 for(const s of sides){
   side.box(cx,y+s*(b/2+.006),-.036,a+.024,.018,.091,iron);
   side.box(cx+s*(a/2+.006),y,-.036,.018,b,.091,iron)
 }
 const cap=h-windowTop;
 side.box(0,h-cap*.39,.009,d-.009,cap*.72,.014,carbon);
 side.box(0,h-cap*.82,.01,d-.009,.022,.013,color);
 for(const s of sides){
   for(let j=-2;j<=2;j++){
     fastener(side,cx+s*(a/2+.032),y+j*b*.211,.023,.012);
     fastener(side,cx+j*a*.21,y+s*(b/2+.032),.023,.012)
   }
   const x=s*(d/2-.105);
   side.box(x,(h+.59)/2,.007,.007,h-.605,.008,iron);
   for(const v of [-1,0,1])fastener(side,x-s*.032,(h+.578)/2+v*(h-.8)/2,.009,.018);
   side.tube(cx+s*(a/2+.108),y,.015,.063,.018,iron,'z');
   side.tube(cx+s*(a/2+.108),y,.027,.049,.01,silver,'z');
   side.box(cx+s*(a/2+.108),y,.033,.024,.005,.003,black)
 }
 const label=windowBottom-.109;
 side.fold(cx,label,.015,.871,.088,.016,carbon);
 side.box(cx-.412,label,.024,.018,.052,.005,color);
 side.sign('TOOL MAGAZINE    /    30 + 1',cx+.012,label,.025,.764,.055,'#f6fbff','#273341');
 slot(side,-d*.273,.707,.44,8);
 const wall=side.done();wall.name='Left magazine wall';wall.rotation.y=-Math.PI/2;
 wall.position.x=-w/2;
 return wall
}
function door(b,x,bottom,z,w,h,dark,hand,paneHeight,paneWidth,pullHeight,swiss){
 // One stamping per leaf, a recessed polycarbonate panel, rubber seal and
 // separate metal retainer. The lip casts a real shadow into the aperture.
 // A standing operator looks over the bar centre, so extend the Swiss
 // sight glass upward while keeping the guide and catcher in view.
 const y=bottom+h/2,dy=swiss?.104:.044,r=Math.min(.074,paneWidth*.137);
 for(const [skin,offset,depth] of [[dark?enamel:painted,.049,.052],[satin,.036,.06],[gasket,.011,.068]]){
   const shape=offset===.049?rounded(new T.Shape(),0,0,w,h,.016):rounded(new T.Shape(),0,dy,paneWidth+offset+.04,paneHeight+offset+.04,r+.017);
   shape.holes.push(rounded(new T.Path(),0,dy,paneWidth+offset,paneHeight+offset,r+offset*.5));
   fitted(b.root,shape,skin,x,y,z,depth)
 }
 fitted(b.root,rounded(new T.Shape(),0,0,paneWidth+.027,paneHeight+.027,r),glass,x,y+dy,z+.034);
 for(const side of sides){
   b.box(x+side*(w*.5-.014),y,z+.056,.01,h-.019,.009,dark?iron:silver);
   for(const v of sides)fastener(b,x+side*(w*.5-.042),y+v*(h*.5-.038),z+.057,.014)
 }
 const px=x+hand*(w*.5-.054),py=swiss?y:1.277;
 for(const side of sides){
   b.soft(px,py+side*pullHeight*.5,z+.098,.052,.061,.105,rubber);
   b.tube(px,py+side*pullHeight*.5,z+.146,.044,.064,steel);
   b.tube(px,py+side*(pullHeight*.5-.041),z+.146,.037,.024,silver)
 }
 b.tube(px,py,z+.146,.033,pullHeight,rubber);
 b.box(x,bottom+.058,z+.055,w-.184,.007,.003,dark?iron:steel);
 if(!dark)b.box(x,bottom+.021,z+.056,w-.036,.016,.004,silver)
}

const screens=new Map();
function controllerScreen(kind){
 if(screens.has(kind))return screens.get(kind);
 const c=document.createElement('canvas');c.width=640;c.height=436;
 const g=c.getContext('2d'),rect=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h)};
 const type=(s,x,y,f=18,color='#e6f5ff')=>{g.fillStyle=color;g.font='bold '+f+'px Consolas, monospace';g.fillText(s,x,y)};
 rect(0,0,640,436,'#0e202b');rect(0,0,640,44,'#23536c');
 type('POS    '+catalog[kind].code+'      WORK  G54',15,30,22);type('MEM    100%',476,30,21,'#a0ffba');
 const axes={swiss:'XZCY',mill:'XYZ',turn:'XZ',five:'XYZBC'}[kind];
 [...axes].forEach((key,i)=>{
   rect(9,58+48*i,300,45,i%2?'#233744':'#2f4452');
   type(key,21,90+i*48,29,'#91e2fc');type([' -23.500','  16.214','   0.000','   4.106','  90.000'][i],104,90+48*i,31)
 });
 rect(321,58,306,250,'#182c35');
 for(const [i,line] of ['PROGRAM  /  0128','N40   G90 G54','N50   G00','N60   G01','N70   G03','N80   G01','N90   G00'].entries()){
   if(i===3)rect(322,66+33*i,304,32,'#346a85');type(line,337,88+33*i,21,i===0?'#ffda84':'#d1e9eb')
 }
 rect(9,316,618,54,'#264459');type('T 04     F  100%     S  100%     AUTO',21,350,24);
 ['POS','PROG','OFS','SYS','MSG','GRAPH'].forEach((k,i)=>{rect(10+i*105,384,96,42,i?'#375264':'#217e97');type(k,29+105*i,412,19)});
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
 const mat=new T.MeshBasicMaterial({map:tex,toneMapped:false});
 screens.set(kind,mat);return mat
}
function pendant(b,x,y,z,kind,Parts){
 const p=new Parts();
 // Hinge and swing arm at the operator's right.
 b.tube(x+.206,y+.054,z-.107,.073,.666,iron);
 for(const a of sides)b.box(x+.094,y+a*.241,z-.124,.26,.064,.076,carbon);
 p.fold(0,0,0,.472,.793,.149,carbon);
 p.fold(0,.002,.077,.446,.774,.022,black);
 p.fold(0,.201,.093,.408,.324,.012,rubber);
 const screen=new T.Mesh(new T.PlaneGeometry(.369,.251),controllerScreen(kind));
 screen.position.set(0,.222,.102);p.root.add(screen);
 p.box(0,-.101,.09,.414,.215,.009,iron);
 for(let i=0;i<10;i++)p.box((i-4.5)*.036,.065,.104,.029,.017,.014,i===0||i===9?steel:0x667887);
 for(let j=0;j<6;j++)for(let i=0;i<13;i++){
   const num=i>=7&&i<=9&&j<4;
   const u=(i-6)*.0302+(i>6?.004:-.004),v=-.019-j*.032;
   p.box(u,v,.101,.026,.025,.012,num?white:j===5?0x63849a:i>9?0x273440:0xb0bdc7);
   p.box(u,v+.002,.108,.009,.004,.002,num||i<7?iron:steel)
 }
 p.box(0,-.3,.093,.409,.151,.01,0x394755);
 for(const [i,u] of [-.15,-.055,.044,.15].entries()){
   p.tube(u,-.294,.105,i===3?.087:.075,.017,i===3?amber:i===0?silver:black,'z');
   p.tube(u,-.294,.123,i===0?.062:.047,.033,i===3?0xa21d13:rubber,'z');
   if(i===3)p.tube(u,-.294,.155,.061,.038,0xec2f1a,'z');
   else{
     p.box(u,-.277,.14,.005,.021,.003,white);
     for(let k=-4;k<=4;k++)p.box(u+Math.sin(k*.47)*.041,-.294+Math.cos(k*.47)*.041,.115,.002,.008,.002,silver,0,0,-k*.47)
   }
 }
 for(const s of sides){
   p.tube(.153+s*.024,-.232,.105,.022,.019,s===1?0x37b570:0xf49423,'z');
   for(const a of sides)fastener(p,s*.211,a*.371,.09,.011)
 }
 p.box(0,-.387,.084,.462,.016,.152,iron);p.box(0,-.382,.164,.46,.023,.012,carbon);
 const g=p.done();g.rotation.y=-.17;g.position.set(x,y,z);b.root.add(g)
}
// The molded lenses stay dark. A single illuminated sleeve moves between
// them, so a change can never leave two signals lit at once.
const lenses=[
 ['production',0x06442e,0x17ff66],
 ['idle',0x594310,0xffda0e],
 ['alarm',0x571314,0xff3025]
];
const lampGeometry=new T.CylinderGeometry(.054,.054,.073,32);
function haloTexture(){
 const n=64,data=new Uint8Array(n*n*4);
 for(let j=0;j<n*n;j++){
   const r=Math.hypot(j%n+.5-n/2,Math.floor(j/n)+.5-n/2)/(n/2);
   const alpha=.95*Math.exp(-22*r*r)+.29*Math.max(0,1-r)**2;
   // Three samples alphaMap from the green channel. One shared mask
   // supplies both the daylight halo and the two night reflections.
   data.set([255,Math.min(255,255*alpha),255,255],4*j)
 }
 const tex=new T.DataTexture(data,n,n);
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearFilter;tex.needsUpdate=true;
 return tex
}
const haloMap=haloTexture();
const signals=Object.fromEntries(lenses.map(([key,,color],i)=>[key,{
 height:.239+i*.093,
 lens:new T.MeshBasicMaterial({color,toneMapped:false,userData:{beacon:true}}),
 halo:new T.SpriteMaterial({color,alphaMap:haloMap,depthWrite:false,toneMapped:false,userData:{beacon:true}})
}]));
// Project a soft reflection onto the stepped lid. The two rectangles
// are clipped at the sheet metal edges so no color hangs over the side.
function lidSpill(w,d,x){
 const positions=[],uv=[],indices=[];
 function patch(right,y,back,front){
   const base=positions.length/3;
   const left=Math.max(-.91,-w/2-x+.005);
   for(const [u,v] of [[left,back],[left,front],[right,front],[right,back]]){
     positions.push(u,y,v);
     uv.push(.5+u/1.82,.5+v/1.82)
   }
   indices.push(base,base+1,base+2,base,base+2,base+3)
 }
 patch(w/2-x-.005,.003,-d/2+.006,d/2-.006);
 patch(w*.473-x-.002,.0385,-.02-.456*d,-.02+.456*d);
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geometry.setIndex(indices);
 return geometry
}
function mountTower(b,x,h,z){
 b.tube(x,h+.028,z,.129,.056,carbon);b.tube(x,h+.117,z,.04,.175,steel);
 b.tube(x,h+.19,z,.116,.026,black);
 for(const [key,c] of lenses){
   const y=h+signals[key].height;
   b.tube(x,y,z,.102,.093,rubber);b.tube(x,y,z,.104,.073,c);
   for(const t of [-1,0,1])b.tube(x,y+t*.019,z,.11,.004,c)
 }
 b.tube(x,h+.479,z,.117,.024,black);
 const lamp=new T.Mesh(lampGeometry,signals.idle.lens);
 lamp.userData.sharedGeometry=true;
 const halo=new T.Sprite(signals.idle.halo);
 const bloom=new T.Sprite(new T.SpriteMaterial(glow));
 bloom.userData.own=true;
 bloom.visible=lamp.visible=false;
 lamp.position.set(x+b.dx,h,z+b.dz);
 lamp.add(halo,bloom);b.root.add(lamp);
 return {lamp,halo,bloom,h}
}
const glow={alphaMap:haloMap,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
 toneMapped:false,userData:{beacon:true}};
// The CNC and its gate share one state, including during a paused
// interlock change. Only the CNC has a lid to reflect light onto.
export function tower(b,w,h,d){
 const x=w/2-.132,lights=[mountTower(b,x,h,0)];
 const spill=new T.Mesh(lidSpill(w,d,x),new T.MeshBasicMaterial(glow));
 spill.userData.own=true;spill.visible=false;
 lights[0].lamp.add(spill);
 let darkness=0,current='off';
 return {
   mountGate(parts,x,h,z){lights.push(mountTower(parts,x,h,z))},
   set(state){
     if(current===state)return;
     current=state;
     const signal=signals[state];
     for(const {lamp,halo,bloom,h} of lights){
       lamp.visible=state!=='off';
       if(!lamp.visible)continue;
       lamp.position.y=h+signal.height;
       lamp.material=signal.lens;halo.material=signal.halo;
       bloom.material.color.copy(signal.lens.color)
     }
     if(state==='off')return;
     spill.material.color.copy(signal.lens.color);
     spill.position.y=-signal.height
   },
   night(amount){
     if(darkness===amount)return;
     darkness=amount;
     for(const {bloom} of lights){
       bloom.visible=amount>0;
       bloom.material.opacity=.57*amount
     }
     spill.visible=amount>0;
     spill.material.opacity=.43*amount
   },
   frame(cam,unitsPerPixel){
     // A small, depth-tested bloom stays legible in the floor overview.
     // The lens dimensions do not change with the zoom.
     for(const {halo,bloom} of lights){
       halo.position.set(0,0,.068).applyQuaternion(cam.quaternion);
       halo.scale.setScalar(Math.max(.38+.09*darkness,unitsPerPixel*(32+4*darkness)));
       if(darkness){
         bloom.position.copy(halo.position);
         bloom.scale.setScalar(Math.max(1.56,unitsPerPixel*66))
       }
     }
   }
 }
}
function decal(b,x,y,z){
 b.box(x,y,z,.134,.092,.004,ivory);
 b.sign('⚠  CAUTION',x,y+.028,z+.003,.134,.033,'#151718','#ffb418');
 for(let j=0;j<4;j++)b.box(x-(j===3?.014:0),y+.003-j*.011,z+.003,j===3?.088:.114,.004,.002,rubber)
}

// The complete Z1 leaf turns around the knuckles by the feeder. All the
// skin, gasket, latch and return flanges travel with it, including the
// inner surface visible from the machine side of an open door.
function headstockLeaf(frame,Parts,left,width,y,h,f){
 const leaf=new Parts(),x=left+width/2,z=f+.078,pin=left+.026;
 for(const s of sides){
   frame.fold(x+s*(width/2-.026),y,f-.002,.05,h,.119,iron);
   frame.fold(x,y+s*(h/2-.024),f-.002,width-.082,.047,.119,iron);
   leaf.fold(x+s*(width/2-.046),y,f+.036,.022,h-.065,.049,steel);
   leaf.fold(x,y+s*(h/2-.046),f+.036,width-.075,.021,.049,steel);
   const hy=y+s*(h/2-.174);
   frame.fold(left+.017,hy,f+.061,.031,.12,.035,iron);
   leaf.fold(pin+.035,hy,z+.006,.071,.069,.015,steel);
   frame.tube(pin,hy,z,.019,.145,black);
   leaf.tube(pin,hy,z,.031,.072,steel);
   for(const k of sides){
     frame.tube(pin,hy+k*.054,z,.029,.031,silver);
     fastener(leaf,pin+.034+k*.014,hy,z+.014,.009)
   }
 }
 leaf.fold(x,y,f+.051,width-.022,h-.032,.024,rubber);
 leaf.fold(x,y,f+.069,width-.016,h-.02,.023,white);
 leaf.fold(x,y,f+.036,width-.109,h-.113,.018,silver);
 for(const k of sides){
   leaf.fold(x,y+k*.269,f+.021,width-.15,.025,.017,iron);
   for(const s of sides)leaf.tube(x+s*(width/2-.101),y+k*.269,f+.011,.013,.009,steel,'z')
 }
 leaf.sign('Z1    /    HEADSTOCK',x,y-.296,f+.082,width-.195,.06,'#273540','');
 const latch=left+width-.089;
 leaf.soft(latch,y,f+.083,.061,.216,.018,rubber);
 for(const dy of [-.074,.074])leaf.tube(latch,y+dy,f+.106,.026,.06,steel,'z');
 leaf.soft(latch,y,f+.137,.033,.184,.033,black);
 leaf.tube(latch,y-.129,f+.093,.032,.026,steel,'z');
 leaf.fold(latch+.02,y-.129,f+.015,.072,.019,.018,iron);
 slot(leaf,x,.762,f+.083,width-.161,5);
 decal(leaf,x,y+h/2-.174,f+.083);
 const panel=leaf.done(),hinge=new T.Group();
 hinge.name='Z1 service door';hinge.position.set(pin,0,z);
 panel.position.set(-pin,0,-z);hinge.add(panel);frame.root.add(hinge);
 return {hinge,reach:width-.03,set(u){
   hinge.rotation.y=-1.83*u*u*(3-2*u)
 }}
}

export function cabinet(b,m,Parts){
 const {w,d,h,color,code,label}=installed(m),right=w/2,left=-right,f=d/2;
 const swiss=m.kind==='swiss',turn=m.kind==='turn',five=m.kind==='five',mill=!turn&&!swiss;
 const base=.578,high=h-base,cy=base+high/2;
 b.shadow(0,0,w*1.7,d*1.74);
 b.fold(0,.159,0,w*.949,.215,d*.914,black);
 b.fold(0,.386,0,w,.354,d,rubber);
 b.box(0,.558,0,w-.01,.035,d-.012,steel);
 for(let i=0;i<4;i++){
   const x=left+w*(i+.5)/4;
   b.fold(x,.384,f,w/4-.009,.306,.03,carbon);
   if(i===3)slot(b,x,.291,f+.016,w/4-.176,6);
   if(i===1||i===2)b.soft(x,.444,f+.026,.153,.025,.041,black);
   for(const a of sides)fastener(b,x+a*(w/8-.031),.487,f+.018)
 }
 b.sign(m.id?tag(m):code,left+.242,.382,f+.02,.34,.103,'#f1f7f8','');
 for(const x of [left+.21,right-.21])for(const z of [-f+.15,f-.15]){
   b.tube(x,.038,z,.175,.063,black);b.tube(x,.088,z,.107,.066,steel)
 }
 b.box(0,cy,-f+.027,w,high,.059,white);
 b.box(0,cy,-f+.067,w-.09,high-.03,.019,0x778492);
 for(let i=0;i<3;i++){
   const x=left+w*(i+.5)/3;
   b.fold(x,cy,-f-.039,w/3-.017,high-.039,.072,0xd0d5d7);
   b.soft(x+w*.125,h*.56,-f-.086,.032,.198,.051,carbon);
   for(let k=0;k<8;k++)b.box(x,.696+k*.04,-f-.081,w/5,.011,.013,iron)
 }
 for(const s of sides){
   if(mill&&s<0)continue;
   const x=s*(right-.038);
   {
     b.box(x,cy,0,.073,high-.008,d-.009,iron);
     b.box(x-s*.044,cy,0,.014,high-.026,d-.07,0x8e9ba4);
     for(let j=0;j<3;j++){
       const z=d*((j+.5)/3-.5);
       b.fold(x+s*.043,cy,z,.023,high-.01,d/3-.007,j===0?0xcdd3d6:white);
       for(const t of sides)for(const y of [h-.06,.654])b.tube(x+s*.057,y,z+t*(d/6-.037),.014,.01,iron,'x')
     }
   }
   for(let i=0;i<10;i++)b.box(x+s*.057,.733+i*.033,-f*.67,.018,.012,d*.213,iron);
   b.box(x+s*.055,h-.267,0,.019,.038,d*.998,color);
   b.box(x-s*.063,cy,-f+.115,.071,high-.022,.066,steel)
 }
 const front=new Parts(),top=h-.291;
 if(turn){
   // The compact turret swings almost to the roof at full X clearance.
   // Keep the deep return behind the fascia and light the sweep from
   // either side. The lid overlaps the full-height side and rear walls.
   front.fold(0,h-.006,0,w-.006,.016,d-.006,white);
   front.box(0,h-.152,f-.007,w-.039,.286,.097,carbon);
   for(const side of sides){
     const z=side*(f-.154);
     front.fold(0,h-.025,z,w*.594,.026,.111,iron);
     front.glow(0,h-.04,z,w*.562,.008,.092,0xefffff)
   }
 }else{
   front.fold(0,h-.119,0,w,.238,d,white);
   for(let i=0;i<2;i++)front.glow(0,h-.249,(i-.5)*d*.52,w*.562,.025,.092,0xefffff)
 }
 front.fold(0,h-.113,f+.033,w,.213,.068,carbon);
 front.fold(0,h-.253,f+.046,w,.057,.09,color);
 front.box(0,h-.225,f+.078,w,.009,.009,steel);
 const name=swiss?'SL   /   Ø'+label:turn?'TC   /   '+label:(five?'MT':'VM')+'   /   '+label;
 front.sign(name,left+.564,h-.114,f+.07,.933,.128,'#f5f7f9','');
 front.sign('F O U N D R Y',right-.424,h-.115,f+.07,.664,.097,'#bdccd4','');
 if(swiss){
   // The raised canopy has a sloping wash-down liner. Its lower edge
   // stays above the full Y1 stroke. This trim leaves with the cutaway.
   const y=h-.388,z=-f+.173;
   front.fold(0,y,z,w-.172,.321,.034,steel,.52);
   front.box(0,y-.134,z-.066,w-.172,.028,.057,iron,.52);
   for(const hand of sides){
     const x=hand*.417;
     front.fold(x,y-.012,z+.021,.719,.094,.028,carbon,.52);
     front.box(x,y-.021,z+.037,.687,.067,.012,silver,.52);
     front.box(x,y-.026,z+.046,.635,.042,.01,0xd6edff,.52,0,0,false);
     for(const side of sides)fastener(front,x+side*.337,y-.024,z+.043,.011)
   }
 }
 front.box(0,.602,f+.054,w,.045,.113,iron);
 front.box(0,.643,f+.059,w,.037,.138,silver);
 front.box(0,.665,f+.065,w,.016,.083,black);
 const lip=swiss?right-.405:turn?.665:five?.226:.203,side=swiss?.529:turn?.739:.621;
 const start=left+lip,end=right-side,mid=(start+end)/2;
 const H=top-.675,Y=.675+H/2;
 for(const [x,size] of [[left+lip/2,lip],[right-side/2,side]]){
   if(swiss&&x<0)continue;
   front.fold(x,Y,f+.012,size-.005,H,.078,white);
   for(const a of sides)for(const v of sides)fastener(front,x+a*(size/2-.034),Y+v*(H/2-.029),f+.053,.014)
 }
 if(turn){
   for(const a of sides)front.box(left+.322,Y+.4*a,f+.057,.539,.017,.019,silver);
   front.fold(left+.332,Y,f+.062,.493,.637,.021,0xd1d7db);
   slot(front,left+.33,Y-.253,f+.076,.363,7);
   front.soft(left+.508,Y+.132,f+.092,.023,.172,.051,carbon)
 }else if(!swiss)slot(front,left+lip/2,.736,f+.053,lip-.061,5);
 if(!swiss)decal(front,left+lip/2,top-.174,f+.061);
 const hatch=swiss?headstockLeaf(front,Parts,left,lip,Y,H,f):null;
 const twin=mill||installed(m).twin,doors=[];
 for(let i=0;i<(twin?2:1);i++){
   const width=(end-start)/(twin?2:1);
   const leaf=new Parts();
   door(leaf,start+(i+.5)*width,.68,f+.051,width-.016,H-.012,swiss||five,i===0?1:-1,
     H*(swiss?.704:turn?.683:five?.74:.707),width*(twin?.745:swiss?.808:.78),mill?.601:swiss?.457:turn?.53:.349,swiss);
   const section=leaf.done();doors.push(section);front.root.add(section)
 }
 front.box(mid,top+.001,f+.076,end-start,.018,.079,rubber);
 const py=swiss?1.367:turn?1.312:1.435;
 pendant(front,right-side*.5,py,f+.202,m.kind,Parts);
 if(mill){
   front.sign(five?'B   /   C':'X   Y   Z',right-.312,top-.192,f+.056,.35,.08,'#253342','');
   slot(front,right-.314,top-.416,f+.055,.376,5)
 }
 front.fold(0,h+.011,-.02,w*.946,.053,d*.912,iron);
 if(mill){
   const u=five?.058:-.131;
   front.fold(u,h+.114,-.197,five?1.055:1.319,.223,d*.646,white);
   front.fold(u,h+.274,-.338,.721,.198,.722,iron);
   front.fold(u,h+.38,-.338,.646,.035,.669,black);
   front.tube(u,h+.422,-.338,.426,.084,silver);
   front.tube(u,h+.465,-.338,.378,.012,rubber);
   for(let j=0;j<7;j++)front.box(u,h+.478,-.338,.385,.009,.011,steel,0,Math.PI*j/7);
   if(five){
     front.tube(.779,h+.117,-.353,.896,.182,carbon);
     front.tube(.779,h+.214,-.353,.772,.027,silver);
     front.tube(.779,h+.242,-.353,.215,.043,iron)
   }
 }else{
   front.fold(.146,h+.124,-.078,swiss?.716:1.021,.195,.49,white);
   for(let i=0;i<9;i++)front.box(-.111+i*.064,h+.222,-.106,.037,.013,.312,iron);
   for(const a of sides)front.box(a*.591,h+.053,.01,.071,.046,d*.794,steel)
 }
 const signal=tower(front,w,h,d);
 const cover=front.done();
 cover.signal=signal;cover.hatch=hatch;
 if(mill){
   cover.sideWall=magazineSide(m,Parts);
   cover.sideWall.position.x+=b.dx;
   cover.sideWall.position.z=b.dz;
   b.root.add(cover.sideWall)
 }
 cover.open=value=>doors.forEach((o,i)=>o.position.x=(i?1:-1)*.58*value);
 cover.position.set(b.dx,0,b.dz);b.root.add(cover);
 return cover
}

// Feeder coordinates in the machine's frame. The first channel is
// coaxial with the spindle. The open reserve bed slopes toward it.
export function magazineBed(m){
 const r=m.stock.diameter*.0254/2;
 const x=m.kind==='turn'?Math.min(-3.48,-installed(m).w/2-1.97):swissFeeder.x;
 const spindle=1.247,slope=.092,low=spindle-r;
 return {x,spindle,slope,low}
}

export function magazine(b,m){
 const c=catalog[m.kind].color,{x:mid,spindle,slope,low}=magazineBed(m);
 b.shadow(mid,0,5.25,1.49);
 for(const x of [mid-(installed(m).twin?1.39:1.532),mid,mid+1.532]){
   b.fold(x,.094,0,.464,.113,.916,carbon);b.fold(x,.538,0,.272,.833,.489,iron);
   for(const d of sides){
     b.tube(x,.054,d*.364,.123,.092,rubber);b.tube(x,.155,d*.364,.056,.023,steel);
     b.box(x+d*.136,.542,0,.021,.773,.513,silver)
   }
   b.fold(x,.537,.253,.245,.698,.024,white);slot(b,x,.279,.269,.172,5)
 }
 b.fold(mid,1.054,0,swissFeeder.width,.291,.86,carbon);
 const end=mid+1.855,spout=-installed(m).w/2+.018;
 if(m.kind==='turn')b.tube((spout+end)/2,spindle,0,.147,spout-end,steel,'x');
 b.tube(end+.016,spindle,0,.187,.032,iron,'x');
 b.fold(mid,1.087,.417,3.781,.378,.118,white);
 b.box(mid,.985,.479,3.78,.057,.009,c);
 b.fold(mid,1.223,-.303,3.781,.218,.258,white);
 b.box(mid,1.339,-.319,3.691,.014,.171,c);
 b.fold(mid,low-.014,0,3.751,.028,.073,steel);
 b.fold(mid,1.192,0,3.751,.051,.064,iron);
 b.fold(mid,low+.024,-.057,3.733,.096,.029,iron);
 b.fold(mid,1.282,.436,3.78,.029,.081,carbon);
 for(const k of [-1,1]){
   b.fold(mid+k*1.871,1.237,.061,.031,.155,.661,iron);
   b.fold(mid+k*1.871,1.314,.232,.043,.012,.317,amber)
 }
 // Individual support fingers leave space around the operator's
 // grip. No dummy stock or cross-braces over the magazine opening.
 for(const offset of [-1.688,-1.181,-.697,0,.697,1.181,1.688]){
   const x=mid+offset,rot=-Math.atan(slope);
   b.fold(x,1.2,.219,.066,.071,.249,carbon,rot);
   b.fold(x,low+.223*slope-.022,.223,.096,.032,.35,iron,rot);
   b.box(x,low+.223*slope-.003,.223,.085,.006,.35,steel,rot);
   b.fold(x,low+.019,.051,.054,.057,.022,rubber);
   b.tube(x,low+.031,.051,.023,.059,silver,'x');
   fastener(b,x,1.231,.476)
 }
 for(const x of [mid-1.129,mid+1.129])slot(b,x,1.061,.481,.478,5);
 b.sign('MAGAZINE   /   12 FT',mid,1.127,.481,1.037,.134,'white','#273341');
 decal(b,mid+1.554,1.132,.482)
}
