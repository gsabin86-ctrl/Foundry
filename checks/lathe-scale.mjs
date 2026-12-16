import assert from 'node:assert/strict';
import {Box3,Matrix4,Vector3} from 'three';
import {turning} from '../src/turning.js';
import {turningSpec,pathAt,spindleAngle} from '../src/turning-path.mjs';
import {latheGeometry} from '../src/lathe-turret.js';
import {sizes} from '../src/sizes.mjs';

// Turning centers are built at full size for their chuck class, whatever
// the bar. Measure the chuck and the turret drum after the whole
// model-to-metres transform, then sweep a full cycle of every program.
const near=(a,b,tol,what)=>assert(Math.abs(a-b)<=tol,what+' '+a.toFixed(4)+' vs '+b.toFixed(4));
const find=(root,name)=>{let hit;root.traverse(o=>{if(!hit&&o.name===name)hit=o});return hit};
let programs=0,samples=0;
for(const {id:size} of sizes.turn)for(let job=0;job<3;job++){
 const m={kind:'turn',size,job,material:1},q=turningSpec(m),g=latheGeometry[size],scene=turning(m);
 const chuck=find(scene.root,'Chuck'),disk=find(scene.root,'Turret disk'),tools=find(scene.root,'Turret tooling');
 const work=find(scene.root,'Workpiece');
 scene.update(0,0,false);scene.root.updateMatrixWorld(true);
 // The chuck body is its rated diameter. The spindle axis is at 1.247 m.
 const body=new Box3().setFromObject(chuck);
 near(body.max.y-body.min.y,g.chuck/1000,.006,size+' chuck diameter');
 near((body.max.y+body.min.y)/2,1.247,.002,size+' spindle height');
 const drum=disk.children.find(o=>o.isMesh&&o.geometry.type==='ExtrudeGeometry');
 drum.geometry.computeBoundingBox();
 const across=drum.geometry.boundingBox.getSize(new Vector3());
 near(Math.min(across.y,across.z)*disk.getWorldScale(new Vector3()).y,g.turret/1000,.012,size+' turret across flats');
 assert.equal(tools.children.length,12);
 // Every program tool is loaded on its station and named for the job.
 for(const [i,label] of q.tools.entries())assert((q.twin&&i>q.cutoff?find(scene.root,'Lower tooling'):tools).children.some(o=>o.userData.tool===i&&o.name.endsWith(label)),label);
 const v=new Vector3(),m4=new Matrix4(),steps=200;
 for(let k=0;k<=steps;k++){
   const phase=k/steps,a=scene.update(phase,phase*q.duration,true);
   scene.root.updateMatrixWorld(true);
   const jaws=new Box3().setFromObject(chuck),part=new Box3().setFromObject(work);
   const R=(jaws.max.y-jaws.min.y)/2,r=q.mm/2000;
   tools.parent.parent.traverse(o=>{
     if(!o.isMesh)return;
     let station=o;while(station&&station.parent!==tools)station=station.parent;
     const active=station?.userData.tool===a.toolIndex;
     const pos=o.geometry.attributes.position,count=o.isInstancedMesh?o.count:1;
     for(let i=0;i<count;i++){
       if(o.isInstancedMesh){o.getMatrixAt(i,m4);m4.premultiply(o.matrixWorld)}else m4.copy(o.matrixWorld);
       const stride=Math.max(1,Math.floor(pos.count/24));
       for(let j=0;j<pos.count;j+=stride){
         v.fromBufferAttribute(pos,j).applyMatrix4(m4);
         const radius=Math.hypot(v.y-1.247,v.z);
         // Leave the jaw bolt heads out of the chuck envelope.
         assert(!(v.x>jaws.min.x&&v.x<jaws.max.x-.0045&&radius<R-.002),
           size+' job '+job+' · '+(station?.name??o.name)+' enters the chuck at '+a.stage);
         if(!active)assert(!(v.x>part.min.x&&v.x<part.max.x&&radius<r),
           size+' job '+job+' · idle '+(station?.name??o.name)+' enters the part at '+a.stage);
         samples++
       }
     }
   })
 }
 programs++
}
assert.equal(programs,12);
console.log('PASS · full-size 6, 8 and 10 inch chucks, 12-station bolt-on turrets and '+programs+' turning cycles clear of the chuck and work ('+samples+' samples)');

