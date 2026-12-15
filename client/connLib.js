// Connection library built from the existing detail primitives:
// 4 plate, 5 bolt group, 6 weld. Every generated row is an ordinary detail,
// so schedules, numbering, clash checks, IFC and NC review work unchanged.
// Only straight members without rotation or slope are handled. Others are skipped with a reason.
const t=(ar,en,he)=>({ar,en,he})[globalThis.document?.documentElement.lang]||en
const r6=v=>+v.toFixed(6)
const eps=.0015

// Detail array: x,y,z (m, centre), w,h,t, cols,rows, u,v, Ø, bolt length, weld length, weld leg, axis
function detail(x,y,z,w,h,th,c,r,u,v,d,l,b,f,axis){return [r6(x),r6(y),r6(z),w,h,th,c,r,u,v,d,l,b,f,axis]}

export function section(p,profiles){
 const q=p[7]&&profiles[p[7]]
 if(!q)return null
 const [h,b,tw,tf]=q
 return {h,b,tw,tf,name:p[7]}
}

// Fin plate (shear tab) at one end of a beam. Plate in the web plane, welded to the support face.
export function shearTab(p,profiles,sign,o={}){
 const s=section(p,profiles)
 if(p[0]!==1&&p[0]!==2)return {skip:t('ليست كمرة','Not a beam','לא קורה')}
 if(p.angle||p.pitch)return {skip:t('كمرة مائلة أو مدوّرة','Rotated or sloped beam','קורה מסובבת או משופעת')}
 if(!s||/^(CHS|RHS|L\s?\d)/.test(s.name))return {skip:t('يلزم مقطع I أو U','I or U section required','נדרש חתך I או U')}
 const d=o.d??20,th=o.t??10,gap=o.gap??15,pitch=o.pitch??70,edge=o.edge??40,f=o.weld??6
 const clear=s.h-2*s.tf-2*Math.max(15,s.tf)
 const rows=Math.max(2,Math.min(6,Math.floor((clear-2*edge)/pitch)+1))
 const hp=(rows-1)*pitch+2*edge
 if(hp>clear+1e-6)return {skip:t('الجسم قصير جدًا','Web too shallow','הגוף נמוך מדי')}
 const wp=o.length??110,boltLine=o.boltLine??60
 const L=p[0]===1?p[4]:p[6],yc=p[2]+p[5]/2
 const grip=s.tw+th,bl=Math.ceil((grip+1.6*d)/5)*5
 // Local frame: a = along beam, n = normal to web.
 const along=p[0]===1?[1,0,0]:[0,0,1],normal=p[0]===1?[0,0,1]:[1,0,0],axis=p[0]===1?0:1
 const end=[p[1]+along[0]*sign*L/2,0,p[3]+along[2]*sign*L/2]
 const at=(a,n)=>[end[0]+along[0]*a+normal[0]*n,end[2]+along[2]*a+normal[2]*n]
 // The original beam end is the support face. The beam itself is cut back by the gap.
 const face=0
 const [px,pz]=at(face-sign*wp/2000,(s.tw+th)/2000)
 const [bx,bz]=at(face-sign*boltLine/1000,th/2000)
 const out=[]
 // Plate: w along the beam, h vertical.
 out.push({k:4,a:detail(px,yc,pz,wp,hp,th,1,1,1,1,1,1,1,1,axis)})
 out.push({k:5,a:detail(bx,yc,bz,1,1,1,1,rows,60,pitch,d,bl,1,1,axis)})
 for(const side of [-1,1]){
  const [wx,wz]=at(face-sign*f/2000,(s.tw+th)/2000+side*(th+f)/2000)
  out.push({k:6,a:detail(wx,yc,wz,1,1,1,1,1,1,1,1,1,hp,f,axis)})
 }
 return {rows:out,cut:{mark:p.mark,sign,gap:gap/1000},info:{plate:wp+'×'+hp+'×'+th,bolts:rows+' × M'+d,weld:'a'+f+' × '+hp}}
}

