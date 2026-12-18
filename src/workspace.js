// The sidebar is a browser preference. A clean frame is always temporary.
const $=id=>document.getElementById(id);
export function workspace(view,filmActive){
 const body=document.body,button=$('sidebarToggle'),menu=$('moreTools');
 const narrow=matchMedia('(max-width:850px)');
 const tools=open=>menu.setAttribute('aria-expanded',open);
 function side(closed){
   body.classList.toggle('sidebarClosed',closed);
   button.setAttribute('aria-expanded',!closed);
   const action=closed?'Show library':'Hide library';
   button.title=action+' (Ctrl+B)';button.setAttribute('aria-label',action)
 }
 let folded=false;
 try{folded=localStorage.getItem('foundry-sidebar')==='closed'}catch{}
 side(folded);
 button.onclick=()=>{
   const closed=button.getAttribute('aria-expanded')==='true';
   side(closed);
   try{localStorage.setItem('foundry-sidebar',closed?'closed':'open')}catch{}
 };
 menu.onclick=()=>tools(menu.getAttribute('aria-expanded')!=='true');
 document.addEventListener('click',e=>{
   if(!menu.contains(e.target))tools(false)
 });
 document.addEventListener('focusin',e=>{
   if(!menu.contains(e.target)&&!$('actions').contains(e.target))tools(false)
 });
 function clean(hide){
   tools(false);body.classList.remove('drawer');
   view.cleanUI=hide;body.classList.toggle('cleanUI',hide);
   if(hide){
     document.activeElement?.blur();
     view.highlight(null);
     if(!view.walk&&!filmActive())view.select(null)
   }else if(!view.walk&&!filmActive())view.select(view.plan.bays.find(m=>m.id===lastSelection)?.id??null);
   view.resize()
 }
 let lastSelection=null;
 function toggle(){
   if(!view.cleanUI)lastSelection=view.selection;
   clean(!view.cleanUI)
 }
 $('hideUI').onclick=toggle;
 let tap=null;
 const surface=view.canvas;
 document.addEventListener('pointerdown',e=>{
   tap=e.target===surface&&view.cleanUI&&e.isPrimary&&e.button===0?[e.clientX,e.clientY]:null
 },true);
 document.addEventListener('pointermove',e=>{
   if(tap&&Math.hypot(e.clientX-tap[0],e.clientY-tap[1])>5)tap=null
 },true);
 document.addEventListener('pointerup',e=>{
   if(!tap||!view.cleanUI||e.target!==surface)return;
   tap=null;view.drag=null;e.stopImmediatePropagation();clean(false)
 },true);
 addEventListener('keydown',e=>{
   if(view.fpv||view.study||document.querySelector('dialog[open]')||e.altKey||(!filmActive()&&['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName)))return;
   const cmd=e.ctrlKey||e.metaKey;
   if(!cmd&&(e.code==='KeyH'||e.key==='Escape'&&view.cleanUI)){
     if(!e.repeat)toggle()
   }else if(e.key==='Escape'&&menu.getAttribute('aria-expanded')==='true'){
     tools(false);menu.focus()
   }else if(cmd&&e.code==='KeyB'&&!view.walk&&!view.cleanUI&&!filmActive()){
     if(!e.repeat)(narrow.matches?$(body.classList.contains('drawer')?'closePanel':'drawer'):button).click()
   }else return;
   e.stopImmediatePropagation();e.preventDefault()
 },true);
 return toggle
}
