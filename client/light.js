import {smartUI} from './smartEnds.js'
import {foldUI,readFolds} from './folds.js'
import {studio} from './studio.js'
export function light(){
 const tr=(a,e,h)=>({ar:a,he:h}[document.documentElement.lang]||e)
 const key='madar-light-plates'
 let rows=[]
 try{rows=readFolds(JSON.parse(localStorage.getItem(key)||'[]'))}catch{}
 const main=document.createElement('main')
 main.style='background:white;color:#15364a;padding:24px;border-radius:16px;max-width:480px;margin:10vh auto;line-height:1.7'
 main.innerHTML='<h2>MADAR BIM</h2><p>'+tr('تعذّر تشغيل WebGL. يمكنك تصميم الصفائح وتصديرها هنا. تُحفظ محليًا في مساحة منفصلة عن مشروعك.','WebGL unavailable. Design and export plates here. Saved locally, separate from your project.','WebGL אינו זמין. אפשר לתכנן ולייצא פלטות כאן. השמירה מקומית ונפרדת מהפרויקט.')+'</p>'
 document.body.replaceChildren(main)
 const demo=document.createElement('button')
 demo.textContent=tr('مثال تحليل إطار 3D','3D frame example','דוגמת ניתוח מסגרת 3D')
 demo.style='background:#19425b;color:white;padding:14px;border:0;border-radius:8px;margin:5px;font-size:16px'
 main.append(demo)
 studio({download(ext,data){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data]));a.download='Changes.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 },action(name,fn){const b=demo.cloneNode();b.textContent=name;b.onclick=fn;main.append(b)},get:()=>[Object.assign([3,0,0,0,4,.2,4],{mark:1})]})
 demo.onclick=async()=>{const {example}=await import('./frameExample.js');example(tr)}
 const slab=demo.cloneNode()
 slab.textContent=tr('مثال انحناء بلاطة','Slab bending example','דוגמת כפיפת תקרה')
 slab.onclick=async()=>{const {example}=await import('./frameExample.js');example(tr,true)}
 main.append(slab)
 smartUI({get:()=>[Object.assign([1,0,0,0,4,.4,.2],{mark:1})],action(name,fn){
  const b=demo.cloneNode();b.textContent=name;b.onclick=fn;main.append(b)
 },download(ext,data){
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data]));a.download='EndPlate.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 }})
 foldUI({action(name,fn){
 const b=document.createElement('button');b.style='background:#087779;color:white;border:0;border-radius:8px;padding:14px;font-size:17px'
 b.textContent=name;b.onclick=fn;main.append(b)
 },get:()=>rows,save(a){
 try{localStorage.setItem(key,JSON.stringify(a));rows=a;return true}catch{alert(tr('تعذّر الحفظ','Save failed','השמירה נכשלה'));return false}
 },download(ext,data){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data]));a.download='MADAR.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 }})
}
