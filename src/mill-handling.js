import {features} from './probing.mjs';
import {carriageX} from './rail.mjs';
import {transferArm} from './swiss-arm.js';

// One arm travels the automatic stations on this lane. Its carriage is
// independent of the mill tender, which can already be loading new work.
export function millHandling({rail,z,m},state,add,wall){
 const arm=transferArm(rail.home,rail.end,z,add,features(m).x,'route:'+m.id);
 wall((rail.home+rail.end)/2,z+1.72,rail.end-rail.home+.76,.62,.39,'route:'+m.id,'Transfer robot rail');
 return {arm,pose(task,preview){
   if(task){
     const {carriage,tcp,grip,radius,turn}=task.motion;
     arm.move(carriage);arm.pose(tcp,grip,radius,turn)
   }else{
     arm.move(preview==null?carriageX(rail,state):rail.position(preview));
     arm.pose(null)
   }
 }}
}
