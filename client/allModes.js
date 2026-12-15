import {factor} from './space.js'
// Symmetric Householder reduction followed by shifted tridiagonal QL.
// Each eigenvector is returned in a row, so rotations use contiguous memory.
export function eigen(A,progress=()=>{}){
 return eigenSteps(A,progress).next().value
}
export function* eigenSteps(A,progress,save=false,state={},interval=60000){
 const {phase=0,next=0,n=A.length,d=new Float64Array(n),e=new Float64Array(n)}=state
 // Reuse each matrix row once its reflector is no longer needed.
 // Phase 1 keeps pending reflectors above the completed basis rows.
 const Q=phase===2?state.Q:A.slice()
 function unit(i){Q[i].fill(0);Q[i][i]=1}
 if(phase===1&&state.Q?.length){
  // Older checkpoints stored the partial basis separately.
  for(let j=next+2;j<n;j++)A[j]=Q[j]=state.Q[j]
 }
 const w=new Float64Array(n)
 // A is symmetric. Read and update the upper triangle only. Contributions
 // from smaller column indices are accumulated before each row is visited.
 let deadline=performance.now()+interval
 if(phase===0){
 for(let k=next;k<n-2;k++){
  if(save&&k%16===0&&performance.now()>deadline){
   yield {phase:0,next:k,n,d,e,A,Q:[]}
   deadline=performance.now()+interval
  }
  if(k%10===0)progress(.4*k/n)
  const v=A[k]
  d[k]=v[k]
  let length=0
  for(let j=k+1;j<n;j++)length+=v[j]*v[j]
  if(!length)continue
  const a=(v[k+1]<0?1:-1)*Math.sqrt(length)
  e[k]=a
  const scale=1/Math.sqrt((length-a*v[k+1])*2)
  v[k+1]-=a
  for(let j=k+1;j<n;j++)v[j]*=scale
  let p=0
  w.fill(0,k+1)
  for(let i=k+1;i<n;i++){
   const row=A[i],vi=v[i]
   let x=w[i]+row[i]*vi
   for(let j=i+1;j<n;j++){
    const aij=row[j]
    x+=aij*v[j]
    w[j]+=aij*vi
   }
   w[i]=2*x;p+=x*vi
  }
  for(let i=k+1;i<n;i++)w[i]-=2*p*v[i]
  for(let i=k+1;i<n;i++){
   const row=A[i],a=v[i],b=w[i]
   for(let j=i;j<n;j++)row[j]-=a*w[j]+b*v[j]
  }
 }
 if(n>1){d[n-2]=A[n-2][n-2];e[n-2]=A[n-2][n-1]}
 d[n-1]=A[n-1][n-1]
 if(save)yield {phase:1,next:n-3,n,d,e,A,Q:[]}
 }
 // Accumulate H_last ... H_first, the transpose of the reduction basis.
 if(phase<=1){
 if(phase===0||next===n-3)unit(n-1)
 for(let k=phase===1?next:n-3;k>=0;k--){
  if(save&&k%16===0&&performance.now()>deadline){
   yield {phase:1,next:k,n,d,e,A,Q:[]}
   deadline=performance.now()+interval
  }
  if(k%10===0)progress(.4+.2*(1-k/n))
  unit(k+1)
  if(!e[k])continue
  const v=A[k]
  for(let i=k+1;i<n;i++){
   const q=Q[i]
   let p=0
   for(let j=k+1;j<n;j++)p+=q[j]*v[j]
   for(let j=k+1;j<n;j++)q[j]-=2*p*v[j]
  }
 }
 unit(0)
 if(n===2)unit(1)
 A.length=0
 if(save)yield {phase:2,next:0,n,d,e,A,Q}
 }
 for(let l=phase===2?next:0;l<n;l++){
  if(save&&l%16===0&&performance.now()>deadline){
   yield {phase:2,next:l,n,d,e,A,Q}
   deadline=performance.now()+interval
  }
  if(l%10===0)progress(.6+.4*l/n)
  let iter=0
  while(true){
   let m=l
   while(m<n-1&&Math.abs(e[m])>Number.EPSILON*(Math.abs(d[m])+Math.abs(d[m+1])))m++
   if(m===l)break
   if(++iter>90)throw Error('QL convergence')
   let g=(d[l+1]-d[l])/(2*e[l])
   g=d[m]-d[l]+e[l]/(g+(g<0?-1:1)*Math.hypot(g,1))
   let s=1,c=1,p=0,restart=false
   for(let i=m-1;i>=l;i--){
    const f=s*e[i],b=c*e[i],r=Math.hypot(f,g)
    e[i+1]=r
    if(!r){d[i+1]-=p;e[m]=0;restart=true;break}
    s=f/r;c=g/r;g=d[i+1]-p
    const h=(d[i]-g)*s+2*c*b
    p=s*h;d[i+1]=g+p;g=c*h-b
    const a=Q[i],z=Q[i+1]
    for(let j=0;j<n;j++){
     const x=a[j],y=z[j]
     z[j]=s*x+c*y;a[j]=c*x-s*y
    }
   }
   if(!restart){d[l]-=p;e[l]=g;e[m]=0}
  }
 }
 const max=Math.max(...d)
 if(d.some(x=>!(x>max*1e-14)||!Number.isFinite(x)))throw Error('Eigenvalue conditioning')
 if(save&&next!==n)yield {phase:2,next:n,n,d,e,A,Q}
 return Q.map((v,i)=>({v,lambda:d[i]})).sort((x,y)=>y.lambda-x.lambda)
}
export function denseModes(m,E,nu,weights,axis,curve,damping,progress=()=>{},capture=false,cache=null){
 if(weights.length!==m.floors.length||weights.some(w=>!Number.isFinite(w)||w<=0))throw Error('W > 0')
 const g=9.80665,ids=[],mass=[]
 m.floors.forEach(([,nodes],i)=>nodes.forEach(j=>{
  for(let k=0;k<3;k++){ids.push(6*j+k);mass.push(Math.sqrt(weights[i]/g/nodes.length))}
 }))
 const n=ids.length,total=weights.reduce((a,b)=>a+b,0)/g
 let pairs=cache?.pairs
 if(!pairs){
 const A=cache?.matrix||[]
 if(!A.length){
 const solve=factor(m,E,nu)
 for(let i=0;i<n;i+=32){
  progress(.24*i/n)
  A.push(...solve.columns(ids,mass,i,Math.min(32,n-i)))
 }
 }
 pairs=eigen(A,v=>progress(.24+.54*v))
 if(cache)cache.pairs=pairs
 }
 let percent=0
 const scales=new Float64Array(n)
 const modes=pairs.map(({v,lambda},idx)=>{
  const T=2*Math.PI*Math.sqrt(lambda)
  let gamma=0
  for(let j=axis;j<n;j+=3)gamma+=mass[j]*v[j]
  const i=curve.findIndex(([x])=>x>=T)
  if(i<0||i===0&&T!==curve[0][0])throw Error('T = '+T.toPrecision(7)+' s ∉ Sa')
  const [x,y]=curve[i],[a,b]=curve[Math.max(0,i-1)]
  const sa=i?b+(T-a)*(y-b)/(x-a):y
  const share=100*gamma**2/total
  percent+=share
  scales[idx]=gamma*sa*g*lambda
  return {T,sa,share,percent,V:gamma*gamma*sa*g}
 })
 if(!Number.isFinite(percent)||Math.abs(percent-100)>1e-5)throw Error('Mass residual')
 const z=damping**2
 const rho=cache?.rho??modes.map(({T},i)=>{
  const row=new Float64Array(i)
  for(let j=0;j<i;j++){
   const r=T/modes[j].T
   row[j]=16*z*(1+r)*r**1.5/((1-r*r)**2+4*z*r*(1+r)**2)
  }
  return row
 })
 if(cache)cache.rho=rho
 const v=new Float64Array(n)
 function combine(fn){
  let sum=0
  for(let i=0;i<n;i++){
   const a=v[i]=fn(i),row=rho[i]
   if(a===0)continue
   let cross=0
   for(let j=0;j<i;j++)cross+=row[j]*v[j]
   sum+=a*(a+cross)
  }
  if(!Number.isFinite(sum))throw Error('CQC')
  return Math.sqrt(Math.max(0,sum))
 }
 const nodes=m.nodes.map((q,i)=>[i+1,...q.toArray(),0,0,0])
 // Local chord drifts use signed modal differences, never differences of peaks.
 const chords=[]
 if(axis!==1){
  const dofs=new Map(),fixed=new Set(m.fixed)
  for(let k=0;k<n;k+=3)dofs.set(Math.floor(ids[k]/6),k+axis)
  for(const b of m.bars){
   const lo=m.nodes[b.i].y<m.nodes[b.j].y?b.i:b.j,hi=lo===b.i?b.j:b.i
   const p=m.nodes[lo],q=m.nodes[hi],height=q.y-p.y
   if(height<=1e-6||Math.hypot(p.x-q.x,p.z-q.z)>1e-7||!dofs.has(hi))continue
   if(!dofs.has(lo)&&!fixed.has(lo))throw Error('Missing lower DOF')
   chords.push({lo,hi,height,lower:dofs.get(lo)??-1,upper:dofs.get(hi)})
  }
 }
 const local=[]
 const count=n+chords.length
 // Process adjacent DOFs together so the triangular correlation matrix
 // is read once for each group. Preserve the summation order in each DOF.
 const pack=new Float64Array(n*8),sums=new Float64Array(8)
 for(let j=0;j<count;j+=8){
  progress(.78+.2*j/count)
  const width=Math.min(8,count-j)
  sums.fill(0)
  for(let i=0;i<n;i++){
   const a=i*8,row=rho[i],shape=pairs[i].v
   for(let k=0;k<width;k++){
    const ix=j+k
    if(ix<n)pack[a+k]=shape[ix]*scales[i]/mass[ix]
    else{
     const {upper,lower}=chords[ix-n]
     pack[a+k]=scales[i]*(shape[upper]/mass[upper]-(lower<0?0:shape[lower]/mass[lower]))
    }
   }
   if(scales[i]===0)continue
   let c0=0,c1=0,c2=0,c3=0,c4=0,c5=0,c6=0,c7=0
   for(let l=0;l<i;l++){
    const b=l*8,r=row[l]
    c0+=r*pack[b];c1+=r*pack[b+1];c2+=r*pack[b+2];c3+=r*pack[b+3]
    c4+=r*pack[b+4];c5+=r*pack[b+5];c6+=r*pack[b+6];c7+=r*pack[b+7]
   }
   const cross=[c0,c1,c2,c3,c4,c5,c6,c7]
   for(let k=0;k<width;k++)sums[k]+=pack[a+k]*(pack[a+k]+cross[k])
  }
  for(let k=0;k<width;k++){
   if(!Number.isFinite(sums[k]))throw Error('CQC')
   const peak=Math.sqrt(Math.max(0,sums[k])),ix=j+k
   if(ix<n)nodes[Math.floor(ids[ix]/6)][4+ix%3]=1000*peak
   else{
    const {lo,hi,height}=chords[ix-n]
    local.push([lo+1,hi+1,height,1000*peak,100*peak/height])
   }
  }
 }
 const traces=[]
 const last=new Float64Array(n),mean=new Float64Array(n)
 let offset=axis
 const levels=m.floors.map(([h,group],k)=>{
  for(let i=0;i<n;i++){
   const r=pairs[i].v
   let sum=0
   for(let j=0;j<group.length;j++)sum+=r[offset+3*j]*scales[i]/mass[offset+3*j]
   mean[i]=sum/group.length
  }
  if(capture)traces.push(mean.slice())
  const drift=combine(i=>mean[i]-last[i])/(h-(k?m.floors[k-1][0]:0))
  last.set(mean);offset+=group.length*3
  return [h,weights[k],1000*combine(i=>mean[i]),100*drift]
 })
 return {base:combine(i=>modes[i].V),nodes,levels,modes,traces,local}
}

