// More library connections. Each kind is described once here, so the connection library dialog,
// the tags kept on the model (connLib) and the tests all read the same table.
// Detail array: x,y,z (m, centre), w,h,t, cols,rows, u,v, Ø, bolt length, weld length, weld leg, axis.
// Plate axis: 0 = normal to Z, 1 = normal to X, 2 = horizontal.
import {section,findFlangeBeams,findPurlinSeats} from './connLib.js'
const t=(ar,en,he)=>({ar,en,he})[globalThis.document?.documentElement.lang]||en
const r6=v=>+v.toFixed(6)
const eps=.0015
const len5=v=>Math.ceil(v/5)*5
function detail(x,y,z,w,h,th,c,r,u,v,d,l,b,f,axis){return [r6(x),r6(y),r6(z),Math.round(w),Math.round(h),Math.round(th),c,r,u,v,d,l,b,f,axis]}
const weld=(x,y,z,length,leg,axis)=>({k:6,a:detail(x,y,z,1,1,1,1,1,1,1,1,1,Math.round(length),leg,axis)})
const bolts=(x,y,z,c,r,u,v,d,l,axis)=>({k:5,a:detail(x,y,z,1,1,1,c,r,u,v,d,l,1,1,axis)})
const plate=(x,y,z,w,h,th,axis,extra={})=>Object.assign({k:4,a:detail(x,y,z,w,h,th,1,1,1,1,1,1,1,1,axis)},extra)
const isI=s=>s&&!/^(CHS|RHS|UPN|L\s?\d)/.test(s.name)
const isTube=s=>s&&/^(CHS|RHS)/.test(s.name)
const notBeam=t('ليست كمرة','Not a beam','לא קורה'),sloped=t('كمرة مائلة أو مدوّرة','Rotated or sloped beam','קורה מסובבת או משופעת'),needI=t('يلزم مقطع I','I section required','נדרש חתך I')
const ends=rows=>rows.filter(p=>(p[0]===1||p[0]===2)&&!p.pitch&&!p.angle).flatMap(p=>[[p,1],[p,-1]])
const sideLabel=(p,s,dim)=>'P'+p.mark+' · '+(p[7]||dim(p))+' · '+(s>0?'+':'−')
// Point at the end of a (possibly sloped) member along X: centre line through the end.
function endPoint(p,sign){const a=(p.pitch||0)*Math.PI/180,L=p[4]/2;return [p[1]+sign*L*Math.cos(a),p[2]+p[5]/2+sign*L*Math.sin(a),p[3]]}

// 1. Apex (ridge) splice between two rafters that meet at the ridge with opposite slopes:
// a vertical end plate on each rafter, bolted to each other.
export function findApex(rows){
 const r=rows.filter(p=>p[0]===1&&p.pitch&&Math.abs(p.pitch)<=45&&!p.angle&&p[7]),out=[]
 for(let i=0;i<r.length;i++)for(let j=i+1;j<r.length;j++){
  const a=r[i],b=r[j]
  if(Math.sign(a.pitch)===Math.sign(b.pitch)||a[7]!==b[7]||Math.abs(a[3]-b[3])>eps)continue
  for(const sa of [1,-1])for(const sb of [1,-1]){
   const ea=endPoint(a,sa),eb=endPoint(b,sb)
   if(Math.hypot(ea[0]-eb[0],ea[1]-eb[1])<.06&&ea[1]>a[2]+a[5]/2&&eb[1]>b[2]+b[5]/2)out.push([a,b,sa,sb])
  }
 }
 // Truss diagonals can meet like rafters; keep the longest pair for each member (the top chords).
 out.sort((x,y)=>y[0][4]+y[1][4]-x[0][4]-x[1][4])
 const used=new Set()
 return out.filter(([a,b])=>{
  const top=Math.max(endPoint(a,1)[1],endPoint(a,-1)[1])
  if(used.has(a)||used.has(b)||rows.some(q=>q[0]===1&&q!==a&&q!==b&&Math.abs(q[3]-a[3])<.3&&q[2]>top-.05))return false
  used.add(a);used.add(b);return true
 })
}
export function apex(a,b,sa,sb,profiles,o={}){
 const s=section(a,profiles)
 if(!isI(s))return {skip:needI}
 const al=Math.abs(a.pitch)*Math.PI/180,Dv=s.h/Math.cos(al),d=o.d??20,pitch=o.pitch??90,edge=o.edge??Math.round(2*d)
 const th=o.t??Math.max(15,len5(s.tf*1.3)),ext=o.ext??50,gauge=Math.min(s.b-2*Math.max(30,1.5*d),140)
 if(gauge<2.5*d)return {skip:t('الجناح ضيق','Flange too narrow','אוגן צר')}
 const ea=endPoint(a,sa),eb=endPoint(b,sb),X=(ea[0]+eb[0])/2,Y=(ea[1]+eb[1])/2,Z=a[3]
 const hp=Math.round(Dv+2*ext),n=Math.max(2,Math.min(8,Math.floor((hp-2*edge)/pitch)+1))
 const f=o.weld??Math.max(6,Math.ceil(s.tf*.7)),wl=2*s.b+2*(s.h-2*s.tf),out=[]
 for(const p of [a,b]){
  const side=p[1]<X?-1:1
  out.push(plate(X+side*th/2000,Y,Z,s.b,hp,th,1))
  out.push(weld(X+side*(th+f/2)/1000,Y,Z,wl,f,1))
 }
 out.push(bolts(X,Y,Z,2,n,gauge,pitch,d,len5(2*th+1.6*d),1))
 return {rows:out,cuts:[{mark:a.mark,sign:sa,gap:th/1000},{mark:b.mark,sign:sb,gap:th/1000}],info:{plate:'2 × PL'+th+'×'+s.b+'×'+hp,bolts:2*n+' × M'+d}}
}

