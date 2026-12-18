import * as T from 'three';

// Shop personnel use a metre-scale articulated skeleton. A single indexed,
// vertex-coloured surface for each rigid segment keeps draw counts low.
const V=T.Vector3,pi=Math.PI,tau=2*pi,sides=[-1,1],clamp=T.MathUtils.clamp;
const down=new V(0,-1,0);
const cotton=new T.MeshStandardMaterial({vertexColors:true,roughness:.78,metalness:.015});
const lenses=new T.MeshPhysicalMaterial({vertexColors:true,roughness:.13,metalness:.16,
 transparent:true,opacity:.28,depthWrite:false,clearcoat:1});
const ink=0x151d22,sole=0x15191b,stitch=0x7c8990,slate=0x33424c,amber=0xe79920,
 silver=0xb6c0be,trim=0x65d3be,ivory=0xf3f1e3;
const wardrobe=[
 // complexion, hair, shirt, yoke, trousers, hearing protection
 [0xc3845c,0x33271f,0x284660,0x183144,0x36424c,0xf2af14],
 [0x875039,0x201e1f,0x334c59,0x162c39,0x26384a,0xf59716],
 [0xe0a07a,0x593e2c,0x2a485a,0x1e3140,0x424b50,0xf8b223],
 [0xac6c4a,0x292322,0x255665,0x1b313c,0x344350,0xe98915],
 [0xd9a27b,0x402d28,0x425476,0x263856,0x313e50,0xf5ae18]
];
const pow=(x,k)=>Math.sign(x)*Math.pow(Math.abs(x),k);
const colors=new Map();
function tint(c){
 if(!colors.has(c))colors.set(c,new T.Color(c));
 return colors.get(c)
}
class Surface{
 constructor(){this.p=[];this.c=[];this.f=[]}
 point(p,c,m=1){
   const rgb=tint(c);
   this.p.push(p.x,p.y,p.z);this.c.push(rgb.r*m,rgb.g*m,rgb.b*m)
 }
 join(first,n,rings){
   for(let j=0;j<rings-1;j++)for(let i=0;i<n;i++){
     const a=first+j*n+i,b=first+j*n+(i+1)%n;
     this.f.push(a,a+n,b,b,a+n,b+n)
   }
   const last=first+(rings-1)*n;
   for(let j=1;j<n-1;j++)this.f.push(first,first+j,first+j+1,last,last+j+1,last+j)
 }
 // Cross sections from hem to collar, measured by height, half-width,
 // half-depth, fore/aft offset, local shade and lateral offset.
 loft(rows,color,n=16,k=1,shape){
   const first=this.p.length/3;
   for(const [y,w,d,z=0,m=1,x=0] of rows)for(let i=0;i<n;i++){
     const a=tau*i/n;
     const p=new V(x+w*pow(Math.sin(a),k),y,z-d*pow(Math.cos(a),k));
     const shade=shape?.(p,a)??1;
     this.point(p,color,m*shade)
   }
   this.join(first,n,rows.length)
 }
 oval(x,y,z,w,h,d,c,n=10,r=6,tilt=0){
   const rows=[];
   for(let i=0;i<=r;i++){
     const a=(i/r-.5)*(pi-.04),s=Math.cos(a);
     rows.push([y+h*Math.sin(a),w*s,d*s,z,.91+.085*Math.sin(a),x])
   }
   this.loft(rows,c,n,1,tilt?p=>{p.y+=tilt*(p.x-x)}:null)
 }
 pad(x,y,z,w,h,d,c,k=.34){
   const e=Math.min(h*.22,.005),a=w/2,b=h/2,f=d/2;
   this.loft([[y-b,a*.94,f*.94,z,.64,x],[y-b+e,a,f,z,.92,x],
     [y+b-e,a,f,z,1,x],[y+b,a*.94,f*.94,z,1.07,x]],c,12,k)
 }
 // A parallel-transport frame keeps piping and stitched seams continuous.
 cord(path,r,color,n=6){
   const points=path.map(v=>new V(...v)),first=this.p.length/3;
   let right=new V(1,0,0);
   points.forEach((p,i)=>{
     const f=points[Math.min(i+1,points.length-1)].clone().sub(points[Math.max(i-1,0)]).normalize();
     if(Math.abs(f.dot(right))>.99)right.set(0,1,0);
     const back=right.clone().cross(f).normalize();
     right=f.clone().cross(back).normalize();
     const rad=Array.isArray(r)?r[i]:r;
     for(let j=0;j<n;j++){
       const a=tau*j/n;
       this.point(p.clone().addScaledVector(right,rad*Math.sin(a)).addScaledVector(back,-rad*Math.cos(a)),color)
     }
   });
   this.join(first,n,path.length)
 }
 geometry(){
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
   g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));
   g.setIndex(this.f);g.computeVertexNormals();return g
 }
}
function node(geometry,material=cotton){
 const m=new T.Mesh(geometry,material);m.receiveShadow=true;return m
}
const gauss=(a,r)=>Math.exp(-a*a/(r*r));
function head(look,id){
 const [skin,hair,,dark,,muff]=look,b=new Surface(),glass=new Surface();
 // The origin is at the atlanto-occipital joint. Cheeks and eye sockets
 // are part of the same surface as the forehead and jaw.
 b.loft([[.012,.016,.024,-.059,.65],[.019,.035,.045,-.048,.84],[.028,.045,.061,-.035],
  [.042,.054,.076,-.017],[.056,.059,.082,-.012],[.069,.065,.086,-.008],
  [.083,.072,.09,-.004],[.097,.074,.091,-.002],[.106,.075,.094,-.001],
  [.117,.074,.096,0],[.13,.076,.097,.001],[.148,.077,.097,.003],
  [.168,.074,.095,.004],[.19,.068,.087,.006],[.21,.052,.068,.008],[.227,.012,.018,.01]],skin,40,.94,p=>{
    const x=Math.abs(p.x),y=p.y;
    if(p.z>-.04)return .83;
    const eye=gauss(x-.031,.022)*gauss(y-.101,.014);
    const cheek=gauss(x-.041,.021)*gauss(y-.079,.017);
    const brow=gauss(x-.032,.03)*gauss(y-.118,.007);
    const beard=gauss(y-.028,.029);
    p.z+=.009*eye-.005*cheek-.003*brow+.001*beard;
    return 1-.39*eye-.12*gauss(y-.061,.006)-beard*(id===0||id===3?.52:.09)
 });
 // Nose bridge and lips.
 b.loft([[.061,.005,.004,-.093,.66],[.065,.014,.009,-.097,.79],[.07,.014,.012,-.1],
   [.075,.011,.012,-.1],[.093,.008,.008,-.095],[.118,.007,.005,-.092]],skin,14);
 for(const s of sides){
   b.oval(.012*s,.066,-.098,.006,.005,.006,skin);
   b.oval(.009*s,.064,-.101,.003,.0015,.004,0x5d3225);
   b.oval(.031*s,.101,-.08,.013,.0044,.0056,0xd8c6ae,14);
   b.oval(.031*s,.101,-.0854,.0038,.004,.0015,0x2a2722);
   b.oval(.03*s,.102,-.087,.0008,.0007,.0004,ivory,6,4);
   b.cord([[.018*s,.101,-.086],[.029*s,.104,-.087],[.039*s,.103,-.085],[.045*s,.101,-.08]],[.0007,.0013,.0016,.001],hair);
   b.cord([[.012*s,.117,-.094],[.031*s,.119,-.093],[.05*s,.114,-.082],[.056*s,.11,-.074]],[.002,.004,.003,.001],hair);
   b.oval(.074*s,.084,.005,.012,.029,.017,skin);
 }
 const lip=id===1?0x70402f:0xaa6750;
 b.oval(0,.047,-.092,.019,.004,.004,lip,16);
 b.cord([[-.021,.048,-.092],[-.009,.046,-.095],[0,.045,-.096],[.009,.046,-.095],[.021,.048,-.092]],.0011,0x663930);
 // Cropped hairline, under the close-fitting cloth cap.
 b.loft([[.06,.057,.042,.037],[.104,.078,.078,.023],[.154,.08,.091,.013],[.201,.068,.079,.013]],hair,18,1,(p,a)=>{
   p.y+=Math.max(0,.14-p.y)*Math.max(0,Math.cos(a));p.z+=.009*Math.max(0,Math.cos(a));return .93+.07*Math.cos(a*7)
 });
 // Wraparound polycarbonate lenses, nose piece and ear stems.
 for(const s of sides){
   glass.oval(.035*s,.099,-.095,.035,.017,.008,0x7199a5,20,8);
   b.cord([[.005*s,.112,-.104],[.031*s,.115,-.101],[.063*s,.112,-.087],[.074*s,.11,-.062],[.08*s,.104,.017]],[.002,.003,.004,.005,.005],ink);
   b.cord([[.009*s,.094,-.106],[.002*s,.104,-.106]],.0023,ink);
   b.pad(.076*s,.108,-.047,.004,.005,.028,muff)
 }
 b.pad(0,.105,-.106,.012,.004,.004,ink);
 b.loft([[.142,.08,.101,.004,.68],[.147,.083,.103,.004],[.172,.084,.104,.004],
   [.194,.079,.096,.005],[.213,.067,.084,.006],[.232,.043,.052,.011],[.237,.012,.016,.011]],dark,22,1,(p,a)=>{
   const fold=Math.cos(a*6);p.y+=.0015*fold;return .927+.073*fold
 });
 b.oval(0,.233,.009,.011,.006,.01,ink);
 b.loft([[.139,.078,.053,-.107,.76],[.144,.079,.054,-.107]],dark,22,.73,p=>{p.y-=1.81*p.x*p.x+.16*(-p.z-.086)});
 // Hearing protection with soft seals and separate wire yokes.
 b.cord(Array.from({length:15},(_,j)=>[.094*Math.sin((j-7)*pi/14),.122+.122*Math.cos((j-7)*pi/14),.014]),.009,ink,8);
 for(const s of sides){
   b.oval(.083*s,.088,.009,.018,.056,.043,ink,14);
   b.oval(.095*s,.088,.009,.022,.055,.039,muff,14);
   b.oval(.112*s,.09,.009,.006,.035,.028,ink);
   b.pad(.118*s,.091,.009,.004,.013,.028,muff);
   for(const t of sides)b.cord([[s*.093,.156,.014],[s*.105,.129,.014+t*.03],[s*.11,.099,.013+t*.031]],.0035,ink)
 }
 return [b.geometry(),glass.geometry()]
}

