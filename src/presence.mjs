export const hours=s=>s.shifts*s.shiftHours;
export const onShift=s=>s.minutes%1440<hours(s)*60;
export function coversPost(s,key){
 return !!s.personnel?.workers.some(w=>w.tasks?.includes(key))
}
export function workerFor(p,key){
 const s=p?.shop;
 if(!s||!onShift(s))return;
 if(s.personnel&&(s.personnel.flex||key==='saw'||typeof key==='number'))
   return s.personnel.workers.find(w=>w.at===key&&w.to==null&&!w.stop&&(!s.personnel.flex||w.tasks.includes(key)));
 return s.postStaff?.[key]
}
