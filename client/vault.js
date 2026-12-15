import {validMiter,miterEdges} from './sections.js'
import {direction} from './direct.js'
const t=(ar,en,he)=>({ar,en,he})[document.documentElement.lang]||en
const rad=Math.PI/180
export function vault({span,rise,depth,thick,n,x,y,z,first,last,start,end,opening,openings=[]},group){
 if(![span,rise,depth,thick,n,x,y,z].every(Number.isFinite)||Math.min(span,rise,depth,thick)<=0||rise>span/2||!Number.isInteger(n)||n<3||n>160)throw Error('geometry')
 const holes=opening?[{first,last,start,end},...openings]:openings.slice()
 if(holes.length>20||holes.some(h=>!Number.isInteger(h.first)||!Number.isInteger(h.last)||h.first<1||h.last<h.first||h.last>n||!(h.start>0&&h.end>h.start&&h.end<depth)))throw Error('opening')
 holes.sort((a,b)=>a.start-b.start)
 const layout=[]
 let removed=0
 const R=span**2/(8*rise)+rise/2,a=2*Math.atan(2*rise/span),u=a/n
 if(thick>=2*R*Math.cos(u))throw Error('geometry')
 const L=2*R*Math.sin(u),cut=-u/rad,rows=[],segments=[]
 for(let i=0;i<n;i++){
  const b=-a+(2*i+1)*u,r=R*Math.cos(u)-thick/2
  const strips=[]
  let cursor=0
  for(const h of holes){
   if(i+1<h.first||i+1>h.last)continue
   if(h.start>cursor)strips.push([cursor,h.start])
   cursor=Math.max(cursor,h.end)
  }
  strips.push([cursor,depth])
  layout.push(strips)
  removed+=L*(depth-strips.reduce((sum,[lo,hi])=>sum+hi-lo,0))
  for(const [lo,hi] of strips){
   const p=Object.assign([1,x+r*Math.sin(b),y+rise-R+r*Math.cos(b)-thick/2,z+(lo+hi)/2,L,thick,hi-lo],{pitch:-b/rad,miter:[cut,cut],group,stage:0})
   if(!validMiter(p))throw Error('geometry')
   rows.push(p)
  }
  const point=(theta,radius)=>[radius*Math.sin(theta),R-rise-radius*Math.cos(theta)]
  const inner=R-thick/Math.cos(u)
  segments.push([point(b-u,R),point(b+u,R),point(b+u,inner),point(b-u,inner)])
 }
 return {rows,segments,layout,removed,net:n*depth*L-removed,R,error:R*(1-Math.cos(u)),cut,L}
}
// Unrolled outside faces, millimetres. Individual strip outlines share seams.
export function flatDXF({layout,L}){
 const out=[0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1015',9,'$INSUNITS',70,4,0,'ENDSEC',0,'SECTION',2,'ENTITIES']
 const mm=v=>+(v*1000).toFixed(6)
 layout.forEach((runs,i)=>{
  for(const [lo,hi] of runs){
   out.push(0,'LWPOLYLINE',100,'AcDbEntity',8,'STRIP_'+(i+1),100,'AcDbPolyline',90,4,70,1)
   for(const [x,y] of [[i,lo],[i+1,lo],[i+1,hi],[i,hi]])out.push(10,mm(x*L),20,mm(y))
  }
 })
 return [...out,0,'ENDSEC',0,'EOF',''].join('\r\n')
}
// Inspect member centerlines at the actual cut planes. This is a geometry screen only.
export function audit(rows,tolerance){
 const ends=[],seen=new Map(),issues=[],cells=new Map()
 for(const p of rows){
  if(p[0]>2)continue
  const [a,b,c,d]=miterEdges(p),L=p[[5,4,6][p[0]]],v=direction(p)
  const pair=[(a+d-L)/2,(b+c-L)/2].map(s=>[p[1]+v.x*s,p[2]+p[5]/2+v.y*s,p[3]+v.z*s])
  const key=pair.map(q=>q.map(x=>Math.round(x*1e6)).join(',')).sort().join('|')
  if(seen.has(key))issues.push(['coincident',seen.get(key),p.mark,0])
  else seen.set(key,p.mark)
  for(const q of pair)ends.push({q,id:p.mark})
 }
 const cell=q=>q.map(n=>Math.floor(n/tolerance))
 for(const {q,id} of ends){
  const [x,y,z]=cell(q)
  for(let i=x-1;i<=x+1;i++)for(let j=y-1;j<=y+1;j++)for(let k=z-1;k<=z+1;k++){
   for(const other of cells.get([i,j,k].join())||[]){
    if(other.id===id)continue
    const d=Math.hypot(...q.map((v,m)=>v-other.q[m]))
    if(d>1e-6&&d<=tolerance)issues.push(['gap',other.id,id,+(d*1000).toFixed(4)])
    if(issues.length>=1000)return issues
   }
  }
  const key=[x,y,z].join()
  if(!cells.has(key))cells.set(key,[])
  cells.get(key).push({q,id})
 }
 return issues
}
export function mountVault({action,get,valid,save,download}){
 function dialog(title){
  const d=document.createElement('dialog');document.body.append(d)
  d.style.cssText='width:min(490px,95vw);max-height:90dvh;overflow:auto;border:0;border-radius:16px;padding:16px;color:#15354a;background:#f8fbff'
  d.onclose=()=>d.remove()
  function el(parent,tag,text=''){const e=document.createElement(tag);e.textContent=text;parent.append(e);return e}
  function btn(label,fn){const b=el(d,'button',label);b.onclick=fn;b.style.cssText='background:#075968;color:white;padding:10px;margin:4px;border-radius:9px';return b}
  btn('×',()=>d.close()).style.float='left'
  el(d,'h3',title)
  d.showModal()
  return {d,el,btn}
 }
 const title=t('سقف مقوّس وفتحة','Vault & opening','קמרון ופתח')
 action(title,()=>{
  const {d,el,btn}=dialog(title);d.id='vault'
  const preview=el(d,'div'),msg=el(d,'div'),form=el(d,'form')
  form.style.cssText='display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;font-size:13px'
  form.onsubmit=e=>e.preventDefault()
  const fields={},values={}
  function field(key,label,value){
   const l=el(form,'label',label),input=el(l,'input')
   Object.assign(input,{type:'number',id:'vault-'+key,value,step:'any',required:true})
   input.style.cssText='display:block;width:100%;min-width:0;padding:7px;border:1px solid #b7cfde;background:white;color:#183448;font-size:16px;border-radius:7px'
   fields[key]=input
  }
  field('span',t('البحر م','Span m','מפתח מ׳'),12);field('rise',t('الصعود م','Rise m','עלייה מ׳'),3);field('depth',t('العمق م','Depth m','עומק מ׳'),8)
  field('thick',t('السماكة ملم','Thickness mm','עובי מ״מ'),120);field('n',t('الشرائح','Segments','מקטעים'),24)
  field('y',t('منسوب م','Base Y m','גובה מ׳'),4);field('x','X (m)',0);field('z','Z (m)',0)
  const check=el(el(form,'label',t('فتحة','Opening','פתח')),'input');check.type='checkbox';check.id='vault-opening'
  field('first',t('أول شريحة','First strip','ראשון'),10);field('last',t('آخر شريحة','Last strip','אחרון'),15)
  field('start','Z₁ (m)',2);field('end','Z₂ (m)',6)
  const extras=el(form,'div');extras.style.gridColumn='1/-1'
  const more=el(extras,'button',t('+ فتحة أخرى','+ Another opening','+ פתח נוסף'))
  more.type='button';more.id='moreOpening'
  const cuts=[]
  more.onclick=()=>{
   if(cuts.length>=19)return
   const box=el(extras,'div')
   box.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;border-top:1px solid #a1baca;padding:8px 0'
   const set={}
   for(const k of ['first','last','start','end']){
    const label=el(box,'label',fields[k].parentElement.textContent)
    const f=fields[k].cloneNode();f.removeAttribute('id');f.dataset.bound=k
    f.value=fields[k].value;label.append(f);set[k]=f
   }
   const remove=el(box,'button',t('حذف','Remove','מחיקה'));remove.type='button'
   remove.onclick=()=>{cuts.splice(cuts.indexOf(set),1);box.remove();update()}
   cuts.push(set);update();box.scrollIntoView({block:'nearest'})
  }
  el(d,'p',t('تُدمج الفتحات المتداخلة تلقائيًا. ملف DXF يوضح الأوجه الخارجية مفرودة بالملليمتر.','Overlapping openings merge. DXF shows unfolded outer faces in mm.','פתחים חופפים מתאחדים. DXF מציג פריסת פנים חיצוניים במ״מ.'))
  el(d,'p',t('شرائح مستقيمة بقص شعاعي. الفتحة بين شريحتين وبمسافات من بداية العمق. راجع الأحمال والارتكازات منفصلة.','Straight strips with radial cuts. Opening limits use strip numbers and depth offsets. Verify loads and supports separately.','מקטעים ישרים בחיתוך רדיאלי. הפתח לפי מקטעים ומרחקים. יש לבדוק עומסים ותמיכות בנפרד.'))
  let result
  const add=btn(t('إضافة للمشروع','Add to model','הוספה למודל'),()=>{if(result&&save(result.rows))d.close()});add.id='vaultAdd'
  function update(){
   preview.replaceChildren();result=null;add.disabled=true;add.style.opacity='.4'
   schedule.disabled=flat.disabled=true
   extras.hidden=!check.checked;more.disabled=cuts.length>=19
   values.openings=check.checked?cuts.map(set=>Object.fromEntries(Object.entries(set).map(([k,f])=>[k,f.valueAsNumber]))):[]
   for(const [key,input] of Object.entries(fields)){
    if(['first','last','start','end'].includes(key))input.parentElement.hidden=!check.checked
    values[key]=input.valueAsNumber
   }
   values.thick/=1000;values.opening=check.checked
   try{
    const rows=get(),group=1+Math.max(0,...rows.map(p=>p.group||0))
    const v=vault(values,group)
    if(group>=1e9||!valid(rows.concat(v.rows)))throw Error('geometry')
    const {span,rise,n,first,last,start,end,depth}=values
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
    svg.setAttribute('viewBox',[-span*.55,-span*.04,span*1.1,rise+values.thick+span*.32].join(' '))
    svg.style.cssText='width:100%;height:150px;background:#e7f1f8;border-radius:10px'
    preview.append(svg)
    function poly(points,fill){
     const e=document.createElementNS(svg.namespaceURI,'polygon');e.setAttribute('points',points.map(p=>p.join(',')).join(' '));e.setAttribute('fill',fill);e.setAttribute('stroke','#103955');e.setAttribute('stroke-width',span/1000);svg.append(e)
    }
    v.segments.forEach((s,i)=>{
     const color=i%2?'#1e8797':'#52c7bb'
     poly(s,color)
     const x=span*(i/n-.5),w=span/n
     for(const [lo,hi] of v.layout[i]){
      const h=z=>rise+values.thick+span*(.04+.2*z/depth)
      poly([[x,h(lo)],[x+w,h(lo)],[x+w,h(hi)],[x,h(hi)]],color)
     }
    })
    msg.textContent=v.rows.length+' '+t('قطعة','parts','חלקים')+' · R '+v.R.toFixed(3)+' m · '+t('أقصى انحراف','Max deviation','סטייה מרבית')+' '+(1000*v.error).toFixed(2)+' mm · '+v.cut.toFixed(3)+'°'
    msg.textContent+=' · '+t('صافي السطح الخارجي','Net outside','שטח חיצוני נטו')+' '+v.net.toFixed(3)+' m² · '+t('الفتحات','Openings','פתחים')+' '+v.removed.toFixed(3)+' m²'
    schedule.disabled=flat.disabled=false;result=v;add.disabled=false;add.style.opacity='1'
   }catch(e){msg.textContent=e.message==='opening'?t('راجع حدود الفتحة','Check opening limits','בדקו גבולות פתח'):t('راجع الأبعاد. الصعود حتى نصف البحر، 3–160 شريحة','Check sizes. Rise ≤ half span, 3–160 strips','בדקו מידות וגובה עד חצי המפתח, 3–160 מקטעים')}
  }
  const schedule=btn(t('جدول القص CSV','Cut list CSV','רשימת חיתוך CSV'),()=>{
   if(!result)return
   const lines=['strip,from_z_mm,to_z_mm,outer_mm,inner_mm,thickness_mm,pitch_deg,start_cut_deg,end_cut_deg']
   const mm=n=>+(1000*n).toFixed(4)
   for(const p of result.rows){
    const [a,b,c,d]=miterEdges(p)
    const strip=Math.round((values.n+1+p.pitch/result.cut)/2)
    lines.push([strip,mm(p[3]-values.z-p[6]/2),mm(p[3]-values.z+p[6]/2),mm(b-a),mm(c-d),mm(p[5]),p.pitch.toFixed(6),...p.miter.map(v=>v.toFixed(6))].join(','))
   }
   download('csv',lines.join('\n'))
  })
  schedule.id='vaultSchedule'
  const flat=btn(t('فرد السطح DXF','Unfold DXF','פריסה DXF'),()=>{if(result)download('dxf',flatDXF(result))})
  flat.id='vaultFlat'
  form.oninput=update;update()
 })
 const review=t('تدقيق محاور العناصر','Check member axes','בדיקת צירי רכיבים')
 action(review,()=>{
  const {d,btn,el}=dialog(review);d.id='axisAudit'
  el(d,'p',t('تقارب أطراف المحاور وتطابقها فقط. لا يتحقق من المقاومة أو الاستقرار أو الأكواد.','Near ends and coincident axes only. No strength, stability or code checks.','קרבת קצוות וחפיפת צירים בלבד. ללא בדיקת חוזק, יציבות או תקנים.'))
  const select=el(d,'select')
  for(const n of [1,2,5,10,25,50])select.add(new Option(n+' mm',n))
  select.value=5
  const summary=el(d,'p'),list=el(d,'div');let data
  function run(){
   data=audit(get(),+select.value/1000);list.replaceChildren()
   summary.textContent=t('نتائج للمراجعة','Findings','ממצאים')+' '+data.length+(data.length>=1000?'+':'')
   for(const [type,a,b,gap] of data.slice(0,80))el(list,'div',(type==='gap'?t('تقارب','Near','קרבה'):t('تطابق محور','Coincident','חפיפה'))+' · P'+a+' / P'+b+' · '+gap+' mm')
  }
  select.onchange=run;run()
  btn('CSV',()=>download('csv',['type,part1,part2,mm',...data.map(r=>r.join(','))].join('\n')))
 })
}
