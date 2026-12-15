export const eligible=p=>p?.[0]===3&&(!p.role||p.role==='wall')&&!p.cage&&!p.windowCut
export function matPlan(p){
 const r=p?.matRule
 if(!eligible(p)||!Array.isArray(r)||![4,5].includes(r.length)||!r.every(Number.isFinite))return null
 const [c,d,s,l]=r,wall=p.role==='wall',x=p[4]*1000,y=p[wall?5:6]*1000,t=p[wall?6:5]*1000
 const edge=c+d/2
 if(!(c>0&&d>0&&s>d&&[1,2].includes(l)&&t>=2*c+2*l*d&&Math.min(x,y)>2*edge+d))return null
 const sets=[x,y].map((length,i)=>{
 const spacing=i?(r[4]??s):s
 if(spacing<=d)return {n:Infinity}
 const span=(i?x:y)-2*edge,n=Math.ceil(span/spacing)+1
 return {n,pitch:span/(n-1),length:length-2*c,axis:i?(wall?'Y':'Z'):'X'}
 })
 const count=l*(sets[0].n+sets[1].n)
 if(count>1000||sets.some(a=>a.pitch<=d))return null
 return {wall,x,y,t,d,c,l,sets,count,meters:sets.reduce((a,b)=>a+b.n*b.length*l/1000,0)}
}
export function matBudget(rows){
 let total=0
 return rows.every(p=>!p?.matRule||(total+=matPlan(p)?.count??Infinity)<=50000)
}
export function renderMat(T,m,p){
 const {wall,x,y,t,d,c,l,sets}=matPlan(p),v=[]
 for(let layer=0;layer<l;layer++)sets.forEach(({n,pitch,length},i)=>{
 const z=(layer?-1:1)*(.5-(c+d*(.5+i))/t)
 for(let j=0;j<n;j++)for(const sign of [-1,1]){
 const a=sign*length/2,b=(j-(n-1)/2)*pitch,u=(i?b:a)/x,w=(i?a:b)/y
 v.push(u,wall?w:z,wall?z:w)
 }
 })
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(v,3))
 m.add(new T.LineSegments(g,new T.LineBasicMaterial({color:0xd44725,depthTest:false,transparent:true,opacity:.78,depthWrite:false})))
}

// Axes in local millimetres. Only a geometric layout, no anchorage design.
export function meshSheet(p){
 const a=matPlan(p)
 if(!a)return null
 const {x,y,c,d,l,sets}=a,s=Math.min(620/x,360/y),w=x*s,h=y*s
 const lines=sets.map(({n,pitch,length},i)=>{
 const paths=Array.from({length:n},(_,j)=>{
 const offset=(c+d/2+j*pitch)*s
 return i?'M'+offset+' '+c*s+'v'+length*s:'M'+c*s+' '+offset+'h'+length*s
 })
 return '<path stroke="'+(i?'#bd421d':'#087380')+'" d="'+paths.join(' ')+'"/>'
 }).join('')
 const num=n=>+n.toFixed(3)
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 610" font-family="Arial" fill="#163753">
 <rect width="800" height="610" fill="white"/><text x="30" y="33" font-size="21">P${Number(p.mark)} · ${l} × MESH · Ø${d} · c=${c} mm</text>
 <g transform="translate(100 95)"><rect width="${w}" height="${h}" fill="#f0f6fa" stroke="#163753"/>${lines}
 <path stroke="#163753" fill="none" d="M0 -8v-20m0 10h${w}m0 -10v20M-8 0h-20m10 0v${h}m-10 0h20"/>
 <text x="${w/2}" y="-26" text-anchor="middle">${num(x)}</text><text transform="translate(-28 ${h/2}) rotate(-90)" text-anchor="middle">${num(y)}</text></g>
 ${sets.map((b,i)=>`<text x="30" y="${495+i*30}">P${Number(p.mark)}-${b.axis} · ${b.n} / layer · @ ${num(b.pitch)} mm · L ${num(b.length)} mm</text>`).join('')}
 <text x="30" y="575">DRAFT · One layer shown · Straight bars only · No laps or anchorage</text></svg>`
}
