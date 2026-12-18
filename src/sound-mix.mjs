// Mono production recordings. All gain staging happens upstream of the final
// soft ceiling, including the independent listening control in the feeder lesson.
export const airDemoFeeds=[[0,.05],[.64,1.32],[1.95,12.8]];
export const peakLimit=.13;
const fadeOut=Float32Array.from({length:65},(_,i)=>Math.cos(i*Math.PI/128));
const ceiling=Float32Array.from({length:4097},(_,i)=>peakLimit*Math.tanh((i/2048-1)/peakLimit));

// In plan view the lens stays 188 m away. Use the extent of the visible
// floor to set listening height instead of the renderer's clipping distance.
export function listener(camera,focus=null,span=0){
 const {x,y,z}=focus||camera.position, right=camera.matrixWorld.elements;
 return {x,y,z,height:span*.43,rx:right[0],ry:right[1],rz:right[2]}
}
export function spatial(ear,x,z){
 const dx=x-ear.x,dy=1.247-ear.y,dz=z-ear.z;
 const distance=Math.hypot(dx,dy,dz,ear.height);
 const gain=1/(1+(distance/4.6)**1.6);
 return {gain,pan:.68*(dx*ear.rx+dy*ear.ry+dz*ear.rz)/Math.max(1.7,distance),
   cutoff:1750+12800/(1+(distance/8)**1.7)}
}
export const crowdGain=sumSquares=>1/Math.sqrt(Math.max(1,sumSquares));

// Canonical 48 kHz mono 16-bit PCM from this project's sound bank.
// Keeping the native rate avoids decoder delay and resampling at a loop seam.
export function readSounds(ctx,bank){
 const sounds={};
 for(const [key,encoded] of Object.entries(bank)){
   const raw=atob(encoded);
   if(raw.slice(0,4)!=='RIFF'||raw.slice(8,16)!=='WAVEfmt '||raw.slice(36,40)!=='data'||
      raw.charCodeAt(20)!==1||raw.charCodeAt(22)!==1||raw.charCodeAt(34)!==16||
      raw.charCodeAt(24)+256*raw.charCodeAt(25)!==48000)throw Error('Unexpected sound format: '+key);
   const b=sounds[key]=ctx.createBuffer(1,(raw.length-44)/2,48000),f=b.getChannelData(0);
   for(let i=0,j=44;i<f.length;i++,j+=2){
     const v=raw.charCodeAt(j)+256*raw.charCodeAt(j+1);
     f[i]=(v>=32768?v-65536:v)/32768
   }
 }
 const a=sounds['air-knife-start'],b=sounds['air-knife-loop'];
 const jet=sounds.jet=ctx.createBuffer(1,a.length+b.length,48000);
 jet.copyToChannel(a.getChannelData(0),0);jet.copyToChannel(b.getChannelData(0),0,a.length);
 return sounds
}