// 2. Column web doubler plate in the panel zone of a moment connection.
export function doubler(b,sign,c,profiles,o={}){
 const cs=section(c,profiles),bs=section(b,profiles)
 if(!isI(cs)||!bs)return {skip:needI}
 const th=o.t??Math.max(8,Math.ceil(cs.tw/2)*2),w=Math.round(cs.h-2*cs.tf-2*(o.clear??15)),h=Math.round(bs.h+2*(o.ext??100))
 // Clipped to the column ends (a beam at the column top gets a shorter plate).
 const y0=Math.max(c[2],b[2]+b[5]/2-h/2000),y1=Math.min(c[2]+c[5],b[2]+b[5]/2+h/2000),hc=Math.round((y1-y0)*1000),y=(y0+y1)/2
 const f=o.weld??Math.max(6,Math.ceil(th*.7)),x=c[1]+(cs.tw+th)/2000
 if(hc<bs.h)return {skip:t('اللوح خارج العمود','Plate outside the column','הפלטה מחוץ לעמוד')}
 return {rows:[plate(x,y,c[3],w,hc,th,1),weld(x+th/2000,y,c[3],2*(w+hc),f,1)],info:{plate:'PL'+th+'×'+w+'×'+hc,bolts:'—'}}
}

// 3. Cast-in (embed) plate at a beam end that bears on concrete, with headed studs behind it
// and a fin plate welded to its face.
export function embed(p,profiles,sign,o={}){
 if(p[0]!==1&&p[0]!==2)return {skip:notBeam}
 if(p.angle||p.pitch)return {skip:sloped}
 const s=section(p,profiles)
 if(!s||/^(CHS|RHS|L\s?\d)/.test(s.name))return {skip:t('يلزم مقطع I أو U','I or U section required','נדרש חתך I או U')}
 const X=p[0]===1,th=o.t??20,margin=o.margin??60,stud=o.stud??19,ls=o.studLength??150,d=o.d??20,pitch=70,edge=40
 const W=s.b+2*margin,H=s.h+2*margin,L=X?p[4]:p[6],face=(X?p[1]:p[3])+sign*L/2,c=X?p[3]:p[1],yc=p[2]+p[5]/2
 const at=(along,across=0)=>X?[face+along,yc,c+across]:[c+across,yc,face+along],axis=X?1:0
 const gap=o.gap??15,wp=110,clear=s.h-2*s.tf-2*Math.max(15,s.tf)
 const n=Math.max(2,Math.min(6,Math.floor((clear-2*edge)/pitch)+1)),hp=(n-1)*pitch+2*edge,tf=10
 if(hp>clear+1e-6)return {skip:t('الجسم قصير جدًا','Web too shallow','הגוף נמוך מדי')}
 const out=[plate(...at(sign*th/2000),W,H,th,axis)]
 out.push(bolts(...at(sign*(th+ls/2)/1000),2,2,W-2*margin,H-2*margin,stud,ls,axis))
 // Fin plate on the embed face, beside the web (the beam is cut back by the gap).
 out.push(plate(...at(-sign*wp/2000,(s.tw+tf)/2000),wp,hp,tf,X?0:1))
 out.push(bolts(...at(-sign*(wp-50)/1000,tf/2000),1,n,60,pitch,d,len5(s.tw+tf+1.6*d),X?0:1))
 out.push(weld(...at(-sign*3/1000,(s.tw+tf)/2000+(tf+6)/2000),hp,6,X?0:1))
 return {rows:out,cut:{mark:p.mark,sign,gap:gap/1000},info:{plate:'PL'+th+'×'+W+'×'+H+' + PL'+tf+'×'+wp+'×'+hp,bolts:'4 × Ø'+stud+'×'+ls+' + '+n+' × M'+d}}
}