// After eliminating fixed DOFs the free stiffness may be block diagonal.
// Keep every mode. Combine signed modal means across blocks before taking peaks.
export function allModes(m,E,nu,weights,axis,curve,damping,progress=()=>{}){
 if(axis!=='XZ')return run(m,E,nu,weights,axis,curve,damping,progress)
 const cache=[]
 const x=run(m,E,nu,weights,0,curve,damping,v=>progress(v*.75),cache)
 const z=run(m,E,nu,weights,2,curve,damping,v=>progress(.75+.25*v),cache)
 return {x,z}
}
function run(m,E,nu,weights,axis,curve,damping,progress,cache=null){
 if(m.free.length||weights.length!==m.floors.length||weights.some(w=>!Number.isFinite(w)||w<=0))throw Error('Connectivity / W')
 const {groups,fixed}=partition(m)
 if(groups.size<=1)return denseModes(m,E,nu,weights,axis,curve,damping,progress,false,cache)

 const nodes=m.nodes.map((q,i)=>[i+1,...q.toArray(),0,0,0])
 const total=weights.reduce((s,w)=>s+w,0),modes=[],bins=new Map(),local=[]
 let count=0
 for(const bars of groups.values()){
  const ids=[...new Set(bars.flatMap(b=>[b.i,b.j]))]
  const map=new Map(ids.map((v,i)=>[v,i]))
  const sub={nodes:ids.map(i=>m.nodes[i]),bars:bars.map(b=>({...b,i:map.get(b.i),j:map.get(b.j)})),fixed:ids.filter(i=>fixed.has(i)).map(i=>map.get(i)),free:[],floors:[]}
  const portions=[],levels=[]
  m.floors.forEach(([h,row],k)=>{
   const part=row.filter(i=>map.has(i)).map(i=>map.get(i))
   if(!part.length)return
   sub.floors.push([h,part]);levels.push(k);portions.push(weights[k]*part.length/row.length)
  })
  const f=portions.reduce((s,w)=>s+w,0)/total
  const r=denseModes(sub,E,nu,portions,axis,curve,damping,v=>progress(.9*(count+v)/groups.size),true,cache?(cache[count]??={}):null)
  count++
  for(const [a,b,...values] of r.local)local.push([ids[a-1]+1,ids[b-1]+1,...values])
  r.nodes.forEach((row,i)=>{nodes[ids[i]]=[ids[i]+1,...row.slice(1)]})
  r.modes.forEach((mode,i)=>{
   modes.push({...mode,share:mode.share*f})
   const key=mode.T
   if(!bins.has(key))bins.set(key,new Float64Array(weights.length+1))
   const bin=bins.get(key)
   bin[0]+=mode.V
   levels.forEach((k,l)=>bin[k+1]+=r.traces[l][i]*portions[l]/weights[k])
  })
 }
 modes.sort((a,b)=>b.T-a.T)
 let sum=0
 for(const row of modes)row.percent=sum+=row.share
 if(Math.abs(sum-100)>1e-5||modes.length!==3*(nodes.length-fixed.size))throw Error('Mass balance')
 const entries=[...bins],z=damping*damping
 function combine(fn){
  const v=entries.map(([,r])=>fn(r))
  let value=0
  for(let i=0;i<v.length;i++){
   if(!v[i])continue
   let cross=0
   for(let j=0;j<i;j++){
    if(!v[j])continue
    const r=entries[i][0]/entries[j][0]
    cross+=v[j]*16*z*(1+r)*r**1.5/((1-r*r)**2+4*z*r*(1+r)**2)
   }
   value+=v[i]*(v[i]+cross)
  }
  if(!Number.isFinite(value))throw Error('CQC')
  return Math.sqrt(Math.max(0,value))
 }
 const levels=m.floors.map(([h],i)=>{
  progress(.9+.09*i/weights.length)
  return [h,weights[i],1000*combine(r=>r[i+1]),100*combine(r=>r[i+1]-(i?r[i]:0))/(h-(i?m.floors[i-1][0]:0))]
 })
 return {nodes,levels,modes,local,base:combine(r=>r[0]),blocks:groups.size}
}

