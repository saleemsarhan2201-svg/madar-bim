import {plateBending} from './plateBending.js'
import {membrane} from './membranes.js'
import {Vector3,Euler} from './three.module.js'
const vec=n=>new Float64Array(n)
const matrix=n=>Array.from({length:n},()=>vec(n))
const mul=(K,u)=>K.map(row=>row.reduce((s,a,i)=>s+a*u[i],0))
export function section(p,profiles){
 const k=p[0],B=p[k===1?6:4],H=p[k===0?6:5]
 if(!p[7]){
  const a=Math.max(B,H),b=Math.min(B,H)
  return [B*H,H*B**3/12,B*H**3/12,a*b**3*(1/3-.21*b/a*(1-b**4/(12*a**4)))]
 }
 const [h,b,s,f]=profiles[p[7]].map(v=>v/1000)
 if(p[7].startsWith('CHS')){
  const i=Math.PI*(h**4-(h-2*s)**4)/64
  return [Math.PI*(h*h-(h-2*s)**2)/4,i,i,2*i]
 }
 if(/^(UPN|L\s?\d)/.test(p[7]))throw Error(p[7].startsWith('UPN')?'UPN':'L')
 const tube=p[7].startsWith('RHS'),web=h-2*f
 const A=2*b*f+web*s*(tube?2:1)
 const Iy=(2*f*b**3+web*(tube?b**3-(b-2*s)**3:s**3))/12
 const Iz=(b*h**3-web**3*(tube?b-2*s:b-s))/12
 const J=tube?4*((b-s)*(h-f))**2/(2*(b-s)/f+2*(h-f)/s):(2*b*f**3+web*s**3)/3
 return [A,Iy,Iz,J]
}
export function mesh(rows,profiles,tol,paths=null){
 const nodes=[],bars=[],moves=[]
 const parts=rows.filter(p=>p[0]<3).sort((a,b)=>a[0]-b[0])
 if(!parts.length||parts.length>10000)throw Error('1–10000')
 const index=new Map(),radius=tol+1e-7
 if(!Number.isFinite(radius)||radius<=0)throw Error('Tolerance')
 function node(v,p){
  const x=Math.floor(v.x/radius),y=Math.floor(v.y/radius),z=Math.floor(v.z/radius)
  let i=Infinity
  // Preserve the first-match tie break used by previously saved analyses.
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(let c=-1;c<=1;c++){
   const ids=index.get([x+a,y+b,z+c].join())
   if(ids)for(const id of ids)if(id<i&&nodes[id].distanceTo(v)<=radius)i=id
  }
  if(i===Infinity){
   const key=[x,y,z].join()
   if(!index.has(key))index.set(key,[])
   index.get(key).push(nodes.length)
   return nodes.push(v)-1
  }
  const d=nodes[i].distanceTo(v)
  if(d>1e-7)moves.push(['P'+p.mark,i+1,d*1000])
  return i
 }
 for(const p of parts){
  const k=p[0],mid=new Vector3(p[1],p[2]+p[5]/2,p[3])
  const r=new Euler(0,(p.angle||0)*Math.PI/180,(p.pitch||0)*Math.PI/180,'YXZ')
  const a=new Vector3().setComponent([1,0,2][k],p[[5,4,6][k]]/2).applyEuler(r)
  const path=paths?.get(p)
  const i=node(path?path.start:mid.clone().sub(a),p),j=node(path?path.end:mid.clone().add(a),p)
  const x=nodes[j].clone().sub(nodes[i]),L=x.length()
  if(L<1e-5)throw Error('L · P'+p.mark)
  x.normalize()
  const z=x.clone().cross(new Vector3(0,k?1:0,k?0:1).applyEuler(r))
  if(z.length()<1e-5)throw Error('Axes')
  z.normalize()
  bars.push({i,j,L,p,axes:[x,z.clone().cross(x),z],props:section(p,profiles)})
 }
 if(nodes.length>4000)throw Error('4000 nodes')
 const base=Math.min(...nodes.map(v=>v.y))
 const floors=new Map(),fixed=[]
 nodes.forEach((v,i)=>{
  const h=Math.round((v.y-base)*1e6)/1e6
  if(!h){fixed.push(i);return}
  if(!floors.has(h))floors.set(h,[])
  floors.get(h).push(i)
 })
 if(!floors.size)throw Error('H = 0')
 const linked=new Set(fixed)
 const neighbors=nodes.map(()=>[])
 for(const {i,j} of bars){neighbors[i].push(j);neighbors[j].push(i)}
 for(const id of linked)for(const other of neighbors[id])linked.add(other)
 return {nodes,bars,fixed,moves,floors:[...floors].sort((a,b)=>a[0]-b[0]),free:nodes.flatMap((v,i)=>linked.has(i)?[]:[i+1])}
}
export function element(bar,E,nu,modify){
 const {L,axes,props:[A,Iy,Iz,J]}=bar,K=matrix(12),T=matrix(12)
 for(let i=0;i<12;i++)T[i].set(axes[i%3].toArray(),3*Math.floor(i/3))
 function block(ids,m,c){ids.forEach((a,i)=>ids.forEach((b,j)=>K[a][b]=c*m[i][j]))}
 block([0,6],[[1,-1],[-1,1]],E*A/L)
 block([3,9],[[1,-1],[-1,1]],E*J/(2*(1+nu)*L))
 for(const [ids,d,I] of [[[1,5,7,11],L,Iz],[[2,4,8,10],-L,Iy]]){
  block(ids,[[12,6*d,-12,6*d],[6*d,4*d*d,-6*d,2*d*d],[-12,-6*d,12,-6*d],[6*d,2*d*d,-6*d,4*d*d]],E*I/L**3)
 }
 if(modify)modify(K,T,bar)
 const global=matrix(12)
 for(let i=0;i<12;i++)for(let j=0;j<12;j++)if(K[i][j])
 for(let a=0;a<12;a++)if(T[i][a])for(let b=0;b<12;b++)global[a][b]+=T[i][a]*K[i][j]*T[j][b]
 return {K,T,global}
}
// Reverse Cuthill–McKee ordering and skyline Cholesky. Reuse the factor for load cases.
export function factor(m,E,nu,modify,state){
 if(m.free.length)throw Error('Disconnected')
 const n=m.nodes.length*6,adj=m.nodes.map(()=>new Set()),seen=new Set(m.fixed),order=[]
 for(const {i,j} of m.bars){adj[i].add(j);adj[j].add(i)}
 for(const {ids} of m.panels||[])for(const i of ids)for(const j of ids)if(i!==j)adj[i].add(j)
 const degree=(a,b)=>adj[a].size-adj[b].size
 for(const start of adj.map((_,i)=>i).sort(degree)){
  if(seen.has(start))continue
  const queue=[start];seen.add(start)
  for(const i of queue){
   order.push(i)
   for(const j of [...adj[i]].sort(degree))if(!seen.has(j)){seen.add(j);queue.push(j)}
  }
 }
 // Compare graph order against geometric sweeps; tall grids often favor a level sweep.
 function cost(seq){
  const pos=new Int32Array(m.nodes.length).fill(-1)
  seq.forEach((id,i)=>pos[id]=i)
  let work=0
  seq.forEach((id,i)=>{
   let j=i
   for(const v of adj[id])if(pos[v]>=0&&pos[v]<j)j=pos[v]
   const span=(i-j)*6
   work+=6*span*span+30*span+55
  })
  return work
 }
 let best=order.slice().reverse(),score=cost(best)
 for(const axes of ['xyz','xzy','yxz','yzx','zxy','zyx']){
  const [a,b,c]=axes
  const sorted=order.slice().sort((i,j)=>m.nodes[i][a]-m.nodes[j][a]||m.nodes[i][b]-m.nodes[j][b]||m.nodes[i][c]-m.nodes[j][c])
  for(const seq of [sorted,sorted.slice().reverse()]){
   const work=cost(seq)
   if(work<score){best=seq;score=work}
  }
 }
 const ids=best.flatMap(i=>Array.from({length:6},(_,j)=>6*i+j))
 const index=new Int32Array(n).fill(-1)
 ids.forEach((a,i)=>index[a]=i)
 const first=ids.map((a,i)=>Math.min(i-i%6,...[...adj[Math.floor(a/6)]].map(j=>index[6*j]).filter(b=>b>=0)))
 if(first.reduce((s,a,i)=>s+(i-a)**2,0)>3.5e9)throw Error('Bandwidth')
 const K=first.map((a,i)=>vec(i-a+1))
 const elements=m.bars.map(bar=>{
  const {K:local,T,global}=element(bar,E*1e6,nu,modify)
  const dofs=Array.from({length:12},(_,i)=>6*(i<6?bar.i:bar.j)+i%6)
  dofs.forEach((a,i)=>dofs.forEach((b,j)=>{
   const r=index[a],c=index[b]
   if(c>=0&&r>=c)K[r][r-c]+=global[i][j]
  }))
  return {local,T,global,dofs}
 })
 const plates=(m.panels||[]).map(panel=>{
  const mem=membrane(panel,state?.u),patch=panel.bend?plateBending(panel,state?.u,mem):mem
  patch.dofs.forEach((a,i)=>patch.dofs.forEach((b,j)=>{
   const r=index[a],c=index[b]
   if(c>=0&&r>=c)K[r][r-c]+=patch.K[i][j]
  }))
  if(state){
   patch.dofs.forEach((a,i)=>state.reactions[a]+=patch.f[i])
   state.stresses.push(patch.stresses);state.bending.push(patch.bending)
  }
  return patch
 })
 // Generated horizontal plate nodes have no drilling rotation stiffness or loads.
 const beamNodes=new Set(m.bars.flatMap(b=>[b.i,b.j]))
 if(m.frameCount!==undefined)for(let i=m.frameCount;i<m.nodes.length;i++){
  if(beamNodes.has(i))continue
  const dof=index[6*i+4]
  if(dof<0||K[dof][0]!==0)throw Error('Q4 drilling')
  K[dof][0]=1
 }
 // Retain the assembled free stiffness in compressed form for repeated modal residuals.
 const offsets=new Int32Array(ids.length+1)
 for(let i=0;i<K.length;i++){
  let size=0
  for(const x of K[i])if(x)size++
  offsets[i+1]=offsets[i]+size
 }
 const cols=new Int32Array(offsets.at(-1)),coeff=new Float64Array(cols.length)
 for(let i=0;i<K.length;i++){
  let k=offsets[i]
  for(let j=0;j<K[i].length;j++)if(K[i][j]){
   cols[k]=ids[i-j];coeff[k++]=K[i][j]
  }
 }
 for(let i=0;i<ids.length;i++){
  const row=K[i]
  for(let j=first[i];j<=i;j++){
   let s=row[i-j]
   const col=K[j]
   for(let k=Math.max(first[i],first[j]);k<j;k++)s-=row[i-k]*col[j-k]
   if(i===j){
    if(!(s>1e-12*row[0]))throw Error('Singular')
    row[0]=Math.sqrt(s)
   }else row[i-j]=s/col[0]
  }
 }
 const solve=(loads,light=false)=>{
  const F=vec(n)
  loads.forEach((v,i)=>F.set(v,6*i))
  const u=F.slice()
  for(const i of m.fixed)u.fill(0,6*i,6*i+6)
  for(let i=0;i<ids.length;i++){
   const row=K[i],a=ids[i]
   let value=u[a]
   for(let j=first[i];j<i;j++)value-=row[i-j]*u[ids[j]]
   u[a]=value/row[0]
  }
  for(let i=ids.length-1;i>=0;i--){
   const row=K[i],value=u[ids[i]]/=row[0]
   for(let j=first[i];j<i;j++)u[ids[j]]-=row[i-j]*value
  }
  if(light){
   const residual=new Float64Array(n)
   let peak=1
   for(let i=0;i<ids.length;i++){
    const a=ids[i]
    peak=Math.max(peak,Math.abs(F[a]))
    for(let j=offsets[i];j<offsets[i+1];j++){
     const b=cols[j],x=coeff[j]
     residual[a]+=x*u[b]
     if(b!==a)residual[b]+=x*u[a]
    }
   }
   for(const i of ids)if(!(Math.abs(residual[i]-F[i])<=1e-6*peak))throw Error('Residual')
   return {u}
  }
  const reactions=F.map(v=>-v)
  const forces=elements.map(({local,T,global,dofs})=>{
   const v=dofs.map(i=>u[i])
   mul(global,v).forEach((x,j)=>reactions[dofs[j]]+=x)
   if(!light)return mul(local,mul(T,v))
  })
  for(const {K,dofs} of plates){
   const v=dofs.map(i=>u[i])
   mul(K,v).forEach((x,j)=>reactions[dofs[j]]+=x)
  }
  const limit=1e-6*Math.max(1,...F.map(Math.abs))
  if(!reactions.every(Number.isFinite)||ids.some(i=>Math.abs(reactions[i])>limit))throw Error('Residual')
  return {u,reactions,forces}
 }
 // Factor-order, interleaved load cases. Verify every free DOF against the
 // original stiffness before returning a mass-weighted flexibility column.
 solve.columns=(dofs,mass,start,width)=>{
  const count=ids.length,B=width,U=vec(B*count),R=vec(B*count)
  for(let k=0;k<B;k++){
   const i=index[dofs[start+k]]
   if(!(i>=0))throw Error('Fixed DOF')
   U[B*i+k]=mass[start+k]
   R[B*i+k]=-mass[start+k]
  }
  for(let i=0;i<count;i++){
   const row=K[i],a=B*i
   for(let j=first[i];j<i;j++){
    const x=row[i-j],b=B*j
    if(x)for(let k=0;k<B;k++)U[a+k]-=x*U[b+k]
   }
   for(let k=0;k<B;k++)U[a+k]/=row[0]
  }
  for(let i=count-1;i>=0;i--){
   const row=K[i],a=B*i
   for(let k=0;k<B;k++)U[a+k]/=row[0]
   for(let j=first[i];j<i;j++){
    const x=row[i-j],b=B*j
    if(x)for(let k=0;k<B;k++)U[b+k]-=x*U[a+k]
   }
  }
  for(let i=0;i<count;i++){
   const a=i*B
   for(let j=offsets[i];j<offsets[i+1];j++){
    const b=index[cols[j]]*B,x=coeff[j]
    for(let k=0;k<B;k++)R[a+k]+=x*U[b+k]
    if(a!==b)for(let k=0;k<B;k++)R[b+k]+=x*U[a+k]
   }
  }
  for(let i=0;i<count;i++)for(let k=0;k<B;k++)
   if(!(Math.abs(R[i*B+k])<=1e-6*Math.max(1,mass[start+k])))throw Error('Batch residual')
  const rows=Array.from({length:B},()=>vec(dofs.length))
  for(let j=0;j<dofs.length;j++){
   const a=index[dofs[j]]*B
   for(let k=0;k<B;k++)rows[k][j]=mass[j]*U[a+k]
  }
  return rows
 }
 return solve
}
export function solve(m,E,nu,loads){return factor(m,E,nu)(loads)}
export function distribute(m,levels,V,k,axis){
 const loads=m.nodes.map(()=>[0,0,0])
 const sum=levels.reduce((s,[w],i)=>s+w*m.floors[i][0]**k,0)
 if(V&&!sum)throw Error('Σ W = 0')
 const report=m.floors.map(([h,ids],i)=>{
  const [w,g,a,q]=levels[i],wind=a*q,seismic=V?V*w*h**k/sum:0
  for(const id of ids){loads[id][1]=-g/ids.length;loads[id][axis]=(wind+seismic)/ids.length}
  return [h,w,g,a,q,wind,seismic]
 })
 return {loads,report}
}

// Gross elastic envelope, local y = section depth. No stability or shear reduction.
export function grossCheck({p,props},f,fy,gamma){
 const width=p[p[0]===1?6:4],depth=p[p[0]===0?6:5]
 const [A,Iy,Iz]=props,stress=fy*1000/gamma
 const N=A*stress,My=2*Iy/width*stress,Mz=2*Iz/depth*stress
 const usage=i=>Math.abs(f[i])/N+Math.abs(f[i+4])/My+Math.abs(f[i+5])/Mz
 return [N,My,Mz,usage(0),usage(6),Math.max(usage(0),usage(6))]
}
export function forceRecovery(bar,E,nu){
 const {K,T}=element(bar,E*1e6,nu)
 const dofs=Array.from({length:12},(_,i)=>6*(i<6?bar.i:bar.j)+i%6)
 return u=>mul(K,mul(T,dofs.map(i=>u[i])))
}