// 4. End cap plate that seals a hollow section.
export function endCap(p,profiles,sign,o={}){
 const s=section(p,profiles)
 if(!isTube(s))return {skip:t('يلزم مقطع أنبوبي RHS أو CHS','Hollow section (RHS or CHS) required','נדרש חתך חלול RHS או CHS')}
 if(p.angle||p.pitch)return {skip:sloped}
 const th=o.t??Math.max(8,Math.ceil(s.tw*1.5/2)*2),f=o.weld??Math.max(4,Math.ceil(s.tw)),k=p[0]
 const w=Math.round(p[k===2?4:k===1?6:4]*1000),h=Math.round(p[k===0?6:5]*1000),perim=/^CHS/.test(s.name)?Math.PI*s.h:2*(s.h+s.b)
 let pos,axis
 if(k===0){pos=[p[1],sign>0?p[2]+p[5]+th/2000:p[2]-th/2000,p[3]];axis=2}
 else if(k===1){pos=[p[1]+sign*(p[4]/2+th/2000),p[2]+p[5]/2,p[3]];axis=1}
 else{pos=[p[1],p[2]+p[5]/2,p[3]+sign*(p[6]/2+th/2000)];axis=0}
 return {rows:[plate(...pos,w,h,th,axis),weld(...pos,perim,f,axis)],info:{plate:'PL'+th+'×'+w+'×'+h,bolts:'—'}}
}

// 5. Lifting lugs: two vertical plates on the top flange at a fifth of the length from each end.
export function lugs(p,profiles,o={}){
 if(p[0]!==1&&p[0]!==2)return {skip:notBeam}
 if(p.angle||p.pitch)return {skip:sloped}
 const s=section(p,profiles)
 if(!s)return {skip:t('يلزم مقطع من الكتالوج','Catalogue section required','נדרש חתך מהקטלוג')}
 const X=p[0]===1,L=X?p[4]:p[6],w=o.w??120,h=o.h??100,th=o.t??20,f=o.weld??8,top=p[2]+p[5]+h/2000,out=[]
 for(const k of [-.3,.3]){
  const at=X?[p[1]+k*L,top,p[3]]:[p[1],top,p[3]+k*L]
   // Shackle hole near the top of the lug (local mm: x, y, Ø).
  out.push(plate(...at,w,h,th,X?0:1,{holes:[[0,Math.round(h/2-Math.max(30,h*.3)),o.hole??33]]}),weld(at[0],p[2]+p[5]+f/2000,at[2],2*w,f,X?0:1))
 }
 return {rows:out,info:{plate:'2 × PL'+th+'×'+w+'×'+h+' · Ø'+(o.hole??33),bolts:'—'}}
}

// 6. Stiffened beam seat: a horizontal seat plate under the bottom flange at the support
// and a vertical stiffener under it, with two bolts through the flange.
export function seat(p,profiles,sign,o={}){
 if(p[0]!==1&&p[0]!==2)return {skip:notBeam}
 if(p.angle||p.pitch)return {skip:sloped}
 const s=section(p,profiles)
 if(!isI(s))return {skip:needI}
 const X=p[0]===1,L=X?p[4]:p[6],len=o.length??120,th=o.t??15,hs=o.hs??Math.max(120,Math.round(s.h*.5/10)*10),ts=o.ts??12,d=o.d??20
 const gauge=Math.min(s.b-2*Math.max(25,1.5*d),120)
 if(gauge<2.5*d)return {skip:t('الجناح ضيق','Flange too narrow','אוגן צר')}
 const face=(X?p[1]:p[3])+sign*L/2,c=X?p[3]:p[1],along=face-sign*len/2000,yb=p[2]
 const at=(a,y,x=0)=>X?[a,y,c+x]:[c+x,y,a]
 const out=[
  plate(...at(along,yb-th/2000),X?len:s.b+40,X?s.b+40:len,th,2),
  plate(...at(along,yb-th/1000-hs/2000),len,hs,ts,X?0:1),
  bolts(...at(along,yb+(s.tf-th)/2000),X?1:2,X?2:1,X?60:gauge,X?gauge:60,d,len5(s.tf+th+1.6*d),2),
  weld(...at(along,yb-th/1000-hs/2000,(ts+6)/2000),hs,6,X?0:1)
 ]
 return {rows:out,info:{plate:'PL'+th+'×'+(s.b+40)+'×'+len+' + PL'+ts+'×'+len+'×'+hs,bolts:'2 × M'+d}}
}

