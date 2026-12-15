import {contours} from './clearances.js'
import {inventory} from './cutting.js'
import {fixtures} from './fabrication.js'

function csvText(rows){
 return '\ufeff'+rows.map(row=>row.map(v=>{
  let s=String(v??'')
  if(typeof v==='string'&&/^\s*[+=@-]/.test(s))s="'"+s
  return '"'+s.replaceAll('"','""')+'"'
 }).join(',')).join('\r\n')
}
const safe=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const encode=new TextEncoder()
async function digest(text){
 const hash=await crypto.subtle.digest('SHA-256',encode.encode(text))
 return Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('')
}

export function platePairs(before,rows,changes){
 const pairs=new Map()
 for(const [id,,version,profile] of changes)if(profile==='PL'){
  if(!pairs.has(id))pairs.set(id,{id})
  pairs.get(id)[version]=true
 }
 for(const [version,list] of [['BEFORE',before],['NOW',rows]]){
  for(const p of list){
   const pair=pairs.get('P'+p.mark)
   if(!pair?.[version]||![4,7,8].includes(p[0]))continue
   const plate=inventory([p],fixtures).plates[0]
   pair[version]={...plate,grade:p.grade,finish:p.finish}
  }
 }
 return [...pairs.values()]
}

// Both views share a scale and the local origin at the center of the plate.
export function plateSheet({id,BEFORE:a,NOW:b},t){
 const w=Math.max(a?.width||0,b?.width||0),h=Math.max(a?.height||0,b?.height||0)
 const scale=Math.min(330/w,250/h)
 function view(p,x,label,color){
  const title='<text x="'+x+'" y="80" fill="'+color+'" font-size="19">'+safe(label)+'</text>'
  if(!p)return title+'<text x="'+x+'" y="235" fill="#768899" font-size="32">—</text>'
  const shape='<rect x="'+(-p.width/2)+'" y="'+(-p.height/2)+'" width="'+p.width+'" height="'+p.height+'" fill="'+color+'" fill-opacity=".09" stroke-width="'+2/scale+'"/>'
  const cuts=contours(p.windowCut).map(loop=>'<polygon points="'+safe(loop.map(([x,y])=>x+','+y).join(' '))+'"/>').join('')
  const holes=p.holes.map(([u,v,d])=>'<circle cx="'+u+'" cy="'+v+'" r="'+d/2+'"><title>'+safe([u,v,d].join(' / '))+'</title></circle>').join('')
  return title+'<g transform="translate('+x+',228) scale('+scale+',-'+scale+')" fill="white" stroke="'+color+'" stroke-width="'+1.25/scale+'">'+shape+cuts+holes+'</g><text x="'+x+'" y="388">'+safe([p.width,p.height,p.thickness].join(' × '))+' mm</text><text x="'+x+'" y="414">'+safe(p.grade||'—')+' · '+safe(p.finish||'—')+' · '+p.holes.length+' Ø</text>'
 }
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 475" width="860" height="475" font-family="Arial,sans-serif" text-anchor="middle" fill="#163547"><rect width="860" height="475" fill="#fff"/><rect width="860" height="46" fill="#163547"/><text x="430" y="30" fill="white" font-size="20">MADAR BIM · '+safe(id)+'</text><path d="M430 60V424" stroke="#cdd8df"/>'+view(a,215,t('السابق','Before','קודם'),'#a84229')+view(b,645,t('الحالي','Current','נוכחי'),'#007569')+'<text x="430" y="453" font-size="15">'+safe(t('للمراجعة فقط · مقياس موحد · مركز الصفيحة هو الأصل','Review only · shared scale · origin at plate center','לבדיקה בלבד · קנה מידה אחיד · ראשית במרכז הפלטה'))+'</text></svg>'
}