// A small radial displacement at each fold breaks up specular seams while
// leaving the cuffs and attachment points at their measured diameters.
function wrinkle(p,a){
 const w=.32*Math.cos(7*a+p.y*7)+.38*Math.cos(5*a-p.y*19)+.30*Math.sin(82*p.y+a*2);
 p.x*=1+.048*w;p.z*=1+.065*w;return .965+.1*w
}
function jacket([skin,,cloth,dark]){
 const b=new Surface();
 b.loft([[.009,.155,.088,.003],[.029,.167,.11,.004],[.057,.171,.122,.001],
   [.068,.17,.117,0,.8],[.076,.166,.114,0,.73],[.096,.172,.122],
   [.123,.168,.116],[.162,.161,.107],[.232,.157,.111,-.005],[.317,.168,.118,-.01],
   [.393,.183,.125,-.01],[.451,.196,.108],[.49,.189,.095],[.515,.17,.08],
   [.537,.122,.066],[.557,.062,.051]],cloth,26,.86,(p,a)=>p.y>.441?1:wrinkle(p,a));
 b.loft([[.443,.202,.116],[.457,.206,.115],[.487,.212,.107],[.514,.192,.092],
    [.534,.143,.079],[.552,.094,.069]],dark,22,.83);
 b.loft([[.437,.204,.121],[.449,.206,.121]],stitch,22,.81);
 b.loft([[.515,.067,.071],[.588,.055,.057,-.012],[.632,.05,.054,-.02],[.66,.028,.034,-.017]],skin,16);
 b.loft([[.514,.083,.085],[.53,.083,.088],[.559,.079,.08],[.574,.069,.074]],dark,18,1,(p,a)=>{
   p.y-=.034*Math.max(0,Math.cos(a))**4
 });
 const placket=[[0,.054,-.121],[0,.108,-.12],[0,.18,-.113],[0,.249,-.122],[0,.343,-.136],
   [0,.4,-.142],[0,.464,-.117],[0,.52,-.089]];
 b.cord(placket,.005,ink);
 for(const [x,y,z] of placket.slice(1,-1))b.oval(x,y,z-.004,.004,.004,.002,stitch,6,4);
 for(const s of sides){
   b.cord([[s*.065,.542,-.064],[s*.042,.487,-.111],[s*.008,.518,-.095]],[.017,.013,.006],cloth);
   b.pad(s*.088,.356,-.124,.092,.084,.012,dark);
   b.pad(s*.088,.389,-.132,.097,.026,.007,cloth);
   b.oval(s*.088,.386,-.136,.004,.004,.002,silver,6,4)
 }
 b.pad(.085,.354,-.131,.064,.02,.004,ivory);
 b.pad(.065,.354,-.134,.015,.016,.002,trim);
 b.pad(.096,.354,-.134,.028,.003,.002,slate);
 b.cord([[-.078,.402,-.131],[-.078,.428,-.129]],.005,amber);
 b.loft([[.445,.202,.115],[.458,.205,.117]],trim,22,.81,(p,a)=>{
   p.z*=p.z>0?1.04:.92
 });
 // Back yoke patch.
 b.pad(0,.391,.119,.171,.045,.01,dark);
 b.pad(-.055,.391,.126,.015,.024,.003,trim);
 for(let i=0;i<4;i++)b.pad(-.028+.026*i,.391,.125,.019,.007,.002,stitch);
 return b.geometry()
}
function waist([,,,,trouser]){
 const b=new Surface();
 b.loft([[-.102,.119,.067,.018],[-.066,.158,.104,.018],[-.013,.177,.121,.01],
   [.04,.176,.122,.004],[.077,.167,.117]],trouser,18,.89,wrinkle);
 b.loft([[.036,.182,.134,.005],[.043,.185,.135,.004],[.081,.18,.13,.004]],ink,20,.85);
 b.pad(0,.059,-.132,.065,.041,.008,stitch);
 b.pad(0,.059,-.137,.046,.025,.005,ink);
 for(const s of sides){
   for(const t of sides)b.pad(s*.107,.057,t*.106,.023,.056,.013,trouser);
   b.pad(s*.079,-.028,.124,.107,.078,.018,darkPocket);
   b.pad(s*.079,.009,.136,.111,.017,.005,trouser)
 }
 b.pad(.177,.007,.033,.051,.112,.083,ink);
 b.pad(.206,.016,.033,.009,.075,.064,darkPocket);
 b.pad(.213,.04,.033,.008,.01,.042,amber);
 return b.geometry()
}
const darkPocket=0x222e39;
function thigh([,,,,trouser],s){
 const b=new Surface();
 b.loft([[-.468,.05,.049],[-.438,.069,.071],[-.403,.076,.077],[-.388,.08,.08],
   [-.373,.071,.073,0,.79],[-.359,.078,.077],[-.274,.079,.087],[-.192,.086,.098],
   [-.117,.09,.108],[-.048,.09,.111,.01],[.02,.083,.108,.013],[.067,.066,.08,.006]],trouser,16,.96,wrinkle);
 b.pad(.081*s,-.247,.013,.031,.144,.125,darkPocket);
 b.pad(.095*s,-.188,.013,.012,.043,.133,trouser);
 b.pad(.108*s,-.185,.013,.004,.011,.025,ink);
 b.cord([[.086*s,-.009,-.045],[.088*s,-.101,-.018],[.079*s,-.19,0]],.003,slate);
 return b.geometry()
}
function shin([,,,,trouser]){
 const b=new Surface();
 b.loft([[-.42,.065,.067],[-.394,.076,.072],[-.377,.071,.071,0,.78],
   [-.353,.079,.08],[-.328,.065,.068,.005,.87],[-.298,.071,.071,.007],
   [-.25,.069,.071,.008],[-.158,.074,.08,.013],[-.12,.076,.079,.014],[-.057,.069,.068,.003],
   [-.02,.072,.074],[.014,.067,.068],[.042,.055,.054],[.064,.024,.022]],trouser,16,.91,wrinkle);
 b.loft([[-.309,.073,.073,.007],[-.297,.073,.073,.007]],stitch,16,.9);
 return b.geometry()
}
function boot(){
 const b=new Surface(),leather=0x302c28;
 b.loft([[-.095,.062,.142,-.058],[-.08,.067,.146,-.058],[-.066,.066,.145,-.058]],sole,16,.7);
 b.loft([[-.067,.066,.145,-.058],[-.058,.066,.144,-.058]],0x7a6043,16,.7);
 b.loft([[-.059,.065,.141,-.057],[-.019,.064,.134,-.054],[-.005,.061,.122,-.046],
   [.006,.059,.101,-.035],[.042,.061,.073,-.004],[.087,.059,.065,.004]],leather,16,.74);
 b.oval(0,-.043,-.157,.06,.031,.048,ink);
 for(let i=0;i<5;i++){
   b.cord([[-.036,.004+i*.009,-.123+i*.011],[0,.018+i*.008,-.122+i*.011],[.036,.007+i*.008,-.119+i*.011]],.0028,0x877254)
 }
 for(let i=0;i<5;i++)b.pad(0,-.095,-.151+i*.047,.112,.01,.027,sole);
 return b.geometry()
}
function upperArm([skin,,cloth,dark],s){
 const b=new Surface();
 b.loft([[-.373,.025,.026],[-.347,.044,.044],[-.319,.053,.055],[-.26,.056,.057],
   [-.22,.061,.063],[-.163,.062,.068]],skin,14);
 b.loft([[-.234,.069,.074,0,.76],[-.22,.068,.074],[-.19,.067,.073],
   [-.159,.074,.076],[-.12,.072,.082],[-.064,.074,.084],[-.01,.074,.083],
   [.023,.066,.07],[.052,.042,.045],[.064,.015,.017]],cloth,16,.94,wrinkle);
 b.loft([[-.235,.071,.076],[-.216,.07,.077]],dark,16);
 b.loft([[-.21,.072,.078],[-.201,.072,.078]],stitch,16);
 b.loft([[-.198,.072,.078],[-.191,.072,.078]],trim,16);
 if(s===1){
   b.pad(.076,-.1,0,.015,.064,.071,dark);
   b.pad(.085,-.093,0,.005,.015,.052,amber);
   b.pad(.085,-.113,0,.005,.008,.052,stitch)
 }
 return b.geometry()
}
function forearm([skin]){
 const b=new Surface();
 b.loft([[-.308,.023,.018],[-.289,.033,.023],[-.278,.031,.024],
   [-.221,.033,.03],[-.165,.039,.037],[-.089,.051,.046],[-.058,.054,.051],[-.032,.051,.047],[.005,.044,.044],[.04,.022,.023]],skin,16);
 return b.geometry()
}
function hand([skin],s){
 const b=new Surface();
 // Hand axes stay aligned with the two sides of the stock. Fingers rest
 // parallel to the long faces and the thumbs wrap onto the upper surface.
 b.oval(0,0,.022,.021,.045,.058,skin,14);
 b.oval(.001*s,.013,.024,.02,.034,.05,skin,10);
 b.oval(0,.003,.071,.026,.034,.032,skin);
 for(let j=0;j<4;j++){
   const y=.029-j*.019,z=-[.085,.092,.087,.072][j];
   b.cord([[.005*s,y,-.003],[.004*s,y,-.035],[.002*s,y-.001,z+.016],[0,y-.004,z],[0,y-.004,z-.004]],
     [.011,.0097,.009,.007,.002],skin,8);
   b.oval(.008*s,y-.003,z+.007,.0017,.005,.009,0xd4a080,6,4)
 }
 b.cord([[0,.022,.038],[-.006*s,.04,.018],[-.019*s,.051,.002],[-.043*s,.051,-.014],[-.048*s,.051,-.016]],
   [.022,.018,.013,.011,.006],skin,10);
 return b.geometry()
}