// 7. Sag rods between neighbouring purlins, half-way between the rafters that carry them.
export function findSagBays(rows){
 const seats=findPurlinSeats(rows),byPurlin=new Map()
 for(const [p,r] of seats){if(!byPurlin.has(p))byPurlin.set(p,new Set());byPurlin.get(p).add(r[3])}
 const purlins=[...byPurlin.keys()].sort((a,b)=>a[1]-b[1]),out=[]
 for(let i=0;i+1<purlins.length;i++){
  const a=purlins[i],b=purlins[i+1]
  if(b[1]-a[1]>6)continue
  const z=[...byPurlin.get(a)].filter(z=>byPurlin.get(b).has(z)).sort((x,y)=>x-y)
  if(z.length>1)out.push([a,b,z])
 }
 return out
}
export function sagRods(a,b,zs,profiles,o={}){
 const dia=(o.d??16)/1000,out=[]
 const xa=a[1]+a[4]/2,xb=b[1]-b[4]/2,ya=a[2]+a[5]/2,yb=b[2]+b[5]/2,dx=xb-xa,dy=yb-ya,L=Math.hypot(dx,dy)
 if(dx<=.05)return {skip:t('المدادات متلاصقة','Purlins too close','מרישים צמודים')}
 const deg=Math.atan2(dy,dx)*180/Math.PI
 for(let i=0;i+1<zs.length;i++){
  const z=(zs[i]+zs[i+1])/2
  out.push({member:[1,r6((xa+xb)/2),r6((ya+yb)/2-dia/2),r6(z),r6(L),dia,dia],pitch:+deg.toFixed(4),grade:'S235',finish:'Sag rod'})
 }
 return {rows:out,info:{plate:out.length+' × Ø'+Math.round(dia*1000)+' × '+Math.round(L*1000),bolts:2*out.length+' × '+t('صامولة','nut','אום')}}
}

