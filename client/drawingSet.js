// Automatic drawing set: general arrangement, assembly and single-part sheets,
// generated from the current model every time, so they follow every change.
// Sheets are A3 SVG (420 × 297 mm). Model units are metres, drawing units millimetres.
import {fixtures} from './fabrication.js'
import {miterEdges} from './sections.js'
const t=(ar,en,he)=>({ar,en,he})[globalThis.document?.documentElement.lang]||en
const R=v=>Math.sign(v)*Math.round(Math.abs(v))||0
const r1=v=>+(+v).toFixed(1)
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c])
const SCALES=[1,2,5,10,15,20,25,50,75,100,125,200,250,500,1000]
export const scaleFor=(w,h,W,H)=>SCALES.find(n=>w/n<=W&&h/n<=H)||1000

// ---------- model helpers ----------
export const holeDiameter=d=>d+(d>24?3:2)
const isMember=p=>p[0]<=2
const isPlate=p=>p[0]===4||p[0]===7
// Axis-aligned box in mm: centre and size.
export function box(p){return {c:[p[1]*1000,(p[2]+p[5]/2)*1000,p[3]*1000],s:[p[4]*1000,p[5]*1000,p[6]*1000]}}
// Member frame: along, up, across as world axis indices.
export function frame(p){
 const k=p[0]
 const [a,u,c]=k===1?[0,1,2]:k===2?[2,1,0]:[1,2,0]
 const b=box(p)
 return {a,u,c,start:b.c[a]-b.s[a]/2,length:b.s[a],b}
}
export function local(f,pt){return [pt[f.a]-f.start,pt[f.u]-f.b.c[f.u],pt[f.c]-f.b.c[f.c]]}
// Individual bolts of a bolt group or end plate: world position (mm), axis index, Ø, length.
export function bolts(q){
 if(q[0]!==5&&q[0]!==7)return []
 const [x,y,z,,,th,c,r,u,v,d,l,,,axis]=q[8]
 const n=[2,0,1][axis] // bolt direction: axis 0 → Z, 1 → X, 2 → Y
 const out=[]
 for(let i=0;i<c;i++)for(let j=0;j<r;j++){
  let X=(i-(c-1)/2)*u,Y=(j-(r-1)/2)*v
  // Sloped groups (braces) rotate about Z in the XY plane.
  if(q.pitch&&axis===0){const a=q.pitch*Math.PI/180;[X,Y]=[X*Math.cos(a)-Y*Math.sin(a),X*Math.sin(a)+Y*Math.cos(a)]}
  const pt=[x*1000,y*1000,z*1000]
  if(axis===0){pt[0]+=X;pt[1]+=Y}else if(axis===1){pt[2]+=X;pt[1]+=Y}else{pt[0]+=X;pt[2]+=Y}
  out.push({pt,n,d,l:q[0]===7?l+th:l})
 }
 return out
}
// Holes made in a member or plate by bolts that pass through it.
export function holesIn(p,others){
 const b=box(p),out=[]
 for(const q of others){
  if(q===p)continue
  // End plate bolts never hole their own member; they reach the support on the far side.
  if(q[0]===7&&q.host===p.mark)continue
  for(const bolt of bolts(q)){
   const reach=q[0]===7?bolt.l:bolt.l/2
   const inside=[0,1,2].every(i=>i===bolt.n?Math.abs(bolt.pt[i]-b.c[i])<b.s[i]/2+reach:Math.abs(bolt.pt[i]-b.c[i])<b.s[i]/2-1e-6)
   if(inside)out.push({pt:bolt.pt,n:bolt.n,d:holeDiameter(bolt.d)})
  }
 }
 return out
}

// ---------- assemblies and marks ----------
// Explicit groups keep their G mark. Every other member forms an assembly with the
// details attached to it (linked ends and connection-library parts).
export function assemblies(rows,ref){
 const byHost=new Map()
 for(const q of rows){
  const tag=typeof q.connLib==='string'?q.connLib.split(':'):null
  const host=q.host||(tag?+tag[1]:0)
  if((q[0]>=4||tag)&&host&&!q.group){if(!byHost.has(host))byHost.set(host,[]);byHost.get(host).push(q)}
 }
 const list=[],seen=new Set()
 for(const [id,parts] of ref.groups){list.push({mark:ref.assemblies.get(id),parts,main:parts.find(isMember)||parts[0]});parts.forEach(p=>seen.add(p))}
 const sig=new Map(),count={B:0,C:0}
 for(const p of rows){
  if(!isMember(p)||seen.has(p)||typeof p.connLib==='string')continue
  const parts=[p,...(byHost.get(p.mark)||[])]
  parts.forEach(q=>seen.add(q))
  const f=frame(p)
  let key=JSON.stringify([ref.byMark.get(p.mark),parts.slice(1).map(q=>[ref.byMark.get(q.mark),...local(f,box(q).c).map(R)]).sort()])
  const prefix=p[0]===0?'C':'B'
  key=prefix+key
  if(!sig.has(key))sig.set(key,prefix+(++count[prefix]))
  list.push({mark:sig.get(key),parts,main:p})
 }
 const loose=rows.filter(p=>!seen.has(p)&&p[0]!==3&&p[0]<8)
 // Merge identical assemblies into one drawing with a quantity.
 const merged=new Map()
 for(const a of list){if(!merged.has(a.mark))merged.set(a.mark,{...a,instances:[]});merged.get(a.mark).instances.push(a)}
 return {list:[...merged.values()].sort((a,b)=>a.mark.localeCompare(b.mark,'en',{numeric:true})),loose}
}
export function describe(p,profiles){
 const k=p[0]
 // Concrete grades (C30/37 …) weigh 2500 kg/m³, everything else is steel.
 const rho=/^C\d/.test(p.grade||'')?2.5e-6:7.85e-6
 const piece=/^Precast \w/.test(p.finish||'')?p.finish.slice(8).toUpperCase()+' ':''
 if(k<=2){const f=frame(p);return {kind:'member',text:p[7]||piece+'RECT '+[f.b.s[f.u],f.b.s[f.c]].map(R).join('×'),length:R(f.length),kg:p[7]&&profiles[p[7]]?profiles[p[7]][4]*f.length/1000:rho*f.b.s[0]*f.b.s[1]*f.b.s[2]}}
 if(k===3){const b=box(p);return {kind:'slab',text:'SLAB '+[b.s[0],b.s[2],b.s[1]].map(R).join('×'),length:R(Math.max(b.s[0],b.s[2])),kg:rho*b.s[0]*b.s[1]*b.s[2]}}
 if(k===4||k===7){const [,,,w,h,th]=p[8];return {kind:'plate',text:'PL '+th+'×'+w+'×'+h,length:h,kg:7.85e-6*w*h*th}}
 if(k===5){const a=p[8];return {kind:'bolt',text:a[6]*a[7]+' × M'+a[10]+'×'+a[11],length:a[11],kg:0}}
 if(k===6){const a=p[8];return {kind:'weld',text:'a'+a[13]+' × '+a[12],length:a[12],kg:0}}
 return {kind:'other',text:'—',length:0,kg:0}
}
// Part marks: equal geometry (F) and equal holes. Differences in holes get a suffix.
export function partMarks(rows,ref){
 const marks=new Map(),seen=new Map()
 for(const p of rows){
  if(!isMember(p)&&!isPlate(p))continue
  const holes=JSON.stringify(holesIn(p,rows).map(h=>{const f=isMember(p)?frame(p):null;return f?[...local(f,h.pt).map(R),h.d]:[h.d]}).sort())
  const base=ref.byMark.get(p.mark)||'F?'
  if(!seen.has(base))seen.set(base,new Map())
  const m=seen.get(base)
  if(!m.has(holes))m.set(holes,m.size?base+'-'+(m.size+1):base)
  marks.set(p.mark,m.get(holes))
 }
 return marks
}

