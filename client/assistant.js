// Design assistant: a description in Arabic, English or Hebrew becomes a complete
// steel structure with connections, ready for drawings and CNC files.
// Rules run on the device. An on-device language model is used only when the browser has one.
import {catalog} from './catalog.js'
import {generate} from './assembly.js'
import {jointCoords} from './links.js'
import {findApex,apex,findSagBays,sagRods,findRoofBays,roofBracing,findWallBays,wallBracing,findGirtLines,girts} from './connMore.js'
import {shearTab,momentPlate,cutBack,findSplices,splice,findFlangeBeams,stiffeners,gusset} from './connLib.js'
const t=(ar,en,he)=>({ar,en,he})[globalThis.document?.documentElement.lang]||en
const num='(\\d+(?:\\.\\d+)?)'
const normalise=s=>s.replace(/[٠-٩]/g,d=>String(d.charCodeAt(0)-1632)).replace(/[۰-۹]/g,d=>String(d.charCodeAt(0)-1776)).replace(/٫/g,'.').replace(/[×✕*]/g,'x').replace(/(\d)\s*x\s*(\d)/g,'$1x$2').toLowerCase()
const words={
 hangar:/هنجر|هناجر|مستودع|مخزن|جملون|hangar|warehouse|shed|portal|האנגר|מחסן/,
 floors:new RegExp(num+'\\s*(?:طوابق|طابق|أدوار|ادوار|دور|floors?|storeys?|stories|levels?|קומות|קומה)'),
 floorsWord:/(طابقين|دورين|two floors|two storeys)/,
 height:new RegExp('(?:ارتفاع(?: الطابق| الدور)?|بارتفاع|height|high|גובה|בגובה)[^\\d]{0,12}'+num),
 bays:new RegExp('(\\d+)x(\\d+)\\s*(?:فتحات|فتحة|بحور|bays?|מפתחים)'),
 baysX:new RegExp(num+'\\s*(?:فتحات|فتحة|بحور|bays?|מפתחים)'),
 span:new RegExp('(?:بحر|بحور|فتحة|كل|بين الأعمدة|span|spacing|every|each|מפתח|כל)[^\\d]{0,12}'+num+'\\s*(?:م|متر|m|מ׳|מ\'|מטר)(?![a-z])'),
 size:new RegExp(num+'x'+num+'\\s*(?:م|متر|m|מ׳|מ\'|מטר)(?![a-z])'),
 rise:new RegExp('(?:ميل|ارتفاع الجملون|قمة|rise|ridge|apex|שיפוע)[^\\d]{0,12}'+num),
 connections:/وصلات|وصله|connections?|joints?|חיבורים/,
 base:/قواعد|ألواح قاعدة|لوح قاعدة|base ?plates?|פלטות בסיס/,
 slab:/بلاطة|بلاطات|سقف خرساني|slabs?|deck|תקרה|תקרות/,
 brace:/تربيط|تقوية|دعامات|bracing|braces?|חיזוק|חיזוקים/,
 moment:/عزوم|صلب|جاسئ|moment|rigid|מומנט|קשיח/,
 spiral:/حلزوني|لولبي|دائري|spiral|helical|circular stair|ספירל|לולי/,
 cladding:/تكسية|تغطية|ساندويتش|صاج|cladding|sheeting|sandwich|panels?|חיפוי|פאנל/,
 diameter:new RegExp('(?:قطر|بقطر|diameter|קוטר|בקוטר)[^\\d]{0,10}'+num),
 stairs:/درج|سلم|سلالم|stairs?|staircase|מדרגות/,
 rail:/درابزين|حاجز|handrail|railing|guardrail|מעקה/,
 precast:/مسبق الصب|مسبقة الصب|سابق الصب|بريكاست|precast|prefab|טרומי/,
 width:new RegExp('(?:عرض|بعرض|width|wide|רוחב|ברוחב)[^\\d]{0,10}'+num),
 length:new RegExp('(?:طول|بطول|length|long|run|אורך|באורך)[^\\d]{0,10}'+num),
 steps:new RegExp(num+'\\s*(?:درجة|درجات|steps?|treads?|מדרגות)')
}
// Find catalogue sections written in the text (HEB300, ipe 400, W14x90 …) and what they are for.
function sections(text){
 const found=[]
 const rx=/\b(ipe|hea|heb|hem|upn|ub|uc|w)\s*(\d{2,4}(?:x\d+(?:\.\d+)?)?(?:x\d+(?:\.\d+)?)?)\b/g
 let m
 while((m=rx.exec(text))){
  const fam=m[1].toUpperCase(),name=fam==='W'?'W'+m[2]:fam+' '+m[2]
  const key=Object.keys(catalog).find(k=>k.toLowerCase()===name.toLowerCase())
  if(!key)continue
  // The nearest role word before the section wins; otherwise a role word right after it.
  const before=text.slice(Math.max(0,m.index-25),m.index),after=text.slice(m.index+m[0].length,m.index+m[0].length+14)
  const last=(rx,str)=>{let i=-1,x;const g=new RegExp(rx.source+'[^\\s,،.]*','g');while((x=g.exec(str)))i=x.index+x[0].length;return i}
  const colRx=/عمود|أعمدة|اعمدة|column|עמוד/,beamRx=/كمر|جسور|beam|girder|rafter|קור/
  // Distance from the section to each role word, before or after it; the nearest wins.
  // Arabic and Hebrew name the role first; English can put it after the section.
  const dist=rx=>{const i=last(rx,before),m2=after.match(rx),j=m2&&/^[a-z]/.test(m2[0])?m2.index:-1;return Math.min(i<0?99:before.length-i,j<0?99:j+.5)}
  const dc=dist(colRx),db=dist(beamRx)
  const role=dc===99&&db===99?'':dc<db?'column':'beam'
  found.push({key,role})
 }
 return found
}
const pickBeam=span=>['IPE 200','IPE 240','IPE 270','IPE 300','IPE 330','IPE 360','IPE 400','IPE 450','IPE 500','IPE 550','IPE 600'].find(k=>catalog[k][0]>=span*1000/20)||'IPE 600'
const pickColumn=(floors,span)=>floors>=4||span>=8?'HEB 300':floors>=2?'HEB 240':'HEB 200'