// Extended end plate for moment connections: the plate projects above and below the beam,
// with one bolt row outside and one inside each flange. The beam is cut back by the plate thickness.
export function momentPlate(p,profiles,sign,o={}){
 const s=section(p,profiles)
 if(p[0]!==1&&p[0]!==2)return {skip:t('ليست كمرة','Not a beam','לא קורה')}
 if(p.angle||p.pitch)return {skip:t('كمرة مائلة أو مدوّرة','Rotated or sloped beam','קורה מסובבת או משופעת')}
 if(!s||/^(CHS|RHS|UPN)/.test(s.name))return {skip:t('يلزم مقطع I','I section required','נדרש חתך I')}
 const d=o.d??Math.min(30,Math.max(20,Math.round(s.h/20/2)*2)),th=o.t??Math.max(20,Math.ceil(d*1.1/5)*5),e=o.edge??Math.round(2.5*d),ext=o.ext??Math.round(e*2)
 const gauge=Math.min(s.b-2*Math.max(25,1.5*d),Math.max(100,s.b-60)),f=o.weld??Math.max(6,Math.ceil(s.tf*.7))
 if(gauge<2.5*d)return {skip:t('الجناح ضيق','Flange too narrow','אוגן צר')}
 const L=p[0]===1?p[4]:p[6],yc=p[2]+p[5]/2,axis=p[0]===1?1:0
 const along=p[0]===1?[1,0,0]:[0,0,1],face=[p[1]+along[0]*sign*L/2,p[3]+along[2]*sign*L/2]
 const at=a=>[face[0]+along[0]*a,face[1]+along[2]*a]
 const H=s.h+2*ext,W=s.b+20,grip=th+25,bl=Math.ceil((grip+1.6*d)/5)*5
 const [px,pz]=at(-sign*th/2000)
 const out=[{k:4,a:detail(px,yc,pz,W,H,th,1,1,1,1,1,1,1,1,axis)}]
 // Two rows straddling each flange, 2.5 Ø from the flange faces.
 const v=s.tf+2*e*.8
 for(const side of [-1,1]){
  const [bx,bz]=at(sign*(bl/2-th)/1000)
  out.push({k:5,a:detail(bx,yc+side*(s.h/2-s.tf/2)/1000,bz,1,1,1,2,2,gauge,v,d,bl,1,1,axis)})
 }
 // Web fillet welds on both sides.
 for(const side of [-1,1]){
  const [wx,wz]=at(-sign*(th+f/2)/1000)
  const off=side*(s.tw/2+f/2)/1000
  out.push({k:6,a:detail(wx+(axis===0?off:0),yc,wz+(axis===1?off:0),1,1,1,1,1,1,1,1,1,Math.round(s.h-2*s.tf),f,axis===1?0:1)})
 }
 return {rows:out,cut:{mark:p.mark,sign,gap:th/1000},info:{plate:W+'×'+H+'×'+th,bolts:'8 × M'+d}}
}
// Double clip angles (web cleats): two angles bolted to the beam web and to the support face.
// The angles are ordinary members with an angle section, turned so that one leg lies on the web
// and the other on the support. The beam is cut back by the gap.
export function clipAngles(p,profiles,sign,o={}){
 const s=section(p,profiles)
 if(p[0]!==1&&p[0]!==2)return {skip:t('ليست كمرة','Not a beam','לא קורה')}
 if(p.angle||p.pitch)return {skip:t('كمرة مائلة أو مدوّرة','Rotated or sloped beam','קורה מסובבת או משופעת')}
 if(!s||/^(CHS|RHS|L\s?\d)/.test(s.name))return {skip:t('يلزم مقطع I أو U','I or U section required','נדרש חתך I או U')}
 const name=o.section&&profiles[o.section]?o.section:'L 90x90x10',[A,B,ta]=profiles[name]
 if(!name.startsWith('L')||A!==B)return {skip:t('يلزم زاوية متساوية الساقين','Equal angle required','נדרשת זווית שווה')}
 const d=o.d??20,pitch=o.pitch??70,edge=o.edge??35,gap=o.gap??10,gauge=o.gauge??Math.round(B*.55)
 const clear=s.h-2*s.tf-2*Math.max(15,s.tf)
 const rows=Math.max(2,Math.min(6,Math.floor((clear-2*edge)/pitch)+1)),Lc=(rows-1)*pitch+2*edge
 if(Lc>clear+1e-6)return {skip:t('الجسم قصير جدًا','Web too shallow','הגוף נמוך מדי')}
 const L=p[0]===1?p[4]:p[6],yc=p[2]+p[5]/2,along=p[0]===1?0:2,across=p[0]===1?2:0
 const face=(p[0]===1?p[1]:p[3])+sign*L/2,c=p[0]===1?p[3]:p[1],b=B/1000,tw=s.tw/1000
 // Corner quadrant → rotation about Y (see the angle section: legs along +x and +z from the corner).
 const turn=p[0]===1?(sign>0?[270,180]:[0,90]):(sign>0?[90,180]:[0,270])
 const out=[]
 ;[1,-1].forEach((side,i)=>{
  const pos=[0,yc-Lc/2000,0]
  pos[along]=face-sign*b/2;pos[across]=c+side*(tw/2+b/2)
  out.push({member:[0,+pos[0].toFixed(6),+pos[1].toFixed(6),+pos[2].toFixed(6),b,Lc/1000,b,name],angle:turn[i]})
 })
 // Web bolts: through both angles and the web.
 const wb=[0,yc,0];wb[along]=face-sign*gauge/1000;wb[across]=c
 const gw=s.tw+2*ta,lw=Math.ceil((gw+1.6*d)/5)*5
 out.push({k:5,a:detail(wb[0],wb[1],wb[2],1,1,1,1,rows,60,pitch,d,lw,1,1,p[0]===1?0:1)})
 // Support bolts: one line in each outstanding leg, through the leg and the support flange.
 const sb=[0,yc,0],grip=ta+20,ls=Math.ceil((grip+1.6*d)/5)*5;sb[along]=face+sign*(grip/2-ta)/1000;sb[across]=c
 out.push({k:5,a:detail(sb[0],sb[1],sb[2],1,1,1,2,rows,Math.round(s.tw+2*gauge),pitch,d,ls,1,1,p[0]===1?1:0)})
 return {rows:out,cut:{mark:p.mark,sign,gap:gap/1000},info:{plate:'2 × '+name+' × '+Lc,bolts:(rows*3)+' × M'+d}}
}
// Bolted splice between two collinear beams of the same section: flange cover plates and web plates.
export function findBeamSplices(rows){
 const out=[]
 for(const a of rows){
  if((a[0]!==1&&a[0]!==2)||a.angle||a.pitch||!a[7])continue
  const ax=a[0]===1?1:3,len=a[0]===1?4:6,o=a[0]===1?3:1
  for(const b of rows){
   if(b===a||b[0]!==a[0]||b[7]!==a[7]||b.angle||b.pitch)continue
   if(Math.abs(a[o]-b[o])<eps&&Math.abs(a[2]-b[2])<eps&&Math.abs(a[ax]+a[len]/2-(b[ax]-b[len]/2))<.025)out.push([a,b])
  }
 }
 return out
}
export function beamSplice(a,b,profiles,o={}){
 const s=section(a,profiles)
 if(!s||/^(CHS|RHS|UPN|L\s?\d)/.test(s.name))return {skip:t('يلزم مقطع I','I section required','נדרש חתך I')}
 const d=o.d??20,pitch=o.pitch??70,edge=o.edge??40,tf=o.t??Math.max(10,Math.ceil(s.tf/2)*2),tw=o.tw??Math.max(8,Math.ceil(s.tw/2)*2)
 const gauge=Math.min(s.b-2*Math.max(30,1.5*d),140)
 if(gauge<2.5*d)return {skip:t('الجناح ضيق','Flange too narrow','אוגן צר')}
 const X=a[0]===1,ax=X?1:3,len=X?4:6,joint=a[ax]+a[len]/2,yc=a[2]+a[5]/2,c=X?a[3]:a[1]
 const Lf=2*(edge+pitch+edge)+10,out=[]
 const at=(along,y,across)=>X?[joint+along,y,c+across]:[c+across,y,joint+along]
 const bl=Math.ceil((s.tf+tf+1.6*d)/5)*5
 for(const side of [-1,1]){
  // Flange plates (horizontal, outside the flanges) and their bolts on both sides of the joint.
  const yp=yc+side*(s.h/2+tf/2)/1000,yb=yc+side*(s.h/2-s.tf+(s.tf+tf)/2)/1000
  const [x,,z]=at(0,0,0)
  out.push({k:4,a:detail(x,yp,z,X?Lf:s.b,X?s.b:Lf,tf,1,1,1,1,1,1,1,1,2)})
  for(const v of [-1,1]){const [bx,,bz]=at(v*(5+edge+pitch/2)/1000,0,0);out.push({k:5,a:detail(bx,yb,bz,1,1,1,X?2:2,2,X?pitch:gauge,X?gauge:pitch,d,bl,1,1,2)})}
 }
 // Web plates on both sides, bolted through the web.
 const hw=Math.floor((s.h-2*s.tf-2*Math.max(15,s.tf))/10)*10,rows=Math.max(2,Math.floor((hw-2*edge)/pitch)+1),Lw=2*(edge+edge)+10
 for(const side of [-1,1]){const [x,,z]=at(0,0,side*(s.tw/2+tw/2)/1000);out.push({k:4,a:detail(x,yc,z,Lw,hw,tw,1,1,1,1,1,1,1,1,X?0:1)})}
 const blw=Math.ceil((s.tw+2*tw+1.6*d)/5)*5
 for(const v of [-1,1]){const [x,,z]=at(v*(5+edge)/1000,0,0);out.push({k:5,a:detail(x,yc,z,1,1,1,1,rows,60,pitch,d,blw,1,1,X?0:1)})}
 return {rows:out,info:{plate:'2 × PL'+tf+'×'+s.b+'×'+Lf+' + 2 × PL'+tw+'×'+hw+'×'+Lw,bolts:(8+2*rows)+' × M'+d}}
}
// Stiffeners for a column base plate: four vertical plates welded to the outer faces of the flanges,
// on the web line, reaching the plate edge.
export function baseStiffeners(plate,col,profiles,o={}){
 const s=section(col,profiles)
 if(!s||/^(CHS|RHS|UPN|L\s?\d)/.test(s.name))return {skip:t('يلزم مقطع I','I section required','נדרש חתך I')}
 const [,,,W,H,tp]=plate[8],th=o.t??Math.max(10,Math.ceil(tp*.6/2)*2),hs=o.h??Math.max(150,Math.round(H/3/10)*10)
 const out=(H-s.h)/2
 if(out<40)return {skip:t('اللوح لا يبرز عن الأجناح','Plate does not project beyond the flanges','הפלטה אינה בולטת מעבר לאוגנים')}
 const rows=[]
 for(const side of [-1,1])rows.push({k:4,a:detail(col[1],col[2]+hs/2000,col[3]+side*(s.h/2+out/2)/1000,out,hs,th,1,1,1,1,1,1,1,1,1)})
 void W
 return {rows,info:{plate:'2 × PL'+th+'×'+Math.round(out)+'×'+hs,bolts:'—'}}
}
// Haunch under a beam end: a sloped bottom flange plate and a web made of four plates that step
// down towards the support (the stepped web has exactly the area of the triangular one).
export function haunch(p,profiles,sign,o={}){
 const s=section(p,profiles)
 if(p[0]!==1&&p[0]!==2)return {skip:t('ليست كمرة','Not a beam','לא קורה')}
 if(p.angle||p.pitch)return {skip:t('كمرة مائلة أو مدوّرة','Rotated or sloped beam','קורה מסובבת או משופעת')}
 if(!s||/^(CHS|RHS|UPN|L\s?\d)/.test(s.name))return {skip:t('يلزم مقطع I','I section required','נדרש חתך I')}
 const Hh=o.depth??Math.round(s.h*.8/10)*10,Lh=o.length??Math.round(Hh*1.8/10)*10
 const L=p[0]===1?p[4]:p[6]
 if(Lh/1000>L/3)return {skip:t('الكمرة قصيرة','Beam too short','קורה קצרה')}
 const X=p[0]===1,face=(X?p[1]:p[3])+sign*L/2,c=X?p[3]:p[1],yb=p[2]
 const pos=(along,y,across=0)=>X?[along,y,c+across]:[c+across,y,along]
 const out=[]
 for(let i=0;i<4;i++){
  const hi=Hh*(7-2*i)/8,mid=face-sign*(i+.5)*Lh/4000
  const [x,y,z]=pos(mid,yb-hi/2000)
  out.push({k:4,a:detail(x,y,z,Math.round(Lh/4),Math.round(hi),Math.round(s.tw),1,1,1,1,1,1,1,1,X?0:1)})
 }
 const slope=Math.hypot(Lh,Hh),deg=Math.atan2(Hh,Lh)*180/Math.PI
 const [fx,fy,fz]=pos(face-sign*Lh/2000,yb-Hh/2000-s.tf/2000)
 out.push({k:4,a:detail(fx,fy,fz,Math.round(slope),s.b,Math.round(s.tf),1,1,1,1,1,1,1,1,2),pitch:+(X?-sign*deg:sign*deg).toFixed(4),angle:X?0:90})
 return {rows:out,info:{plate:Lh+'×'+Hh+' · PL'+Math.round(s.tf)+'×'+s.b+'×'+Math.round(slope),bolts:'—'}}
}
// Column stiffeners (continuity plates) where a beam frames into a column flange:
// two horizontal plates at each beam flange level, one on each side of the column web.
export function findFlangeBeams(rows){
 const cols=rows.filter(p=>p[0]===0&&!p.angle&&!p.pitch&&p[7]&&!/^(CHS|RHS|UPN)/.test(p[7]))
 const out=[]
 for(const b of rows){
  if(b[0]!==2||b.angle||b.pitch||!b[7])continue
  for(const sign of [1,-1]){
   const ez=b[3]+sign*b[6]/2
   const c=cols.find(c=>Math.abs(c[1]-b[1])<eps&&Math.abs(Math.abs(ez-c[3])-c[6]/2)<.03&&b[2]>=c[2]-eps&&b[2]+b[5]<=c[2]+c[5]+eps)
   if(c)out.push([b,sign,c])
  }
 }
 return out
}
export function stiffeners(beam,col,profiles,o={}){
 const cs=section(col,profiles),bs=section(beam,profiles)
 if(!cs||!bs)return {skip:t('يلزم مقطعان من الكتالوج','Catalogue sections required','נדרשים חתכים מהקטלוג')}
 const clip=o.clip??15,th=o.t??Math.max(8,Math.ceil(bs.tf/2)*2)
 const w=Math.floor((cs.b-cs.tw)/2-clip),h=cs.h-2*cs.tf
 if(w<30)return {skip:t('العمود ضيق','Column too narrow','עמוד צר')}
 const out=[]
 for(const y of [beam[2]+bs.tf/2000,beam[2]+beam[5]-bs.tf/2000])for(const side of [-1,1])
  out.push({k:4,a:detail(col[1]+side*(cs.tw/2+clip+w/2)/1000,y,col[3],w,h,th,1,1,1,1,1,1,1,1,2)})
 return {rows:out,info:{plate:w+'×'+h+'×'+th,bolts:'4 × '+t('صفيحة','plate','פלטה')}}
}
// Gusset plate and bolts at each end of a sloped brace in a vertical plane.
export function gusset(p,profiles,sign,o={}){
 if((p[0]!==1&&p[0]!==2)||!p.pitch||p.angle)return {skip:t('ليست دعامة مائلة','Not a sloped brace','לא חיזוק משופע')}
 const s=section(p,profiles),d=o.d??20,th=o.t??12,n=o.bolts??3,pitch=o.pitch??70,size=o.size??320
 const L=p[0]===1?p[4]:p[6],a=(p.pitch||0)*Math.PI/180
 const dir=p[0]===1?[Math.cos(a),Math.sin(a),0]:[0,Math.sin(a),Math.cos(a)]
 const c=[p[1],p[2]+p[5]/2,p[3]],end=c.map((v,i)=>v+dir[i]*sign*L/2)
 const axis=p[0]===1?0:1,web=(s?.tw??10)/2000+th/2000
 const off=p[0]===1?[0,0,web]:[web,0,0]
 const pc=end.map((v,i)=>v+off[i]+dir[i]*sign*.06)
 const bc=end.map((v,i)=>v+off[i]-th/2000*(i===(p[0]===1?2:0)?1:0)-dir[i]*sign*((n-1)*pitch/2+45)/1000)
 const bl=Math.ceil(((s?.tw??10)+th+1.6*d)/5)*5
 const plate={k:4,a:detail(...pc,size,size,th,1,1,1,1,1,1,1,1,axis),pitch:p[0]===1?p.pitch:0}
 const bolts={k:5,a:detail(...bc,1,1,1,n,1,pitch,1,d,bl,1,1,axis),pitch:p.pitch}
 return {rows:[plate,bolts],info:{plate:size+'×'+size+'×'+th,bolts:n+' × M'+d}}
}
// Purlin cleats: where a purlin (member along Z) sits on a rafter or truss chord (member along X),
// a vertical cleat stands on the rafter and two bolts tie it to the purlin web.
export function findPurlinSeats(rows){
 const out=[]
 for(const p of rows){
  if(p[0]!==2||p.angle||p.pitch)continue
  const z0=p[3]-p[6]/2,z1=p[3]+p[6]/2
  for(const r of rows){
   if(r[0]!==1||r.angle||r[3]<z0||r[3]>z1)continue
   const a=(r.pitch||0)*Math.PI/180,cx=r[1],cy=r[2]+r[5]/2,half=r[4]/2*Math.cos(a)
   if(Math.abs(p[1]-cx)>half+.02)continue
   const top=cy+(p[1]-cx)*Math.tan(a)+r[5]/2/Math.cos(a)
   if(Math.abs(p[2]-top)<.2)out.push([p,r,top])
  }
 }
 return out
}
export function purlinCleat(p,r,top,profiles,o={}){
 const s=section(p,profiles),d=o.d??12,th=o.t??8,w=o.w??120,h=Math.max(80,Math.round((s?.h??p[5]*1000)*.8))
 const pw=(s?.tw??p[4]*1000)
 const x=p[1]+(pw/2+th/2)/1000,y=top+h/2000,z=r[3]
 const bl=Math.ceil((pw+th+1.6*d)/5)*5
 return {rows:[{k:4,a:detail(x,y,z,w,h,th,1,1,1,1,1,1,1,1,1)},{k:5,a:detail(p[1]+(th/2)/1000,p[2]+Math.min(h/2,(s?.h??p[5]*1000)/2)/1000,z,1,1,1,2,1,60,1,d,bl,1,1,1)}],info:{plate:w+'×'+h+'×'+th,bolts:'2 × M'+d}}
}
// Column cap plate where nothing continues above the column.
export function findColumnTops(rows){
 const cols=rows.filter(p=>p[0]===0&&!p.angle&&!p.pitch)
 return cols.filter(c=>!cols.some(o=>o!==c&&Math.abs(o[1]-c[1])<eps&&Math.abs(o[3]-c[3])<eps&&Math.abs(o[2]-(c[2]+c[5]))<eps))
}
export function capPlate(c,profiles,o={}){
 const th=o.t??15,m=o.margin??20
 return {rows:[{k:4,a:detail(c[1],c[2]+c[5]+th/2000,c[3],Math.round(c[4]*1000)+2*m,Math.round(c[6]*1000)+2*m,th,1,1,1,1,1,1,1,1,2)}],info:{plate:(Math.round(c[4]*1000)+2*m)+'×'+(Math.round(c[6]*1000)+2*m)+'×'+th,bolts:'—'}}
}
// Steel corbel (bracket) on a column flange face: a horizontal seat plate and a vertical stiffener under it.
export function corbel(c,profiles,sign,o={}){
 if(c[0]!==0||c.angle||c.pitch)return {skip:t('ليس عمودًا','Not a column','לא עמוד')}
 const y=o.level??(c[2]+c[5]*.7),out=o.out??250,th=o.t??20,ts=o.ts??15,hs=o.hs??250
 if(y<=c[2]+hs/1000||y>c[2]+c[5])return {skip:t('المنسوب خارج العمود','Level outside the column','מפלס מחוץ לעמוד')}
 const face=c[3]+sign*c[6]/2,b=Math.round(c[4]*1000)
 return {rows:[
  {k:4,a:detail(c[1],y-th/2000,face+sign*out/2000,b,out,th,1,1,1,1,1,1,1,1,2)},
  {k:4,a:detail(c[1],y-th/1000-hs/2000,face+sign*out/2000,out,hs,ts,1,1,1,1,1,1,1,1,1)}
 ],info:{plate:b+'×'+out+'×'+th+' + '+out+'×'+hs+'×'+ts,bolts:'—'}}
}
// Bolted flange cover-plate splice between two collinear columns.
export function findSplices(rows){
 const cols=rows.filter(p=>p[0]===0&&!p.angle&&!p.pitch&&p[7])
 const pairs=[]
 for(const a of cols)for(const b of cols){
  if(a===b||a[7]!==b[7])continue
  if(Math.abs(a[1]-b[1])<eps&&Math.abs(a[3]-b[3])<eps&&Math.abs(a[2]+a[5]-b[2])<eps)pairs.push([a,b])
 }
 return pairs
}
export function splice(a,b,profiles,o={}){
 const s=section(a,profiles)
 if(!s||/^(CHS|RHS|UPN)/.test(s.name))return {skip:t('يلزم مقطع I','I section required','נדרש חתך I')}
 const d=o.d??20,th=o.t??Math.max(10,Math.ceil(s.tf/2)*2),pitch=o.pitch??70,edge=o.edge??40,gap=o.gap??10
 const gauge=Math.min(s.b-2*Math.max(30,1.5*d),140)
 if(gauge<2.5*d)return {skip:t('الجناح ضيق','Flange too narrow','אוגן צר')}
 const half=edge+pitch+edge,hp=2*half+gap
 const grip=s.tf+th,bl=Math.ceil((grip+1.6*d)/5)*5
 const out=[]
 for(const side of [-1,1]){
  const zp=a[3]+side*(s.h/2+th/2)/1000,zb=a[3]+side*(s.h/2-s.tf+grip/2)/1000
  out.push({k:4,a:detail(a[1],b[2],zp,s.b,hp,th,1,1,1,1,1,1,1,1,0)})
  for(const v of [-1,1])out.push({k:5,a:detail(a[1],b[2]+v*(gap/2+edge+pitch/2)/1000,zb,1,1,1,2,2,gauge,pitch,d,bl,1,1,0)})
 }
 return {rows:out,info:{plate:s.b+'×'+hp+'×'+th,bolts:'8 × M'+d+' / '+t('جناح','flange','אוגן')}}
}