// The table the dialog reads. tag(it) → model tag; first number is the host member.
export const extraKinds=[
 {code:'AP',name:t('وصلة قمة الجملون (Apex)','Apex (ridge) splice','חיבור רכס (Apex)'),
  fields:[['d','Ø',20],['t',t('سمك اللوح (0 = تلقائي)','Plate thickness (0 = auto)','עובי (0 = אוטומטי)'),0],['pitch',t('تباعد البراغي','Bolt pitch','פסיעת ברגים'),90]],
  items:rows=>findApex(rows),label:it=>'P'+it[0].mark+' / P'+it[1].mark+' · '+it[0][7],tag:it=>'AP:'+it[0].mark+':'+it[1].mark,
  make:(it,pr,o)=>apex(it[0],it[1],it[2],it[3],pr,o),empty:t('لا توجد عوارض مائلة تلتقي في القمة','No sloped rafters meeting at a ridge','אין קורות משופעות הנפגשות ברכס')},
 {code:'DP',name:t('لوح تقوية جسم العمود (Doubler)','Column web doubler plate','פלטת הכפלה לגוף עמוד'),
  fields:[['t',t('السمك (0 = تلقائي)','Thickness (0 = auto)','עובי (0 = אוטומטי)'),0],['ext',t('البروز فوق وتحت الكمرة','Extension above and below the beam','הארכה מעל ומתחת לקורה'),100]],
  items:rows=>findFlangeBeams(rows),label:it=>'P'+it[2].mark+' ← P'+it[0].mark+' · '+it[2][7],tag:it=>'DP:'+it[2].mark+':'+it[0].mark,
  make:(it,pr,o)=>doubler(it[0],it[1],it[2],pr,o),empty:t('لا توجد كمرات تتصل بجناح عمود','No beams framing into a column flange','אין קורות המתחברות לאוגן עמוד')},
 {code:'EM',name:t('لوح مدفون في الخرسانة (Embed)','Cast-in embed plate','פלטה יצוקה בבטון (Embed)'),
  fields:[['t',t('سمك اللوح','Plate thickness','עובי פלטה'),20],['stud',t('قطر المسامير','Stud Ø','קוטר זיזים'),19],['studLength',t('طول المسامير','Stud length','אורך זיזים'),150],['d','Ø',20]],
  items:ends,label:(it,dim)=>sideLabel(it[0],it[1],dim),tag:it=>'EM:'+it[0].mark+':'+it[1],make:(it,pr,o)=>embed(it[0],pr,it[1],o)},
 {code:'EC',name:t('غطاء طرف المقطع الأنبوبي','Hollow section end cap','מכסה קצה לחתך חלול'),
  fields:[['t',t('السمك (0 = تلقائي)','Thickness (0 = auto)','עובי (0 = אוטומטי)'),0]],
  items:rows=>rows.filter(p=>p[0]<3&&/^(CHS|RHS)/.test(p[7]||'')&&!p.angle&&!p.pitch).flatMap(p=>[[p,1],[p,-1]]),label:(it,dim)=>sideLabel(it[0],it[1],dim),tag:it=>'EC:'+it[0].mark+':'+it[1],
  make:(it,pr,o)=>endCap(it[0],pr,it[1],o),empty:t('لا توجد مقاطع أنبوبية','No hollow sections','אין חתכים חלולים')},
 {code:'LL',name:t('حلقات رفع (Lifting lugs)','Lifting lugs','אוזני הרמה'),
  fields:[['t',t('السمك','Thickness','עובי'),20],['w',t('الطول','Length','אורך'),120],['h',t('الارتفاع','Height','גובה'),100]],
  items:rows=>rows.filter(p=>(p[0]===1||p[0]===2)&&p[7]&&!p.pitch&&!p.angle).map(p=>[p]),label:(it,dim)=>'P'+it[0].mark+' · '+(it[0][7]||dim(it[0])),tag:it=>'LL:'+it[0].mark+':1',make:(it,pr,o)=>lugs(it[0],pr,o)},
 {code:'BT',name:t('كرسي ارتكاز الكمرة (Seat)','Stiffened beam seat','מושב קורה מוקשח'),
  fields:[['d','Ø',20],['t',t('سمك القاعدة','Seat thickness','עובי מושב'),15],['length',t('طول القاعدة','Seat length','אורך מושב'),120],['ts',t('سمك المقوّي','Stiffener thickness','עובי מקשח'),12]],
  items:ends,label:(it,dim)=>sideLabel(it[0],it[1],dim),tag:it=>'BT:'+it[0].mark+':'+it[1],make:(it,pr,o)=>seat(it[0],pr,it[1],o)},
 {code:'SR',name:t('قضبان تعليق المدادات (Sag rods)','Purlin sag rods','מוטות תלייה למרישים'),
  fields:[['d','Ø',16]],
  items:rows=>findSagBays(rows),label:it=>'P'+it[0].mark+' / P'+it[1].mark+' · '+(it[2].length-1)+' ×',tag:it=>'SR:'+it[0].mark+':'+it[1].mark,
  make:(it,pr,o)=>sagRods(it[0],it[1],it[2],pr,o),empty:t('لا توجد مدادات على عوارض','No purlins seated on rafters','אין מרישים על קורות')}
]

