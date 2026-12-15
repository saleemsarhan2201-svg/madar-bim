// Rectangular Mindlin plate. Transverse shear sampled at edge midpoints.
// Local a,b,n right-handed; director rotation = (theta.b, -theta.a).
export function plateBending(p,u,mem){
 const {a,b,w,h,t,nu,E,ids}=p
 const n=a.map((_,i)=>a[(i+1)%3]*b[(i+2)%3]-a[(i+2)%3]*b[(i+1)%3])
 const dofs=ids.flatMap(i=>Array.from({length:6},(_,j)=>6*i+j))
 const K=Array.from({length:24},()=>new Float64Array(24)),f=new Float64Array(24)
 const D=E*1e6*t**3/(12*(1-nu**2)),S=5/6*E*1e6*t/(2*(1+nu))
 const values=dofs.map(i=>u?.[i]??0)
 const pts=[-1/Math.sqrt(3),1/Math.sqrt(3)],bending=[]
 for(const r of pts)for(const s of pts){
  const B=[]
  for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
   const x=i*(1+j*s)/(2*w),y=j*(1+i*r)/(2*h)
   for(const v of n)B.push([0,0,0,x*v,y*v])
   for(let k=0;k<3;k++)B.push([x*b[k],-y*a[k],y*b[k]-x*a[k],(1+j*s)*b[k]/4,-(1+i*r)*a[k]/4])
  }
  const DB=B.map(([x,y,z,l,m])=>[D*(x+nu*y),D*(y+nu*x),D*(1-nu)*z/2,S*l,S*m])
  const stress=Array.from({length:5},(_,j)=>values.reduce((v,q,i)=>v+q*DB[i][j],0))
  bending.push(stress)
  B.forEach(([x,y,z,l,m],i)=>{
   f[i]+=w*h/4*(x*stress[0]+y*stress[1]+z*stress[2]+l*stress[3]+m*stress[4])
   DB.forEach(([X,Y,Z,L,M],j)=>K[i][j]+=w*h/4*(x*X+y*Y+z*Z+l*L+m*M))
  })
 }
 if(mem){
  const idx=mem.dofs.map(i=>dofs.indexOf(i))
  idx.forEach((id,i)=>{
   f[id]+=mem.f[i]
   idx.forEach((jd,j)=>K[id][jd]+=mem.K[i][j])
  })
 }
 return {K,f,dofs,stresses:mem?.stresses,bending}
}
export function applyPressure(panels,loads,q){
 if(!Number.isFinite(q)||Math.abs(q)>1e5)throw Error('q')
 let total=0
 for(const p of panels){
  if(p.wall)continue
  if(Math.abs(p.a[1])+Math.abs(p.b[1])>1e-8)throw Error('Horizontal slabs only')
  const force=p.w*p.h*q
  for(const id of p.ids)loads[id][1]-=force/4
  total+=force
 }
 if(q&&!total)throw Error('No horizontal slabs')
 return total
}