// ---------- SVG primitives ----------
function svgSheet(body,block){
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 297" width="420mm" height="297mm" font-family="Arial,Helvetica,sans-serif">'+
 '<rect width="420" height="297" fill="white"/><rect x="8" y="8" width="404" height="281" fill="none" stroke="#000" stroke-width=".5"/>'+body+titleBlock(block)+'</svg>'
}
function titleBlock(b){
 const x=262,y=253,w=150,h=36
 const cells=[[t('المشروع','Project','פרויקט'),b.project,0,0,100],[t('التاريخ','Date','תאריך'),b.date,100,0,50],[t('الرسم','Drawing','שרטוט'),b.number,0,12,32],[t('مراجعة','Rev','מהדורה'),b.rev||'—',32,12,18],[t('المقياس','Scale','קנה מידה'),b.scale,50,12,50],[t('الكمية','Qty','כמות'),b.qty,100,12,50],[t('العنوان','Title','כותרת'),b.title,0,24,100],[t('الورقة','Sheet','גיליון'),b.sheet,100,24,50]]
 let s='<g stroke="#000" stroke-width=".35" fill="none"><rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'"/>'
 for(const [,,cx,cy,cw] of cells)s+='<rect x="'+(x+cx)+'" y="'+(y+cy)+'" width="'+cw+'" height="12"/>'
 s+='</g>'
 for(const [label,value,cx,cy,cw] of cells)s+=text(x+cx+1.5,y+cy+3.6,label,2.1,'start','#555')+text(x+cx+1.5,y+cy+9.6,value,3.4,'start','#000',cw-3)
 s+=text(x-4,y+h-2,b.company||'MADAR BIM',4,'end','#0a6b66',80)
 return s
}
function text(x,y,s,size=3,anchor='middle',fill='#000',max=0,rot=0){
 const fit=max?' textLength="'+Math.min(max,String(s).length*size*.56).toFixed(2)+'" lengthAdjust="spacingAndGlyphs"':''
 return '<text x="'+r1(x)+'" y="'+r1(y)+'" font-size="'+size+'" text-anchor="'+anchor+'" fill="'+fill+'"'+(rot?' transform="rotate('+rot+' '+r1(x)+' '+r1(y)+')"':'')+(max&&String(s).length*size*.56>max?fit:'')+'>'+esc(s)+'</text>'
}
const line=(x1,y1,x2,y2,w=.25,c='#000',dash='')=>'<line x1="'+r1(x1)+'" y1="'+r1(y1)+'" x2="'+r1(x2)+'" y2="'+r1(y2)+'" stroke="'+c+'" stroke-width="'+w+'"'+(dash?' stroke-dasharray="'+dash+'"':'')+'/>'
const rect=(x,y,w,h,sw=.35,fill='none',c='#000',dash='')=>'<rect x="'+r1(Math.min(x,x+w))+'" y="'+r1(Math.min(y,y+h))+'" width="'+r1(Math.abs(w))+'" height="'+r1(Math.abs(h))+'" fill="'+fill+'" stroke="'+c+'" stroke-width="'+sw+'"'+(dash?' stroke-dasharray="'+dash+'"':'')+'/>'
const circle=(x,y,r,c='#000')=>'<circle cx="'+r1(x)+'" cy="'+r1(y)+'" r="'+Math.max(.35,r).toFixed(2)+'" fill="none" stroke="'+c+'" stroke-width=".25"/>'
// Horizontal dimension between x1 and x2 at height y.
function hdim(x1,x2,y,value,from){
 const c='#0a5f8a'
 return line(x1,from??y,x1,y+1.5,.15,c)+line(x2,from??y,x2,y+1.5,.15,c)+line(x1,y,x2,y,.18,c)+line(x1-1,y+1,x1+1,y-1,.25,c)+line(x2-1,y+1,x2+1,y-1,.25,c)+text((x1+x2)/2,y-1,value,2.6,'middle',c)
}
function vdim(x,y1,y2,value,from){
 const c='#0a5f8a'
 return line(from??x,y1,x-1.5,y1,.15,c)+line(from??x,y2,x-1.5,y2,.15,c)+line(x,y1,x,y2,.18,c)+line(x-1,y1+1,x+1,y1-1,.25,c)+line(x-1,y2+1,x+1,y2-1,.25,c)+text(x-1.2,(y1+y2)/2,value,2.6,'middle',c,0,-90)
}
// Running (ordinate) dimensions from an origin along a baseline.
function ordinate(x0,values,y,scale,from){
 const c='#0a5f8a';let s=line(x0,y,x0+Math.max(0,...values)/scale,y,.18,c),last=-1e9
 for(const v of [...new Set(values.map(R))].sort((a,b)=>a-b)){
  const x=x0+v/scale
  s+=line(x,from??y,x,y+1.2,.12,c)+line(x-.8,y+.8,x+.8,y-.8,.22,c)
  if(x-last>2.8){s+=text(x+.9,y-1.3,v,2.4,'start',c,0,-90);last=x}
 }
 return s
}
function table(x,y,head,rows,widths,max=40){
 let s='',yy=y
 const all=[head,...rows.slice(0,max)]
 if(rows.length>max)all.push(['…','+'+(rows.length-max),...head.slice(2).map(()=>'')])
 for(const [i,row] of all.entries()){
  let xx=x
  s+=rect(x,yy,widths.reduce((a,b)=>a+b),5,.2,i===0?'#e4eef2':'none')
  row.forEach((v,j)=>{s+=text(xx+widths[j]/2,yy+3.5,v,i===0?2.3:2.4,'middle','#000',widths[j]-1);xx+=widths[j]})
  yy+=5
 }
 return s
}

// ---------- sheets ----------
// ---------- GA: floor plans and grid-line elevations ----------
// Grid lines come from the model's axes; without them, from the column positions.
export function gridLines(rows){
 const ax=rows.axes,cols=rows.filter(p=>p[0]===0&&!p.angle&&!p.pitch)
 // Use the model's axes only when most columns stand on them; otherwise take the grid from the columns.
 if(ax?.show&&ax.x?.length&&ax.z?.length){
  const on=cols.filter(p=>ax.x.some(v=>Math.abs(v-p[1])<.05)&&ax.z.some(v=>Math.abs(v-p[3])<.05)).length
  if(!cols.length||on>=cols.length/2)return {x:[...ax.x].sort((a,b)=>a-b),z:[...ax.z].sort((a,b)=>a-b)}
 }
 const uniq=v=>[...new Set(v.map(n=>Math.round(n*1000)/1000))].sort((a,b)=>a-b).filter((n,i,a)=>!i||n-a[i-1]>.2)
 return {x:uniq(cols.map(p=>p[1])),z:uniq(cols.map(p=>p[3]))}
}
const axisName=(i,dir)=>dir==='x'?String.fromCharCode(65+i%26)+(i>=26?Math.floor(i/26):''):String(i+1)
export function levels(rows){
 const tops=rows.filter(p=>(p[0]===1||p[0]===2)&&!p.pitch).map(p=>Math.round((p[2]+p[5])*100)/100)
 return [...new Set(tops)].sort((a,b)=>a-b).filter((v,i,a)=>!i||v-a[i-1]>.15)
}
const elev=v=>(v>=0?'+':'')+v.toFixed(3)
function bubble(x,y,label){return '<circle cx="'+r1(x)+'" cy="'+r1(y)+'" r="3.2" fill="white" stroke="#0a6b66" stroke-width=".3"/>'+text(x,y+1.1,label,3,'middle','#0a6b66')}
function chain(values,toPaper,y,vertical=false){
 let s='',c='#0a5f8a'
 for(let i=0;i<values.length-1;i++){
  const a=toPaper(values[i]),b=toPaper(values[i+1]),v=R(values[i+1]-values[i])
  s+=vertical?vdim(y,a,b,v):hdim(a,b,y,v)
 }
 if(values.length>2){const a=toPaper(values[0]),b=toPaper(values.at(-1));s+=vertical?vdim(y-7,a,b,R(values.at(-1)-values[0])):hdim(a,b,y+7,R(values.at(-1)-values[0]))}
 void c
 return s
}
export function planSheet(rows,level,index,{project,date,marks}){
 const g=gridLines(rows),items=rows.filter(p=>p[0]<8)
 const beams=items.filter(p=>(p[0]===1||p[0]===2)&&Math.abs(p[2]+p[5]-level)<.08)
 const cols=items.filter(p=>p[0]===0&&p[2]<level-.01&&p[2]+p[5]>=level-.1)
 const slabs=items.filter(p=>p[0]===3&&Math.abs(p[2]-level)<.3)
 const shown=[...beams,...cols,...slabs]
 if(!shown.length)return null
 const bs=shown.map(box)
 const lo=[Math.min(...bs.map(b=>b.c[0]-b.s[0]/2),...g.x.map(v=>v*1000)),0,Math.min(...bs.map(b=>b.c[2]-b.s[2]/2),...g.z.map(v=>v*1000))]
 const hi=[Math.max(...bs.map(b=>b.c[0]+b.s[0]/2),...g.x.map(v=>v*1000)),0,Math.max(...bs.map(b=>b.c[2]+b.s[2]/2),...g.z.map(v=>v*1000))]
 const sc=scaleFor(hi[0]-lo[0],hi[2]-lo[2],330,175),ox=45,oy=42
 const P=(x,z)=>[ox+(x-lo[0])/sc,oy+(z-lo[2])/sc]
 let s=text(20,20,t('مسقط المنسوب','Plan at level','תוכנית במפלס')+' '+elev(level)+'  1:'+sc,4,'start')
 g.x.forEach((x,i)=>{const [a,b]=P(x*1000,lo[2]),[,d]=P(x*1000,hi[2]);s+=line(a,b-8,a,d+4,.15,'#888','4 1 1 1')+bubble(a,b-11,axisName(i,'x'))})
 g.z.forEach((z,i)=>{const [a,b]=P(lo[0],z*1000),[c]=P(hi[0],z*1000);s+=line(a-8,b,c+4,b,.15,'#888','4 1 1 1')+bubble(a-11,b,axisName(i,'z'))})
 for(const [i,p] of shown.entries()){
  const b=bs[i],[x,z]=P(b.c[0]-b.s[0]/2,b.c[2]-b.s[2]/2)
  s+=rect(x,z,b.s[0]/sc,b.s[2]/sc,p[0]===3?.12:.3,p[0]===0?'#2d4f6e':p[0]===3?'none':'#e7f2f1','#000',p[0]===3?'2 1':'')
 }
 const done=new Set()
 for(const p of [...beams,...cols]){
  const m=marks.get(p.mark);if(!m)continue
  const b=box(p),[x,z]=P(b.c[0],b.c[2]),key=m+R(x)+R(z);if(done.has(key))continue;done.add(key)
  if(p[0]===0)s+=text(x+2.4,z-1.8,m,2.2,'start','#a13d12')
  else s+=text(x+(p[0]===2?1.6:0),z-(p[0]===1?1.4:0),m+(p[7]?' '+p[7]:''),2.1,p[0]===2?'start':'middle','#a13d12',0,p[0]===2?-90:0)
 }
 const bx=P(hi[0],hi[2]),by=P(lo[0],hi[2])
 if(g.x.length>1)s+=chain(g.x.map(v=>v*1000),v=>P(v,0)[0],by[1]+10)
 if(g.z.length>1)s+=chain(g.z.map(v=>v*1000),v=>P(0,v)[1],bx[0]+12,true)
 return {id:'GA-P'+String(index+1).padStart(2,'0'),title:t('مسقط','Plan','תוכנית')+' '+elev(level),qty:1,scale:'1:'+sc,body:s,project,date}
}
// Elevation along one grid line: members whose axis lies on that line.
export function gridElevationSheet(rows,dir,value,label,index,{project,date,marks}){
 const along=dir==='x'?2:0,fixed=dir==='x'?0:2,items=rows.filter(p=>p[0]<8&&p[0]!==3)
 const on=items.filter(p=>{const b=box(p),c=b.c[fixed]/1000;return Math.abs(c-value)<Math.max(.2,b.s[fixed]/2000)&&(p[0]===0||p[0]===(dir==='x'?2:1)||p.pitch||p[0]>=4)})
 if(on.filter(p=>p[0]<=2).length<2)return null
 const bs=on.map(box),g=gridLines(rows),lines=(dir==='x'?g.z:g.x).map(v=>v*1000)
 const lo=[Math.min(...bs.map(b=>b.c[along]-b.s[along]/2),...lines),Math.min(0,...bs.map(b=>b.c[1]-b.s[1]/2))]
 const hi=[Math.max(...bs.map(b=>b.c[along]+b.s[along]/2),...lines),Math.max(...bs.map(b=>b.c[1]+b.s[1]/2))]
 const sc=scaleFor(hi[0]-lo[0],hi[1]-lo[1],320,175),ox=50,oy=40
 const P=(a,y)=>[ox+(a-lo[0])/sc,oy+(hi[1]-y)/sc]
 let s=text(20,20,t('واجهة على المحور','Elevation on grid','חזית על ציר')+' '+label+'  1:'+sc,4,'start')
 lines.forEach((v,i)=>{const [a,b]=P(v,hi[1]),[,d]=P(v,lo[1]);s+=line(a,b-6,a,d+4,.15,'#888','4 1 1 1')+bubble(a,b-9,axisName(i,dir==='x'?'z':'x'))})
 for(const [i,p] of on.entries()){
  const b=bs[i]
  if(p.pitch&&p[0]<=2){
   // Sloped members as a line between their ends.
   const a=p.pitch*Math.PI/180,half=b.s[0]/2,[x1,y1]=P(b.c[along]-(dir==='z'?half*Math.cos(a):0),b.c[1]-(dir==='z'?half*Math.sin(a):0)),[x2,y2]=P(b.c[along]+(dir==='z'?half*Math.cos(a):0),b.c[1]+(dir==='z'?half*Math.sin(a):0))
   s+=line(x1,y1,x2,y2,Math.max(.4,b.s[1]/sc),'#4c6f8c');continue
  }
  const [x,y]=P(b.c[along]-b.s[along]/2,b.c[1]+b.s[1]/2)
  s+=rect(x,y,b.s[along]/sc,b.s[1]/sc,p[0]>=4?.15:.3,p[0]===0?'#2d4f6e':p[0]>=4?'#7a68a8':'#e7f2f1')
 }
 const done=new Set()
 for(const p of on){
  if(p[0]>2||p.pitch)continue
  const m=marks.get(p.mark);if(!m)continue
  const b=box(p),[x,y]=P(b.c[along],b.c[1]),key=m+R(x)+R(y);if(done.has(key))continue;done.add(key)
  s+=text(x+(p[0]===0?2:0),y-(p[0]===0?0:2),m,2.2,p[0]===0?'start':'middle','#a13d12',0,p[0]===0?-90:0)
 }
 // Levels on the right, grid chain at the bottom.
 const lv=[...new Set([0,...on.filter(p=>(p[0]===1||p[0]===2)&&!p.pitch).map(p=>Math.round((p[2]+p[5])*100)/100)])].sort((a,b)=>a-b)
 const xr=P(hi[0],0)[0]+10
 for(const v of lv){const [,y]=P(0,v*1000);s+=line(xr-6,y,xr+2,y,.2,'#0a6b66')+'<path d="M'+r1(xr-4)+' '+r1(y)+' l1.6 -2.4 h-3.2 z" fill="#0a6b66"/>'+text(xr+3,y+1,elev(v),2.6,'start','#0a6b66')}
 if(lines.length>1)s+=chain(lines,v=>P(v,0)[0],P(0,lo[1])[1]+10)
 const id='GA-E'+String(index+1).padStart(2,'0')
 return {id,title:t('واجهة','Elevation','חזית')+' '+label,qty:1,scale:'1:'+sc,body:s,project,date}
}

