// IFC → editable Madar model. Columns, beams, members, slabs, plates and footings become
// ordinary parts; the section is recognised from the element's name or type when it is in the catalogue.
// Straight members are placed from the principal axis of their geometry, so sloped
// beams keep their slope and members turned in plan keep their angle.
import {catalog} from './catalog.js'
const t=(ar,en,he)=>({ar,en,he})[globalThis.document?.documentElement.lang]||en
const keys=Object.keys(catalog).sort((a,b)=>b.length-a.length)
const squash=s=>s.toUpperCase().replace(/[\s_]+/g,'').replace(/X/g,'x')
const index=new Map(keys.map(k=>[squash(k),k]))
export function sectionFrom(...texts){
 for(const raw of texts){
  if(!raw)continue
  const s=squash(String(raw))
  for(const [k,v] of index)if(s.includes(k))return v
 }
 return null
}
// Principal axis of a point cloud (power iteration on the covariance).
export function principal(pts){
 const n=pts.length/3,c=[0,0,0]
 for(let i=0;i<pts.length;i+=3){c[0]+=pts[i];c[1]+=pts[i+1];c[2]+=pts[i+2]}
 c.forEach((v,i)=>c[i]=v/n)
 const C=[[0,0,0],[0,0,0],[0,0,0]]
 for(let i=0;i<pts.length;i+=3){const d=[pts[i]-c[0],pts[i+1]-c[1],pts[i+2]-c[2]];for(let a=0;a<3;a++)for(let b=0;b<3;b++)C[a][b]+=d[a]*d[b]}
 let v=[1,.7,.3]
 for(let k=0;k<60;k++){const w=[0,1,2].map(a=>C[a][0]*v[0]+C[a][1]*v[1]+C[a][2]*v[2]),l=Math.hypot(...w)||1;v=w.map(x=>x/l)}
 return {c,v}
}
function extent(pts,dir,c){let lo=Infinity,hi=-Infinity;for(let i=0;i<pts.length;i+=3){const d=(pts[i]-c[0])*dir[0]+(pts[i+1]-c[1])*dir[1]+(pts[i+2]-c[2])*dir[2];if(d<lo)lo=d;if(d>hi)hi=d}return [lo,hi]}
const r6=v=>+v.toFixed(6)
// One element's points (metres, Y up) → a row, or a reason it was skipped.
export function toRow(kind,pts,section){
 let lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity]
 for(let i=0;i<pts.length;i+=3)for(let a=0;a<3;a++){lo[a]=Math.min(lo[a],pts[i+a]);hi[a]=Math.max(hi[a],pts[i+a])}
 const size=hi.map((v,a)=>v-lo[a]),mid=hi.map((v,a)=>(v+lo[a])/2)
 if(size.some(v=>!Number.isFinite(v))||Math.max(...size)<.005)return {skip:'empty'}
 if(kind==='slab'||kind==='footing')return {row:[3,r6(mid[0]),r6(lo[1]),r6(mid[2]),r6(size[0]),r6(size[1]),r6(size[2])]}
 if(kind==='plate'){
  const thin=size.indexOf(Math.min(...size)),axis=[1,2,0][thin]
  const [w,h,th]=thin===2?[size[0],size[1],size[2]]:thin===0?[size[2],size[1],size[0]]:[size[0],size[2],size[1]]
  const mm=v=>Math.max(1,Math.round(v*1000))
  return {row:[4,0,0,0,0,0,0,null,[r6(mid[0]),r6(mid[1]),r6(mid[2]),mm(w),mm(h),mm(th),1,1,1,1,1,1,1,1,axis]],plate:true}
 }
 const {c,v}=principal(pts),[a0,a1]=extent(pts,v,c),L=a1-a0
 const centre=c.map((x,i)=>x+v[i]*(a0+a1)/2)
 const vertical=Math.abs(v[1])>.985
 if(vertical||kind==='column'&&Math.abs(v[1])>.9){
  return {row:[0,r6(mid[0]),r6(lo[1]),r6(mid[2]),r6(size[0]),r6(size[1]),r6(size[2]),...(section?[section]:[])]}
 }
 const flat=Math.hypot(v[0],v[2]),pitch=Math.atan2(Math.abs(v[1]),flat)*180/Math.PI
 // Cross-section from the extents across the axis.
 const up=[-v[0]*v[1],flat*flat,-v[2]*v[1]],ul=Math.hypot(...up)||1,u=up.map(x=>x/ul)
 const side=[v[1]*u[2]-v[2]*u[1],v[2]*u[0]-v[0]*u[2],v[0]*u[1]-v[1]*u[0]]
 const [h0,h1]=extent(pts,u,c),[s0,s1]=extent(pts,side,c),H=h1-h0,B=s1-s0
 const alongX=Math.abs(v[0])>=Math.abs(v[2])
 if(Math.abs(pitch)<.5){
  const angle=alongX?Math.atan2(-v[2],v[0]):Math.atan2(v[0],v[2])
  const deg=+(((angle*180/Math.PI)+90)%180-90).toFixed(4)
  const row=alongX?[1,r6(centre[0]),r6(centre[1]-H/2),r6(centre[2]),r6(L),r6(H),r6(B)]:[2,r6(centre[0]),r6(centre[1]-H/2),r6(centre[2]),r6(B),r6(H),r6(L)]
  if(section)row.push(section)
  return {row,angle:Math.abs(deg)>.05?deg:0}
 }
 // Sloped: an X member turned in plan (angle, about Y) and then sloped (pitch, about Z),
 // the same 'YXZ' order the viewer uses: direction = (cos p·cos a, sin p, −cos p·sin a).
 const d=v[0]<0||(v[0]===0&&v[2]>0)?v.map(x=>-x):v
 const row=[1,r6(centre[0]),r6(centre[1]-H/2),r6(centre[2]),r6(L),r6(H),r6(B)]
 if(section)row.push(section)
 return {row,pitch:+(Math.atan2(d[1],Math.hypot(d[0],d[2]))*180/Math.PI).toFixed(4),angle:+(Math.atan2(-d[2],d[0])*180/Math.PI).toFixed(4)}
}
export async function readIFC(bytes,progress=()=>{}){
 const W=await import('./web-ifc-api.js'),api=new W.IfcAPI()
 await api.Init(undefined,true)
 const id=api.OpenModel(bytes,{COORDINATE_TO_ORIGIN:false})
 const kinds=new Map([[W.IFCCOLUMN,'column'],[W.IFCBEAM,'beam'],[W.IFCMEMBER,'member'],[W.IFCSLAB,'slab'],[W.IFCPLATE,'plate'],[W.IFCFOOTING,'footing']])
 const rows=[],skipped=[],counts={}
 let n=0
 try{
  api.StreamAllMeshesWithTypes(id,[...kinds.keys()],m=>{
   const line=api.GetLine(id,m.expressID),kind=kinds.get(line.type)
   const pts=[]
   for(let j=0;j<m.geometries.size();j++){
    const g=m.geometries.get(j),geo=api.GetGeometry(id,g.geometryExpressID)
    const v=api.GetVertexArray(geo.GetVertexData(),geo.GetVertexDataSize()),M=g.flatTransformation
    for(let i=0;i<v.length;i+=6){const x=v[i],y=v[i+1],z=v[i+2];pts.push(M[0]*x+M[4]*y+M[8]*z+M[12],M[1]*x+M[5]*y+M[9]*z+M[13],M[2]*x+M[6]*y+M[10]*z+M[14])}
    geo.delete()
   }
   const name=line.Name?.value||'',section=kind==='plate'||kind==='slab'||kind==='footing'?null:sectionFrom(name,line.ObjectType?.value,line.Description?.value,line.Tag?.value)
   const r=toRow(kind,pts,section)
   if(++n%200===0)progress(n)
   if(r.skip){skipped.push([m.expressID,name,r.skip]);return}
   const row=Object.assign(r.row,{angle:r.angle||0,pitch:r.pitch||0,holes:[],stage:0,group:0,grade:'',finish:''})
   rows.push(row);counts[kind]=(counts[kind]||0)+1
  })
 }finally{api.CloseModel(id)}
 rows.forEach((r,i)=>r.mark=i+1)
 return {rows,skipped,counts}
}
export function ifcImportUI({body,el,btn,line,note,table,apply,valid,jointRow}){
 note(t('افتح ملف IFC من أي برنامج (Tekla أو Revit أو غيرهما) ليتحوّل إلى نموذج قابل للتعديل: أعمدة وكمرات وبلاطات وصفائح. يتعرّف على المقطع من اسم العنصر. الوصلات المعقدة والأشكال المنحنية تتحول إلى صناديق.',
  'Open an IFC file from any program (Tekla, Revit…) and turn it into an editable model: columns, beams, slabs and plates. Sections are recognised from element names. Complex connections and curved shapes become boxes.',
  'פתחו קובץ IFC מכל תוכנה (Tekla, Revit…) והמירו אותו למודל שניתן לערוך: עמודים, קורות, תקרות ופלטות. החתך מזוהה משם הרכיב. חיבורים מורכבים וצורות מעוגלות הופכים לתיבות.'))
 const file=el('input',body);file.type='file';file.accept='.ifc'
 const status=el('p',body,'','result'),out=el('div',body),actions=line(body)
 let result=null
 file.onchange=async()=>{
  const f=file.files[0];if(!f)return
  status.textContent='…';out.replaceChildren();result=null
  try{
   const r=await readIFC(new Uint8Array(await f.arrayBuffer()),n=>status.textContent='… '+n)
   r.rows=r.rows.map(p=>p[0]===4?Object.assign(jointRow(4,p[8].slice()),{angle:0,pitch:0,holes:[],stage:0,group:0,grade:'',finish:'',mark:p.mark}):p)
   result=r
   const named=r.rows.filter(p=>p[7]).length
   status.textContent=Object.entries(r.counts).map(([k,n])=>k+' '+n).join(' · ')+' · '+t('مقاطع معروفة','recognised sections','חתכים מזוהים')+' '+named+(r.skipped.length?' · '+t('تُخطّي','skipped','דולגו')+' '+r.skipped.length:'')
   out.append(table([t('النوع','Type','סוג'),t('العدد','Count','כמות')],Object.entries(r.counts)))
  }catch(e){status.textContent=t('تعذّر قراءة الملف','Could not read the file','לא ניתן לקרוא את הקובץ')}
 }
 btn(actions,t('تحويل إلى نموذج قابل للتعديل','Convert to editable model','המרה למודל לעריכה'),()=>{
  if(!result?.rows.length)return
  const a=Object.assign(result.rows.slice(),{lofts:[],folds:[],shell:null,sheets:{}})
  if(!valid(a)){status.textContent=t('الملف يتجاوز حدود المشروع (30000 عنصر، 10000 تفصيلة)','File exceeds project limits (30000 elements, 10000 details)','הקובץ חורג ממגבלות הפרויקט');return}
  apply(a)
 },true)
}
