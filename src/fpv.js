import {Color,PerspectiveCamera,Vector3} from 'three';
import {launchFlight} from './flight.mjs';
import {flightControls} from './fpv-ui.js';

// Walk expands footprints by a person's shoulder width. Use the original
// dimensions here so the quad can clear tables and pass under service runs.
function obstacles(view){
 const walls=view.flightWalls.slice();
 for(const group of Object.values(view.pipes.networks)){
   if(!group.visible)continue;
   for(const {box:{min,max}} of group.userData.pickBoxes||[]){
     walls.push({x:(min.x+max.x)/2,z:(min.z+max.z)/2,w:max.x-min.x,d:max.z-min.z,
       base:min.y,h:max.y-min.y})
   }
 }
 return walls
}

export function flyWhoop(view){
 let drone=view.world.getObjectByName('Mini Whoop');
 if(!drone||view.fpv||view.study||view.cinema)return;
 const camera=new PerspectiveCamera(78,1,.017,180);
 const original={layers:view.layers,background:view.scene.background};
 const origin=new Vector3();
 let walls,aspect;
 const fpv=view.fpv={refresh,render};
 view.held={};view.drag=null;view.highlight(null);
 document.body.classList.add('flying');
 view.resize();
 view.canvas.focus({preventScroll:true});
 const controls=flightControls({exit,reset,mute:view.sound.toggle});
 view.taskLight.intensity=0;
 view.scene.background=new Color();
 view.setLayers({filming:true,flow:false,chips:true,air:false,access:false});
 refresh();

 function reset(){
   fpv.pose=launchFlight(view.plan,origin,walls)
 }
 function refresh(){
   // A delivery can rebuild the scene under a flying camera. Attach to the
   // new desk without moving the pilot or resurrecting a second Whoop.
   drone=view.world.getObjectByName('Mini Whoop');
   if(!drone){exit();return}
   drone.getWorldPosition(origin);drone.visible=false;
   view.roof.visible=true;
   for(const [o,visible] of view.blankShot?.guards||[])o.visible=visible;
   walls=obstacles(view);
   if(fpv.pose)fpv.pose.refresh(view.plan,walls);
   else reset()
 }
 function exit(){
   if(view.fpv!==fpv)return;
   controls.dispose();view.fpv=null;
   if(drone)drone.visible=true;
   view.held={};
   view.roof.visible=view.walk;
   view.scene.background=original.background;
   document.body.classList.remove('flying');
   view.setLayers(original.layers);
   view.resize();view.canvas.focus({preventScroll:true})
 }
 function render(dt){
   const f=fpv.pose;
   f.step(dt,controls.read(),view.truckPose,view.targets.nearbyCrew(f));
   view.gateQC?.room?.step(dt);
   if(aspect!==view.width/view.height){
     aspect=camera.aspect=view.width/view.height;
     // A wide FPV lens in landscape. Keep enough of the doorway in
     // portrait without stretching the edges on ultrawide screens.
     camera.fov=Math.min(104,Math.max(62,Math.atan(1.45/aspect)*360/Math.PI));
     camera.updateProjectionMatrix()
   }
   camera.position.set(f.x,f.y,f.z);
   camera.rotation.set(f.pitch,-f.yaw,-f.roll,'YXZ');
   camera.updateMatrixWorld();
   for(const {cover} of view.engines.values())cover.signal.frame(camera,0);
   view.finish(view.scene,camera,true);
   view.sound?.frame(view,camera,view.delta);
   controls.update(f)
 }
}