// ---------- Connection check against analysis shear (EN 1993-1-8, simplified) ----------
// Bolts grade 8.8 in single shear through the thread, bearing on the thinnest connected ply,
// fillet welds by the simplified method. Shear only: moment and tension are not checked.
const As={12:84.3,16:157,20:245,22:303,24:353,27:459,30:561}
const fuOf=g=>{const n=+String(g||'').match(/S(\d{3})/)?.[1]||355;return n>=420?520:n>=355?510:n>=275?430:360}
export function connectionCapacity(parts,member,profiles){
 const s=section(member,profiles),fu=fuOf(member.grade),tw=s?.tw??10,gM2=1.25
 const bolts=parts.filter(q=>q[0]===5),plates=parts.filter(q=>q[0]===4),welds=parts.filter(q=>q[0]===6)
 const out=[]
 if(bolts.length){
  const tp=plates.length?Math.min(...plates.map(q=>q[8][5])):tw,t=Math.min(tp,tw)
  let shear=0,bearing=0
  for(const q of bolts){
   const [,,,,,,c,r,,,d]=q[8],n=c*r,area=As[d]??Math.PI*(d*.85)**2/4,d0=d+(d<=24?2:3)
   shear+=n*.6*800*area/gM2/1000
   bearing+=n*2.5*Math.min(1,40/(3*d0))*fu*d*t/gM2/1000
  }
  out.push(['bolts',shear],['bearing',bearing])
 }
 if(welds.length){
  const bw=fu>=510?.9:fu>=430?.85:.8
  out.push(['weld',welds.reduce((a,q)=>a+q[8][12]*q[8][13]*.7*fu/(Math.sqrt(3)*bw*gM2)/1000,0)])
 }
 if(!out.length)return null
 return out.reduce((a,b)=>b[1]<a[1]?b:a)
}
// For every member with a library connection: the smallest end capacity against its largest shear.
export function connectionRatios(rows,forces,profiles){
 const byHost=new Map(),res=new Map()
 for(const q of rows){
  if(typeof q.connLib!=='string')continue
  const [code,host,end]=q.connLib.split(':')
  if(!['ST','CA','EM','ME','BT','AP','BS'].includes(code))continue
  const key=host+':'+code+':'+end
  if(!byHost.has(key))byHost.set(key,[])
  byHost.get(key).push(q)
 }
 const members=new Map(rows.map(p=>[p.mark,p]))
 for(const [key,parts] of byHost){
  const mark=+key.split(':')[0],m=members.get(mark),f=forces.get(mark)
  if(!m||!f)continue
  const cap=connectionCapacity(parts,m,profiles)
  if(!cap)continue
  const ratio=f.V/cap[1],old=res.get(mark)
  if(!old||ratio>old.ratio)res.set(mark,{ratio,capacity:cap[1],governs:cap[0],code:key.split(':')[1]})
 }
 return res
}

