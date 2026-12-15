// Only the rendered shop and the cross-fade are copied to the encoder.
// Keep frame dimensions fixed when the browser or the UI changes size.
export function filmRecorder(view,fade,button,status){
 const types=['video/mp4;codecs=avc1.42E028','video/mp4','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'];
 const supported=window.MediaRecorder&&HTMLCanvasElement.prototype.captureStream&&types.filter(t=>MediaRecorder.isTypeSupported(t));
 let take=null;
 const note=value=>{status.textContent=value;status.hidden=!value};
 const set=(active,title)=>{
   button.setAttribute('aria-pressed',active);
   button.title=title;button.setAttribute('aria-label',title);
   button.querySelector('span').textContent=active?'Stop 0:00':'Record'
 };
 if(!supported?.length){
   button.hidden=true;
   return {stop(){},frame(){}}
 }
 function finish(rec){
   const {writer,stream,parts,name}=rec;
   stream.getTracks().forEach(t=>t.stop());
   if(take!==rec)return;
   take=null;button.disabled=false;set(false,'Record the shop without controls');
   if(!parts.length||rec.error){note('Could not save the video. Try a shorter clip or another browser.');return}
   const file=new Blob(parts,{type:writer.mimeType});
   const link=document.createElement('a');
   link.download=name+(file.type.startsWith('video/mp4')?'.mp4':'.webm');
   link.href=URL.createObjectURL(file);
   link.click();setTimeout(()=>URL.revokeObjectURL(link.href),60000)
 }
 function stop(){
   if(!take||take.writer.state==='inactive')return;
   button.disabled=true;take.writer.stop()
 }
 function start(){
   note('');
   const source=view.canvas,out=document.createElement('canvas');
   const scale=Math.min(1,1920/Math.max(source.width,source.height),1080/Math.min(source.width,source.height));
   out.width=Math.max(2,Math.floor(source.width*scale/2)*2);
   out.height=Math.max(2,Math.floor(source.height*scale/2)*2);
   const ctx=out.getContext('2d',{alpha:false}),stream=out.captureStream(30);
   try{
     for(const mimeType of supported){
       try{
         const writer=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:7500000});
         const name=(view.plan.name.replace(/[^a-z0-9_-]+/ig,'-')||'Foundry')+'-'+new Date().toISOString().slice(0,19).replaceAll(':','-');
         const rec={ctx,out,writer,name,stream,parts:[],last:-Infinity,time:performance.now()};
         writer.ondataavailable=e=>{if(e.data.size)rec.parts.push(e.data)};
         writer.onerror=()=>{rec.error=true;stop()};
         writer.onstop=()=>finish(rec);
         writer.start(1000);take=rec;
         set(true,'Stop and download video');return
       }catch{/* Try the next available container. */}
     }
     note('A video encoder could not start in this browser.')
   }finally{if(!take)stream.getTracks().forEach(t=>t.stop())}
 }
 function frame(){
   if(!take||take.writer.state!=='recording')return;
   const now=performance.now();
   if(now-take.last<31)return;
   const {ctx,out}=take,c=view.canvas;
   const ratio=Math.min(out.width/c.width,out.height/c.height);
   const width=c.width*ratio,height=c.height*ratio;
   const draw=o=>ctx.drawImage(o,(out.width-width)/2,(out.height-height)/2,width,height);
   try{
     ctx.fillStyle='#101922';ctx.fillRect(0,0,out.width,out.height);draw(c);
     if(fade.isConnected){
       ctx.globalAlpha=Number(getComputedStyle(fade).opacity);draw(fade);ctx.globalAlpha=1
     }
     const elapsed=Math.floor((now-take.time)/1000);
     if(elapsed!==take.elapsed){
       take.elapsed=elapsed;
       button.querySelector('span').textContent='Stop '+Math.floor(elapsed/60)+':'+String(elapsed%60).padStart(2,'0')
     }
     take.last=now
   }catch{take.error=true;stop()}
 }
 set(false,'Record the shop without controls');
 button.onclick=()=>{try{if(take)stop();else start()}catch{note('Unable to record with this browser.')}};
 return {stop,frame}
}