export function parse(raw){
 const s=normalise(raw),spec={kind:words.spiral.test(s)&&words.stairs.test(s)?'spiral':words.stairs.test(s)&&!words.floors.test(s)?'stairs':words.rail.test(s)&&!words.floors.test(s)?'rail':words.hangar.test(s)?'hangar':words.precast.test(s)?'precast':'frame',notes:[]}
 if(spec.kind==='spiral'){
  const h=s.match(words.height),dm=s.match(words.diameter),n=s.match(words.steps)
  spec.height=h?+h[1]:3;spec.diameter=dm?+dm[1]:1.8;spec.steps=n?+n[1]:Math.max(8,Math.round(spec.height/.19))
  spec.turn=+(s.match(new RegExp(num+'\\s*(?:°|degrees|deg)'))?.[1]||Math.min(720,spec.steps*30));return spec
 }
 if(spec.kind==='stairs'||spec.kind==='rail'){
  const w=s.match(words.width),l=s.match(words.length),h=s.match(words.height),n=s.match(words.steps)
  if(spec.kind==='stairs'){spec.height=h?+h[1]:3;spec.width=w?+w[1]:1.2;spec.length=l?+l[1]:+(spec.height*1.6).toFixed(2);spec.steps=n?+n[1]:Math.max(3,Math.round(spec.height/.175))}
  else{spec.length=l?+l[1]:+(s.match(new RegExp(num+'\\s*(?:م|متر|m|מ׳|מטר)(?![a-z])'))?.[1]||6);spec.height=h?+h[1]:1;spec.posts=Math.max(2,Math.round(spec.length/1.5)+1)}
  return spec
 }
 const size=s.match(words.size),span=s.match(words.span),bays=s.match(words.bays),height=s.match(words.height)
 spec.floors=+(s.match(words.floors)?.[1]||(words.floorsWord.test(s)?2:1))
 spec.height=height?+height[1]:spec.kind==='hangar'?6:3.5
 if(spec.kind==='hangar'){
  spec.width=size?+size[1]:+(span?.[1]||20);spec.length=size?+size[2]:30
  spec.spacing=span&&size?+span[1]:6
  spec.rise=s.match(words.rise)?+s.match(words.rise)[1]:+(spec.width*.1).toFixed(2)
  spec.cladding=words.cladding.test(s)
 }else{
  if(bays){spec.nx=+bays[1];spec.nz=+bays[2]}
  else if(s.match(words.baysX)){spec.nx=+s.match(words.baysX)[1];spec.nz=1}
  spec.span=span?+span[1]:6
  if(size&&!bays){spec.nx=Math.max(1,Math.round(+size[1]/spec.span));spec.nz=Math.max(1,Math.round(+size[2]/spec.span));spec.spanX=+size[1]/spec.nx;spec.spanZ=+size[2]/spec.nz}
  spec.nx??=3;spec.nz??=2;spec.spanX??=spec.span;spec.spanZ??=spec.span
 }
 const secs=sections(s)
 spec.column=secs.find(x=>x.role==='column')?.key||secs.find(x=>!x.role&&/^(HEB|HEM|HEA|UC|W)/.test(x.key))?.key||pickColumn(spec.floors,Math.max(spec.spanX||0,spec.spanZ||0))
 spec.beam=secs.find(x=>x.role==='beam')?.key||secs.find(x=>!x.role&&x.key!==spec.column)?.key||pickBeam(Math.max(spec.spanX||0,spec.spanZ||0,spec.kind==='hangar'?spec.width/2.5:0))
 const all=words.connections.test(s)
 spec.basePlates=all||words.base.test(s)
 spec.shearTabs=all
 spec.splices=all&&spec.floors>1
 spec.stiffeners=words.moment.test(s)
 spec.slab=words.slab.test(s)
 spec.bracing=words.brace.test(s)
 return spec
}
export function validSpec(p){
 const n=(v,lo,hi)=>Number.isFinite(v)&&v>=lo&&v<=hi
 if(p.kind==='spiral')return n(p.height,1,12)&&n(p.diameter,1,4)&&Number.isInteger(p.steps)&&n(p.steps,4,80)&&n(p.turn,90,1440)
 if(p.kind==='stairs')return n(p.width,.6,5)&&n(p.length,.5,20)&&n(p.height,.3,8)&&Number.isInteger(p.steps)&&n(p.steps,2,60)
 if(p.kind==='rail')return n(p.length,.5,100)&&n(p.height,.5,2)&&Number.isInteger(p.posts)&&n(p.posts,2,60)
 if(p.kind==='precast')return Number.isInteger(p.nx)&&Number.isInteger(p.nz)&&n(p.nx,1,40)&&n(p.nz,1,40)&&n(p.spanX,2,18)&&n(p.spanZ,2,18)&&Number.isInteger(p.floors)&&n(p.floors,1,20)&&n(p.height,2.5,12)
 if(p.kind==='hangar')return n(p.width,4,80)&&n(p.length,4,300)&&n(p.height,2.5,30)&&n(p.rise,0,15)&&n(p.spacing,2,15)
 return Number.isInteger(p.nx)&&Number.isInteger(p.nz)&&n(p.nx,1,40)&&n(p.nz,1,40)&&n(p.spanX,2,30)&&n(p.spanZ,2,30)&&Number.isInteger(p.floors)&&n(p.floors,1,40)&&n(p.height,2.2,12)&&!!catalog[p.column]&&!!catalog[p.beam]
}
// Rows in the app's format, marks numbered from `start`.
export function buildRows(spec,{start=1,jointRow}={}){
 let mark=start
 const rows=[],M=r=>{r.mark=mark++;r.group=0;r.holes=[];r.stage=0;rows.push(r);return r}
 if(spec.kind==='spiral'){
  // Spiral stair: central tube, treads radiating from it, outer posts and a handrail made of straight pieces.
  const R=spec.diameter/2,rise=spec.height/spec.steps,step=spec.turn/spec.steps,tube=catalog['CHS 168.3x8']?'CHS 168.3x8':'CHS 168.3x6.3',post='CHS 48.3x3.2'
  M([0,0,0,0,.1683,spec.height+1,.1683,tube])
  const width=Math.round(2*Math.PI*R*step/360*1000*.9),tops=[]
  for(let i=1;i<=spec.steps;i++){
   const a=i*step,rad=a*Math.PI/180,y=i*rise,cx=Math.cos(rad)*R/2,cz=-Math.sin(rad)*R/2
   const ta=[+cx.toFixed(6),+(y-.004).toFixed(6),+cz.toFixed(6),Math.round(R*1000-90),width,8,1,1,1,1,1,1,1,1,2]
   M(Object.assign(jointRow?jointRow(4,ta):[4,cx,y-.008,cz,R-.09,.008,width/1000,null,ta],{angle:+(a%360).toFixed(4)}))
   const px=Math.cos(rad)*(R-.03),pz=-Math.sin(rad)*(R-.03)
   M([0,+px.toFixed(6),y,+pz.toFixed(6),.0483,1,.0483,post]);tops.push([px,y+1,pz])
  }
  for(let i=0;i<tops.length-1;i++){
   const [a,b]=[tops[i],tops[i+1]],d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],L=Math.hypot(...d),h=Math.hypot(d[0],d[2])
   const r=M([1,+((a[0]+b[0])/2).toFixed(6),+((a[1]+b[1])/2-.0212).toFixed(6),+((a[2]+b[2])/2).toFixed(6),+L.toFixed(6),.0424,.0424,'CHS 42.4x3.2'])
   r.angle=+(Math.atan2(-d[2],d[0])*180/Math.PI).toFixed(4);r.pitch=+(Math.atan2(d[1],h)*180/Math.PI).toFixed(4)
  }
  return rows
 }
 if(spec.kind==='stairs'){for(const r of generate(3,{x:0,y:0,z:0,w:spec.width,d:spec.length,h:spec.height,n:spec.steps,rail:1},null,catalog))M(r);return rows}
 if(spec.kind==='rail'){for(const r of generate(4,{x:0,y:0,z:0,d:spec.length,rail:spec.height,n:spec.posts},null,catalog))M(r);return rows}
 if(spec.kind==='precast'){
  // Precast concrete frame: 400 × 400 columns, 300 × 600 beams, 1200 mm hollow-core planks.
  const X=i=>i*spec.spanX,Z=j=>j*spec.spanZ,P=r=>Object.assign(M(r),{grade:'C50/60',finish:'Precast'})
  for(let f=0;f<spec.floors;f++){
   const y0=f*spec.height,top=y0+spec.height
   // Cages: cover, main bar Ø, stirrup Ø, stirrup spacing (mm). They feed the bar bending schedule.
   for(let i=0;i<=spec.nx;i++)for(let j=0;j<=spec.nz;j++)P([0,X(i),y0,Z(j),.4,spec.height,.4]).cage=[40,20,10,200]
   // Beams run along Z on every X grid line between column faces, sitting on corbels, and carry the planks.
   for(let i=0;i<=spec.nx;i++)for(let j=0;j<spec.nz;j++){
    P([2,X(i),top-.6,Z(j)+spec.spanZ/2,.3,.6,spec.spanZ-.42]).cage=[40,20,10,150]
    for(const [z,sz] of [[Z(j)+.2,1],[Z(j+1)-.2,-1]])Object.assign(P([0,X(i),top-.6-.35,z+sz*.15,.4,.35,.3]),{finish:'Precast corbel'})
   }
   for(let i=0;i<spec.nx;i++)for(let z=.15;z<spec.nz*spec.spanZ-.15-1e-6;z+=1.2){const w=Math.min(1.2,spec.nz*spec.spanZ-.15-z);P([3,X(i)+spec.spanX/2,top,z+w/2,spec.spanX-.32,.2,w-.01])}
  }
  // Two lifting anchors per beam and plank, one per column, at about a fifth of the length.
  if(jointRow){
   const pieces=rows.slice()
   for(const p of pieces.filter(p=>p.finish==='Precast')){
    const along=p[0]===2?[0,0,1]:[1,0,0],L=p[0]===2?p[6]:p[4],topY=p[2]+p[5]
    const spots=p[0]===0?[[p[1],p[3]]]:[-.3,.3].map(f=>[p[1]+along[0]*f*L,p[3]+along[2]*f*L])
    for(const [x,z] of spots){const r=Object.assign(jointRow(5,[x,topY+.06,z,1,1,1,1,1,1,1,20,150,1,1,2]),{grade:'Lifting anchor',finish:'Precast',host:0});M(r);r.connLib=undefined}
   }
  }
  return rows
 }
 if(spec.kind==='hangar'){
  const bays=Math.max(1,Math.round(spec.length/spec.spacing))
  for(const r of generate(2,{x:0,y:0,z:0,w:spec.width,d:spec.length,h:spec.height,r:spec.rise,b:bays,n:8},spec.beam,catalog)){
   if((r[0]===0||r[0]===2)&&!r[7])r.push(spec.beam)
   const q=M(r)
   if(q[0]===3&&spec.cladding)Object.assign(q,{grade:'Sandwich 50',finish:'Cladding'})
  }
  if(spec.cladding){
   // Wall cladding: 50 mm sandwich panels on both side walls and both end walls, up to the eaves.
   const W=spec.width,D=spec.length,H=spec.height,t=.05
   for(const side of [-1,1])Object.assign(M([3,side*(W/2+.21+t/2),0,0,t,H,D]),{grade:'Sandwich 50',finish:'Cladding'})
   // End walls close the gable up to the roof sheeting: two panels per end, their tops cut to the roof slope.
   const half=(W+.42+2*t)/2,top=H+.22+spec.rise,drop=spec.rise*half/(W/2),deg=Math.atan2(drop,half)*180/Math.PI
   for(const side of [-1,1])for(const x of [-1,1])Object.assign(M([3,x*half/2,0,side*(D/2+.14+t/2),half,top,t]),{grade:'Sandwich 50',finish:'Cladding',miter:[0,0,0,x*deg]})
  }
  // Bolted apex splices on every frame and sag rods between the purlins.
  if(jointRow){
   const cuts=[],made=[]
   for(const it of findApex(rows)){const r=apex(...it,catalog);if(r.skip)continue;cuts.push(...r.cuts);for(const x of r.rows)made.push(Object.assign(jointRow(x.k,x.a.slice()),{connLib:'AP:'+it[0].mark+':'+it[1].mark}))}
   const cut=cutBack(rows,cuts);rows.splice(0,rows.length,...cut)
   for(const q of made)M(q)
   // Roof and wall bracing in the end bays; side girts carry the wall cladding.
   const extra=[]
   for(const it of findRoofBays(rows)){const r=roofBracing(...it,catalog);if(!r.skip)extra.push([r,'WB:'+it[0].l.mark+':'+it[1].l.mark])}
   for(const it of findWallBays(rows)){const r=wallBracing(...it,catalog);if(!r.skip)extra.push([r,'VB:'+it[0].mark+':'+it[1].mark])}
   if(spec.cladding)for(const [line,out] of findGirtLines(rows)){const r=girts(line,out,catalog);if(!r.skip)extra.push([r,'GR:'+line[0].mark+':'+line[line.length-1].mark])}
   for(const [r,tag] of extra)for(const x of r.rows){
    if(x.member)Object.assign(M(x.member.slice()),{angle:x.angle||0,pitch:x.pitch||0,grade:x.grade,finish:x.finish,connLib:tag})
    else Object.assign(M(Object.assign(jointRow(x.k,x.a.slice()),{holes:x.holes||[]})),{connLib:tag})
   }
   for(const it of findSagBays(rows)){const r=sagRods(...it,catalog);if(!r.skip)for(const m of r.rows)Object.assign(M(m.member.slice()),{pitch:m.pitch,grade:m.grade,finish:m.finish,connLib:'SR:'+it[0].mark+':'+it[1].mark})}
  }
  return rows
 }
 const [ch,cb]=catalog[spec.column],[bh,bb]=catalog[spec.beam],m=v=>v/1000
 const X=i=>i*spec.spanX,Z=j=>j*spec.spanZ
 for(let f=0;f<spec.floors;f++){
  const y0=f*spec.height,top=y0+spec.height
  for(let i=0;i<=spec.nx;i++)for(let j=0;j<=spec.nz;j++)M([0,X(i),y0,Z(j),m(cb),spec.height,m(ch),spec.column])
  for(let j=0;j<=spec.nz;j++)for(let i=0;i<spec.nx;i++)M([1,X(i)+spec.spanX/2,top-m(bh),Z(j),spec.spanX-m(cb),m(bh),m(bb),spec.beam])
  for(let i=0;i<=spec.nx;i++)for(let j=0;j<spec.nz;j++)M([2,X(i),top-m(bh),Z(j)+spec.spanZ/2,m(bb),m(bh),spec.spanZ-m(ch),spec.beam])
  if(spec.slab)M([3,spec.nx*spec.spanX/2,top,spec.nz*spec.spanZ/2,spec.nx*spec.spanX+.3,.15,spec.nz*spec.spanZ+.3])
  if(spec.bracing)for(const j of [0,spec.nz])for(const i of new Set([0,spec.nx-1])){
   const dx=spec.spanX-m(cb),dy=spec.height-m(bh),L=Math.hypot(dx,dy)-.3,brace=catalog['CHS 114.3x5']?'CHS 114.3x5':'CHS 114.3x4'
   const r=M([1,X(i)+spec.spanX/2,y0+dy/2-.05,Z(j)+(j?-1:1)*.3,L,.1143,.1143,brace]);r.pitch=+(Math.atan2(dy,dx)*180/Math.PI).toFixed(4)
  }
 }
 if(!jointRow)return rows
 // Connections from the library.
 const made=[]
 if(spec.basePlates)for(const p of rows.filter(r=>r[0]===0&&r[2]===0)){
  const a=[0,0,0,400,400,25,2,2,300,300,24,500,250,8,0]
  jointCoords(7,a,p,-1)
  made.push(Object.assign(jointRow(7,a),{host:p.mark,end:-1}))
 }
 const cuts=[]
 if(spec.shearTabs)for(const p of rows.filter(r=>(r[0]===1||r[0]===2)&&!r.pitch&&r[7]===spec.beam))for(const sign of [1,-1]){
  // Moment frames get extended end plates, simple frames get fin plates.
  const r=spec.stiffeners?momentPlate(p,catalog,sign):shearTab(p,catalog,sign)
  if(r.skip)continue
  cuts.push(r.cut);for(const x of r.rows)made.push(Object.assign(jointRow(x.k,x.a.slice()),{connLib:(spec.stiffeners?'ME:':'ST:')+p.mark+':'+sign}))
 }
 if(spec.splices)for(const [a,b] of findSplices(rows)){const r=splice(a,b,catalog);if(!r.skip)for(const x of r.rows)made.push(Object.assign(jointRow(x.k,x.a.slice()),{connLib:'SP:'+a.mark+':'+b.mark}))}
 if(spec.stiffeners)for(const [b,sign,c] of findFlangeBeams(rows)){const r=stiffeners(b,c,catalog);if(!r.skip)for(const x of r.rows)made.push(Object.assign(jointRow(x.k,x.a.slice()),{connLib:'CS:'+b.mark+':'+sign}))}
 if(spec.bracing)for(const p of rows.filter(r=>r.pitch))for(const sign of [1,-1]){const r=gusset(p,catalog,sign);if(!r.skip)for(const x of r.rows)made.push(Object.assign(jointRow(x.k,x.a.slice()),{connLib:'GU:'+p.mark+':'+sign,pitch:x.pitch||0}))}
 const out=cutBack(rows,cuts)
 for(const r of made)out.push(Object.assign(r,{mark:mark++,group:0,holes:[],stage:0,angle:0,pitch:r.pitch||0}))
 return out
}