// ---------- Bracing and secondary steel ----------
// A straight bar between two points: a member along X turned by angle (about Y) and pitch (about Z).
function bar(P,Q,w,h,extra={}){
 const dx=Q[0]-P[0],dy=Q[1]-P[1],dz=Q[2]-P[2],L=Math.hypot(dx,dy,dz)
 const pitch=Math.asin(dy/L)*180/Math.PI,angle=Math.atan2(-dz,dx)*180/Math.PI
 return Object.assign({member:[1,r6((P[0]+Q[0])/2),r6((P[1]+Q[1])/2-h/2),r6((P[2]+Q[2])/2),r6(L),h,w],pitch:+pitch.toFixed(4),angle:+angle.toFixed(4)},extra)
}
// Frames: rafter pairs (from the apex finder) by Z, plus the columns under their eaves.
function frames(rows){
 const list=findApex(rows).map(([a,b,sa,sb])=>{
  const [l,ls]=a[1]<b[1]?[a,sa]:[b,sb],[r,rs]=a[1]<b[1]?[b,sb]:[a,sa]
  return {z:a[3],l,r,ridge:endPoint(l,ls),eaveL:endPoint(l,-ls),eaveR:endPoint(r,-rs)}
 })
 return list.sort((x,y)=>x.z-y.z)
}
// 8. Roof wind bracing: crossed rods in the roof plane of both end bays.
export function findRoofBays(rows){
 const f=frames(rows)
 if(f.length<2)return []
 const bays=[[f[0],f[1]]]
 if(f.length>2)bays.push([f[f.length-2],f[f.length-1]])
 return bays
}
export function roofBracing(f1,f2,profiles,o={}){
 const d=(o.d??20)/1000,out=[],lift=(o.lift??0)/1000
 for(const side of ['eaveL','eaveR']){
  const A=f1[side],B=f1.ridge,C=f2[side],D=f2.ridge,up=p=>[p[0],p[1]+lift,p[2]]
  out.push(bar(up(A),up(D),d,d,{grade:'S355',finish:'Bracing'}),bar(up(C),up(B),d,d,{grade:'S355',finish:'Bracing'}))
 }
 return {rows:out,info:{plate:out.length+' × Ø'+Math.round(d*1000),bolts:2*out.length+' × '+t('صامولة شد','turnbuckle','מותחן')}}
}
// 9. Wall bracing: crossed rods between the first and last pairs of columns on each side wall.
function wallLines(rows){
 const cols=rows.filter(p=>p[0]===0&&!p.angle&&!p.pitch),lines=new Map()
 for(const c of cols){const k=c[1].toFixed(3);if(!lines.has(k))lines.set(k,[]);lines.get(k).push(c)}
 return [...lines.values()].map(l=>l.sort((a,b)=>a[3]-b[3])).filter(l=>l.length>=2)
}
export function findWallBays(rows){
 const out=[]
 for(const l of wallLines(rows)){
  if(l.length<3)continue
  out.push([l[0],l[1]]);out.push([l[l.length-2],l[l.length-1]])
 }
 return out
}
export function wallBracing(a,b,profiles,o={}){
 const d=(o.d??20)/1000,base=Math.max(a[2],b[2])+(o.base??300)/1000,top=Math.min(a[2]+a[5],b[2]+b[5])-(o.top??300)/1000
 if(top-base<1)return {skip:t('الأعمدة قصيرة','Columns too short','עמודים קצרים')}
 const za=a[3]+a[6]/2,zb=b[3]-b[6]/2,x=a[1]
 return {rows:[bar([x,base,za],[x,top,zb],d,d,{grade:'S355',finish:'Bracing'}),bar([x,top,za],[x,base,zb],d,d,{grade:'S355',finish:'Bracing'})],info:{plate:'2 × Ø'+Math.round(d*1000),bolts:'4 × '+t('صامولة شد','turnbuckle','מותחן')}}
}
// 10. Side girts: rails on the outside of a wall line of columns, with a bolted cleat at every column.
export function findGirtLines(rows){
 const lines=wallLines(rows).filter(l=>l.length>=2),xs=lines.map(l=>l[0][1]),mid=(Math.min(...xs)+Math.max(...xs))/2
 return lines.map(l=>[l,l[0][1]<mid?-1:1])
}
export function girts(line,out,profiles,o={}){
 const name=o.section&&profiles[o.section]?o.section:'UPN 140'
 if(!profiles[name])return {skip:name}
 const [gh,gb]=profiles[name],spacing=(o.spacing??1500)/1000,first=(o.first??1200)/1000,th=o.t??8,d=o.d??12
 const top=Math.min(...line.map(c=>c[2]+c[5]))-.3,base=Math.max(...line.map(c=>c[2])),rows=[]
 const xface=line[0][1]+out*line[0][4]/2,x=xface+out*(th/1000+gb/2000)
 for(let y=base+first;y<=top-gh/2000;y+=spacing){
  for(let i=0;i+1<line.length;i++){
   const z0=line[i][3],z1=line[i+1][3]
   rows.push({member:[2,r6(x),r6(y),r6((z0+z1)/2),gb/1000,gh/1000,r6(z1-z0),name],grade:'S235',finish:'Girt'})
  }
  for(const c of line){
   rows.push(plate(xface+out*th/2000,y+gh/2000,c[3],120,gh+40,th,1))
   rows.push(bolts(xface+out*(th+5)/2000,y+gh/2000,c[3],2,1,70,1,d,len5(th+10+1.6*d),1))
  }
 }
 if(!rows.length)return {skip:t('الأعمدة قصيرة','Columns too short','עמודים קצרים')}
 const n=rows.filter(r=>r.member).length
 return {rows,info:{plate:n+' × '+name+' + '+line.length*n/(line.length-1)+' × PL'+th,bolts:2*rows.filter(r=>r.k===5).length+' × M'+d}}
}
// 11. Fly braces: flats from the purlin down to the rafter bottom flange on both sides of the rafter.
export function flyBraces(p,r,top,profiles,o={}){
 const s=section(r,profiles)
 if(!s)return {skip:t('يلزم مقطع من الكتالوج','Catalogue section required','נדרש חתך מהקטלוג')}
 const a=(r.pitch||0)*Math.PI/180,cx=r[1],cy=r[2]+r[5]/2,x=p[1]
 const bottom=cy+(x-cx)*Math.tan(a)-s.h/2000/Math.cos(a)+(s.tf+5)/1000,py=p[2]+p[5]/2
 const reach=(o.reach??Math.max(500,(py-bottom)*1000))/1000,w=(o.w??60)/1000,th=(o.t??6)/1000
 if(py-bottom<.15)return {skip:t('الكمرة ضحلة','Rafter too shallow','קורה רדודה')}
 return {rows:[-1,1].map(side=>bar([x,py,r[3]+side*reach],[x,bottom,r[3]+side*(s.b/2000)],th,w,{grade:'S235',finish:'Fly brace'})),info:{plate:'2 × FL'+Math.round(w*1000)+'×'+Math.round(th*1000),bolts:'4 × M12'}}
}
// 12. Truss node gussets: one plate in the truss plane at every node where web members meet a chord.
export function findTrusses(rows){
 const web=rows.filter(p=>p[0]===1&&!p.angle&&Math.abs(p.pitch||0)>45),byZ=new Map()
 for(const p of web){const k=p[3].toFixed(3);if(!byZ.has(k))byZ.set(k,[]);byZ.get(k).push(p)}
 return [...byZ.values()].filter(l=>l.length>=2)
}
export function nodeGussets(web,profiles,o={}){
 const th=o.t??10,size=o.size??260,nodes=new Map(),out=[]
 for(const p of web)for(const s of [1,-1]){const e=endPoint(p,s),k=e[0].toFixed(2)+','+e[1].toFixed(2);if(!nodes.has(k))nodes.set(k,e)}
 for(const e of nodes.values()){out.push(plate(e[0],e[1],e[2],size,size,th,0));out.push(weld(e[0],e[1],e[2]+th/2000,2*size,6,0))}
 return {rows:out,info:{plate:nodes.size+' × PL'+th+'×'+size+'×'+size,bolts:'—'}}
}
extraKinds.push(
 {code:'WB',name:t('تربيط السقف بالقضبان (طرفي المبنى)','Roof wind bracing (end bays)','חיזוק רוח בגג (מפתחי קצה)'),fields:[['d','Ø',20]],
  items:rows=>findRoofBays(rows),label:it=>'P'+it[0].l.mark+' / P'+it[1].l.mark+' · Z '+it[0].z.toFixed(2)+'…'+it[1].z.toFixed(2),tag:it=>'WB:'+it[0].l.mark+':'+it[1].l.mark,
  make:(it,pr,o)=>roofBracing(it[0],it[1],pr,o),empty:t('لا توجد إطارات بعوارض قمة','No frames with ridge rafters','אין מסגרות עם קורות רכס')},
 {code:'VB',name:t('تربيط الجدران بالقضبان','Wall bracing rods','חיזוק קירות במוטות'),fields:[['d','Ø',20]],
  items:rows=>findWallBays(rows),label:it=>'P'+it[0].mark+' / P'+it[1].mark+' · X '+it[0][1].toFixed(2),tag:it=>'VB:'+it[0].mark+':'+it[1].mark,
  make:(it,pr,o)=>wallBracing(it[0],it[1],pr,o),empty:t('يلزم 3 أعمدة على الأقل في خط الجدار','At least 3 columns on a wall line','נדרשים לפחות 3 עמודים בקו קיר')},
 {code:'GR',name:t('مدادات الجدران مع زوايا التثبيت (Girts)','Side girts with cleats','מרישי קיר עם מחזיקים'),fields:[['spacing',t('التباعد','Spacing','מרווח'),1500],['first',t('أول مداد فوق القاعدة','First girt above base','מריש ראשון מעל הבסיס'),1200],['d','Ø',12]],
  items:rows=>findGirtLines(rows),label:it=>'X '+it[0][0][1].toFixed(2)+' · '+it[0].length+' × P',tag:it=>'GR:'+it[0][0].mark+':'+it[0][it[0].length-1].mark,
  make:(it,pr,o)=>girts(it[0],it[1],pr,o)},
 {code:'FB',name:t('دعامات المدادات للجناح السفلي (Fly braces)','Fly braces','חיזוקי אוגן תחתון (Fly braces)'),fields:[['w',t('عرض الشريحة','Flat width','רוחב פס'),60],['t',t('السمك','Thickness','עובי'),6]],
  items:rows=>findPurlinSeats(rows),label:it=>'P'+it[0].mark+' / P'+it[1].mark,tag:it=>'FB:'+it[1].mark+':'+it[0].mark,
  make:(it,pr,o)=>flyBraces(it[0],it[1],it[2],pr,o),empty:t('لا توجد مدادات على عوارض','No purlins seated on rafters','אין מרישים על קורות')},
 {code:'TN',name:t('صفائح عقد الجملون (Gussets)','Truss node gussets','פלטות צומת למסבך'),fields:[['t',t('السمك','Thickness','עובי'),10],['size',t('المقاس','Size','מידה'),260]],
  items:rows=>findTrusses(rows).map(l=>[l]),label:it=>'Z '+it[0][0][3].toFixed(2)+' · '+it[0].length+' × P',tag:it=>'TN:'+it[0][0].mark+':'+it[0][it[0].length-1].mark,
  make:(it,pr,o)=>nodeGussets(it[0],pr,o),empty:t('لا توجد جملونات','No trusses','אין מסבכים')}
)