export function createMixer(ctx,sounds){
 const mix=ctx.createWaveShaper();
 mix.curve=ceiling;mix.connect(ctx.destination);
 function gain(to,value=1){
   const g=ctx.createGain();g.gain.value=value;g.connect(to);return g
 }
 const shop=gain(mix,0),lesson=gain(mix,0);
 const stations=new Map();
 const now=()=>ctx.currentTime;
 // Avoid scheduling thousands of identical ramps while the camera is still.
 const last=new WeakMap();
 function approach(param,v,seconds=.045){
   if(last.get(param)===v)return;
   last.set(param,v);param.setTargetAtTime(v,now(),seconds)
 }
 function play(to,key,t,level=1,loop=false,offset=0){
   const src=ctx.createBufferSource(),g=gain(to,level);
   src.buffer=sounds[key];src.loop=loop;
   if(key==='jet'){
     src.loopStart=sounds['air-knife-start'].duration;
     src.loopEnd=src.buffer.duration
   }
   const voice={src,g,key,t,ended:false};
   src.onended=()=>{voice.ended=true;src.disconnect();g.disconnect()};
   src.connect(g);src.start(t,offset);return voice
 }
 function fade(v,t,seconds=.024){
   if(!v||v.ended)return;
   v.g.gain.setTargetAtTime(0,t,seconds/4);
   v.src.stop(t+seconds)
 }
 // The source loops only the steady part. Stopping never waits for the
 // opening to finish. The matching 8 ms sine fade is in the release WAV.
 function jet(to){
   let current,tail,ending;
   return {
     start(t){
       fade(tail,t,.008);
       current=play(to,'jet',t,1,true)
     },
     release(t){
       if(!current)return;
       const amp=Math.min(1,Math.max(0,t-current.t)/.052)**.7;
       current.g.gain.setValueCurveAtTime(fadeOut,t,.008);
       current.src.stop(t+.008);
       tail=play(to,'air-knife-stop',t,amp);
       ending=current;current=null
     },
     cancel(t){
       // A timed test can contain a future start or release.
       for(const v of [current,ending,tail])if(v&&!v.ended)v.src.stop(t)
     }
   }
 }
 // A separate, disposable bus lets Stop cancel even the scheduled future
 // moves. Each exercise has a fixed, modest listening level of its own.
 let exercise=null,background=null;
 function stop(){
   if(!exercise)return;
   const {bus,voices}=exercise,t=now();
   bus.gain.setTargetAtTime(0,t,.002);
   for(const v of voices)v.cancel(t+.012);
   exercise=null
 }
 function startExercise(){
   stop();const bus=gain(lesson);
   exercise={bus,voices:[]};
   return ()=>{const v=jet(bus);exercise.voices.push(v);return v}
 }
 const demo={
   level:f=>approach(lesson.gain,.72*f,.012),
   idle(profile){
     fade(background,now(),.05);background=null;
     if(profile){
       const {idle,phase}=profile;
       background=play(lesson,idle,now(),0,true,phase*sounds[idle].duration);
       approach(background.g.gain,.8,.025)
     }
   },
   feed(on){
     if(on){const add=startExercise();add().start(now())}
     else exercise?.voices.at(-1)?.release(now())
   },
   cycle(){
     const add=startExercise(),base=now()+.04;
     for(const [a,b] of airDemoFeeds){
       const v=add();v.start(base+a);v.release(base+b)
     }
     return ()=>now()-base
   },
   stop
 };
 function channel(to){
   const pan=ctx.createStereoPanner(),filter=ctx.createBiquadFilter(),input=gain(filter,0);
   filter.type='lowpass';filter.Q.value=-3;filter.connect(pan);pan.connect(to);
   return {input,move(s,weight){
     approach(input.gain,s.gain*weight);approach(pan.pan,s.pan);approach(filter.frequency,s.cutoff,.065)
   }}
 }
 function station(idle,phase,hasFeeder){
   const master=gain(shop),body=channel(master),knife=hasFeeder?channel(master):null;
   const air=knife&&jet(knife.input);
   const hum=ctx.createBiquadFilter();
   hum.type='lowpass';hum.Q.value=-3;hum.frequency.value=7800;hum.connect(body.input);
   const motor=play(hum,idle,now(),.8,true,phase*sounds[idle].duration);
   let cut=null,change=null,feeding=false;
   return {
     update(state,position,nose,weight){
       const t=now();
       body.move(position,weight);
       // Keep the natural idle phase underneath the cut. The filtered idle
       // is also the quiet unloaded spindle until a mill cut is recorded.
       approach(motor.g.gain,state.cut?.22:state.spindle?1:.78);
       approach(hum.frequency,state.spindle?2250:7600,.065);
       if((cut?.key||'')!==state.cut){
         fade(cut,t,.055);cut=null;
         if(state.cut){
           cut=play(body.input,state.cut,t,0,true,Math.random()*sounds[state.cut].duration);
           approach(cut.g.gain,state.cut==='turning-heavy'?.73:.84,.014)
         }
       }
       if(state.change){
         fade(change,t);
         change=play(body.input,'mill-tool-change',t,.54,false,state.changeOffset||0)
       }else if(state.halt&&change){fade(change,t);change=null}
       if(air){
         knife.move(nose,.84*weight);
         if(feeding!==!!state.feed){
           feeding=!!state.feed;
           if(feeding)air.start(t);else air.release(t)
         }
       }
     },
     close(){
       const t=now();
       master.gain.setTargetAtTime(0,t,.009);
       for(const v of [motor,cut,change])if(v&&!v.ended)v.src.stop(t+.05);
       air?.cancel(t+.05)
     }
   }
 }
 // Four slightly detuned rotors feed the same master as the shop.
 // Keep them independent of production time, even over a paused floor.
 let props;
 function rotors(flight){
   if(!flight){
     if(!props)return;
     const t=now();
     props.bus.gain.setTargetAtTime(0,t,.018);
     for(const o of props.voices){
       o.frequency.setTargetAtTime(70,t,.087);
       o.stop(t+.135)
     }
     props=null;
     return
   }
   if(!props){
     const bus=gain(shop,0);
     const wave=ctx.createPeriodicWave(new Float32Array(8),new Float32Array([0,1,.28,.61,.11,.04,.153,.045]));
     const voices=Array.from({length:4},()=>{
       const o=ctx.createOscillator();
       o.setPeriodicWave(wave);o.frequency.value=85;
       o.connect(bus);o.start();
       o.onended=()=>o.disconnect();
       return o
     });
     props={bus,voices}
   }
   const lift=Math.max(-1,Math.min(1,flight.climb/2)),load=Math.min(1,flight.speed/6);
   const hz=232+lift*39+load*49;
   approach(props.bus.gain,.007+load*.002+lift*.001,.064);
   props.voices.forEach((o,i)=>{
     const tilt=(i%2?1:-1)*flight.roll;
     approach(o.frequency,Math.round(hz*(.973+.018*i+tilt*.073)),.078)
   })
 }
 function update(rows){
   let power=0;
   const active=new Set();
   for(const r of rows){
     active.add(r.engine);
     power+=Math.max(r.position.gain,r.nose?.gain||0)**2
   }
   for(const [engine,ch] of stations){
     if(!active.has(engine)){ch.close();stations.delete(engine)}
   }
   const weight=crowdGain(power);
   for(const {engine,position,nose,state,idle,phase} of rows){
     let ch=stations.get(engine);
     if(!ch){ch=station(idle,phase,!!nose);stations.set(engine,ch)}
     ch.update(state,position,nose,weight)
   }
 }
 // Share only the limited shop output with Cinema. This bus exists
 // for one take, and never requests a microphone or a system capture.
 function record(){
   if(!ctx.createMediaStreamDestination)return null;
   const destination=ctx.createMediaStreamDestination();
   const [track]=destination.stream.getAudioTracks();
   if(!track)return null;
   mix.connect(destination);
   return {track,close(){mix.disconnect(destination);track.stop()}}
 }
 return {update,demo,record,rotors,level:f=>approach(shop.gain,.78*f,.018)}
}