// The fingertips meet either side of a small turned part. Only finger
// spread changes, so the palm and wrist retain their size for tiny pins.
function precisionGrip([skin]){
 function surface(opening){
   const b=new Surface(),r=opening/2;
   b.oval(.005,.092,.018,.029,.051,.044,skin,14);
   b.oval(0,.131,.04,.033,.034,.03,skin,12);
   b.cord([[-.008,.102,.013],[-.024,.076,.002],[-r-.016,.036,0],[-r-.01,.004,0],[-r-.01,-.003,0]],
     [.021,.016,.012,.01,.004],skin,10);
   for(let j=0;j<4;j++){
     const z=j*.018;
     const tip=j?.027+j*.008:.003;
     const x=j?.018:r+.008;
     b.cord([[.016,.081,z-.015],[.03,.054+j*.007,z-.016],[x+.008,tip+.023,z-.011],
       [x,tip,z],[x-.001,tip-.006,z]],[.012,.01,.009,.008,.003],skin,9);
     b.oval(x+.008,tip+.006,z-.002,.0016,.008,.005,0xd4a080,6,4)
   }
   return b.geometry()
 }
 const hand=surface(0);
 hand.morphAttributes.position=[surface(.08).attributes.position];
 return hand
}

// The origin is the inside face of each outside jaw. Keep the thumb
// against the thumbwheel as the slider moves. The other hand pinches
// the fixed end from the side so neither hand obscures the contact.
function caliperGrip([skin],side){
 const b=new Surface();
 if(side<0){
   b.oval(-.052,.005,.035,.025,.042,.045,skin,14);
   b.oval(-.071,-.005,.073,.028,.025,.034,skin);
   // Index finger behind the fixed head, thumb on the near face.
   b.cord([[-.053,.027,.022],[-.047,.029,-.006],[-.033,.024,-.017],
     [-.013,.017,-.014],[-.006,.016,-.013]],[.012,.011,.01,.009,.004],skin,10);
   b.cord([[-.063,.012,.057],[-.042,.02,.049],[-.025,.018,.029],
     [-.014,.011,.016],[-.01,.009,.015]],[.02,.016,.013,.01,.006],skin,10);
   b.oval(-.017,.013,.026,.007,.007,.002,0xd4a080);
   for(let j=0;j<3;j++){
     const y=.009-j*.018;
     b.cord([[-.056,y,.023],[-.056,y,-.006],[-.041,y-.004,-.018],
       [-.028,y-.006,-.007],[-.027,y-.006,.005]],[.011,.01,.009,.008,.005],skin,9)
   }
 }else{
   b.oval(.091,.015,.038,.043,.026,.04,skin,14);
   b.oval(.111,.002,.075,.03,.025,.034,skin);
   for(let j=0;j<4;j++){
     const x=.058+.018*j;
     b.cord([[x+.006,.023,.026],[x,.034,.006],[x,.028,-.011],
       [x,.009,-.014],[x,.0005,-.003],[x,.001,.004]],[.011,.01,.009,.008,.007,.004],skin,9)
   }
   b.cord([[.089,.004,.052],[.066,-.005,.043],[.049,-.013,.027],
     [.032,-.013,.012],[.026,-.012,.009]],[.019,.016,.012,.011,.006],skin,10);
   b.oval(.034,-.012,.022,.008,.006,.002,0xd4a080)
 }
 return b.geometry()
}

