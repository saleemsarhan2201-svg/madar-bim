// Constant-strain triangles, plane stress, N and mm. Local axes X,Z.
export function solvePlate(p,holes,E,nu,F,n){
 const W=p.lengths[0],H=p.depth,t=p.t
 if(![E,nu,F].every(Number.isFinite)||E<=0||E>1e7||nu<0||nu>=.5||F<=0||F>1e9||![4,8,16].includes(n))throw Error('inputs')
 const pts=[],ids=new Map(),cells=[]
 function point(x,y){
  const key=x.toFixed(7)+','+y.toFixed(7)
  if(!ids.has(key)){ids.set(key,pts.length);pts.push([x,y])}
  return ids.get(key)
 }
 function quad(a,b,c,d){cells.push([a,b,c],[a,c,d])}
 if(!holes.length){
  const at=(i,j)=>point(i*W/n,j*H/n)
  for(let i=0;i<n;i++)for(let j=0;j<n;j++)quad(at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1))
 }else{
  const [cols,rows,,dx,dy]=p.grid
  holes.forEach(([x,y,r],k)=>{
   const a=k%cols?x-dx/2:0,b=k%cols===cols-1?W:x+dx/2,c=k>=cols?y-dy/2:0,d=k>=cols*(rows-1)?H:y+dy/2
   const corners=[[a,c],[b,c],[b,d],[a,d]],ring=[]
   for(let j=0;j<4;j++)for(let i=0;i<n;i++){
    const [u,v]=corners[j],[s,z]=corners[(j+1)%4]
    const stretch=(lo,hi,mid)=>{
     const f=2*i/n-1,edge=f<0?lo:hi
     return (edge-mid)*Math.abs(f)**Math.min(3,Math.max(1,Math.log2(Math.abs(edge-mid)/r)/2))
    }
    const X=u===s?u-x:stretch(u,s,x),Y=v===z?v-y:stretch(v,z,y),L=Math.hypot(X,Y)
    ring.push(Array.from({length:n/2+1},(_,h)=>{
     const f=h/(n/2),scale=r/L+(1-r/L)*f*f
     return point(x+X*scale,y+Y*scale)
    }))
   }
   ring.forEach((row,i)=>{const next=ring[(i+1)%ring.length]
    for(let j=0;j<n/2;j++)quad(row[j],row[j+1],next[j+1],next[j])
   })
  })
 }
 const N=2*pts.length,vec=()=>new Float64Array(N),K=Array.from({length:N},()=>new Map())
 const C=E/(1-nu*nu),G=E/(2*(1+nu))
 let area=0
 const elements=cells.map(nodes=>{
  const [[x,y],[a,b],[c,d]]=nodes.map(i=>pts[i])
  const s=(a-x)*(d-y)-(b-y)*(c-x)
  if(s<1e-10)throw Error('mesh')
  area+=s/2
  const B=[],idx=[]
  nodes.forEach((id,i)=>{
   const u=[b-d,d-y,y-b][i]/s,v=[c-a,x-c,a-x][i]/s
   B.push([u,0,v],[0,v,u]);idx.push(2*id,2*id+1)
  })
  B.forEach(([u,v,w],i)=>B.forEach(([l,m,h],j)=>{
   const row=K[idx[i]],key=idx[j]
   row.set(key,(row.get(key)||0)+s*t/2*(C*(u*l+v*m+nu*(u*m+v*l))+G*w*h))
  }))
  return {B,idx}
 })
 const fixed=new Set(),load=vec(),top=[]
 pts.forEach(([x,y],i)=>{
  if(Math.abs(y)<1e-7){fixed.add(2*i+1);if(Math.abs(x)<1e-7)fixed.add(2*i)}
  if(Math.abs(y-H)<1e-7)top.push(i)
 })
 top.sort((i,j)=>pts[i][0]-pts[j][0])
 for(let i=1;i<top.length;i++){
  const a=top[i-1],b=top[i],f=F*(pts[b][0]-pts[a][0])/(2*W)
  load[2*a+1]+=f;load[2*b+1]+=f
 }
 const U=vec(),r=load.slice(),z=vec(),v=vec(),q=vec(),inv=K.map((m,i)=>fixed.has(i)?0:1/m.get(i))
 const col=[],val=[],start=[0]
 for(const row of K){for(const [j,k] of row){col.push(j);val.push(k)}start.push(col.length)}
 function dot(a,b){let s=0;for(let i=0;i<N;i++)s+=a[i]*b[i];return s}
 for(let i=0;i<N;i++)v[i]=z[i]=r[i]*inv[i]
 let rz=dot(r,z),res=1
 for(let it=0;it<4000&&res>1e-7;it++){
  for(let i=0;i<N;i++){
   let s=0
   if(inv[i])for(let j=start[i];j<start[i+1];j++)s+=val[j]*v[col[j]]
   q[i]=s
  }
  const alpha=rz/dot(v,q)
  for(let i=0;i<N;i++){U[i]+=alpha*v[i];r[i]-=alpha*q[i];z[i]=inv[i]*r[i]}
  const next=dot(r,z)
  for(let i=0;i<N;i++)v[i]=z[i]+next/rz*v[i]
  rz=next;res=Math.sqrt(dot(r,r))/F
 }
 if(!(res<=1e-7))throw Error('convergence')
 const vm=elements.map(({B,idx})=>{
  const [a,b,c]=[0,1,2].map(j=>B.reduce((s,row,i)=>s+row[j]*U[idx[i]],0))
  const x=C*(a+nu*b),y=C*(b+nu*a)
  return Math.sqrt(x*x+y*y-x*y+3*(G*c)**2)
 })
 return {pts,cells,vm,area,res,peak:Math.max(...vm),extension:dot(load,U)/F}
}