// One eigenbasis, two input spectra and three independent response histories.
export function threeAxes(m,E,nu,weights,horizontal,vertical,damping,progress=()=>{},matrix=null,pairs=null){
 return [0,1,2].map(axisRunner(m,E,nu,weights,horizontal,vertical,damping,progress,matrix,pairs))
}
export function axisRunner(m,E,nu,weights,horizontal,vertical,damping,progress,matrix,pairs){
 const cache=[],n=3*(m.nodes.length-m.fixed.length)
 cache.matrix=matrix;cache.pairs=pairs
 return i=>{
  const r=run(m,E,nu,weights,i,i===1?vertical:horizontal,damping,v=>progress((i+v)/3),cache)
  if(r.modes.length!==n||r.nodes.length!==m.nodes.length||!r.nodes.every(row=>row.every(Number.isFinite))||!r.levels.every(row=>row.every(Number.isFinite))||!Number.isFinite(r.base))throw Error('Incomplete XYZ')
  return r
 }
}


export function partition(m){
 const fixed=new Set(m.fixed),parent=m.nodes.map((_,i)=>i)
 function root(i){
  while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}
  return i
 }
 for(const {i,j} of m.bars)if(!fixed.has(i)&&!fixed.has(j))parent[root(i)]=root(j)
 const groups=new Map()
 for(const b of m.bars){
  if(fixed.has(b.i)&&fixed.has(b.j))continue
  const key=root(fixed.has(b.i)?b.j:b.i)
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(b)
 }
 return {groups,fixed}
}
