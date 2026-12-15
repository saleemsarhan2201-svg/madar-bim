export const hex=bytes=>Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('')
export async function hash(data){
 return hex(await crypto.subtle.digest('SHA-256',typeof data==='string'?new TextEncoder().encode(data):data))
}
export async function evidence(files){
 const entries=[]
 for(const [name,content] of files)entries.push({name,sha256:await hash(content)})
 return JSON.stringify({format:'MADAR-1',status:'DRAFT / NO MACHINE RELEASE',entries},null,2)
}
export async function verifyExternal(bytes,publicKey,signature){
 const key=await crypto.subtle.importKey('spki',publicKey,{name:'ECDSA',namedCurve:'P-256'},false,['verify'])
 if(signature.byteLength!==64)return false
 return crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,signature,bytes)
}
export function evidenceUI({dialog,t,action}){
 const title=t('التحقق من توقيع خارجي','External signature check','בדיקת חתימה חיצונית')
 action(title,()=>{
 const {el,button}=dialog(title)
 el('p',t('اختر الملف الأصلي ومفتاحًا عامًا موثوقًا من مصدر مستقل والتوقيع المنفصل. لا ترفع مفتاحًا خاصًا. التحقق محلي ولا يثبت الترخيص أو الاعتماد.','Select original bytes, a trusted public key from an independent source and detached signature. Never supply a private key. Local verification does not establish licensing or approval.','בחרו קובץ מקורי, מפתח ציבורי ממקור אמין נפרד וחתימה נפרדת. אין להזין מפתח פרטי. בדיקה מקומית ללא אימות רישיון או אישור.'))
 const fields=[t('ملف المراجعة أو ZIP','Review file or ZIP','קובץ בדיקה או ZIP'),'P-256 · SPKI DER','ECDSA SHA-256 · raw r ‖ s (64 B)'].map(name=>{
 el('div',name);const f=el('input');f.type='file';f.style='max-width:100%;margin:8px 0';return f
 })
 const msg=el('p');msg.style='overflow-wrap:anywhere;white-space:pre-wrap'
 let rev=0
 fields.forEach(f=>f.onchange=()=>{rev++;msg.textContent=''})
 button(t('تحقق','Verify','בדיקה'),async()=>{
 const token=++rev
 msg.textContent='…'
 try{
 const files=fields.map(f=>f.files[0])
 if(files.some((f,i)=>!f||!f.size||f.size>[64000000,4096,64][i]))throw Error()
 const [raw,key,sig]=await Promise.all(files.map(f=>f.arrayBuffer()))
 const ok=await verifyExternal(raw,key,sig),fingerprint=await hash(key),digest=await hash(raw)
 if(token===rev)msg.textContent=(ok?t('التوقيع يطابق الملف والمفتاح فقط','Signature matches file and key only','התאמה לקובץ ולמפתח בלבד'):t('توقيع غير مطابق','Signature mismatch','חתימה לא תואמת'))+'\nSHA-256 · '+digest+'\nSPKI · '+fingerprint
 }catch{if(token===rev)msg.textContent=t('تحقق من الملفات والصيغ','Check files and formats','בדקו קבצים וסוגים')}
 })
 })
}
export function parseZones(value){
 if(!value.trim())return []
 return value.split(';').map(row=>{
 const fields=row.trim().split(/[,،]/)
 if(fields.length!==4||fields.some(n=>!n.trim()))throw Error('X1,Y1,X2,Y2')
 return fields.map(Number)
 })
}
export function screen(results,profile){
 const {x,y,min,max,tools,zones=[],margin=0}=profile
 if(!Number.isFinite(margin)||margin<0||!Array.isArray(zones)||zones.length>32||
 zones.some(z=>!Array.isArray(z)||z.length!==4||!z.every(Number.isFinite)||z[0]<0||z[1]<0||z[2]<=z[0]||z[3]<=z[1]||z[2]>x||z[3]>y))throw Error('X1,Y1,X2,Y2')
 if(![x,y,min,max].every(n=>Number.isFinite(n)&&n>0)||min>max||!Array.isArray(tools)||!tools.length||tools.length>1024||!tools.every(n=>Number.isFinite(n)&&n>0))throw Error('mm')
 return results.map(r=>{
 const {w,h,d,holes}=r.item,errors=[]
 if(w>x)errors.push('X')
 if(h>y)errors.push('Y')
 if(d<min||d>max)errors.push('T')
 holes.forEach(([,,diameter],i)=>{if(!tools.some(v=>Math.abs(v-diameter)<1e-7))errors.push('H'+(i+1)+' Ø'+diameter)})
 holes.forEach(([cx,cy,diameter],i)=>{
 zones.forEach(([left,bottom,right,top],j)=>{
 const dx=Math.max(left-cx,0,cx-right),dy=Math.max(bottom-cy,0,cy-top)
 if(Math.hypot(dx,dy)<=diameter/2+margin+1e-7)errors.push('H'+(i+1)+' Z'+(j+1))
 })
 })
 return errors.length?{...r,text:'',state:[r.state==='REVIEW'?'LIMIT':r.state,...errors].join(' / ')}:r
 })
}