export function gaSheet(rows,{project,date,marks,axes}){
 const items=rows.filter(p=>p[0]<8)
 if(!items.length)return null
 const bs=items.map(box)
 const lo=[0,1,2].map(i=>Math.min(...bs.map(b=>b.c[i]-b.s[i]/2))),hi=[0,1,2].map(i=>Math.max(...bs.map(b=>b.c[i]+b.s[i]/2)))
 if(axes?.show){for(const x of axes.x){lo[0]=Math.min(lo[0],x*1000);hi[0]=Math.max(hi[0],x*1000)}for(const z of axes.z){lo[2]=Math.min(lo[2],z*1000);hi[2]=Math.max(hi[2],z*1000)}}
 const span=[0,1,2].map(i=>Math.max(1,hi[i]-lo[i]))
 const sp=scaleFor(span[0],span[2],185,200),se=scaleFor(span[0],span[1],185,200)
 let s=text(20,20,t('المسقط الأفقي','Plan','תוכנית')+'  1:'+sp,4,'start')+text(215,20,t('الواجهة الأمامية','Front elevation','חזית')+'  1:'+se,4,'start')
 const P=(x,z)=>[20+(x-lo[0])/sp,32+(z-lo[2])/sp],E=(x,y)=>[215+(x-lo[0])/se,32+(hi[1]-y)/se]
 if(axes?.show){
  axes.x.forEach((x,i)=>{const [a,b]=P(x*1000,lo[2]),[,d]=P(x*1000,hi[2]);s+=line(a,b-4,a,d+4,.15,'#888','4 1 1 1')+'<circle cx="'+r1(a)+'" cy="'+r1(b-7)+'" r="3" fill="white" stroke="#0a6b66" stroke-width=".3"/>'+text(a,b-5.9,String.fromCharCode(65+i),3,'middle','#0a6b66')})
  axes.z.forEach((z,i)=>{const [a,b]=P(lo[0],z*1000),[c]=P(hi[0],z*1000);s+=line(a-4,b,c+4,b,.15,'#888','4 1 1 1')+'<circle cx="'+r1(a-7)+'" cy="'+r1(b)+'" r="3" fill="white" stroke="#0a6b66" stroke-width=".3"/>'+text(a-7,b+1.1,String(i+1),3,'middle','#0a6b66')})
 }
 const order=items.map((p,i)=>i).sort((a,b)=>bs[a].c[1]-bs[b].c[1])
 for(const i of order){
  const p=items[i],b=bs[i],[x,z]=P(b.c[0]-b.s[0]/2,b.c[2]-b.s[2]/2),[ex,ey]=E(b.c[0]-b.s[0]/2,b.c[1]+b.s[1]/2)
  const fill=p[0]===0?'#2d4f6e':p[0]===3?'none':p[0]>=4?'#7a68a8':'#e7f2f1'
  s+=rect(x,z,b.s[0]/sp,b.s[2]/sp,p[0]===3?.15:.25,fill,'#000',p[0]===3?'2 1':'')
  s+=rect(ex,ey,b.s[0]/se,b.s[1]/se,p[0]===3?.15:.25,p[0]===0?'#2d4f6e':p[0]===3?'#eef':fill)
 }
 const labelled=new Set()
 for(const [i,p] of items.entries()){
  const m=marks.get(p.mark);if(!m||p[0]>2)continue
  const b=bs[i],[x,z]=P(b.c[0],b.c[2]),key=m+R(x)+'_'+R(z)
  if(labelled.has(key))continue;labelled.add(key)
  s+=text(x+(p[0]===0?2.5:0),z-(p[0]===0?2:1),m,2.3,p[0]===0?'start':'middle','#a13d12')
 }
 s+=hdim(20,20+span[0]/sp,32+span[2]/sp+8,R(span[0]))+vdim(15,32,32+span[2]/sp,R(span[2]))
 s+=hdim(215,215+span[0]/se,32+span[1]/se+8,R(span[0]))+vdim(210,32,32+span[1]/se,R(span[1]))
 return {id:'GA-01',title:t('المخطط العام','General arrangement','תוכנית כללית'),qty:1,scale:'1:'+sp+' / 1:'+se,body:s,project,date}
}

function memberViews(main,parts,others,x0,y0,W,H,marks,opts={}){
 const f=frame(main),L=f.length
 const ext=parts.map(q=>{const b=box(q),c=local(f,b.c);return {q,a:[c[0]-b.s[f.a]/2,c[0]+b.s[f.a]/2],u:[c[1]-b.s[f.u]/2,c[1]+b.s[f.u]/2],c:[c[2]-b.s[f.c]/2,c[2]+b.s[f.c]/2]}})
 const lo=Math.min(0,...ext.map(e=>e.a[0])),hi=Math.max(L,...ext.map(e=>e.a[1]))
 const up=[Math.min(...ext.map(e=>e.u[0])),Math.max(...ext.map(e=>e.u[1]))],ac=[Math.min(...ext.map(e=>e.c[0])),Math.max(...ext.map(e=>e.c[1]))]
 const sc=opts.scale||scaleFor(hi-lo,(up[1]-up[0])+(ac[1]-ac[0]),W-14,H-46)
 const X=a=>x0+10+(a-lo)/sc,Ye=u=>y0+14+(up[1]-u)/sc,y1=y0+14+(up[1]-up[0])/sc+22,Yt=c=>y1+(c-ac[0])/sc
 let s=text(x0,y0+5,t('الواجهة','Elevation','מבט')+'  1:'+sc,3,'start')+text(x0,y1-4,t('المسقط','Top view','מבט על'),3,'start')
 const holes=holesIn(main,others).map(h=>({...h,l:local(f,h.pt)}))
 for(const e of ext){
  const main_=e.q===main,col=main_?'#000':e.q[0]===5?'#8a5a00':e.q[0]===6?'#c0392b':'#4b3c86'
  if(e.q[0]===5){for(const b of bolts(e.q)){const l=local(f,b.pt);s+=b.n===f.c?circle(X(l[0]),Ye(l[1]),holeDiameter(b.d)/2/sc,col):line(X(l[0]),Ye(l[1]-b.l/2),X(l[0]),Ye(l[1]+b.l/2),.3,col);s+=b.n===f.u?circle(X(l[0]),Yt(l[2]),holeDiameter(b.d)/2/sc,col):line(X(l[0]-(b.n===f.a?b.l/2:0)),Yt(l[2]-(b.n===f.c?b.l/2:0)),X(l[0]+(b.n===f.a?b.l/2:0)),Yt(l[2]+(b.n===f.c?b.l/2:0)),.3,col)};continue}
  s+=rect(X(e.a[0]),Ye(e.u[1]),(e.a[1]-e.a[0])/sc,(e.u[1]-e.u[0])/sc,main_?.45:.3,main_?'#f3f7f9':'none',col)
  s+=rect(X(e.a[0]),Yt(e.c[0]),(e.a[1]-e.a[0])/sc,(e.c[1]-e.c[0])/sc,main_?.45:.3,main_?'#f3f7f9':'none',col)
  if(main_&&main[7]){
   const q=opts.profiles?.[main[7]]
   if(q&&!/^(CHS|RHS)/.test(main[7])){const tf=q[3];s+=line(X(0),Ye(up[1]-tf),X(L),Ye(up[1]-tf),.15)+line(X(0),Ye(up[0]+tf),X(L),Ye(up[0]+tf),.15)}
  }
  if(!main_&&marks?.get(e.q.mark)){
   const cx=X((e.a[0]+e.a[1])/2),cy=Ye(e.u[1])
   s+=line(cx,cy,cx+4,cy-6,.15,'#a13d12')+text(cx+4.5,cy-6.5,marks.get(e.q.mark),2.4,'start','#a13d12')
  }
 }
 for(const h of holes){
  if(h.n===f.c)s+=circle(X(h.l[0]),Ye(h.l[1]),h.d/2/sc,'#c0392b')
  if(h.n===f.u)s+=circle(X(h.l[0]),Yt(h.l[2]),h.d/2/sc,'#c0392b')
 }
 if(opts.detail){
  // Hole rows measured from the top of the member, hole columns from the member end.
  const c='#0a5f8a',ups=[...new Set(holes.filter(h=>h.n===f.c).map(h=>R(up[1]-h.l[1])))].sort((a,b)=>a-b)
  const xs=opts.detail<0?X(lo)-3:X(hi)+3
  if(ups.length){s+=line(xs,Ye(up[1]),xs,Ye(up[1]-ups.at(-1)),.18,c);for(const v of ups)s+=line(xs-1,Ye(up[1]-v),xs+1,Ye(up[1]-v),.25,c)+text(xs+(opts.detail<0?-1.5:1.5),Ye(up[1]-v)+.9,v,2.4,opts.detail<0?'end':'start',c)}
 }
 const yb=Ye(up[0])+6
 s+=ordinate(X(0),[...ext.filter(e=>e.q!==main&&e.q[0]!==5&&e.q[0]!==6).flatMap(e=>[e.a[0],e.a[1]]).filter(v=>v>=0&&v<=L),...holes.map(h=>h.l[0]),L],yb,sc,Ye(up[0]))
 s+=hdim(X(lo),X(hi),Yt(ac[1])+8,R(hi-lo))
 s+=vdim(X(lo)-4,Ye(up[1]),Ye(up[0]),R(up[1]-up[0]))
 return {svg:s,scale:sc,holes}
}