async function localModel(text){
 const api=globalThis.LanguageModel
 if(!api||await api.availability()!=='available')return null
 const session=await api.create()
 try{
  const answer=await session.prompt('Read this steel building request and answer with one JSON object only, no prose. Keys: kind ("frame" or "hangar"), floors, height (m per floor or eaves), nx, nz (bay counts), spanX, spanZ (m), width, length, rise, spacing (m, hangar only), column, beam (section names like "HEB 300", "IPE 400", "W14x90"), basePlates, shearTabs, splices, stiffeners, slab, bracing (booleans). Omit unknown keys. Request: '+text)
  const json=JSON.parse(answer.slice(answer.indexOf('{'),answer.lastIndexOf('}')+1))
  return json&&typeof json==='object'?json:null
 }catch{return null}finally{session.destroy()}
}

export function assistantUI({rows,body,el,btn,line,note,table,apply,valid,jointRow,openDrawings}){
 note(t('صِف المبنى بكلماتك، وسيبني مدار الهيكل والوصلات. أمثلة:','Describe the building in your own words and Madar builds the structure and connections. Examples:','תארו את המבנה במילים שלכם ו-Madar יבנה את השלד והחיבורים. דוגמאות:'))
 const examples=[t('مبنى 3 طوابق 4x3 فتحات كل 6 متر ارتفاع الطابق 3.5 أعمدة HEB 300 كمرات IPE 400 مع وصلات وبلاطات وتربيط','3 floors, 4x3 bays every 6 m, floor height 3.5, columns HEB 300, beams IPE 400, with connections, slabs and bracing','3 קומות, 4x3 מפתחים כל 6 מ׳, גובה קומה 3.5, עמודים HEB 300, קורות IPE 400, עם חיבורים, תקרות וחיזוקים'),
  t('هنجر 24x40 متر ارتفاع 8 جملونات كل 6 متر','Hangar 24x40 m, height 8, frames every 6 m','האנגר 24x40 מ׳, גובה 8, מסגרות כל 6 מ׳'),
  t('مستودع 30x60 متر بارتفاع 9 وميل 2.5','Warehouse 30x60 m, height 9, rise 2.5','מחסן 30x60 מ׳ בגובה 9 ושיפוע 2.5'),
  t('مبنى خرسانة مسبقة الصب طابقين 3x2 فتحات كل 7.2 متر ارتفاع 4','Precast concrete building, 2 floors, 3x2 bays every 7.2 m, height 4','מבנה בטון טרומי, 2 קומות, 3x2 מפתחים כל 7.2 מ׳, גובה 4'),
  t('درج عرض 1.2 ارتفاع 3.2 و18 درجة','Stairs width 1.2, height 3.2, 18 steps','מדרגות רוחב 1.2, גובה 3.2, 18 מדרגות'),
  t('درج حلزوني قطر 2 ارتفاع 3.4 و18 درجة','Spiral stairs diameter 2, height 3.4, 18 steps','מדרגות ספירליות קוטר 2, גובה 3.4, 18 מדרגות'),
  t('هنجر 20x36 متر ارتفاع 7 مع تكسية ساندويتش','Hangar 20x36 m, height 7, with sandwich cladding','האנגר 20x36 מ׳, גובה 7, עם חיפוי סנדוויץ׳'),
  t('درابزين طول 9 متر ارتفاع 1.1','Handrail length 9 m height 1.1','מעקה אורך 9 מ׳ גובה 1.1')]
 const exRow=line(body)
 const input=el('textarea',body);input.rows=3;input.style.cssText='width:100%;padding:10px;border:1px solid #bdced7;border-radius:8px;font:inherit;box-sizing:border-box'
 for(const e of examples)btn(exRow,e.length>48?e.slice(0,46)+'…':e,()=>{input.value=e;read()})
 const result=el('div',body),status=el('p',body,'','result'),actions=line(body)
 let spec=null,built=null
 const labels={kind:t('النوع','Type','סוג'),floors:t('الطوابق','Floors','קומות'),height:t('الارتفاع م','Height m','גובה מ׳'),nx:t('فتحات X','Bays X','מפתחים X'),nz:t('فتحات Z','Bays Z','מפתחים Z'),spanX:t('بحر X م','Span X m','מפתח X מ׳'),spanZ:t('بحر Z م','Span Z m','מפתח Z מ׳'),width:t('العرض م','Width m','רוחב מ׳'),length:t('الطول م','Length m','אורך מ׳'),rise:t('الميل م','Rise m','שיפוע מ׳'),spacing:t('تباعد الإطارات م','Frame spacing m','מרווח מסגרות מ׳'),steps:t('الدرجات','Steps','מדרגות'),diameter:t('القطر م','Diameter m','קוטר מ׳'),turn:t('زاوية الدوران °','Turn °','זווית סיבוב °'),cladding:t('تكسية ساندويتش للجدران والسقف','Sandwich wall and roof cladding','חיפוי סנדוויץ׳ לקירות ולגג'),posts:t('القوائم','Posts','עמודונים'),column:t('الأعمدة','Columns','עמודים'),beam:t('الكمرات','Beams','קורות'),basePlates:t('ألواح قاعدة','Base plates','פלטות בסיס'),shearTabs:'Shear tabs',splices:'Splices',stiffeners:t('إطار عزوم (لوح ممتد ومقويات)','Moment frame (extended plates, stiffeners)','מסגרת מומנט (פלטות מורחבות ומקשחים)'),slab:t('بلاطات','Slabs','תקרות'),bracing:t('تربيط','Bracing','חיזוקים')}
 function render(){
  result.replaceChildren()
  if(!spec)return
  const per={frame:['kind','floors','height','nx','nz','spanX','spanZ','column','beam','basePlates','shearTabs','splices','stiffeners','slab','bracing'],hangar:['kind','width','length','height','rise','spacing','beam','cladding'],precast:['kind','floors','height','nx','nz','spanX','spanZ'],stairs:['kind','width','length','height','steps'],spiral:['kind','diameter','height','steps','turn'],rail:['kind','length','height','posts']}
  const keys=per[spec.kind].filter(k=>k in spec)
  const grid=el('div',result,'','fields')
  for(const k of keys){
   const l=el('label',grid,labels[k]),v=spec[k]
   let e
   if(typeof v==='boolean'){e=el('input',l);e.type='checkbox';e.checked=v;e.onchange=()=>{spec[k]=e.checked;preview()}}
   else if(k==='kind'){e=el('select',l);const names={frame:t('هيكل طوابق','Multi-storey frame','מסגרת רב-קומתית'),hangar:t('هنجر','Hangar','האנגר'),spiral:t('درج حلزوني','Spiral stair','מדרגות ספירליות'),precast:t('خرسانة مسبقة الصب','Precast concrete','בטון טרומי'),stairs:t('درج','Stairs','מדרגות'),rail:t('درابزين','Handrail','מעקה')};for(const o in names)e.add(new Option(names[o],o));e.value=v;e.onchange=()=>{const extra={hangar:' hangar',precast:' precast',stairs:' stairs',spiral:' spiral stairs',rail:' handrail',frame:''}[e.value];spec=parse(input.value.replace(/هنجر|مستودع|hangar|warehouse|مسبق الصب|precast|درج|سلم|stairs?|حلزوني|spiral|درابزين|handrail|railing/gi,'')+extra);render()}}
   else if(k==='column'||k==='beam'){e=el('input',l);e.value=v;e.setAttribute('list','assistantSections');e.onchange=()=>{if(catalog[e.value])spec[k]=e.value;else e.value=spec[k];preview()}}
   else{e=el('input',l);e.type='number';e.step='any';e.value=v;e.onchange=()=>{spec[k]=['nx','nz','floors','steps','posts'].includes(k)?Math.round(+e.value):+e.value;preview()}}
  }
  if(!document.getElementById('assistantSections')){const dl=el('datalist',document.body);dl.id='assistantSections';for(const k of Object.keys(catalog))dl.append(new Option(k))}
  preview()
 }
 function preview(){
  built=null
  if(!validSpec(spec)){status.textContent=t('راجع القيم: بعضها خارج المدى','Check the values: some are out of range','בדקו את הערכים: חלקם מחוץ לטווח');return}
  const start=1+Math.max(0,...rows.map(p=>p.mark||0))
  built=buildRows(spec,{start,jointRow})
  const members=built.filter(r=>r[0]<=2).length,details=built.filter(r=>r[0]>=4).length
  const kg=built.reduce((s,r)=>s+(r[0]<=2&&r[7]&&catalog[r[7]]?catalog[r[7]][4]*[r[5],r[4],r[6]][r[0]]:0),0)
  const m3=built.reduce((s,r)=>s+(r.finish==='Precast'?r[4]*r[5]*r[6]:0),0)
  status.textContent=t('عناصر','Members','רכיבים')+' '+built.filter(r=>r[0]<=3).length+' · '+t('تفاصيل وصلات','Connection details','פרטי חיבור')+' '+details+(kg?' · ≈ '+(kg/1000).toFixed(1)+' t':'')+(m3?' · '+t('خرسانة','Concrete','בטון')+' '+m3.toFixed(1)+' m³ ≈ '+(m3*2.5).toFixed(0)+' t':'')
 }
 async function read(){
  spec=parse(input.value)
  const ai=await localModel(input.value).catch(()=>null)
  if(ai){const merged={...spec,...ai};if(validSpec(merged))spec=merged}
  render()
 }
 input.onchange=read
 btn(actions,t('فهم الوصف','Read description','פענוח התיאור'),read)
 const go=btn(actions,t('بناء الهيكل','Build structure','בניית המבנה'),()=>{
  if(!built)return
  const replace=rows.length&&confirm(t('استبدال التصميم الحالي؟ (إلغاء = إضافة إلى جانبه)','Replace the current design? (Cancel = add next to it)','להחליף את התכנון הנוכחי? (ביטול = הוספה לצידו)'))
  let out
  if(replace||!rows.length){
   out=Object.assign(built.slice(),{lofts:[],folds:[],shell:null,sheets:{}})
   // Grid axes on the new column lines (2–26 per direction).
   if((spec.kind==='frame'||spec.kind==='precast')&&spec.nx<26&&spec.nz<26)out.axes={x:Array.from({length:spec.nx+1},(_,i)=>+(i*spec.spanX).toFixed(3)),z:Array.from({length:spec.nz+1},(_,j)=>+(j*spec.spanZ).toFixed(3)),show:true,smart:true}
  }
  else{
   const shift=Math.max(...rows.filter(p=>p[0]<8).map(p=>p[1]+p[4]/2),0)+6
   out=rows.concat(built.map(r=>{const q=Object.assign(r.slice(),r);q[1]+=shift;if(q[8]){q[8]=q[8].slice();q[8][0]+=shift}return q}))
  }
  if(!valid(out)){status.textContent=t('يتجاوز حدود المشروع (30000 عنصر، 10000 تفصيلة)','Exceeds project limits (30000 elements, 10000 details)','חורג ממגבלות הפרויקט');return}
  apply(out)
  if(openDrawings&&confirm(t('تم البناء. فتح مجموعة الرسومات؟','Built. Open the drawing set?','נבנה. לפתוח את סט השרטוטים?')))openDrawings()
 },true)
 note(t('القيم المقترحة للمقاطع تقريبية ولا تغني عن التصميم الإنشائي. راجع النموذج قبل التصنيع.','Suggested sections are rough and do not replace structural design. Review the model before fabrication.','החתכים המוצעים משוערים ואינם מחליפים תכנון הנדסי. בדקו את המודל לפני ייצור.'),'warn')
 void table
 input.value=examples[0];read()
}
