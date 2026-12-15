import {features} from './probing.mjs';
import {carriageX} from './rail.mjs';
import {transferArm} from './swiss-arm.js';

// One arm travels the automatic stations on this lane. Its carriage is
// independent of the mill tender, which can already be loading new work.
export function millHandling({rail,z,m},state,add,wall){
 const arm=transferArm(rail.home,rail.end,z,add,features(m).x);
 wall((rail.home+rail.end)/2,z+1.72,rail.end-rail.home+.76,.62,2.14,m.id);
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
