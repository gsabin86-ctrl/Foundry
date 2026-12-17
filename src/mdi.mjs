import {slideProfile} from './mill-rates.mjs';

// Foundry dry-run commands. Machine adapters supply displayed coordinates,
// limits and reference positions. Compile all lines before moving any axis.
const rotary=axis=>/^[BC]/.test(axis);
const groups={0:'move',1:'move',28:'move',20:'units',21:'units',90:'distance',91:'distance'};

function error(line,reason){
 throw Object.assign(new Error('Line '+line+' · '+reason),{line})
}

function strip(raw,line){
 let out='',comment=false;
 for(const c of raw){
   if(c===';'&&!comment)break;
   if(c==='('){
     if(comment)error(line,'Nested comments are not supported');
     comment=true;out+=' '
   }else if(c===')'){
     if(!comment)error(line,'Unexpected closing parenthesis');
     comment=false
   }else if(!comment)out+=c
 }
 if(comment)error(line,'Close the comment with )');
 return out.trim()
}

function parse(source,line,axes){
 const values={},targets={},words=[];
 // Consume every character, including text between valid words. A suffix
 // before "=" selects a numbered slide, e.g. X2=5 rather than X25.
 const token=/([A-Z])(?:(\d+)\s*=)?\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+))?\s*/iy;
 for(let i=0;i<source.length;){
   token.lastIndex=i;
   const word=token.exec(source);
   if(!word)error(line,'Unexpected input near '+source.slice(i,i+15));
   i=token.lastIndex;
   const [,letter,suffix,number]=word,key=letter.toUpperCase(),value=Number(number);
   if(suffix==null&&number==null&&axes.some(a=>a[0]===key)){
     words.push({key});continue
   }
   if(!Number.isFinite(value))error(line,'Enter a number after '+key+(suffix??''));
   if(suffix!=null||!'NGMSF'.includes(key)){
     words.push({key,suffix,value,number});continue
   }
   if(key==='N'&&(word.index||!Number.isSafeInteger(value)||value<0))
     error(line,'A sequence number must be a nonnegative integer at the start');
   if(key==='M'&&![0,2,3,4,5,30].includes(value))error(line,'Unsupported M'+number);
   const group=key==='G'?groups[value]:key;
   if(!group)error(line,'Unsupported G'+number);
   if(Object.hasOwn(values,group))error(line,'Conflicting or repeated '+key+number);
   values[group]=value
 }
 for(const {key,suffix,value,number} of words){
   // In a G28 selection, a bare slide name such as X2 means that slide.
   // On a normal positioning line X2 always means 2 on the primary X.
   const named=values.move===28&&!suffix&&axes.includes(key+number);
   const axis=named?key+number:suffix?key+suffix:axes.includes(key)?key:key+'1';
   if(!axes.includes(axis))error(line,'Unsupported word '+key+(suffix??'')+' on this machine');
   if(Object.hasOwn(targets,axis))error(line,'Repeated '+axis+' coordinate');
   if(value==null&&values.move!==28)error(line,'Enter a coordinate after '+axis);
   targets[axis]=named?null:value
 }
 return {values,targets}
}

function speeds(profile,from,to){
 let distance=0,angle=0,rapid=0;
 for(const a of profile.axes){
   const d=Math.abs(to[a]-from[a]);
   if(rotary(a)){angle=Math.max(angle,d);continue}
   const travel=profile.diameterAxes?.includes(a)?d/2:d;
   distance=Math.hypot(distance,travel);
   const ipm=profile.axisIPM?.[a]??profile.program?.limits?.axes?.[a]??profile.rapidIPM??900;
   rapid=Math.max(rapid,slideProfile(travel,ipm).time)
 }
 // Same 50°/s, 250°/s² indexing envelope as the simulated trunnion.
 const indexing=angle<=10?2*Math.sqrt(angle/250):angle/50+.2;
 // Waterjet travel is a limit on the path, including diagonal moves.
 if(profile.pathIPM)rapid=Math.max(rapid,slideProfile(distance,profile.pathIPM).time);
 return {distance,angle,rapid:Math.max(rapid,indexing)}
}