export function assemblySheet(asm,rows,{profiles,marks,project,date,index}){
 const {main,parts,instances,mark}=asm
 const others=rows
 const v=memberViews(main,parts,others,14,14,252,236,marks,{profiles})
 const counts=new Map(),key=q=>(marks.get(q.mark)||'')+'|'+describe(q,profiles).text
 for(const q of parts)counts.set(key(q),(counts.get(key(q))||0)+1)
 const bom=[...new Map(parts.map(q=>[key(q),q])).values()].map(q=>{
  const d=describe(q,profiles),n=counts.get(key(q))
  return [marks.get(q.mark)||'—',n,d.text,d.length||'',q.grade||'—',d.kg?(d.kg*n).toFixed(1):'—']
 })
 const total=parts.reduce((s,q)=>s+describe(q,profiles).kg,0)
 let s=v.svg
 // Enlarged end details where the member carries connection parts or holes.
 const f=frame(main),near=side=>parts.some(q=>q!==main&&Math.abs(local(f,box(q).c)[0]-(side<0?0:f.length))<450)||v.holes.some(h=>Math.abs(h.l[0]-(side<0?0:f.length))<450)
 const sides=[-1,1].filter(near)
 sides.forEach((side,i)=>{
  const span=450,ds=scaleFor(span,f.b.s[f.u]+120,110,95),x=14+i*128,y=140,w=120,h=100
  const inner=memberViews(main,parts,others,0,0,10000,10000,marks,{profiles,scale:ds,detail:side})
  const ext=Math.max(0,-Math.min(0,...parts.map(q=>local(f,box(q).c)[0]-box(q).s[f.a]/2)))
  const vx=side<0?10+(-ext)/ds-12:10+(f.length+ext)/ds-w+12
  s+=text(x,y-2,t('تفصيل','Detail','פרט')+' '+(side<0?'A':'B')+'  1:'+ds,3,'start')+rect(x,y,w,h,.2,'none','#888','2 1')
  s+='<svg x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" viewBox="'+r1(vx)+' 6 '+w+' '+h+'">'+inner.svg.replace(/<text[^>]*>(Elevation|Top view|الواجهة|المسقط|מבט|מבט על)[^<]*<\/text>/g,'')+'</svg>'
 })
 s+=text(270,18,t('قائمة القطع','Parts list','רשימת חלקים'),3.4,'start')
 s+=table(270,21,[t('علامة','Mark','סימון'),t('عدد','Qty','כמ׳'),t('الوصف','Description','תיאור'),'L',t('الخامة','Grade','חומר'),'kg'],bom,[18,10,48,16,24,18],34)
 s+=text(270,21+5*(Math.min(bom.length,34)+2)+4,t('وزن التجميع','Assembly mass','משקל מכלול')+' '+total.toFixed(1)+' kg   ×'+instances.length,3,'start')
 s+=text(270,21+5*(Math.min(bom.length,34)+2)+10,instances.map(a=>'P'+a.main.mark).slice(0,14).join(' ')+(instances.length>14?' …':''),2.3,'start','#555',140)
 return {id:mark,title:t('رسم تجميع','Assembly','מכלול')+' '+mark+' · '+(main[7]||''),qty:instances.length,scale:'1:'+v.scale,body:s,project,date,index}
}

export function partSheet(p,qty,rows,{profiles,marks,project,date}){
 const mark=marks.get(p.mark),d=describe(p,profiles)
 let s='',scale=''
 if(isMember(p)){
  const v=memberViews(p,[p],rows,14,14,392,150,marks,{profiles})
  s+=v.svg;scale='1:'+v.scale
  if(p.miter)s+=text(20,170,'∠ '+p.miter.join('° / ')+'°',3,'start','#a13d12')
  const q=profiles[p[7]]
  if(q){
   const [h,b,tw,tf]=q,sc=scaleFor(b,h,60,60),x=60,y=215,W=b/sc,H=h/sc
   s+=text(20,182,t('المقطع','Section','חתך')+' '+p[7]+'  1:'+sc,3,'start')
   if(/^CHS/.test(p[7]))s+='<circle cx="'+x+'" cy="'+y+'" r="'+r1(W/2)+'" fill="#e7eef2" stroke="#000" stroke-width=".35"/><circle cx="'+x+'" cy="'+y+'" r="'+r1(W/2-tw/sc)+'" fill="white" stroke="#000" stroke-width=".35"/>'
   else if(/^RHS/.test(p[7]))s+=rect(x-W/2,y-H/2,W,H,.35,'#e7eef2')+rect(x-W/2+tw/sc,y-H/2+tw/sc,W-2*tw/sc,H-2*tw/sc,.35,'white')
   else if(/^L\s?\d/.test(p[7]))s+=rect(x-W/2,y+H/2-tf/sc,W,tf/sc,.35,'#e7eef2')+rect(x-W/2,y-H/2,tw/sc,H,.35,'#e7eef2')
   else if(/^UPN/.test(p[7]))s+=rect(x-W/2,y-H/2,W,tf/sc,.35,'#e7eef2')+rect(x-W/2,y+H/2-tf/sc,W,tf/sc,.35,'#e7eef2')+rect(x-W/2,y-H/2,tw/sc,H,.35,'#e7eef2')
   else s+=rect(x-W/2,y-H/2,W,tf/sc,.35,'#e7eef2')+rect(x-W/2,y+H/2-tf/sc,W,tf/sc,.35,'#e7eef2')+rect(x-tw/sc/2,y-H/2+tf/sc,tw/sc,H-2*tf/sc,.35,'#e7eef2')
   s+=hdim(x-W/2,x+W/2,y+H/2+7,b)+vdim(x-W/2-5,y-H/2,y+H/2,h)+text(x+W/2+6,y-3,'tw '+tw,2.6,'start')+text(x+W/2+6,y+2,'tf '+tf,2.6,'start')
  }
  const holes=v.holes
  // X from the start of the member; web holes from the top, flange holes from the centre line.
  const f=frame(p)
  if(holes.length)s+=text(150,182,t('جدول الثقوب','Hole table','טבלת קדחים'),3,'start')+table(150,185,['#',t('الوجه','Face','פאה'),'X',t('من الأعلى','From top','מלמעלה'),t('من المحور','From axis','מהציר'),'Ø'],holes.map((h,i)=>{const web=h.n===f.c;return ['H'+(i+1),web?t('الجسم','Web','גוף'):t('الجناح','Flange','אוגן'),R(h.l[0]),web?R(f.b.s[f.u]/2-h.l[1]):'—',web?'—':R(h.l[2]),h.d]}),[10,18,18,20,20,12],12)
 }else{
  const [,,,w,h,th]=p[8],sc=scaleFor(w,h,250,190),x0=40,y0=30
  scale='1:'+sc
  const holes=[...fixtures(p).map(([x,y,dd])=>[x,y,R(dd)]),...(p.holes||[]).map(([x,y,dd])=>[x,y,dd])]
  // Holes from bolt groups that pass through this plate (for example a fin plate).
  if(p[0]===4){const axis=p[8][14],c=box(p).c;for(const hh of holesIn(p,rows)){const v=[hh.pt[0]-c[0],hh.pt[1]-c[1],hh.pt[2]-c[2]];holes.push(axis===0?[v[0],v[1],hh.d]:axis===1?[v[2],v[1],hh.d]:[v[0],-v[2],hh.d])}}
  const X=u=>x0+(u+w/2)/sc,Y=v=>y0+(h/2-v)/sc
  s+=text(20,20,t('الصفيحة','Plate','פלטה')+' '+d.text+'  1:'+sc,3.4,'start')
  s+=rect(X(-w/2),Y(h/2),w/sc,h/sc,.45,'#f3f7f9')
  for(const [u,v,dd] of holes)s+=circle(X(u),Y(v),dd/2/sc,'#c0392b')+line(X(u)-1.2,Y(v),X(u)+1.2,Y(v),.12)+line(X(u),Y(v)-1.2,X(u),Y(v)+1.2,.12)
  s+=ordinate(X(-w/2),holes.map(([u])=>u+w/2).concat([w]),Y(-h/2)+8,sc,Y(-h/2))
  s+=hdim(X(-w/2),X(w/2),Y(-h/2)+20,w)+vdim(X(-w/2)-6,Y(h/2),Y(-h/2),h)
  // Vertical ordinates on the right.
  let last=-1e9;const c='#0a5f8a',xr=X(w/2)+8
  s+=line(xr,Y(-h/2),xr,Y(h/2),.18,c)
  for(const v of [...new Set([0,...holes.map(([,v])=>R(v+h/2)),h])].sort((a,b)=>a-b)){const y=Y(v-h/2);s+=line(X(w/2),y,xr+1.2,y,.1,c);if(Math.abs(y-last)>2.8){s+=text(xr+1.5,y+.9,v,2.4,'start',c);last=y}}
  s+=rect(X(w/2)+30,Y(h/2),th/sc||.6,h/sc,.4,'#e7eef2')+text(X(w/2)+30+th/sc/2,Y(-h/2)+5,'t '+th,2.6)
  if(holes.length)s+=text(300,20,t('جدول الثقوب','Hole table','טבלת קדחים'),3,'start')+table(300,23,['#','X','Y','Ø'],holes.map(([u,v,dd],i)=>['H'+(i+1),R(u+w/2),R(v+h/2),dd]),[12,26,26,16],40)
  if(p[0]===7){const a=p[8];s+=text(20,250,t('لحام زاوية','Fillet weld','ריתוך פינתי')+' a'+a[13]+' × '+a[12]+' · '+t('براغي','Bolts','ברגים')+' '+a[6]*a[7]+' × M'+a[10]+'×'+a[11],3,'start')}
 }
 s+=text(20,262,(p.grade||'—')+' · '+(p.finish||'—')+' · '+d.kg.toFixed(2)+' kg / '+t('قطعة','pc','יח׳')+' · Σ '+(d.kg*qty).toFixed(1)+' kg',3.2,'start')
 return {id:mark,title:t('قطعة','Part','חלק')+' '+mark+' · '+d.text,qty,scale,body:s,project,date}
}

