import {endDims} from './smartEnds.js'
import {jointCoords} from './links.js'
export function auditEnds(rows){
 const hosts=new Map(rows.filter(p=>[1,2].includes(p[0])).map(p=>[p.mark,p]))
 const used=new Map()
 for(const p of rows)if(p.host&&p[0]>=4&&p[0]<=7){
 const k=p.host+'/'+p.end
 used.set(k,(used.get(k)||0)+1)
 }
 const issues=[]
 for(const p of rows){
 if(p[0]!==7||!p.endRule)continue
 const host=hosts.get(p.host),a=p[8],sign=p.end
 const ref=['P'+p.mark,p.host?'P'+p.host:'',sign]
 function flag(reason,field='',current='',expected=''){issues.push([...ref,reason,field,current,expected])}
 if(!host){flag('HOST');continue}
 if(![1,-1].includes(sign)){flag('END');continue}
 if(used.get(p.host+'/'+sign)>1)flag('SHARED')
 const k=sign===1?2:0
 if(host.miter?.[k]||host.miter?.[k+1])flag('MITER')
 if(p.holes?.length||p.windowCut)flag('CUSTOM')
 const dims=endDims(host,p.endRule)
 if(!dims){flag('RULE');continue}
 const target=[0,0,0,...dims,0]
 jointCoords(7,target,host,sign)
 const fields=['X_m','Y_m','Z_m','W_mm','H_mm','T_mm','Columns','Rows','PitchX_mm','PitchY_mm','Bolt_mm','Length_mm','Weld_mm','Leg_mm','Axis','Angle_deg','Pitch_deg']
 const current=[...a.slice(0,15),p.angle||0,p.pitch||0]
 target.push(host.angle||0,host.pitch||0)
 target.forEach((v,i)=>{
 if(!Number.isFinite(current[i])||Math.abs(current[i]-v)>1e-7)flag(i>=3&&i<14?'SIZE':'POSE',fields[i],current[i],v)
 })
 }
 return {issues,csv:['Plate,Beam,End,Issue,Field,Current,Expected',...issues.map(r=>r.join(','))].join('\r\n')}
}
export function auditUI({action,get,t,dialog,download}){
 const title=t('تدقيق الوصلات الذكية','Smart connection audit','בדיקת חיבורים חכמים')
 action(title,()=>{
 const {el,button}=dialog(title),rows=get(),{issues,csv}=auditEnds(rows)
 const names={
 HOST:t('كمرة مفقودة','Missing beam','קורה חסרה'),END:t('طرف غير معروف','Unknown end','קצה לא ידוע'),
 SHARED:t('تفاصيل متعددة بالطرف','Shared end','קצה משותף'),MITER:t('قص مائل','Miter','חיתוך אלכסוני'),
 CUSTOM:t('فتحات أو قص إضافي','Additional cuts or holes','חיתוכים או חורים נוספים'),
 RULE:t('قاعدة غير ملائمة','Incompatible rule','כלל לא מתאים'),
 SIZE:t('اختلاف أبعاد','Dimension mismatch','מידות שונות'),POSE:t('اختلاف الموضع أو الاتجاه','Placement mismatch','מיקום שונה')}
 el('p',t('فحص هندسي لصفائح النهايات ذات القوالب فقط. راجع الملاحظات قبل التصدير. لا يفحص المقاومة.','Geometry of rule-based end plates only. Review flags before export. Capacity excluded.','בדיקת גאומטריה ללוחות קצה לפי תבנית בלבד. בדקו הערות לפני ייצוא. ללא תסבולת.'))
 el('strong',t('صفائح تحتاج مراجعة','Plates to review','לוחות לבדיקה')+' · '+new Set(issues.map(r=>r[0])).size+' / '+rows.filter(p=>p[0]===7&&p.endRule).length)
 button('↓ CSV',()=>download('csv',csv))
 for(const [plate,beam,end,code,field,actual,expected] of issues){
 const line=el('div',plate+' · '+beam+' ('+end+') · '+names[code])
 line.style='padding:8px;border-bottom:1px solid #cedde5'
 if(field){const detail=el('div',field+'   '+actual+' → '+expected);detail.dir='ltr'}
 }
 })
}
