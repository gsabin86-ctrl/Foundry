import * as T from 'three';
import {Parts,crate,belt} from './models.js';
import {ft,center,mx,out,pitch,catalog} from './shop.mjs';
import {metals,steps,capacity,active,isQC} from './ops.mjs';
const steel=0x697f92,ink=0x1e3247,metal=0xbccbd4,snow=0xf3f6f7,teal=0x018c86,red=0xd82c40,violet=0x774ac4,amber=0xffb527;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const lerp=(a,b,t)=>a+(b-a)*t;
export {yardWidth as outer} from './handling.mjs';
export {waste} from './yard.js';
export const vendor=3.55;
export const stageX=(i,n)=>3.409+(i-(n-1)*.5)*1.218;
const clampAngle=Math.PI/2;
function qcHead(k){
 const b=new Parts();
 b.soft(0,0,0,.37,.322,.359,ink);
 if(k==='cmm'){
   b.tube(0,-.202,0,.139,.159,metal);b.tube(0,-.37,0,.031,.224,ink);
   b.part('ball',0,-.497,0,.091,.091,.091,0xe50036)
 }else{
   b.tube(0,-.214,0,.183,.158,steel);b.tube(0,-.306,0,.258,.05,0x29cffc)
 }
 return b.done()
}
function rejectBox(b,x,z){
 b.at(x,z);b.soft(0,.359,-.973,.937,.7,.668,red);b.box(0,.709,-.973,.822,.035,.583,ink);
 b.sign('HOLD',0,.794,-1.341,.855,.222,'white','#9b2739')
}
function station(b,k,x,z,idx,first){
 const d=steps[k],c=d.color;
 b.at(x,z);b.shadow(0,0,1.637,1.993);
 for(const s of [-1,1]){
  if(!(first&&s<0))b.box(0,1.099,s*.485,1.024,.164,.12,steel);
  for(const xx of [-.433,.433])b.box(xx,1.063,s*.489,.096,2.096,.093,ink)
 }
 b.soft(0,2.118,0,1.108,.282,1.169,c);
 b.sign((idx+1)+'  '+d.abbr,0,2.122,.59,1.078,.269,'white',c);
 b.sign(d.abbr,0,2.269,0,1.035,.298,'white',c,0,true);
 if(d.qc){
  b.box(0,1.985,0,.204,.095,1.009,metal);
  b.box(.469,1.575,.564,.227,.309,.121,ink);b.glow(.469,1.603,.635,.175,.157,.021,0x78f8db);
  if(first)rejectBox(b,x,z);
 }else{
  b.soft(0,1.414,-.479,1.056,1.241,.168,snow);
  b.soft(0,.571,0,1.095,.864,1.195,snow);
  b.box(0,.398,.609,1.031,.232,.062,c);
  b.box(0,1.62,.498,1.012,.713,.111,snow);
  b.box(0,1.598,.566,.814,.421,.062,ink);
  b.box(0,1.621,.601,.686,.302,.026,0x294c61);
  if(k==='grind'){b.tube(0,1.628,.62,.238,.038,metal,'z');b.tube(0,1.628,.641,.097,.034,steel,'z')}
  else for(let j=0;j<4;j++)b.box(-.233+.158*j,1.635,.616,.039,.207,.03,c,0,0,k==='blast'?.465:0);
  b.tube(0,2.31,0,.457,.118,ink);b.tube(0,2.382,0,.314,.034,steel);
 }
}
// A representative part rides a pallet. The top face is shared with the optical and ruby probe motions.
export function workpiece(m){
 const b=new Parts(),c=metals[m.material].metal;
 b.soft(0,.06,0,.59,.112,.597,teal);b.box(0,.129,0,.543,.041,.54,ink);
 if(['swiss','turn'].includes(m.kind)){
  b.tube(0,.195,0,.385,.086,c);b.tube(0,.279,0,m.job===1?.199:.293,.129,c);
  b.tube(0,.349,0,.176,.023,c);
  for(let j=0;j<6;j++)b.tube(.153*Math.cos(j*1.047),.241,.153*Math.sin(j*1.047),.033,.007,ink)
  if(m.kind==='turn'){
   b.tube(0,.259,0,.412,.058,c);
   for(const t of [-1,1])b.tube(.165*t,.29,0,.044,.006,ink)
  }
  if(m.job===2)b.tube(0,.309,0,.249,.028,ink)
 }else{
  b.soft(0,.185,0,.461,.075,.42,c);b.soft(0,.262,0,.205,.126,.242,c);
  b.soft(0,.329,0,.258,.063,.341,c);
  if(m.kind==='five'){
   b.tube(0,.278,0,.374,.111,c);b.tube(0,.331,0,.31,.046,c);
   for(const side of [-1,1])b.soft(.195*side,.262,0,.051,.147,.212,c)
  }
  if(m.job===1)for(const side of [-1,1])b.soft(0,.292,.172*side,.422,.123,.055,c);
  if(m.job===2)b.tube(0,.319,0,.388,.052,c);
  for(const a of [-.164,.164])for(const t of [-.143,.143])b.tube(a,.224,t,.042,.012,ink)
 }
 return b.done()
}
export function routeLine(p,m,i,b,scene,moving,add,wall){
 const z=center(p,i),back=-p.depth*ft/2+pitch/2+(m.outside?vendor:0),W=p.width*ft,n=m.route.length;
 const first=m.route.findIndex(isQC),heads=[],check=[],start=mx+catalog[m.kind].w/2+.305;
 const times=[];let cursor=0,prev=start;
 m.route.forEach((k,j)=>{
  const x=stageX(j,n),qc=isQC(k),hold=qc?2.42:1.27;
  cursor+=(x-prev)/1.72;times.push({x,begin:cursor,stop:cursor+hold});cursor+=hold;prev=x;
  station(b,k,x,z,j,j===first);wall(x,z,1.083,1.147,2.27,m.id);
  if(j===first)wall(x,z-.965,.967,.749,.77,m.id);
  if(qc){
   const head=qcHead(k);add(head);heads[j]=head;
   if(k==='optical'){
     const light=new Parts();light.glow(0,0,0,.012,.011,.466,0x17e6ff);check[j]=add(light.done())
   }
  }
 });
 const piece=workpiece(m),pkg=new Parts(),holdPiece=workpiece(m);
 if(m.outside){pkg.soft(0,.188,0,.671,.376,.579,violet);pkg.box(0,.381,0,.711,.056,.616,ink);pkg.box(0,.205,.298,.341,.131,.021,snow)}

 const pack=add(pkg.done());add(holdPiece);
 if(first>=0)holdPiece.position.set(times[first].x,.746,z-.985);
 const gate=!m.outside&&(m.assembly||m.inspection!=='direct'),dwell=gate&&m.inspection!=='direct'?2.361:0;
 const travel=(out-prev)/1.72+cursor,atGate=travel+(z-back-1.59)/1.72,toDoor=travel+(z-back)/1.72+dwell,period=(gate&&m.assembly?atGate+dwell+2.61/1.72:toDoor+(m.outside?W/2-out:1.56)/1.72)+1.1;
 const sample=scene.samples[m.id]={time:n?times[0].begin*.5:0,showHold:false,seek(j){this.time=times[j].begin-.24;this.showHold=false}};
 let last=m.held;
 moving(piece,(o,t)=>{
  if(last<m.held&&first>=0){sample.showHold=true;sample.time=Math.min(sample.time,times[first].begin-.082);last=m.held}
  if(scene.delta>0&&(active(p.shop,m)||sample.showHold||sample.demo))sample.time+=scene.delta;
  if(sample.time>=period){sample.time%=period;sample.demo=false;sample.showHold=false}
  const a=sample.time,live=scene.layers.flow&&(active(p.shop,m)||sample.demo||sample.showHold);
  let x=start,from=0;
  const reject=sample.showHold&&first>=0&&a>=times[first].stop;
  for(const [j,v] of times.entries()){
   if(a<from)break;
   if(a<v.begin){x=lerp(x,v.x,clamp((a-from)/(v.begin-from)));break}
   x=v.x;from=v.stop;if(a<from)break;
  }
  if(a>=cursor)x=Math.min(out,prev+(a-cursor)*1.72);
  o.visible=live&&(m.outside?a<toDoor:a<period-1.1);pack.visible=m.outside&&live&&a>=toDoor&&a<period-1.1;
  o.position.set(x+Math.max(0,a-toDoor)*1.72,.908,Math.max(back,a<travel?z:z-(a-travel)*1.72));
  if(gate&&a>=atGate){
   const next=Math.max(0,a-atGate-dwell)*1.72;
   if(m.assembly)o.position.set(out-next,.908,back+1.59);
   else o.position.set(out+Math.max(0,next-1.59),.908,back+Math.max(0,1.59-next))
  }
  if(reject){
    const f=clamp((a-times[first].stop)/.78);
    o.position.set(times[first].x,.908-f*.162,z-.985*f);
    if(f===1){sample.showHold=false;sample.demo=false;sample.time=0;o.visible=false}
  }
  pack.position.set(out+1.72*(a-toDoor),.907,back);
  holdPiece.visible=first>=0&&m.held>0&&!sample.showHold;
  for(const [j,head] of heads.entries()){
    if(!head)continue;
    const v=times[j],f=clamp((a-v.begin)/2.42),down=live&&!reject?Math.min(1,f*3,(1-f)*3):0;
    const offset=check[j]?(f-.5)*.361:0;
    head.position.set(v.x+offset,2.017-down*(check[j]?.282:.206),z);
    if(check[j]){check[j].visible=down>.7;check[j].position.set(v.x+offset,1.297,z)}
  }
 });
}