// Shorten beams at the supported ends so the fin plate weld has clearance.
export function cutBack(rows,cuts){
 const out=rows.map(p=>p)
 for(const {mark,sign,gap} of cuts){
  const i=out.findIndex(p=>p.mark===mark)
  if(i<0)continue
  const p=out[i],q=Object.assign(p.slice(),p),j=p[0]===1?4:6,c=p[0]===1?1:3,a=(p.pitch||0)*Math.PI/180
  // A sloped member is shortened along its own axis, so its centre moves in Y too.
  q[j]=r6(p[j]-gap);q[c]=r6(p[c]-sign*gap/2*Math.cos(a));if(a)q[2]=r6(p[2]-sign*gap/2*Math.sin(a));q.stage=0
  out[i]=q
 }
 return out
}
export function apply(rows,made,jointRow){
 const out=rows.slice()
 for(const {k,a,group} of made){
  const q=jointRow(k,a.slice())
  out.push(Object.assign(q,{group:group||0,holes:[],stage:0,angle:0,pitch:0}))
 }
 return out
}

import {extraKinds} from './connMore.js'
export function connLibUI({rows,profiles,body,el,btn,line,field,pick,note,table,csv,apply:commit,valid,jointRow,dim,name,group}){
 note(t('مكتبة وصلات تُبنى من صفائح وبراغي ولحامات عادية، فتظهر في الكميات والترقيم والتصادم و IFC. راجع المقاسات هندسيًا قبل التصنيع. ثقوب جسم الكمرة غير مرسومة في القطعة نفسها.',
  'Connections built from ordinary plates, bolts and welds, so they appear in quantities, numbering, clashes and IFC. Check sizes by engineering before fabrication. Web holes are not cut in the member itself.',
  'חיבורים מפלטות, ברגים וריתוכים רגילים, ולכן מופיעים בכמויות, מספור, התנגשויות ו-IFC. בדקו מידות הנדסית לפני ייצור. קדחי גוף הקורה אינם נחתכים ברכיב עצמו.'),'warn')
 const kinds=[t('صفيحة قص (Shear tab)','Shear tab (fin plate)','פלטת גזירה (Shear tab)'),t('وصلة تمديد أعمدة (Splice)','Column splice','חיבור המשכה לעמודים (Splice)'),t('لوح قاعدة','Base plate','פלטת בסיס'),t('مقويات العمود','Column stiffeners','מקשחי עמוד'),t('صفيحة تربيط (Gusset)','Brace gusset','פלטת חיזוק (Gusset)'),t('لوح طرفي للعزوم (ممتد)','Moment end plate (extended)','פלטת קצה למומנט (מורחבת)'),t('زوايا تثبيت المدادات','Purlin cleats','מחזיקי מרישים'),t('صفيحة رأس العمود','Column cap plate','פלטת ראש עמוד'),t('كابولي (كرسي) على العمود','Column corbel (bracket)','קונזולה על עמוד'),t('زوايا ربط مزدوجة (Clip angles)','Double clip angles','זוויות חיבור כפולות'),t('وصلة تمديد الكمرات','Beam splice','חיבור המשכה לקורות'),t('مقويات لوح القاعدة','Base plate stiffeners','מקשחי פלטת בסיס'),t('تقوية طرف الكمرة (Haunch)','Beam haunch','הגבהת קצה קורה (Haunch)'),...extraKinds.map(x=>x.name)]
 const bar=line(body),kind=pick(bar,kinds)
 const fields=el('div',body,'','fields')
 const list=el('select',body);list.multiple=true;list.size=8;list.style.width='100%'
 const result=el('p',body,'','result'),preview=el('div',body)
 let inputs={},items=[]
 function build(){
  fields.replaceChildren();list.replaceChildren();preview.replaceChildren();result.textContent=''
  const k=+kind.value
  const spec=k===0?[['d','Ø',20],['t',t('سمك الصفيحة','Plate thickness','עובי פלטה'),10],['length',t('طول الصفيحة','Plate length','אורך פלטה'),110],['pitch',t('تباعد البراغي','Bolt pitch','פסיעת ברגים'),70],['weld',t('مقاس اللحام','Weld size','מידת ריתוך'),6],['gap',t('الخلوص','Gap','מרווח'),15]]
   :k===1?[['d','Ø',20],['t',t('سمك الصفيحة (0 = تلقائي)','Plate thickness (0 = auto)','עובי (0 = אוטומטי)'),0],['pitch',t('تباعد البراغي','Bolt pitch','פסיעת ברגים'),70],['gap',t('الفاصل بين العمودين','Gap between columns','מרווח בין עמודים'),10]]
   :k===3?[['t',t('سمك الصفيحة (0 = تلقائي)','Plate thickness (0 = auto)','עובי (0 = אוטומטי)'),0],['clip',t('قص الزاوية','Corner clip','חיתוך פינה'),15]]
   :k===5?[['d',t('Ø (0 = تلقائي)','Ø (0 = auto)','Ø (0 = אוטומטי)'),0],['t',t('سمك الصفيحة (0 = تلقائي)','Plate thickness (0 = auto)','עובי (0 = אוטומטי)'),0],['ext',t('البروز (0 = تلقائي)','Projection (0 = auto)','בליטה (0 = אוטומטי)'),0]]
   :k===6?[['d','Ø',12],['t',t('سمك الصفيحة','Plate thickness','עובי פלטה'),8],['w',t('عرض الصفيحة','Plate width','רוחב פלטה'),120]]
   :k===7?[['t',t('السمك','Thickness','עובי'),15],['margin',t('البروز حول المقطع','Margin around section','שוליים סביב החתך'),20]]
   :k===8?[['out',t('البروز','Projection','בליטה'),250],['t',t('سمك القاعدة','Seat thickness','עובי מושב'),20],['hs',t('ارتفاع المقوّي','Stiffener height','גובה מקשח'),250],['ts',t('سمك المقوّي','Stiffener thickness','עובי מקשח'),15]]
   :k===9?[['d','Ø',20],['gap',t('الخلوص','Gap','מרווח'),10],['pitch',t('تباعد البراغي','Bolt pitch','פסיעת ברגים'),70]]
   :k===10?[['d','Ø',20],['pitch',t('تباعد البراغي','Bolt pitch','פסיעת ברגים'),70]]
   :k===11?[['t',t('السمك (0 = تلقائي)','Thickness (0 = auto)','עובי (0 = אוטומטי)'),0],['h',t('الارتفاع (0 = تلقائي)','Height (0 = auto)','גובה (0 = אוטומטי)'),0]]
   :k===12?[['depth',t('عمق التقوية (0 = تلقائي)','Haunch depth (0 = auto)','עומק (0 = אוטומטי)'),0],['length',t('طول التقوية (0 = تلقائي)','Haunch length (0 = auto)','אורך (0 = אוטומטי)'),0]]
   :k===4?[['d','Ø',20],['t',t('سمك الصفيحة','Plate thickness','עובי פלטה'),12],['size',t('مقاس الصفيحة','Plate size','מידת פלטה'),320],['bolts',t('عدد البراغي','Bolts','ברגים'),3],['pitch',t('تباعد البراغي','Bolt pitch','פסיעת ברגים'),70]]:[]
  const extra=extraKinds[k-13]
  inputs={}
  for(const [key,label,v] of extra?extra.fields:spec)inputs[key]=field(fields,label+' mm',v,0,extra?20000:1000)
  if(k===2){note(t('لوح القاعدة مع براغي التثبيت موجود في «وصلات جماعية» ← تخصيص الوصلة ← لوح قاعدة.','Base plates with anchor rods: Batch joints → Customize joint → Base plate.','פלטות בסיס: חיבורים מרובים ← התאמת החיבור ← פלטת בסיס.'));return}
  if(extra){
   items=extra.items(rows)
   for(const [i,it] of items.entries())list.add(new Option(extra.label(it,dim),i))
   for(const o of list.options)o.selected=true
   if(!items.length)result.textContent=extra.empty||'—'
   return
  }
  items=k===9||k===12?rows.filter(p=>(p[0]===1||p[0]===2)&&!p.pitch).flatMap(p=>[[p,1],[p,-1]]):k===10?findBeamSplices(rows):k===11?rows.filter(q=>q[0]===7&&q.end===-1&&q[8][14]===2).map(q=>[q,rows.find(c=>c.mark===q.host)]).filter(x=>x[1]):k===6?findPurlinSeats(rows):k===7?findColumnTops(rows).map(c=>[c]):k===8?rows.filter(p=>p[0]===0&&!p.angle&&!p.pitch).flatMap(p=>[[p,1],[p,-1]]):k===0||k===5?rows.filter(p=>(p[0]===1||p[0]===2)&&!p.pitch).flatMap(p=>[[p,1],[p,-1]]):k===1?findSplices(rows):k===3?findFlangeBeams(rows):rows.filter(p=>p[0]===1&&p.pitch&&!p.angle).flatMap(p=>[[p,1],[p,-1]])
  for(const [i,it] of items.entries()){
   const label=k===9||k===12?'P'+it[0].mark+' · '+(it[0][7]||dim(it[0]))+' · '+(it[1]>0?'+':'−'):k===10?'P'+it[0].mark+' / P'+it[1].mark+' · '+it[0][7]:k===11?'P'+it[1].mark+' · '+t('لوح','plate','פלטה')+' P'+it[0].mark:k===6?'P'+it[0].mark+' / P'+it[1].mark+' · Z '+it[1][3].toFixed(2):k===7?'P'+it[0].mark+' · '+(it[0][7]||dim(it[0])):k===8?'P'+it[0].mark+' · '+(it[1]>0?'+Z':'−Z'):k===0||k===4||k===5?'P'+it[0].mark+' · '+(it[0][7]||dim(it[0]))+' · '+(it[1]>0?'+':'−'):k===3?'P'+it[2].mark+' ← P'+it[0].mark+' · '+it[0][7]+' · '+(it[1]>0?'+':'−'):'P'+it[0].mark+' / P'+it[1].mark+' · '+it[0][7]+' · Y '+it[1][2].toFixed(3)
   list.add(new Option(label,i))
  }
  for(const o of list.options)o.selected=true
  if(!items.length)result.textContent=k===1?t('لا توجد أعمدة متتالية بنفس المقطع','No stacked columns with the same section','אין עמודים רצופים באותו חתך'):k===3?t('لا توجد كمرات تتصل بجناح عمود','No beams framing into a column flange','אין קורות המתחברות לאוגן עמוד'):k===4?t('لا توجد دعامات مائلة','No sloped braces','אין חיזוקים משופעים'):'—'
 }
 kind.onchange=build;build()
 const actions=line(body)
 let made=[],cuts=[]
 btn(actions,t('معاينة','Preview','תצוגה מקדימה'),()=>{
  const k=+kind.value,o={}
  for(const [key,e] of Object.entries(inputs)){if(!e.checkValidity())return e.reportValidity();if(e.valueAsNumber>0)o[key]=e.valueAsNumber}
  made=[];cuts=[];const report=[],used=new Set(rows.filter(p=>p.connLib).map(p=>p.connLib))
  for(const opt of list.selectedOptions){
   const it=items[+opt.value],extra=extraKinds[k-13]
   if(extra){
    const tag=extra.tag(it),busy=extra.code==='EM'&&[...used].some(u=>/^(ST|ME|CA|EM):/.test(u)&&u.split(':')[1]==String(it[0].mark)&&u.split(':')[2]==String(it[1])),res=used.has(tag)||busy?{skip:t('موجودة مسبقًا','Already present','קיים כבר')}:extra.make(it,profiles,o)
    report.push([opt.text,res.skip?'—':res.info.plate,res.skip?'—':res.info.bolts,res.skip||'✓'])
    if(!res.skip){for(const m of res.rows)made.push(Object.assign(m,{tag}));if(res.cut)cuts.push(res.cut);if(res.cuts)cuts.push(...res.cuts)}
    continue
   }
   const endTaken=(k===0||k===5||k===9)&&[...used].some(u=>/^(ST|ME|CA|EM):/.test(u)&&u.split(':')[1]==String(it[0].mark)&&u.split(':')[2]==String(it[1]))
   const tag=k===0?'ST:'+it[0].mark+':'+it[1]:k===1?'SP:'+it[0].mark+':'+it[1].mark:k===3?'CS:'+it[0].mark+':'+it[1]:k===5?'ME:'+it[0].mark+':'+it[1]:k===6?'PC:'+it[0].mark+':'+it[1].mark:k===9?'CA:'+it[0].mark+':'+it[1]:k===12?'HA:'+it[0].mark+':'+it[1]:k===10?'BS:'+it[0].mark+':'+it[1].mark:k===11?'BX:'+it[1].mark+':1':k===7?'CP:'+it[0].mark+':1':k===8?'BR:'+it[0].mark+':'+it[1]:'GU:'+it[0].mark+':'+it[1]
   const res=used.has(tag)||endTaken?{skip:t('موجودة مسبقًا','Already present','קיים כבר')}:k===0?shearTab(it[0],profiles,it[1],o):k===1?splice(it[0],it[1],profiles,o):k===3?stiffeners(it[0],it[2],profiles,o):k===5?momentPlate(it[0],profiles,it[1],o):k===9?clipAngles(it[0],profiles,it[1],o):k===12?haunch(it[0],profiles,it[1],o):k===10?beamSplice(it[0],it[1],profiles,o):k===11?baseStiffeners(it[0],it[1],profiles,o):k===6?purlinCleat(it[0],it[1],it[2],profiles,o):k===7?capPlate(it[0],profiles,o):k===8?corbel(it[0],profiles,it[1],o):gusset(it[0],profiles,it[1],o)
   report.push([opt.text,res.skip?'—':res.info.plate,res.skip?'—':res.info.bolts,res.skip||'✓'])
   if(!res.skip){for(const m of res.rows)made.push(Object.assign(m,{tag}));if(res.cut)cuts.push(res.cut)}
  }
  preview.replaceChildren(table([t('العنصر','Member','רכיב'),t('الصفيحة','Plate','פלטה'),t('البراغي','Bolts','ברגים'),t('الحالة','Status','מצב')],report))
  result.textContent=t('تفاصيل جديدة','New details','פרטים חדשים')+' · '+made.length+'  |  '+t('وصلات','Connections','חיבורים')+' · '+report.filter(r=>r[3]==='✓').length+' / '+report.length
 })
 btn(actions,t('إضافة إلى النموذج','Add to model','הוספה למודל'),()=>{
  if(!made.length)return
  const out=cutBack(rows,cuts)
  for(const m of made)out.push(m.member?Object.assign(m.member.slice(),{holes:[],stage:0,angle:m.angle||0,pitch:m.pitch||0,group:0,connLib:m.tag},m.grade?{grade:m.grade}:{},m.finish?{finish:m.finish}:{}):Object.assign(jointRow(m.k,m.a.slice()),{holes:m.holes||[],stage:0,angle:m.angle||0,pitch:m.pitch||0,group:0,connLib:m.tag}))
  if(!valid(out)){result.textContent=t('تجاوز الحدود أو أبعاد غير صالحة','Limits exceeded or invalid sizes','חריגה ממגבלות או מידות לא תקינות');return}
  commit(out)
 },true)
 btn(actions,'CSV',()=>csv([[t('العنصر','Member','רכיב'),'k','x','y','z','w','h','t','c','r','u','v','Ø','L'],...made.map(m=>[m.tag,m.k,...m.a.slice(0,12)])]))
}
