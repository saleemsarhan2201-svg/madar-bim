import {element} from './space.js'
// File: positive ascending lambda[3F], followed by mass-normalised [3F, F, 6] little endian doubles.
export async function auditModes(m,E,nu,weights,axis,curve,damping,file,progress=()=>{},vertical=null){
 function sample(T,points){
  const j=points.findIndex(p=>p[0]>=T)
  if(j<0||j===0&&T!==points[0][0])throw Error('T = '+T.toPrecision(7)+' s ∉ Sa')
  const [x,y]=points[j],[a,b]=points[Math.max(0,j-1)]
  return j?b+(T-a)*(y-b)/(x-a):y
 }
 const ids=m.floors.flatMap(([,r])=>r),N=ids.length*3,D=2*N,g=9.80665
 if(!N||m.free.length||weights.length!==m.floors.length||weights.some(x=>!(x>0)))throw Error('W > 0')
 if(file.size!==8*N*(D+1))throw Error('File size · '+(8*N*(D+1))+' B')
 const mass=m.floors.flatMap(([,r],i)=>r.map(()=>weights[i]/r.length/g))
 const total=mass.reduce((a,b)=>a+b,0),map=new Map(ids.map((id,i)=>[id,i]))
 const diagonal=new Float64Array(N),influence=new Float64Array(3*N)
 const sparse=Array.from({length:D},()=>new Map())
 for(const bar of m.bars){
  const K=element(bar,E*1e6,nu).global
  const ix=Array.from({length:12},(_,i)=>6*map.get(i<6?bar.i:bar.j)+i%6)
  ix.forEach((i,r)=>{
   if(!Number.isFinite(i))return
   const row=sparse[i]
   ix.forEach((j,c)=>{if(Number.isFinite(j)&&K[r][c])row.set(j,(row.get(j)||0)+K[r][c])})
  })
 }
 const offsets=new Uint32Array(D+1)
 sparse.forEach((r,i)=>offsets[i+1]=offsets[i]+r.size)
 const col=new Uint32Array(offsets[D]),val=new Float64Array(col.length)
 sparse.forEach((r,i)=>{let k=offsets[i];for(const [j,x] of r){col[k]=j;val[k++]=x}})
 sparse.length=0
 const read=async(i,n)=>new Float64Array(await file.slice(i*8,(i+n)*8).arrayBuffer())
 const lambda=await read(0,N),modes=[],last=[]
 const axes=axis==='XYZ'?[0,1,2]:[axis],sum=[0,0,0],peak=[0,0,0]
 let worst=0
 for(let start=0;start<N;start+=16){
  const count=Math.min(N-start,16),buf=await read(N+start*D,count*D)
  for(let k=0;k<count;k++){
   const idx=start+k,L=lambda[idx],u=buf.subarray(k*D,(k+1)*D)
   if(!Number.isFinite(L)||L<=0||idx&&lambda[idx-1]>L)throw Error('λ #'+(idx+1))
   const gamma=[0,0,0]
   let norm=0,square=0,scale=0,energy=0
   for(let i=0;i<D;i++){
    let lhs=0
    for(let j=offsets[i];j<offsets[i+1];j++)lhs+=val[j]*u[col[j]]
    const d=i%6
    let rhs=0
    if(d<3){
     const mu=mass[Math.floor(i/6)]*u[i]
     norm+=mu*u[i];gamma[d]+=mu;rhs=L*mu;scale+=rhs*rhs
    }
    energy+=u[i]*lhs; square+=(lhs-rhs)**2
   }
   for(let i=0;i<N;i++){
    const x=u[6*Math.floor(i/3)+i%3]
    diagonal[i]+=mass[Math.floor(i/3)]*x*x
    for(let a=0;a<3;a++)influence[3*i+a]+=x*gamma[a]
   }
   const residual=Math.sqrt(square/scale)
   if(!(residual<1e-5&&Math.abs(norm-1)<1e-6))throw Error('Kφ − λMφ / M · #'+(idx+1))
   worst=Math.max(worst,residual)
   while(last.length&&last[0].L<L*(1-1e-7))last.shift()
   for(const p of last){
    let s=0
    for(let i=0;i<D;i+=6)s+=mass[i/6]*(u[i]*p.u[i]+u[i+1]*p.u[i+1]+u[i+2]*p.u[i+2])
    if(Math.abs(s)>1e-5)throw Error('φᵀMφ · #'+(idx+1))
   }
   if(last.length>=256)throw Error('Repeated eigenvalue cluster > 256')
   last.push({L,u})
   const rayleigh=energy/norm
   if(!(rayleigh>0&&Math.abs(rayleigh/L-1)<1e-5))throw Error("Rayleigh #"+(idx+1))
   const T=2*Math.PI/Math.sqrt(rayleigh),sa=sample(T,curve)
   const saY=vertical?sample(T,vertical):sa
   const share=gamma.map((v,d)=>{const p=100*v*v/total;sum[d]+=p;return p})
   modes.push({T,sa,saY,residual,relative:Math.abs(rayleigh/L-1),share,V:gamma.map((v,i)=>v*v*(i===1?saY:sa)*g)})
  }
  progress(.88*(start+count)/N)
 }
 if(!sum.every(v=>Math.abs(v-100)<.001))throw Error('Σ mass %')
 const closure=ids.map((id,k)=>{
  let err=0
  for(let j=0;j<3;j++)for(let a=0;a<3;a++)
   err=Math.max(err,Math.abs(influence[9*k+j*3+a]-Number(j===a)))
  const row=[id+1,diagonal[3*k],diagonal[3*k+1],diagonal[3*k+2],err]
  if(!(err<1e-5&&row.slice(1,4).every(v=>Math.abs(v-1)<1e-5)))throw Error('Modal closure · #'+(id+1))
  return row
 })
 const z=damping*damping
 for(let i=0;i<N;i++){
  const a=modes[i]
  for(const d of axes)peak[d]+=a.V[d]**2
  for(let j=0;j<i;j++){
   const b=modes[j],r=a.T/b.T
   const rho=16*z*(1+r)*r*Math.sqrt(r)/((1-r*r)**2+4*z*r*(1+r)**2)
   for(let q=0;q<axes.length;q++){const d=axes[q];peak[d]+=rho*a.V[d]*b.V[d]}
  }
  if(i%50===0)progress(.88+.12*i*i/(N*N))
 }
 if(!peak.every(Number.isFinite))throw Error('CQC')
 return {audit:true,closure,worst,sum,modes,axes,base:peak.map(Math.sqrt)}
}