export function coverSheet(sheets,{project,date,totals}){
 let s=text(20,24,t('قائمة الرسومات','Drawing list','רשימת שרטוטים'),5,'start')
 const rows=sheets.map((d,i)=>[i+2,d.id,d.title,d.qty,d.scale])
 const per=44,cols=Math.ceil(rows.length/per)
 for(let c=0;c<Math.min(cols,2);c++)s+=table(20+c*200,30,['#',t('رقم','No.','מס׳'),t('العنوان','Title','כותרת'),t('عدد','Qty','כמ׳'),t('مقياس','Scale','ק״מ')],rows.slice(c*per,(c+1)*per),[10,22,110,14,30],per)
 if(rows.length>2*per)s+=text(20,272,'+'+(rows.length-2*per),3,'start')
 s+=text(20,282,totals,3,'start','#0a6b66')
 return {id:'00',title:t('الغلاف','Cover','שער'),qty:1,scale:'—',body:s,project,date}
}

export function drawingSet(rows,ref,profiles,{project='Madar',date=new Date().toISOString().slice(0,10),include={ga:true,assemblies:true,parts:true}}={}){
 const marks=partMarks(rows,ref)
 const {list,loose}=assemblies(rows,ref)
 const amark=new Map();for(const a of list)for(const i of a.instances)amark.set(i.main.mark,a.mark)
 const sheets=[]
 if(include.ga){
  const g=gaSheet(rows,{project,date,marks:amark,axes:rows.axes});if(g)sheets.push(g)
  levels(rows).slice(0,20).forEach((lv,i)=>{const p=planSheet(rows,lv,i,{project,date,marks:amark});if(p)sheets.push(p)})
  const grid=gridLines(rows);let n=0
  for(const [dir,list] of [['x',grid.x],['z',grid.z]])list.forEach((v,i)=>{if(n>=16)return;const e=gridElevationSheet(rows,dir,v,axisName(i,dir),n,{project,date,marks:amark});if(e){sheets.push(e);n++}})
 }
 if(include.assemblies)for(const a of list)sheets.push(assemblySheet(a,rows,{profiles,marks,project,date}))
 if(include.parts){
  const seen=new Map()
  for(const p of rows){if(!isMember(p)&&!isPlate(p))continue;const m=marks.get(p.mark);if(!seen.has(m))seen.set(m,[p,0]);seen.get(m)[1]++}
  for(const [,[p,n]] of [...seen].sort((a,b)=>a[0].localeCompare(b[0],'en',{numeric:true})))sheets.push(partSheet(p,n,rows,{profiles,marks,project,date}))
 }
 const kg=rows.reduce((s,p)=>s+describe(p,profiles).kg,0)
 const totals=t('تجميعات','Assemblies','מכלולים')+' '+list.reduce((n,a)=>n+a.instances.length,0)+' · '+t('قطع','Parts','חלקים')+' '+rows.filter(p=>isMember(p)||isPlate(p)).length+' · '+t('براغي','Bolts','ברגים')+' '+rows.reduce((n,p)=>n+bolts(p).length,0)+' · '+kg.toFixed(0)+' kg'
 const all=[coverSheet(sheets,{project,date,totals}),...sheets]
 const store=cleanSheets(rows.sheets)
 return {marks,assemblies:list,loose,sheets:all.map((d,i)=>{
  const hash=fnv(d.body),r=store.revs[d.id],status=!r?'new':r.hash===hash?'issued':'changed'
  const body=applyMoves(d.body,store.moves[d.id]||[])
  const general=/^GA-/.test(d.id)&&store.template.notes?text(14,250,t('ملاحظات عامة','General notes','הערות כלליות'),3,'start')+store.template.notes.split('\n').slice(0,4).map((l,i)=>text(14,255+5*i,l,2.6,'start','#333',190)).join(''):''
  const extra=general+notesSvg(store.notes[d.id]||[])+marksSvg(store.marks[d.id]||[])+templateSvg(store.template)+revisionTable(r)+(status==='changed'?text(410,250,t('تغيّر منذ آخر إصدار','Changed since last issue','השתנה מאז ההוצאה האחרונה'),3,'end','#c0392b'):'')
  return {...d,hash,status,rev:r?.rev||'',svg:svgSheet(body+extra,{project:d.project,date:d.date,number:d.id,title:d.title,scale:d.scale,qty:d.qty,rev:r?(r.rev+(status==='changed'?'*':'')):'',company:store.template.company,sheet:(i+1)+' / '+all.length})}
 })}
}