// A palm-down grip across the X axis of a horizontal bar. Both hands
// close onto the same centreline. Only the fingers curl, so the wrist
// stays in contact as the operator releases the bar into the magazine.
function stockGrip([skin],side,r){
 function surface(closed){
   const b=new Surface(),h=r+.029;
   b.oval(0,h,.011,.045,.023,.048,skin,14);
   b.oval(0,h+.004,.053,.036,.021,.044,skin);
   b.oval(0,h+.007,.08,.027,.024,.029,skin);
   for(let j=0;j<4;j++){
     const x=side*(j-1.5)*.019,f=r+.009;
     const tip=-f+(j===3?.006:0);
     b.cord([[x,h,-.006],[x,h-.004,-f],[x,h-.014,-f-.009],
       [x,closed?.002:h-.017,closed?-f:-f-.036],
       [x,closed?-.006:h-.021,closed?tip:-f-.054]],
       [.011,.011,.01,.009,.007],skin,9)
   }
   b.cord([[-.018*side,h,.044],[-.042*side,h-.002,.035],
     [-.05*side,h-.009,r+.018],[-.049*side,closed?.002:h-.012,r+.012]],
     [.019,.015,.012,.009],skin,10);
   return b.geometry()
 }
 const hand=surface(false);
 hand.morphAttributes.position=[surface(true).attributes.position];
 return hand
}