export function changePack({out,el,btn,t,data,holds,zip,download,tables,before,rows,r,raw,pack}){
 const pairs=platePairs(before,rows,r.shop)
 const box=el('details',out);box.id='changePack'
 const title=el('summary',box,t('حزمة تغييرات الورشة','Workshop change package','חבילת שינויים לייצור')+' · ZIP')
 title.style.cssText='padding:12px;background:#dbe9ed;cursor:pointer;font-weight:bold'
 el('p',box,t('تتضمن جداول الفروقات ورسومات مقارنة الصفائح فقط. لا تتضمن ملفات تشغيل أو نسخة المشروع.','Change tables and plate comparison views only. No machine files or model included.','טבלאות שינויים ותצוגות השוואת פלטות בלבד. ללא קובצי מכונה או מודל.'))
 if(pairs.length){
  const pick=el('select',box);pick.id='changedPlate'
  pairs.forEach(({id},i)=>pick.add(new Option(id,i)))
  const img=el('img',box);img.style.cssText='display:block;width:100%;max-width:860px;height:auto'
  pick.onchange=()=>{
   const pair=pairs[+pick.value]
   img.alt=pair.id
   img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(plateSheet(pair,t))
  }
  pick.onchange()
 }
 const label=el('label',box)
 const personal=el('input',label);personal.type='checkbox';personal.style.width='auto';personal.id='includeTaskData'
 label.append(t('تضمين أسماء مسؤولي المهام وملاحظاتهم','Include task owners and notes','הכללת שמות אחראים והערות'))
 const status=el('p',box)
 const save=btn(box,t('تنزيل حزمة التغييرات','Download change package','הורדת חבילת שינויים')+' · ZIP',async()=>{
  const include=personal.checked
  save.disabled=personal.disabled=true
  status.textContent='…'
  try{
   const files=[],manifest=[['File','SHA-256']]
   const names=['quantities','shop','cages','drawings','findings','tasks','parts']
   const info=[['MADAR BIM','REVIEW ONLY'],['UTC',new Date().toISOString()],['Previous JSON SHA-256',await digest(raw)],['Current JSON SHA-256',await digest(pack())],['Task owners and notes',include],['Task state','0 Open / 1 In progress / 2 Reviewed'],['Scope','Part changes only. Project settings excluded. Cage estimates exclude hooks and laps.'],['File','Contents','Rows']]
   for(const [i,[name,head,values]] of tables.entries()){
    let data=values,columns=head
    if(names[i]==='parts')data=data.filter(v=>v[0]!=='PROJECT')
    if(names[i]==='tasks'&&!include){
     const redact=row=>[0,1,3,4,7,8].map(k=>row[k])
     data=data.map(redact);columns=redact(head)
    }
    const path=names[i]+'.csv'
    files.push([path,csvText([columns,...data])])
    info.push([path,name,data.length])
   }
   const drawings=new Map()
   for(const [d,status] of data.revisions){
    if(!drawings.has(d.target))drawings.set(d.target,[])
    drawings.get(d.target).push([d.mode?'XYZ'[d.mode-1]+'='+d.plane:'3D','R'+d.rev,status].join(' '))
   }
   const current=new Set(rows.map(p=>'P'+p.mark))
   const review=[['Part','Model','Open findings','Latest part views','Plate comparison']]
   const sheets=new Set(pairs.map(p=>p.id))
   for(const id of r.ids){
    review.push([id,current.has(id)?'CURRENT':'REMOVED',current.has(id)?(holds.has(id)?'PENDING':'NONE FLAGGED'):'—',
     drawings.get(id)?.join(' / ')||'NO PART VIEW',sheets.has(id)?'plates/'+id+'.svg':'—'])
   }
   files.push(['review.csv',csvText(review)])
   info.push(['review.csv',t('متابعة القطع المتغيرة','Changed part review','בדיקת חלקים שהשתנו'),review.length-1])
   for(const pair of pairs){
    const path='plates/'+pair.id+'.svg'
    files.push([path,plateSheet(pair,t)])
    info.push([path,pair.id,'BEFORE / NOW'])
   }
   files.push(['index.csv',csvText(info)])
   for(const [path,content] of files)manifest.push([path,await digest(content)])
   files.push(['checksums.csv',csvText(manifest)])
   if(!box.isConnected)return
   download('zip',zip(files))
   status.textContent=t('ملفات الحزمة','Package files','קבצים בחבילה')+' · '+files.length
  }catch{
   status.textContent=t('تعذر إعداد الحزمة. لم يكتمل التصدير.','Package export failed.','יצוא החבילה נכשל.')
  }finally{save.disabled=personal.disabled=false}
 },true)
 save.id='downloadChanges'
}