export function compileMDI(text,profile){
 const {axes,limits,origin,home,maxRPM}=profile;
 const blocks=[];
 let at={...origin},rpm=profile.rpm??0,speed=Math.abs(rpm);
 let relative=false,units=1,rapid=true,linearFeed=0,angularFeed=0,ended=false;
 const lines=text.split(/\r\n?|\n/);
 for(const [i,raw] of lines.entries()){
   const line=i+1,source=strip(raw,line);
   if(!source||source==='%')continue;
   if(ended)error(line,'Command after program end');
   const {values:v,targets}=parse(source,line,axes);
   if(maxRPM===0&&(v.S!=null||[3,4,5].includes(v.M)))
     error(line,'This waterjet has no spindle. Use dry positioning moves.');
   const keys=Object.keys(targets);
   if(!keys.length&&Object.keys(v).every(k=>k==='N'))continue;
   if(v.units!=null)units=v.units===20?25.4:1;
   if(v.distance!=null)relative=v.distance===91;
   if(v.move===0||v.move===1)rapid=v.move===0;
   if(v.F!=null){
     if(v.F<=0||!Number.isFinite(v.F*units))error(line,'Feed F must be positive');
     linearFeed=v.F*units;angularFeed=v.F
   }
   if(v.S!=null){
     if(v.S<0||v.S>maxRPM)error(line,'Spindle speed must be 0–'+maxRPM+' rpm');
     speed=v.S;
     if(rpm)rpm=Math.sign(rpm)*speed
   }
   if(v.M===3||v.M===4){
     if(!speed)error(line,'Set a positive spindle speed S before M'+v.M);
     rpm=v.M===3?speed:-speed
   }
   if(v.M===5)rpm=0;

   function add(changes,stage,fast=false){
     const from={...at},to={...at,...changes};
     for(const axis of axes){
       const [lo,hi]=limits[axis];
       if(!Number.isFinite(to[axis])||to[axis]<lo-1e-9||to[axis]>hi+1e-9)
         error(line,axis+' outside '+lo+' to '+hi+(rotary(axis)?'°':' mm'));
       to[axis]=Math.min(hi,Math.max(lo,to[axis]))
     }
     const issue=profile.validate?.(from,to);
     if(issue)error(line,issue);
     const {distance,angle,rapid:travel}=speeds(profile,from,to);
     let seconds=.08,rate=0;
     if(distance||angle){
       if(fast)seconds=travel;
       else{
         // F is degrees/minute for pure indexing. On combined moves
         // the linear feed and rotary travel limits constrain one stroke.
         rate=distance?linearFeed:angularFeed;
         if(!rate)error(line,'Set a positive feed F for G1');
         seconds=Math.max(travel,60*(distance||angle)/rate)
       }
     }
     if(!Number.isFinite(seconds)||seconds<=0)error(line,'Invalid travel time');
     blocks.push({line,source,stage,from,to,rpm,rate,motion:fast,seconds,minSeconds:travel});
     at=to
   }

   const target={};
   for(const axis of keys){
     if(targets[axis]==null)continue;
     const step=targets[axis]*(rotary(axis)?1:units);
     target[axis]=(relative?at[axis]:0)+step
   }
   if(v.move===28){
     if(Object.keys(target).some(a=>target[a]!==at[a]))add(target,'Home via point',true);
     const selected=keys.length?keys:axes;
     // Follow each lathe's reference sequence. On a trunnion, raise the
     // spindle before returning B/C, then position the remaining slides.
     const sequence=profile.homeOrder?.map(a=>[a])??(axes.includes('Z')&&axes.includes('B')?
       [['Z'],['B','C'],axes.filter(a=>!['B','C','Z'].includes(a))]:[axes]);
     for(const group of sequence){
       const names=group.filter(a=>selected.includes(a));
       if(names.length)add(Object.fromEntries(names.map(a=>[a,home[a]])),'Home '+names.join(' '),true)
     }
   }else if(keys.length)add(target,rapid?'Rapid':'Linear feed',rapid);
   else if(![0,2,30].includes(v.M)){
     const stage=v.M===5?'Spindle stop':v.M===3?'Spindle CW':v.M===4?'Spindle CCW':
       v.S!=null?'Spindle speed':v.F!=null?'Set feed':'Set mode';
     add({},stage)
   }
   if([0,2,30].includes(v.M)){
     rpm=0;ended=v.M!==0;
     add({},ended?'Program end':'Program stop');
     if(!ended)blocks.at(-1).stop=true
   }
 }
 if(!blocks.length)error(1,'Enter an MDI command');
 return blocks
}
