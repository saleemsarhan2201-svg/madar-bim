import {hash} from './evidence.js'
import {methods} from './standards.js'
const keys=['code','approval','cnc']
export async function register(snapshot,files){
 const reports={}
 for(const key of keys){
 reports[key]=[]
 for(const f of files[key]||[]){
 if(!f.size||f.size>64000000||reports[key].length>=24)throw Error('1–24 · 64 MB')
 reports[key].push({name:f.name,bytes:f.size,sha256:await hash(await f.arrayBuffer())})
 }
 reports[key].sort((a,b)=>a.sha256.localeCompare(b.sha256))
 }
 return {format:'MADAR-REVIEW-1',status:'UNVERIFIED / NO RELEASE',model:await hash(snapshot),reports,availableChecks:methods}
}
export function compare(a,b){
 if(a?.format!==b.format||!a.reports)throw Error('MADAR-REVIEW-1')
 return [a.model===b.model?'=':'Δ',...keys.map(k=>{
 const x=a.reports[k],y=b.reports[k]
 if(!Array.isArray(x))throw Error(k)
 if(!x.length&&!y.length)return '—'
 return x.length===y.length&&x.every((r,i)=>r.sha256===y[i].sha256)?'=':'Δ'
 })]
}
export function registerUI({dialog,t,action,pack,download}){
 const title=t('سجل تقارير المشروع','Project report register','רישום דוחות פרויקט')
 action(title,()=>{
 const {el,button}=dialog(title)
 el('p',t('اختر تقارير خارجية لمقارنة بصماتها بنسخة المشروع. لا يُفحص محتوى التقارير أو اعتماد الجهة. احتفظ بالأصول منفصلة.','Compare external file hashes against a project snapshot. Contents and issuer authority are not verified. Keep originals separately.','השוואת טביעות קבצים לגרסת הפרויקט. אין אימות תוכן או סמכות. שמרו את המקור בנפרד.'))
 const names=t(['المشروع','مراجعات الأكواد','وثائق الاعتماد','اختبارات CNC الفعلية'],['Model','Code reviews','Approval documents','Physical CNC tests'],['מודל','בדיקות תקן','מסמכי אישור','בדיקות CNC בפועל'])
 function field(label,multi){
 el('div',label);const f=el('input');f.type='file';f.multiple=multi;f.style='max-width:100%;margin:8px 0';return f
 }
 const inputs=keys.map((k,i)=>field(names[i+1],true))
 const previous=field(t('سجل سابق للمقارنة JSON','Previous register JSON','רישום קודם JSON'),false)
 const status=el('p');status.style.whiteSpace='pre-wrap'
 async function run(check){
 const snapshot=pack()
 try{
 status.textContent='…'
 const ref=previous.files[0]
 if(check&&(!ref||ref.size>1000000))throw Error('JSON')
 const current=await register(snapshot,Object.fromEntries(keys.map((k,i)=>[k,Array.from(inputs[i].files)])))
 const result=check?compare(JSON.parse(await ref.text()),current):null
 if(snapshot!==pack())throw Error('Δ BIM')
 status.textContent=names.map((name,i)=>name+' · '+(check?result[i]:i?current.reports[keys[i-1]].length:current.model.slice(0,12))).join('\n')
 if(!check)download('json',JSON.stringify(current,null,2))
 }catch(e){status.textContent='⚠ '+e.message}
 }
 button('↓ JSON · SHA-256',()=>run(false))
 button(t('مقارنة','Compare','השוואה'),()=>run(true))
 el('p',t('= تطابق البصمة · Δ اختلاف · — لا توجد ملفات',' = matching hash · Δ different · — no files','= תואם · Δ שונה · — אין קבצים'))
 })
}