// A dimensioned simulation of the HQR-style transfer. Check the two
// chucks in world space: comparing only program points would miss a
// second scale transform on the moving headstock.
for(let job=0;job<3;job++){
 const m={kind:'turn',size:'tcTwin',material:1,job};
 const q=turningSpec(m),scene=turning(m);
 const [main,sub,part,lower,pan]=['Chuck','Pickup chuck','Workpiece','Lower disk','Parts chute']
   .map(name=>scene.root.getObjectByName(name));
 const pos=o=>o.getWorldPosition(new Vector3());
 const close=(a,b)=>near(a,b,1e-7,m.size+' job '+job);
 const at=t=>{
   const a=pathAt(q,t/q.duration);
   scene.update(t/q.duration,t,true);scene.root.updateMatrixWorld(true);
   return a
 };
 at(0);
 for(const chuck of [main,sub]){
   assert.equal(chuck.children.filter(o=>o.name==='Soft jaw').length,3);
   close(pos(chuck).y,1.247);close(pos(chuck).z,0)
 }
 const home=pos(sub).x;
 close(home-pos(main).x,.86);
 const tool=lower.getObjectByName('Lower tooling');
 assert.equal(tool.children.length,12);
 assert.equal(q.ops.at(-1).type,'chamfer');
 const mm=.001/q.scale;
 const v=new Vector3(),mat=new Matrix4();
 // Bound the swept radius of the right fingers, top/master jaws, chuck
 // body and nose through each W move and across the full cutoff plunge.
 function envelope(a){
   const x=pos(sub).x;
   for(const name of ['Turret','Lower turret','Parts chute','Z saddle','Lower Z saddle']){
     scene.root.getObjectByName(name).traverse(o=>{
       if(!o.isMesh)return;
       const vertices=o.geometry.attributes.position;
       for(let j=0;j<(o.isInstancedMesh?o.count:1);j++){
         if(o.isInstancedMesh){o.getMatrixAt(j,mat);mat.premultiply(o.matrixWorld)}else mat.copy(o.matrixWorld);
         for(let i=0;i<vertices.count;i+=Math.ceil(vertices.count/64)){
           v.fromBufferAttribute(vertices,i).applyMatrix4(mat);
           const d=v.x-x;
           if(d<0||d>.384)continue;
           const r=d<.04?.028:d<.061?.073:d<.162?.105:.115;
           assert(Math.hypot(v.y-1.247,v.z)>r,name+' enters W spindle during '+a.stage)
         }
       }
     })
   }
 }
 for(const b of [q.pick,q.seat,q.close,q.part,q.withdraw,q.separate,q.returnZ]){
   for(let k=0;k<=24;k++){
     const t=b.start+k*b.seconds/24,a=at(t);
     close(pos(sub).x-home,a.axes.W/1000);
     if(b===q.part&&k>0&&k<24){
       close(a.x,a.neck);close(a.axes.X,2*a.neck/q.scale)
     }
     if(t>=q.close.end-1e-9){
       close(a.grip,1);
       close(pos(part).x-pos(sub).x,q.noseGrip*mm);
       close(pos(part).y,1.247);close(pos(part).z,0);
       if(!a.detached)close(Math.cos(a.subAngle-spindleAngle(q,t/q.duration)),1)
     }
     envelope(a)
   }
 }
 const rear=at(q.rear.chamfer.start+q.rear.chamfer.seconds*.5);
 assert(rear.back&&rear.contact&&rear.grip===1);
 close(lower.rotation.x,-Math.PI/3);
 close(rear.lowerX,0);
 // A 90-degree point leaves a 45-degree break at the rear bore.
 close(pos(lower).x+.104,pos(part).x-q.length*mm+(q.bore+rear.backDepth)*mm);
 close(rear.backDepth*mm,.000175);
 const out=at(q.fall.end);
 assert(out.detached&&out.grip===0&&out.fall===1);
 const load=pos(part).sub(pos(pan));
 close(load.x,q.length*mm/2);
 at(q.send.end);
 close(pos(part).sub(pos(pan)).z,load.z);
 close(pos(sub).x,home);close(lower.rotation.x,0);
}
console.log('PASS · twin W travel, matched jaws, workpiece transfer, rear countersink and catcher on all three drawings');
