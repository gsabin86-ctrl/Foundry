import {materialStatus} from './material-status.mjs';

// Keep every entry point on the same work order. The staging editor
// is called "stock" internally, while purchase orders live in "intake".
function next(m,info){
 if(info.action==='personnel')return ['personnel',info.focus,'Personnel'];
 if(info.action==='stock')return ['intake',m.id,'Receiving'];
 if(info.action==='stage')return ['stock',m.id,'Stage material'];
 return []
}
export function openSupply(panel,p,m){
 const [type='stock',focus=m.id]=next(m,materialStatus(p,m));
 panel(type,focus)
}
const symbol={ok:'CircleCheck',blocked:'TriangleAlert',wait:'Timer',moving:'Truck'};
export function showSupply(el,ctx,m,current=''){
 const info=materialStatus(ctx.plan,m),{title,tone,detail}=info;
 const [type,,label]=next(m,info);
 // Clock ticks update the detail in place so keyboard focus stays put.
 if(el.dataset.tone!==tone||el.dataset.action!==info.action){
   el.dataset.tone=tone;
   el.dataset.action=info.action;
   el.innerHTML=ctx.icon(symbol[tone])+'<div><strong></strong><span></span></div>';
   if(type&&type!==current){
     const button=document.createElement('button');
     button.type='button';
     button.innerHTML=label+ctx.icon('ChevronRight');
     button.onclick=()=>openSupply(ctx.panel,ctx.plan,m);
     el.append(button)
   }
 }
 el.querySelector('strong').textContent=title;
 el.querySelector('span').textContent=detail;
 return info
}
