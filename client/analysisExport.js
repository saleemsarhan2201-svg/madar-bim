import {connectionRatios} from './connMore.js'
// Analysis model exchange: SAP2000 / ETABS text (.s2k) with joints, frames, sections,
// material and base restraints, plus a neutral CSV. Units kN, m, C. SAP Z is up.
import {mesh} from './space.js'
const t=(ar,en,he)=>({ar,en,he})[globalThis.document?.documentElement.lang]||en
const q=v=>'"'+String(v).replace(/"/g,"'")+'"'
const f=v=>+(+v).toFixed(6)
function shape(name,d){
 const [h,b,tw,tf]=d.map(v=>v/1000)
 if(/^CHS/.test(name))return `Shape=Pipe   t3=${f(h)}   tw=${f(tw)}`
 if(/^RHS/.test(name))return `Shape=Box/Tube   t3=${f(h)}   t2=${f(b)}   tf=${f(tf)}   tw=${f(tw)}`
 if(/^L\s?\d/.test(name))return `Shape=Angle   t3=${f(h)}   t2=${f(b)}   tf=${f(tf)}   tw=${f(tw)}`
 if(/^UPN/.test(name))return `Shape=Channel   t3=${f(h)}   t2=${f(b)}   tf=${f(tf)}   tw=${f(tw)}`
 return `Shape="I/Wide Flange"   t3=${f(h)}   t2=${f(b)}   tf=${f(tf)}   tw=${f(tw)}   t2b=${f(b)}   tfb=${f(tf)}`
}
export function analysisModel(rows,profiles,tol=.3){
 const m=mesh(rows,profiles,tol)
 return {nodes:m.nodes.map(v=>[v.x,-v.z,v.y]),bars:m.bars.map(b=>({i:b.i,j:b.j,section:b.p[7]||'RECT '+[b.p[5],b.p[6]].map(v=>Math.round(v*1000)).join('x'),p:b.p})),fixed:m.fixed}
}
export function s2k(rows,profiles,{tol=.3,grade='S355',project='Madar'}={}){
 const {nodes,bars,fixed}=analysisModel(rows,profiles,tol)
 // Frame labels P<mark>_<n> carry the part mark, so analysis results can be read back.
 const seen=new Map(),names=bars.map(b=>{const m=b.p.mark||0,n=(seen.get(m)||0)+1;seen.set(m,n);return 'P'+m+'_'+n}),label=(b,i)=>names[i]
 const used=[...new Set(bars.map(b=>b.section))]
 const L=[]
 L.push('File '+project+'.s2k was exported by Madar BIM','','TABLE:  "PROGRAM CONTROL"','   ProgramName=SAP2000   Version=24.0.0   CurrUnits="KN, m, C"','')
 L.push('TABLE:  "MATERIAL PROPERTIES 01 - GENERAL"',`   Material=${q(grade)}   Type=Steel   SymType=Isotropic`,'')
 L.push('TABLE:  "MATERIAL PROPERTIES 02 - BASIC MECHANICAL PROPERTIES"',`   Material=${q(grade)}   UnitWeight=76.9729   UnitMass=7.849   E1=210000000   G12=80769231   U12=0.3   A1=1.17E-05`,'')
 L.push('TABLE:  "FRAME SECTION PROPERTIES 01 - GENERAL"')
 for(const s of used){
  const d=profiles[s]
  if(d)L.push(`   SectionName=${q(s)}   Material=${q(grade)}   ${shape(s,d)}`)
  else{const [, a,b]=s.match(/RECT (\d+)x(\d+)/)||[];L.push(`   SectionName=${q(s)}   Material=${q(grade)}   Shape=Rectangular   t3=${f((+a||100)/1000)}   t2=${f((+b||100)/1000)}`)}
 }
 L.push('','TABLE:  "JOINT COORDINATES"')
 nodes.forEach(([x,y,z],i)=>L.push(`   Joint=${i+1}   CoordSys=GLOBAL   CoordType=Cartesian   XorR=${f(x)}   Y=${f(y)}   Z=${f(z)}   SpecialJt=No`))
 L.push('','TABLE:  "CONNECTIVITY - FRAME"')
 bars.forEach((b,i)=>L.push(`   Frame=${label(b,i)}   JointI=${b.i+1}   JointJ=${b.j+1}   IsCurved=No`))
 L.push('','TABLE:  "FRAME SECTION ASSIGNMENTS"')
 bars.forEach((b,i)=>L.push(`   Frame=${label(b,i)}   SectionType=${q(profiles[b.section]?(/^CHS/.test(b.section)?'Pipe':/^RHS/.test(b.section)?'Box/Tube':/^UPN/.test(b.section)?'Channel':/^L\s?\d/.test(b.section)?'Angle':'I/Wide Flange'):'Rectangular')}   AutoSelect=N.A.   AnalSect=${q(b.section)}   MatProp=Default`))
 L.push('','TABLE:  "JOINT RESTRAINT ASSIGNMENTS"')
 for(const i of fixed)L.push(`   Joint=${i+1}   U1=Yes   U2=Yes   U3=Yes   R1=Yes   R2=Yes   R3=Yes`)
 L.push('','TABLE:  "LOAD PATTERN DEFINITIONS"','   LoadPat=DEAD   DesignType=Dead   SelfWtMult=1','','END TABLE DATA','')
 return {text:L.join('\r\n'),nodes:nodes.length,bars:bars.length,fixed:fixed.length,sections:used.length}
}
export function analysisCSV(rows,profiles,tol=.3){
 const {nodes,bars,fixed}=analysisModel(rows,profiles,tol),fx=new Set(fixed)
 return ['﻿kind,id,x_m,y_m,z_m,i,j,section,support',...nodes.map(([x,y,z],i)=>['node',i+1,f(x),f(y),f(z),'','','',fx.has(i)?'fixed':''].join(',')),...bars.map((b,i)=>['bar',i+1,'','','',b.i+1,b.j+1,'"'+b.section+'"',''].join(','))].join('\r\n')
}
// ---------- analysis results back from SAP2000 / ETABS ----------
// Reads the "Element Forces - Frames" table exported as CSV or tab-separated text.
// Frame labels written by Madar (P<mark>_<n>) map forces back to parts.
export function readForces(text){
 const lines=text.replace(/^﻿/,'').split(/\r?\n/).filter(l=>l.trim())
 const split=l=>(l.includes('\t')?l.split('\t'):l.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/)).map(v=>v.trim().replace(/^"|"$/g,''))
 const hi=lines.findIndex(l=>/\bFrame\b/i.test(l)&&/\bM3\b/i.test(l))
 if(hi<0)throw Error('Frame / M3')
 const head=split(lines[hi]).map(h=>h.toLowerCase()),col=n=>head.indexOf(n)
 const [cF,cC,cP,cV2,cV3,cT,cM2,cM3]=['frame','outputcase','p','v2','v3','t','m2','m3'].map(col)
 const out=new Map()
 for(const l of lines.slice(hi+1)){
  const v=split(l),num=i=>i<0?0:Number(v[i])
  if(!Number.isFinite(Number(v[cP]))||!Number.isFinite(Number(v[cM3])))continue
  const mark=+(String(v[cF]).match(/^P(\d+)/)?.[1]||0)
  if(!mark)continue
  const r=out.get(mark)||{mark,N:0,V:0,T:0,M2:0,M3:0,caseN:'',caseM:''}
  const P=num(cP),V=Math.max(Math.abs(num(cV2)),Math.abs(num(cV3))),M2=Math.abs(num(cM2)),M3=Math.abs(num(cM3))
  if(Math.abs(P)>Math.abs(r.N)){r.N=P;r.caseN=v[cC]||''}
  r.V=Math.max(r.V,V);r.T=Math.max(r.T,Math.abs(num(cT)));r.M2=Math.max(r.M2,M2)
  if(M3>r.M3){r.M3=M3;r.caseM=v[cC]||''}
  out.set(mark,r)
 }
 return out
}
// Elastic section properties from the catalogue dimensions (mm → m units of kN, m).
export function props(name,profiles){
 const d=profiles[name];if(!d)return null
 const [h,b,tw,tf]=d,A=d[5]*1e-4
 let Iy,Iz
 if(/^CHS/.test(name)){const ri=h/2-tw;Iy=Iz=Math.PI/4*((h/2)**4-ri**4)}
 else if(/^RHS/.test(name)){Iy=(b*h**3-(b-2*tw)*(h-2*tw)**3)/12;Iz=(h*b**3-(h-2*tw)*(b-2*tw)**3)/12}
 else{Iy=(b*h**3-(b-tw)*(h-2*tf)**3)/12;Iz=(2*tf*b**3+(h-2*tf)*tw**3)/12}
 return {A,Wy:Iy/(h/2)*1e-9,Wz:Iz/(b/2)*1e-9}
}
// Simple stress ratio |N|/(A·fy) + |My|/(Wy·fy) + |Mz|/(Wz·fy). Not a code check: no buckling.
export function ratios(forces,rows,profiles){
 const byMark=new Map(rows.map(p=>[p.mark,p])),conn=connectionRatios(rows,forces,profiles)
 return [...forces.values()].map(r=>{
  const p=byMark.get(r.mark),pr=p&&p[7]&&props(p[7],profiles),fy=(+String(p?.grade||'').match(/S(\d{3})/)?.[1]||355)*1000
  const ratio=pr?Math.abs(r.N)/(pr.A*fy)+r.M3/(pr.Wy*fy)+r.M2/(pr.Wz*fy):NaN
  return {...r,section:p?.[7]||'—',ratio,conn:conn.get(r.mark)||null}
 }).sort((a,b)=>Math.max(b.ratio||0,b.conn?.ratio||0)-Math.max(a.ratio||0,a.conn?.ratio||0))
}
export function analysisExportUI({rows,profiles,body,el,btn,line,field,note,download,table}){
 note(t('يصدّر النموذج التحليلي (عقد وعناصر ومقاطع وقواعد مثبتة) إلى SAP2000 كملف نصي .s2k، وETABS يستورده من ملف SAP2000. وزن ذاتي فقط؛ أضف الأحمال والتركيبات في برنامج التحليل. لبرنامج Robot استخدم IFC.',
  'Exports the analytical model (joints, frames, sections, fixed bases) to SAP2000 as an .s2k text file; ETABS can import it through SAP2000. Self weight only; add loads and combinations in the analysis program. For Robot use IFC.',
  'מייצא את המודל האנליטי (צמתים, אלמנטים, חתכים, תמיכות) ל-SAP2000 כקובץ s2k; ETABS יכול לייבא אותו דרך SAP2000. משקל עצמי בלבד; הוסיפו עומסים בתוכנת הניתוח. ל-Robot השתמשו ב-IFC.'))
 const bar=line(body),tol=field(bar,t('دمج الأطراف mm','Merge ends mm','איחוד קצוות מ״מ'),300,0,2000)
 const result=el('p',body,'','result'),actions=line(body)
 const run=fn=>{try{fn()}catch(e){result.textContent=t('تعذّر بناء النموذج التحليلي: ','Could not build the analytical model: ','לא ניתן לבנות מודל אנליטי: ')+e.message}}
 btn(actions,'SAP2000 / ETABS · .s2k',()=>run(()=>{const r=s2k(rows,profiles,{tol:+tol.value/1000});result.textContent=t('عقد','Joints','צמתים')+' '+r.nodes+' · '+t('عناصر','Frames','אלמנטים')+' '+r.bars+' · '+t('مقاطع','Sections','חתכים')+' '+r.sections+' · '+t('قواعد','Supports','תמיכות')+' '+r.fixed;download('s2k',r.text)}),true)
 btn(actions,'CSV',()=>run(()=>download('csv',analysisCSV(rows,profiles,+tol.value/1000))))
 el('h4',body,t('استيراد النتائج','Import results','ייבוא תוצאות'))
 note(t('صدّر من SAP2000 أو ETABS جدول «Element Forces - Frames» كملف CSV أو نص، ثم افتحه هنا. النسبة المعروضة إجهاد مرن تقريبي (N/A + M/W مقابل fy) ولا تشمل الانبعاج، فهي ليست فحص كود. عمود «الوصلة» يقارن أكبر قص بمقاومة وصلات المكتبة (براغي 8.8 للقص والارتكاز، ولحامات) حسب EN 1993-1-8 مبسّطًا، للقص فقط.',
  'Export the "Element Forces - Frames" table from SAP2000 or ETABS as CSV or text and open it here. The ratio shown is an approximate elastic stress (N/A + M/W against fy) without buckling, so it is not a code check. The Connection column compares the largest shear with the resistance of library connections (8.8 bolts in shear and bearing, welds) per a simplified EN 1993-1-8, shear only.',
  'ייצאו מ-SAP2000 או ETABS את הטבלה "Element Forces - Frames" כ-CSV או טקסט ופתחו אותה כאן. היחס המוצג הוא מאמץ אלסטי משוער (N/A + M/W מול fy) ללא קריסה, ואינו בדיקת תקן. עמודת החיבור משווה את הגזירה הגדולה ביותר להתנגדות חיבורי הספרייה (ברגים 8.8 בגזירה ובלחיצה, ריתוכים) לפי EN 1993-1-8 מפושט, גזירה בלבד.'),'warn')
 const file=el('input',body);file.type='file';file.accept='.csv,.txt,.tsv'
 const out=el('div',body),res=el('p',body,'','result')
 file.onchange=async()=>{
  out.replaceChildren();res.textContent=''
  try{
   const list=ratios(readForces(await file.files[0].text()),rows,profiles)
   const data=[['P','Section','N kN','V kN','M3 kNm','M2 kNm',t('الحالة','Case','מקרה'),t('النسبة','Ratio','יחס'),t('الوصلة (قص)','Connection (shear)','חיבור (גזירה)')],...list.map(r=>['P'+r.mark,r.section,r.N.toFixed(1),r.V.toFixed(1),r.M3.toFixed(1),r.M2.toFixed(1),r.caseM||r.caseN,Number.isFinite(r.ratio)?r.ratio.toFixed(2)+(r.ratio>1?' ⚠':''):'—',r.conn?r.conn.ratio.toFixed(2)+' '+r.conn.code+' · '+r.conn.governs+' '+r.conn.capacity.toFixed(0)+' kN'+(r.conn.ratio>1?' ⚠':''):'—'])]
   out.append(table(data[0],data.slice(1,201)))
   const over=list.filter(r=>r.ratio>1||r.conn?.ratio>1).length
   res.textContent=t('عناصر','Members','רכיבים')+' '+list.length+' · '+t('نسبة أعلى من 1','ratio above 1','יחס מעל 1')+' '+over
   const b=el('button',out,'CSV');b.type='button';b.onclick=()=>download('csv','\ufeff'+data.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\r\n'))
  }catch(e){res.textContent=t('تعذّر قراءة الملف: ','Could not read the file: ','לא ניתן לקרוא את הקובץ: ')+e.message}
 }
}