// ---------- drawing management: notes kept across regeneration, revisions ----------
export function fnv(text){let h=0x811c9dc5;for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0}return h.toString(16).padStart(8,'0')}
export function cleanSheets(raw){
 const out={notes:{},revs:{},marks:{},template:{},moves:{}}
 if(!raw||typeof raw!=='object')return out
 const inX=v=>Number.isFinite(v)&&v>=0&&v<=420,inY=v=>Number.isFinite(v)&&v>=0&&v<=297,r1=v=>+(+v).toFixed(1)
 for(const [k,list] of Object.entries(raw.marks||{}).slice(0,3000)){
  if(typeof k!=='string'||!/^[A-Za-z0-9-]{1,24}$/.test(k)||!Array.isArray(list))continue
  const ok=list.slice(0,80).filter(m=>m&&(m.type==='dim'&&inX(m.x1)&&inY(m.y1)&&inX(m.x2)&&inY(m.y2)&&Number.isFinite(m.scale)&&m.scale>0&&m.scale<=1000||m.type==='cloud'&&inX(m.x)&&inY(m.y)&&Number.isFinite(m.w)&&Number.isFinite(m.h)&&m.w>0&&m.h>0&&m.x+m.w<=420&&m.y+m.h<=297))
   .map(m=>m.type==='dim'?{type:'dim',x1:r1(m.x1),y1:r1(m.y1),x2:r1(m.x2),y2:r1(m.y2),scale:+m.scale}:{type:'cloud',x:r1(m.x),y:r1(m.y),w:r1(m.w),h:r1(m.h)})
  if(ok.length)out.marks[k]=ok
 }
 for(const [k,list] of Object.entries(raw.moves||{}).slice(0,3000)){
  if(typeof k!=='string'||!/^[A-Za-z0-9-]{1,24}$/.test(k)||!Array.isArray(list))continue
  const ok=list.slice(0,40).filter(m=>m&&inX(m.x)&&inY(m.y)&&Number.isFinite(m.w)&&Number.isFinite(m.h)&&m.w>0&&m.h>0&&Math.abs(m.dx)<=420&&Math.abs(m.dy)<=297).map(m=>({x:r1(m.x),y:r1(m.y),w:r1(m.w),h:r1(m.h),dx:r1(m.dx),dy:r1(m.dy)}))
  if(ok.length)(out.moves||={})[k]=ok
 }
 const tp=raw.template||{}
 for(const key of ['company','drawn','checked','approved','client','number'])if(typeof tp[key]==='string'&&tp[key].trim())out.template[key]=tp[key].trim().slice(0,60)
 if(typeof tp.notes==='string'&&tp.notes.trim())out.template.notes=tp.notes.trim().slice(0,600)
 if(typeof tp.logo==='string'&&/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(tp.logo)&&tp.logo.length<=80000)out.template.logo=tp.logo
 const id=k=>typeof k==='string'&&/^[A-Za-z0-9-]{1,24}$/.test(k)
 for(const [k,list] of Object.entries(raw.notes||{}).slice(0,3000)){
  if(!id(k)||!Array.isArray(list))continue
  const ok=list.slice(0,50).filter(n=>n&&Number.isFinite(n.x)&&Number.isFinite(n.y)&&n.x>=0&&n.x<=420&&n.y>=0&&n.y<=297&&typeof n.text==='string'&&n.text.length&&n.text.length<=200).map(n=>({x:+n.x.toFixed(1),y:+n.y.toFixed(1),text:n.text}))
  if(ok.length)out.notes[k]=ok
 }
 for(const [k,r] of Object.entries(raw.revs||{}).slice(0,3000)){
  if(!id(k)||!r||!/^[A-Z]{1,2}$/.test(r.rev)||!/^[0-9a-f]{8}$/.test(r.hash)||typeof r.date!=='string'||r.date.length>30)continue
  const log=Array.isArray(r.log)?r.log.slice(-30).filter(e=>Array.isArray(e)&&e.length===3&&e.every(v=>typeof v==='string'&&v.length<=200)):[]
  out.revs[k]={rev:r.rev,hash:r.hash,date:r.date,log}
 }
 return out
}
export const nextRev=r=>!r?'A':r==='Z'?'AA':r.length===1?String.fromCharCode(r.charCodeAt(0)+1):r[0]+String.fromCharCode(Math.min(90,r.charCodeAt(1)+1))
// Issue the given sheets: new ones get A, changed ones the next letter, unchanged keep theirs.
export function issue(store,sheets,description,date){
 const next=cleanSheets(store)
 for(const d of sheets){
  const r=next.revs[d.id]
  if(r&&r.hash===d.hash)continue
  const rev=nextRev(r?.rev)
  next.revs[d.id]={rev,hash:d.hash,date,log:[...(r?.log||[]),[rev,date,description||(r?t('تعديل','Revised','עדכון'):t('إصدار أول','First issue','הוצאה ראשונה'))]].slice(-30)}
 }
 return next
}
// Moving views: the user draws a window and a destination. Every drawing element whose anchor
// lies in the window moves with it. Elements are the top-level SVG items of the sheet body.
export function tokens(svg){
 const out=[];let i=0
 while(i<svg.length){
  const j=svg.indexOf('<',i);if(j<0)break
  const name=svg.slice(j+1).match(/^[a-zA-Z]+/)?.[0]
  if(!name){i=j+1;continue}
  const open=svg.indexOf('>',j)
  let end
  if(svg[open-1]==='/')end=open+1
  else{const close='</'+name+'>',k=svg.indexOf(close,open);end=k<0?open+1:k+close.length}
  out.push(svg.slice(j,end));i=end
 }
 return out
}
export function anchor(el){
 const num=re=>{const m=el.match(re);return m?+m[1]:NaN}
 let x=num(/^<[a-z]+[^>]*?\sx="(-?[\d.]+)"/i),y=num(/^<[a-z]+[^>]*?\sy="(-?[\d.]+)"/i)
 if(!Number.isFinite(x)){x=num(/\sx1="(-?[\d.]+)"/);y=num(/\sy1="(-?[\d.]+)"/)}
 if(!Number.isFinite(x)){x=num(/\scx="(-?[\d.]+)"/);y=num(/\scy="(-?[\d.]+)"/)}
 if(!Number.isFinite(x)){const m=el.match(/\sd="M\s*(-?[\d.]+)[ ,](-?[\d.]+)/);if(m){x=+m[1];y=+m[2]}}
 return [x,y]
}
export function applyMoves(body,moves){
 if(!moves.length)return body
 return tokens(body).map(el=>{
  let [x,y]=anchor(el),dx=0,dy=0
  if(!Number.isFinite(x)||!Number.isFinite(y))return el
  for(const m of moves)if(x>=m.x&&x<=m.x+m.w&&y>=m.y&&y<=m.y+m.h){x+=m.dx;y+=m.dy;dx+=m.dx;dy+=m.dy}
  return dx||dy?'<g transform="translate('+r1(dx)+' '+r1(dy)+')">'+el+'</g>':el
 }).join('')
}
// Manual dimensions measure on the sheet and report model millimetres at the chosen scale.
// Nearly horizontal or vertical picks snap to that direction.
export function dimValue(m){const dx=m.x2-m.x1,dy=m.y2-m.y1;return Math.round(Math.hypot(dx,dy)*m.scale)}
function marksSvg(list){
 const c='#7a2fb5'
 return list.map(m=>{
  if(m.type==='cloud'){
   // Revision cloud: scalloped outline around the rectangle.
   let p='';const step=6,pts=[]
   for(let x=m.x;x<m.x+m.w;x+=step)pts.push([x,m.y,Math.min(step,m.x+m.w-x),0])
   for(let y=m.y;y<m.y+m.h;y+=step)pts.push([m.x+m.w,y,0,Math.min(step,m.y+m.h-y)])
   for(let x=m.x+m.w;x>m.x;x-=step)pts.push([x,m.y+m.h,-Math.min(step,x-m.x),0])
   for(let y=m.y+m.h;y>m.y;y-=step)pts.push([m.x,y,0,-Math.min(step,y-m.y)])
   p='M'+r1(m.x)+' '+r1(m.y)+pts.map(([x,y,dx,dy])=>' a'+r1(Math.max(1.5,Math.abs(dx||dy)/2))+' '+r1(Math.max(1.5,Math.abs(dx||dy)/2))+' 0 0 1 '+r1(dx)+' '+r1(dy)).join('')
   return '<path d="'+p+'" fill="none" stroke="#c0392b" stroke-width=".35"/>'
  }
  const {x1,y1,x2,y2}=m,len=Math.hypot(x2-x1,y2-y1)||1,nx=-(y2-y1)/len*4,ny=(x2-x1)/len*4
  const a=[x1+nx,y1+ny],b=[x2+nx,y2+ny],ang=Math.atan2(y2-y1,x2-x1)*180/Math.PI,flip=ang>90||ang<-90?180:0
  return line(x1,y1,a[0],a[1],.15,c)+line(x2,y2,b[0],b[1],.15,c)+line(a[0],a[1],b[0],b[1],.2,c)+'<circle cx="'+r1(a[0])+'" cy="'+r1(a[1])+'" r=".5" fill="'+c+'"/><circle cx="'+r1(b[0])+'" cy="'+r1(b[1])+'" r=".5" fill="'+c+'"/>'+text((a[0]+b[0])/2+nx*.3,(a[1]+b[1])/2+ny*.3-.6,dimValue(m),2.7,'middle',c,0,ang+flip)
 }).join('')
}
function templateSvg(tp){
 if(!tp?.company&&!tp?.drawn&&!tp?.checked&&!tp?.approved&&!tp?.logo)return ''
 const logo=tp.logo?'<image href="'+tp.logo+'" x="214" y="254" width="44" height="25" preserveAspectRatio="xMidYMid meet"/>':''
 const line2=[tp.client&&t('العميل','Client','לקוח')+': '+tp.client,tp.number&&t('رقم المشروع','Project no.','מס׳ פרויקט')+': '+tp.number,tp.approved&&t('اعتمد','Approved','אישר')+': '+tp.approved].filter(Boolean).join('   ·   ')
 return logo+(line2?text(14,280,line2,2.8,'start','#333'):'')+text(14,286,[tp.company,tp.drawn&&t('رسم','Drawn','שרטט')+': '+tp.drawn,tp.checked&&t('دقّق','Checked','בדק')+': '+tp.checked].filter(Boolean).join('   ·   '),2.8,'start','#333')
}
function templateSvgOld(tp){
 if(!tp?.company&&!tp?.drawn&&!tp?.checked)return ''
 return '<rect x="262" y="289" width="0" height="0"/>'+text(14,286,[tp.company,tp.drawn&&t('رسم','Drawn','שרטט')+': '+tp.drawn,tp.checked&&t('دقّق','Checked','בדק')+': '+tp.checked].filter(Boolean).join('   ·   '),2.8,'start','#333')
}
function notesSvg(list){
 return list.map(n=>'<g><circle cx="'+n.x+'" cy="'+n.y+'" r="1.2" fill="#c0392b"/>'+line(n.x,n.y,n.x+5,n.y-5,.25,'#c0392b')+text(n.x+5.5,n.y-5.5,n.text,3,'start','#c0392b')+'</g>').join('')
}
function revisionTable(r){
 if(!r?.log?.length)return ''
 const rows=r.log.slice(-5)
 let s=text(262,250-6*rows.length-2,t('المراجعات','Revisions','מהדורות'),2.6,'start')
 rows.forEach(([rev,date,desc],i)=>{const y=250-6*(rows.length-i);s+=rect(262,y-4.5,150,6,.15)+text(265,y,rev,2.6,'start')+text(275,y,date,2.6,'start')+text(300,y,desc,2.6,'start','#000',108)})
 return s
}
// ---------- reports ----------
export function reports(rows,ref,profiles){
 const marks=partMarks(rows,ref),{list}=assemblies(rows,ref)
 const assembly=[[t('التجميع','Assembly','מכלול'),t('العدد','Qty','כמות'),t('العنصر الرئيسي','Main part','חלק ראשי'),'L mm',t('قطع/تجميع','Parts / assembly','חלקים למכלול'),'kg / '+t('واحد','each','יח׳'),'Σ kg','P']]
 for(const a of list){const kg=a.parts.reduce((s,q)=>s+describe(q,profiles).kg,0),d=describe(a.main,profiles);assembly.push([a.mark,a.instances.length,d.text,d.length,a.parts.length,kg.toFixed(2),(kg*a.instances.length).toFixed(1),a.instances.map(i=>'P'+i.main.mark).join(' ')])}
 const part=[[t('العلامة','Mark','סימון'),t('العدد','Qty','כמות'),t('الوصف','Description','תיאור'),'L mm',t('الخامة','Grade','חומר'),t('التشطيب','Finish','גימור'),'kg / '+t('واحد','each','יח׳'),'Σ kg']]
 const pm=new Map()
 for(const p of rows){if(!isMember(p)&&!isPlate(p))continue;const m=marks.get(p.mark);if(!pm.has(m))pm.set(m,[p,0]);pm.get(m)[1]++}
 for(const [m,[p,n]] of [...pm].sort((a,b)=>a[0].localeCompare(b[0],'en',{numeric:true}))){const d=describe(p,profiles);part.push([m,n,d.text,d.length,p.grade||'—',p.finish||'—',d.kg.toFixed(2),(d.kg*n).toFixed(1)])}
 const bm=new Map()
 for(const p of rows)for(const b of bolts(p)){const k='M'+b.d+' × '+b.l+'|'+(p.grade||'8.8');bm.set(k,(bm.get(k)||0)+1)}
 const bolt=[[t('البرغي','Bolt','בורג'),t('الدرجة','Class','דרגה'),t('العدد','Qty','כמות'),t('الثقب','Hole Ø','קדח Ø')],...[...bm].map(([k,n])=>{const [a,g]=k.split('|');return [a,g,n,holeDiameter(+a.slice(1).split(' ')[0])]})]
 const prof=new Map()
 for(const p of rows){const d=describe(p,profiles);if(d.kind!=='member'&&d.kind!=='plate')continue;const k=d.kind==='plate'?'PL '+p[8][5]:d.text;const v=prof.get(k)||[0,0,0];v[0]++;v[1]+=d.kind==='plate'?p[8][3]*p[8][4]/1e6:d.length/1000;v[2]+=d.kg;prof.set(k,v)}
 const mass=[[t('المقطع','Section','חתך'),t('العدد','Qty','כמות'),'m / m²','kg'],...[...prof].sort((a,b)=>b[1][2]-a[1][2]).map(([k,[n,l,kg]])=>[k,n,l.toFixed(3),kg.toFixed(1)])]
 mass.push([t('المجموع','Total','סה״כ'),'','',[...prof.values()].reduce((s,v)=>s+v[2],0).toFixed(1)])
 const pre=new Map()
 const anchors=new Map();for(const p of rows)if(p.grade==='Lifting anchor'){const host=rows.find(q=>q[0]<=3&&/^Precast/.test(q.finish||'')&&Math.abs(q[1]-p[8][0])<=q[4]/2&&Math.abs(q[3]-p[8][2])<=q[6]/2&&Math.abs(q[2]+q[5]-p[8][1])<.2);if(host)anchors.set(host.mark,(anchors.get(host.mark)||0)+1)}
 for(const p of rows){if(!/^Precast/.test(p.finish||'')||p[0]>3)continue;const d=describe(p,profiles),b=box(p),k=(ref.byMark.get(p.mark)||'?')+'|'+d.text;const v=pre.get(k)||[0,b.s[0]*b.s[1]*b.s[2]/1e9,d.kg,p.grade,anchors.get(p.mark)||0];v[0]++;pre.set(k,v)}
 const precast=[[t('النوع','Type','סוג'),t('الوصف','Description','תיאור'),t('العدد','Qty','כמות'),'m³ / '+t('واحد','each','יח׳'),'t / '+t('واحد','each','יח׳'),t('الخرسانة','Concrete','בטון'),t('حلقات رفع','Lifting anchors','עוגני הרמה'),'Σ m³','Σ t'],...[...pre].map(([k,[n,v,kg,g,a]])=>{const [m,d]=k.split('|');return [m,d,n,v.toFixed(3),(kg/1000).toFixed(2),g,a,(v*n).toFixed(2),(kg*n/1000).toFixed(1)]})]
 const clad=new Map()
 for(const p of rows){if(p.finish!=='Cladding')continue;const b=box(p),s2=[...b.s].sort((a,b)=>a-b),area=s2[1]*s2[2]/1e6*(p.miter&&p[0]===3?(miterEdges(p,0)[1]-miterEdges(p,0)[0])/p[5]:1),k=(p.grade||'—')+'|'+(b.s[1]===s2[0]?t('سقف','Roof','גג'):t('جدار','Wall','קיר'));const v=clad.get(k)||[0,0];v[0]++;v[1]+=area;clad.set(k,v)}
 const cladding=[[t('اللوح','Panel','פאנל'),t('الموقع','Where','מיקום'),t('العدد','Qty','כמות'),'m²'],...[...clad].map(([k,[n,a]])=>[...k.split('|'),n,a.toFixed(1)])]
 if(clad.size)cladding.push([t('المجموع','Total','סה״כ'),'','',[...clad.values()].reduce((s,v)=>s+v[1],0).toFixed(1)])
 return {assembly,part,bolt,mass,precast,cladding}
}


// ---------- DSTV NC1 ----------
// One file per part mark: members (I, U, M, RO) and plates (B), with holes on each face.
// Web holes on face v (y from the lower flange), flange holes on o / u (y from the flange edge).
const n2=v=>(Math.round(v*100)/100).toFixed(2).padStart(10)
export function plateHoles(p,rows){
 const [,,,w,h]=p[8]
 const holes=[...fixtures(p).map(([x,y])=>[x,y,holeDiameter(p[8][10])]),...(p.holes||[]).map(([x,y,d])=>[x,y,d])]
 if(p[0]===4){const axis=p[8][14],c=box(p).c;for(const hh of holesIn(p,rows)){const v=[hh.pt[0]-c[0],hh.pt[1]-c[1],hh.pt[2]-c[2]];holes.push(axis===0?[v[0],v[1],hh.d]:axis===1?[v[2],v[1],hh.d]:[v[0],-v[2],hh.d])}}
 return holes.map(([x,y,d])=>[x+w/2,y+h/2,d])
}
export function nc1(p,mark,qty,rows,profiles,order='MADAR'){
 const L=[],grade=p.grade||'S355'
 let code,len,height,width,tf,tw,kg,faces={v:[],o:[],u:[]}
 if(isMember(p)){
  const f=frame(p),q=profiles[p[7]]||[f.b.s[f.u],f.b.s[f.c],f.b.s[f.c],f.b.s[f.u],7.85e-6*f.b.s[f.u]*f.b.s[f.c]]
  ;[height,width,tw,tf,kg]=q;len=f.length
  code=/^CHS/.test(p[7])?'RO':/^RHS/.test(p[7])?'M':/^UPN/.test(p[7])?'U':/^L\s?\d/.test(p[7])?'L':p[7]?'I':'B'
  for(const h of holesIn(p,rows)){
   const l=local(f,h.pt)
   if(h.n===f.c)faces.v.push([l[0],height/2+l[1],h.d])
   else if(h.n===f.u)faces[h.pt[f.u]>f.b.c[f.u]?'o':'u'].push([l[0],width/2+l[2],h.d])
  }
 }else{
  const [,,,w,h,th]=p[8];code='B';len=w;height=h;width=th;tw=th;tf=th;kg=7.85e-6*h*th
  faces.v=plateHoles(p,rows)
 }
 L.push('ST','** MADAR · '+mark,'  '+order,'  '+mark,'  1','  '+mark,'  '+grade,'  '+qty,'  '+(p[7]||(code==='B'?'PL'+width+'*'+height:'BOX')),'  '+code)
 for(const v of [len,height,width,tf,tw,0,kg,0,0,0,0,0])L.push(n2(v))
 for(const [face,list] of Object.entries(faces)){
  if(!list.length)continue
  L.push('BO')
  for(const [x,y,d] of list.sort((a,b)=>a[0]-b[0]||a[1]-b[1]))L.push('  '+face+n2(x)+'s'+n2(y)+n2(d))
 }
 L.push('EN')
 return L.join('\r\n')+'\r\n'
}
export function nc1Files(rows,ref,profiles){
 const marks=partMarks(rows,ref),seen=new Map()
 for(const p of rows){if(!isMember(p)&&!isPlate(p))continue;const m=marks.get(p.mark);if(!seen.has(m))seen.set(m,[p,0]);seen.get(m)[1]++}
 return [...seen].map(([m,[p,n]])=>[m.replace(/[^A-Za-z0-9-]/g,'_')+'.nc1',nc1(p,m,n,rows,profiles)])
}

// ---------- UI ----------
export function drawingSetUI({rows,ref,profiles,body,el,btn,line,pick,note,table:grid,csv,download,pdf,zip,get,commit}){
 note(t('رسومات تُولَّد تلقائيًا من النموذج الحالي: مخطط عام، رسم لكل تجميع، ورسم لكل قطعة مع الأبعاد والثقوب وقوائم القطع. أعد التوليد بعد أي تعديل. راجعها قبل الإصدار للتصنيع.',
  'Drawings generated from the current model: general arrangement, one sheet per assembly and per part, with dimensions, holes and parts lists. Regenerate after every change. Check before issuing for fabrication.',
  'שרטוטים הנוצרים מהמודל הנוכחי: תוכנית כללית, גיליון לכל מכלול ולכל חלק, עם מידות, קדחים ורשימות חלקים. יש ליצור מחדש אחרי כל שינוי. בדקו לפני הוצאה לייצור.'),'warn')
 const bar=line(body),scope=pick(bar,[t('المجموعة كاملة','Full set','סט מלא'),t('المخطط العام','General arrangement','תוכנית כללית'),t('التجميعات','Assemblies','מכלולים'),t('القطع','Parts','חלקים')])
 const project=el('input',bar);project.value=t('مشروعي','My project','הפרויקט שלי');project.style.width='170px'
 const status=el('p',body,'','result'),pager=line(body),pageSel=pick(pager,[]),view=el('div',body)
 view.style.cssText='background:white;border:1px solid #c9dadd;border-radius:8px;overflow:auto;max-height:62vh'
 let set=null
 const manage=line(body),issueBtn=btn(manage,t('إصدار الأوراق الجديدة والمتغيّرة','Issue new and changed sheets','הוצאת גיליונות חדשים ומשתנים'),()=>{
  const due=set.sheets.filter(d=>d.status!=='issued')
  if(!due.length){status.textContent=t('كل الأوراق مُصدرة','All sheets issued','כל הגיליונות הוצאו');return}
  const desc=prompt(t('وصف المراجعة','Revision description','תיאור המהדורה'),'')
  if(desc===null)return
  save({...cleanSheets(rows.sheets),...issue(rows.sheets,due,desc.trim().slice(0,200),new Date().toISOString().slice(0,10))})
 },true)
 btn(manage,t('مسح ملاحظات الورقة','Clear sheet notes','ניקוי הערות הגיליון'),()=>{const d=set.sheets[+pageSel.value];const s=cleanSheets(rows.sheets);delete s.notes[d.id];delete s.marks[d.id];save(s)})
 btn(manage,t('إرجاع المساقط لأماكنها','Reset view positions','איפוס מיקומי מבטים'),()=>{const d=set.sheets[+pageSel.value];const s=cleanSheets(rows.sheets);delete s.moves[d.id];save(s)})
 el('small',manage,t('انقر على الورقة لإضافة ملاحظة. تبقى الملاحظات بعد تحديث النموذج.','Click a sheet to add a note. Notes stay when the model changes.','לחצו על הגיליון להוספת הערה. ההערות נשמרות כשהמודל משתנה.'))
 function save(sheets){
  const keep=+pageSel.value||0
  const a=Object.assign(rows.slice(),rows,{sheets})
  if(!commit(a)){status.textContent=t('تعذّر الحفظ','Could not save','השמירה נכשלה');return}
  rows=get();make();pageSel.value=Math.min(keep,set.sheets.length-1);show()
 }
 // Editing tools: note, dimension (two clicks), revision cloud (two corners), erase.
 const tools=line(body),modes=[t('ملاحظة','Note','הערה'),t('بُعد','Dimension','מידה'),t('سحابة مراجعة','Revision cloud','ענן מהדורה'),t('حذف','Erase','מחיקה'),t('تحريك مسقط','Move view','הזזת מבט')]
 let mode=0,first=null
 const modeBtns=modes.map((m,i)=>btn(tools,m,()=>{mode=i;first=null;modeBtns.forEach((b,j)=>b.classList.toggle('on',i===j));hint.textContent=hints[i]},i===0))
 const hints=[t('انقر لإضافة ملاحظة','Click to add a note','לחצו להוספת הערה'),t('انقر على نقطتين','Click two points','לחצו על שתי נקודות'),t('انقر على زاويتين','Click two corners','לחצו על שתי פינות'),t('انقر على العلامة لحذفها','Click a markup to erase it','לחצו על סימון כדי למחוק'),t('زاويتا نافذة حول المسقط، ثم مكانه الجديد','Two corners around the view, then its new place','שתי פינות סביב המבט, ואז המקום החדש')]
 const hint=el('small',tools,hints[0])
 btn(tools,t('قالب الشركة','Company template','תבנית חברה'),()=>{
  const s=cleanSheets(rows.sheets),tp=s.template
  const dlg=document.createElement('dialog');document.body.append(dlg);dlg.style.cssText='width:min(560px,96vw);border:0;border-radius:14px;padding:18px'
  const h=document.createElement('h3');h.textContent=t('قالب المخططات','Drawing template','תבנית שרטוטים');dlg.append(h)
  const fields={company:t('اسم الشركة','Company','חברה'),client:t('العميل','Client','לקוח'),number:t('رقم المشروع','Project no.','מס׳ פרויקט'),drawn:t('رسم','Drawn by','שרטט'),checked:t('دقّق','Checked by','בדק'),approved:t('اعتمد','Approved by','אישר')},inputs={}
  for(const [k,label] of Object.entries(fields)){const l=document.createElement('label');l.style.cssText='display:flex;gap:8px;align-items:center;margin:6px 0';l.textContent=label;const i=document.createElement('input');i.maxLength=60;i.value=tp[k]||'';i.style.flex='1';l.append(i);dlg.append(l);inputs[k]=i}
  const nl=document.createElement('label');nl.textContent=t('ملاحظات عامة على المخططات العامة (حتى 4 أسطر)','General notes on GA sheets (up to 4 lines)','הערות כלליות בתוכניות (עד 4 שורות)');const notes=document.createElement('textarea');notes.rows=4;notes.maxLength=600;notes.value=tp.notes||'';notes.style.cssText='width:100%;box-sizing:border-box';nl.append(notes);dlg.append(nl)
  const ll=document.createElement('label');ll.textContent=t('الشعار (PNG أو JPG، حتى 50 ك.ب)','Logo (PNG or JPG, up to 50 KB)','לוגו (PNG או JPG, עד 50KB)');const logo=document.createElement('input');logo.type='file';logo.accept='image/png,image/jpeg';ll.append(logo);dlg.append(ll)
  let logoData=tp.logo||''
  logo.onchange=()=>{const f=logo.files[0];if(!f)return;if(f.size>58000){alert(t('الصورة كبيرة','Image too large','התמונה גדולה מדי'));logo.value='';return}const r=new FileReader();r.onload=()=>{logoData=r.result};r.readAsDataURL(f)}
  const row=document.createElement('div');row.style.cssText='display:flex;gap:8px;justify-content:flex-end;margin-top:12px';dlg.append(row)
  const b1=document.createElement('button');b1.textContent=t('حفظ','Save','שמירה');b1.className='primary';const b2=document.createElement('button');b2.textContent=t('إلغاء','Cancel','ביטול');const b3=document.createElement('button');b3.textContent=t('حذف الشعار','Remove logo','הסרת לוגו');row.append(b3,b2,b1)
  b3.onclick=()=>{logoData='';logo.value=''}
  b2.onclick=()=>{dlg.close();dlg.remove()}
  b1.onclick=()=>{const next={};for(const [k,i] of Object.entries(inputs))if(i.value.trim())next[k]=i.value.trim();if(notes.value.trim())next.notes=notes.value.trim();if(logoData)next.logo=logoData;s.template=next;dlg.close();dlg.remove();save(s)}
  dlg.showModal()
 })
 const sheetScale=d=>+(String(d.scale).match(/1:(\d+)/)?.[1]||1)
 view.onclick=e=>{
  const img=view.querySelector('img');if(!img)return
  const r=img.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*420,y=(e.clientY-r.top)/r.height*297
  const s=cleanSheets(rows.sheets),d=set.sheets[+pageSel.value],id=d.id
  if(mode===0){
   const msg=prompt(t('نص الملاحظة','Note text','טקסט ההערה'),'')?.trim().slice(0,200)
   if(!msg)return
   ;(s.notes[id]||=[]).push({x,y,text:msg});save(s);return
  }
  if(mode===3){
   const near=(a,b,c,dd)=>Math.hypot(a-c,b-dd)<6
   const notes=s.notes[id]||[],marks=s.marks[id]||[]
   const ni=notes.findIndex(n=>near(n.x,n.y,x,y))
   if(ni>=0){notes.splice(ni,1);save(s);return}
   const mi=marks.findIndex(m=>m.type==='dim'?near((m.x1+m.x2)/2,(m.y1+m.y2)/2,x,y)||near(m.x1,m.y1,x,y)||near(m.x2,m.y2,x,y):x>=m.x-3&&x<=m.x+m.w+3&&y>=m.y-3&&y<=m.y+m.h+3&&(Math.abs(x-m.x)<4||Math.abs(x-m.x-m.w)<4||Math.abs(y-m.y)<4||Math.abs(y-m.y-m.h)<4))
   if(mi>=0){marks.splice(mi,1);save(s)}
   return
  }
  if(mode===4){
   if(!first){first=[x,y];hint.textContent=t('الزاوية الثانية','Second corner','פינה שנייה');return}
   if(first.length===2){first=[...first,x,y];hint.textContent=t('المكان الجديد للزاوية الأولى','New place of the first corner','המקום החדש של הפינה הראשונה');return}
   const [x1,y1,x2,y2]=first;first=null;hint.textContent=hints[4]
   const win={x:Math.min(x1,x2),y:Math.min(y1,y2),w:Math.abs(x2-x1),h:Math.abs(y2-y1),dx:x-x1,dy:y-y1}
   if(win.w<3||win.h<3)return
   ;(s.moves[id]||=[]).push(win);save(s);return
  }
  if(!first){first=[x,y];hint.textContent=t('النقطة الثانية','Second point','נקודה שנייה');return}
  let [x1,y1]=first;first=null;hint.textContent=hints[mode]
  if(mode===1){
   let x2=x,y2=y
   // Snap to horizontal or vertical within 8°.
   const ang=Math.abs(Math.atan2(y2-y1,x2-x1)*180/Math.PI)
   if(ang<8||ang>172)y2=y1;else if(Math.abs(ang-90)<8)x2=x1
   const sc=+prompt(t('مقياس هذا المسقط 1:','Scale of this view 1:','קנה מידה של המבט 1:'),sheetScale(d))
   if(!(sc>0))return
   ;(s.marks[id]||=[]).push({type:'dim',x1,y1,x2,y2,scale:sc});save(s);return
  }
  const cx=Math.min(x1,x),cy=Math.min(y1,y),w=Math.abs(x-x1),h=Math.abs(y-y1)
  if(w<3||h<3)return
  ;(s.marks[id]||=[]).push({type:'cloud',x:cx,y:cy,w,h});save(s)
 }
 view.style.cursor='crosshair'
 function make(){
  const v=+scope.value
  set=drawingSet(rows,ref,profiles,{project:project.value.trim().slice(0,60)||'Madar',include:{ga:v<=1,assemblies:v===0||v===2,parts:v===0||v===3}})
  const mark={new:' · ●',issued:'',changed:' · ⚠'}
  pageSel.replaceChildren(...set.sheets.map((d,i)=>new Option((i+1)+' · '+d.id+(d.rev?' rev '+d.rev:'')+' · '+d.title+mark[d.status],i)))
  const due=set.sheets.filter(d=>d.status!=='issued').length
  issueBtn.textContent=t('إصدار الأوراق الجديدة والمتغيّرة','Issue new and changed sheets','הוצאת גיליונות חדשים ומשתנים')+' · '+due
  status.textContent=set.sheets.length+' '+t('ورقة','sheets','גיליונות')+' · '+set.assemblies.length+' '+t('تجميع','assemblies','מכלולים')+' · '+new Set(set.marks.values()).size+' '+t('قطعة مختلفة','distinct parts','חלקים שונים')
  show()
 }
 // An image keeps the page's own CSS away from the drawing.
 let url=''
 function show(){
  URL.revokeObjectURL(url);view.replaceChildren()
  const d=set.sheets[+pageSel.value||0];if(!d)return
  url=URL.createObjectURL(new Blob([d.svg],{type:'image/svg+xml;charset=utf-8'}))
  const img=el('img',view);img.src=url;img.alt=d.id;img.style.cssText='display:block;width:100%;height:auto'
 }
 pageSel.onchange=show;scope.onchange=make;project.onchange=make
 btn(pager,'◀',()=>{pageSel.value=Math.max(0,+pageSel.value-1);show()})
 btn(pager,'▶',()=>{pageSel.value=Math.min(set.sheets.length-1,+pageSel.value+1);show()})
 const actions=line(body)
 const pdfBtn=btn(actions,'PDF · '+t('كل الأوراق','all sheets','כל הגיליונות'),async()=>{
  pdfBtn.disabled=true;const old=pdfBtn.textContent
  try{
   const pages=[]
   for(const [i,d] of set.sheets.entries()){
    pdfBtn.textContent=(i+1)+' / '+set.sheets.length
    const img=new Image(),url=URL.createObjectURL(new Blob([d.svg],{type:'image/svg+xml;charset=utf-8'}))
    try{img.src=url;await img.decode()}finally{URL.revokeObjectURL(url)}
    const cv=document.createElement('canvas');cv.width=3360;cv.height=2376
    const c=cv.getContext('2d');c.fillStyle='white';c.fillRect(0,0,cv.width,cv.height);c.drawImage(img,0,0,cv.width,cv.height)
    pages.push(await new Promise(r=>cv.toBlob(r,'image/jpeg',.9)))
   }
   download('pdf',pdf(pages))
  }catch(e){status.textContent=t('تعذّر إنشاء PDF، نزّل SVG','Could not create PDF. Download SVG.','יצירת PDF נכשלה. הורידו SVG.')}
  finally{pdfBtn.disabled=false;pdfBtn.textContent=old}
 },true)
 btn(actions,'DSTV NC1 · ZIP',()=>download('zip',zip(nc1Files(rows,ref,profiles))))
 btn(actions,'SVG · ZIP',()=>download('zip',zip(set.sheets.map((d,i)=>[String(i+1).padStart(3,'0')+'_'+d.id.replace(/[^A-Za-z0-9-]/g,'_')+'.svg',d.svg]))))
 btn(actions,t('طباعة الورقة','Print sheet','הדפסת גיליון'),()=>{const w=window.open('','_blank');if(!w)return;w.document.write('<title>'+esc(set.sheets[+pageSel.value].id)+'</title><style>@page{size:A3 landscape;margin:0}body{margin:0}</style>'+set.sheets[+pageSel.value].svg);w.document.close();w.focus();w.print()})
 el('h4',body,t('التقارير','Reports','דוחות'))
 const rep=line(body),out=el('div',body)
 const names=[['cladding',t('التكسية','Cladding','חיפוי')],['precast',t('قطع مسبقة الصب','Precast pieces','רכיבים טרומיים')],['assembly',t('قائمة التجميعات','Assembly list','רשימת מכלולים')],['part',t('قائمة القطع','Part list','רשימת חלקים')],['bolt',t('قائمة البراغي','Bolt list','רשימת ברגים')],['mass',t('الوزن حسب المقطع','Mass by section','משקל לפי חתך')]]
 for(const [key,label] of names){
  btn(rep,label,()=>{const r=reports(rows,ref,profiles)[key];out.replaceChildren();const bodyRef=body;void bodyRef;const wrap=grid(r[0],r.slice(1));out.append(wrap);const b=el('button',out,'CSV · '+label);b.type='button';b.onclick=()=>csv(r)})
 }
 make()
}