// Templates are immutable. People share mesh data, but each owns its pose.
const designs=new Map();
function design(id){
 if(!designs.has(id)){
   const palette=wardrobe[id];
   const [face,visor]=head(palette,id);
   designs.set(id,{face,visor,body:jacket(palette),waist:waist(palette),boot:boot(),shin:shin(palette),
    forearm:forearm(palette),sides:sides.map(s=>({hand:hand(palette,s),sleeve:upperArm(palette,s),leg:thigh(palette,s)}))})
 }
 return designs.get(id)
}
// The pole points to the outside of each elbow and the front of each knee.
// Projecting it onto the plane of the two-bone joint avoids flipping the limb
// as the operator reaches past the centreline.
function solve(a,b,start,end,pole,upper,lower,palm){
 const line=end.clone().sub(start),len=Math.max(line.length(),.001);
 line.divideScalar(len);
 const reach=Math.min(len,upper+lower-.0001);
 const along=(upper*upper-lower*lower+reach*reach)/(2*reach);
 const height=Math.sqrt(Math.max(0,upper*upper-along*along));
 pole.addScaledVector(line,-pole.dot(line)).normalize();
 const joint=start.clone().addScaledVector(line,along);
 if(palm){
   // The grip fixes the palms, leaving the elbows free to move on the
   // joint circle. Bring each elbow into the plane of its own hand.
   const side=new V(1,0,0).addScaledVector(line,-line.x);
   const offset=clamp((end.x-joint.x)/Math.max(side.length(),.001),-.94*height,.94*height);
   const below=new V(0,line.z,-line.y).normalize();
   const grip=T.MathUtils.smoothstep(palm.amount,0,.4);
   const aligned=side.normalize().multiplyScalar(offset)
      .addScaledVector(below,Math.sqrt(height*height-offset*offset));
   joint.addScaledVector(pole.multiplyScalar(height).lerp(aligned,grip).normalize(),height);
   const dir=end.clone().sub(joint).normalize();
   const angle=Math.atan2(dir.y,-dir.z);
   palm.hand.rotation.x+=(angle-palm.hand.rotation.x)*grip;
   end=end.clone().add(new V(0,.002,.078).applyQuaternion(palm.hand.quaternion));
   lower-=.078
 }else joint.addScaledVector(pole,height);
 function align(mesh,u,v,length){
   const dir=v.clone().sub(u);
   mesh.position.copy(u);
   mesh.scale.y=dir.length()/length;
   mesh.quaternion.setFromUnitVectors(down,dir.normalize())
 }
 align(a,start,joint,upper);align(b,joint,end,lower)
}
let shadowMap;
function shadow(){
 if(!shadowMap){
   const p=new Uint8Array(64*64*4);
   for(let y=0;y<64;y++)for(let x=0;x<64;x++){
     const k=4*(x+64*y);
     p[k+3]=Math.round(128*Math.max(0,1-Math.hypot(x-31.5,y-31.5)/32)**1.6)
   }
   const map=new T.DataTexture(p,64,64);map.needsUpdate=true;map.magFilter=T.LinearFilter;
   shadowMap=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false})
 }
 const m=new T.Mesh(new T.PlaneGeometry(.46,.59),shadowMap);m.rotation.x=-pi/2;return m
}
// Targets are points on the workpiece in operator-local metres, with -Z
// forward. Walk advances one cycle per 1.23 m and stride blends into idle.
export function person(variant=0){
 let id=Math.abs(Math.trunc(Number(variant)||0))%wardrobe.length;
 let g=design(id);
 const root=new T.Group();
 const pelvis=node(g.waist),body=node(g.body),face=node(g.face);
 const lens=node(g.visor,lenses);face.add(lens);
 root.userData.person=true;
 root.name='Machinist';root.add(pelvis,body,face);
 const limbs=g.sides.map(({hand,sleeve,leg})=>{
   const pieces={hand:node(hand),upper:node(sleeve),lower:node(g.forearm),thigh:node(leg),shin:node(g.shin),foot:node(g.boot),contact:shadow()};
   root.add(...Object.values(pieces));return pieces
 });
 function pose({left,right,walk=0,stride=0,bend=0,squat=0,turn=0,look=.18,stepX=0,stepZ=-1,time=0,sitting=false,mount=0,keyboard=false,packing,barGrip,calipers,carry}={}){
   const phase=walk*tau;
   bend=clamp(bend,0,1);stride=clamp(stride,0,1);
   const swing=Math.cos(phase)*stride,sway=Math.sin(phase)*stride;
   const h=sitting?.107:.961-.084*bend-.018*stride-.039*swing*swing-squat-.854*mount;
   pelvis.position.set(.02*sway,h,.067*bend-.24*squat);
   pelvis.rotation.set(-.21*bend,.058*swing,.028*sway);
   body.position.copy(pelvis.position);
   body.rotation.set(-.04-.73*bend+.005*Math.sin(time*2.45+id),packing?.5*turn:-.097*swing,.024*sway,'YXZ');
   const local=(x,y,z)=>new V(x,y,z).applyQuaternion(body.quaternion).add(body.position);
   face.position.copy(local(0,.584,-.029));
   face.rotation.set(-look-.18*bend-.008*Math.sin(time*2.45+id),turn-.04*swing,.024*sway,'YXZ');
   limbs.forEach(({hand,upper,lower,thigh,shin,foot,contact},i)=>{
     const s=sides[i],target=i?right:left;
     const shoulder=local(.191*s,.47,.004);
     const pinch=packing?.pinch&&i;
     const side=g.sides[i];
     let geometry=pinch?(g.pinch??=precisionGrip(wardrobe[id])):side.hand;
     const onBar=barGrip&&(!barGrip.rightOnly||i);
     if(calipers)geometry=side.caliper??=caliperGrip(wardrobe[id],s);
     if(onBar){
       const grips=side.grips??=new Map();
       if(!grips.has(barGrip.radius))grips.set(barGrip.radius,stockGrip(wardrobe[id],s,barGrip.radius));
       geometry=grips.get(barGrip.radius)
     }
     if(geometry!==hand.geometry){hand.geometry=geometry;hand.updateMorphTargets()}
     if(calipers){
       hand.position.fromArray(target);hand.rotation.set(0,0,0)
     }else if(onBar){
       hand.position.fromArray(target);hand.rotation.set(0,0,0);
       hand.morphTargetInfluences[0]=clamp(barGrip.closed,0,1)
     }else if(keyboard&&target){
       // Thumbs inboard, fingertips angled down toward the keys or mouse.
       hand.position.fromArray(target);
       hand.rotation.set(-.11,0,s*pi/2)
     }else if(packing&&target){
       hand.position.fromArray(target);
       if(pinch){
         hand.rotation.set(packing.tilt,0,0);
         hand.morphTargetInfluences[0]=clamp(packing.pinch/.08,0,1)
       }else if(packing.pinch)hand.rotation.set(0,0,-pi/2);
       else hand.rotation.set(packing.tilt,packing.twist??0,0)
     }else{
       // Counter-swing the arms when walking. As the wrists rise towards
       // a target, uncurl into a level two-sided grip rather than snapping.
       const hold=target&&!carry?T.MathUtils.smoothstep(-target[2],.111,.324):0;
       hand.position.copy(shoulder).add(new V(s*.057,-.663+.07*swing*swing,-.066+.237*swing*s));
       hand.rotation.set((-1.32-.34*swing*s)*(1-hold),0,s*.06*(1-hold));
       if(mount){
         // Approach the wheel while stepping up. End in the exact seated
         // pose so the driver and walking rig can trade places seamlessly.
         hand.position.lerp(new V(s*.153,h+.232,-.459),mount);
         hand.rotation.x*=1-mount;hand.rotation.z*=1-mount
       }
       if(target&&!carry){
         const grip=new V(target[0]+.021*s,target[1],target[2]);
         hand.position.lerp(grip,T.MathUtils.smoothstep(-target[2],.096,.233))
       }
     }
     if(carry&&target){
       // Grip the two sides with the palm centres. Solve the last link
       // from elbow to palm, keeping wrist and hand on that same line.
       hand.position.lerp(new V(...target),carry);
       // Raise the shoulder with a high shelf, keeping the upper arm
       // seated in the sleeve and the same forearm length overhead.
       shoulder.y+=.063*T.MathUtils.smoothstep(hand.position.y,1.39,1.81);
       solve(upper,lower,shoulder,hand.position,new V(.58*s,-1,.42),.337,.287+.078,{hand,amount:carry})
     }else{
       const wrist=(calipers?(i?new V(.111,.002,.075):new V(-.071,-.005,.073)):
         onBar?new V(0,barGrip.radius+.036,.08):pinch?new V(0,.13,.04):new V(0,.002,.078)).applyQuaternion(hand.quaternion).add(hand.position);
       const pole=calipers?new V(.74*s,-1,.37):packing&&(!packing.pinch||i)?new V(.91*s,packing.elbow,.05):new V(.58*s,-1,.42);
       solve(upper,lower,shoulder,wrist,pole,.337,.287);
     }
     const hip=new V(.091*s,0,0).applyQuaternion(pelvis.quaternion).add(pelvis.position);
     if(sitting){
       foot.position.set(s*.113,-.263,-.448);
       foot.rotation.set(.12,-s*.07,0);
       contact.visible=false
     }else{
       const half=(walk+i*.5-Math.floor(walk+i*.5))*2;
       const fore=(half<1?-Math.cos(half*pi):3-2*half)*stride;
       const lift=(half<1?Math.sin(half*pi)**2:0)*stride;
       // Short lateral strides maintain a wide stance at a conveyor.
       foot.position.set(s*(.123+.048*bend+.043*stride*Math.abs(stepX))+.126*stepX*fore,
         .10+.091*lift,.308*stepZ*fore+s*.037);
       foot.rotation.set(-.29*lift,-.11*s-.19*stepX*stride,0);
       if(mount){
         foot.position.lerp(new V(s*.113,-.263,-.448),mount);
         foot.rotation.x+=(.12-foot.rotation.x)*mount;
         foot.rotation.y+=(-s*.07-foot.rotation.y)*mount
       }
       contact.visible=!mount;contact.position.set(foot.position.x,.019,foot.position.z-.052);
       contact.scale.setScalar(1+.22*lift)
     }
     solve(thigh,shin,hip,foot.position,new V(s*.186,0,-1),.444,.433)
   });
   return root
 }
 // Maintain the same operator's appearance when handing off between a
 // walking rig and a station rig. The next pose selects the hand grip.
 function dress(worker){
   root.userData.workerId=worker?.id;
   root.userData.workerName=worker?.name;
   const next=(worker?.variant??worker?.id??variant)%wardrobe.length;
   if(next===id)return;
   id=next;g=design(id);
   pelvis.geometry=g.waist;body.geometry=g.body;
   face.geometry=g.face;lens.geometry=g.visor;
   limbs.forEach(({upper,lower,thigh,shin,foot},i)=>{
     upper.geometry=g.sides[i].sleeve;lower.geometry=g.forearm;
     thigh.geometry=g.sides[i].leg;shin.geometry=g.shin;foot.geometry=g.boot
   })
 }
 pose();
 return {root,pose,dress}
}
export function seated(variant=0){
 const {root,pose,dress}=person(variant);
 root.userData.dress=dress;
 pose({left:[-.132,.339,-.459],right:[.132,.339,-.459],sitting:true,look:.062});
 return root
}
