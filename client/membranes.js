import {Vector3,Euler} from './three.module.js'
// Rectangular Q4 patches in the slab XZ / wall XY plane. No drilling or bending DOFs.
export function patches(rows,m,tol,E,nu){
 if(!(tol>=0&&tol<=1&&E>0&&E<=1000&&nu>=0&&nu<.5))throw Error('E / ν / mm')
 const panels=[],excluded=[],seen=new Set()
 for(const p of rows){
  if(p[0]!==3)continue
  const wall=p.role==='wall',mark=p.mark
  const reject=why=>excluded.push([mark,why])
  if((p.role&&!wall)||p.holes?.length||p.windowCut||p.miter||p.cage){reject('Geometry');continue}
  const width=p[4],height=wall?p[5]:p[6],t=wall?p[6]:p[5]
  if(!(t>0&&width>t&&height>t)){reject('Dimensions');continue}
  const center=new Vector3(p[1],p[2]+p[5]/2,p[3])
  const rot=new Euler(0,(p.angle||0)*Math.PI/180,(p.pitch||0)*Math.PI/180,'YXZ')
  const a=new Vector3(1,0,0).applyEuler(rot),b=new Vector3(0,wall?1:0,wall?0:1).applyEuler(rot)
  const normal=a.clone().cross(b),pts=[]
  m.nodes.forEach((node,id)=>{
   const v=node.clone().sub(center),x=v.dot(a),y=v.dot(b),z=v.dot(normal)
   if(Math.abs(z)<=tol+1e-7&&Math.abs(x)<=width/2+tol+1e-7&&Math.abs(y)<=height/2+tol+1e-7)pts.push({x,y,z,id})
  })
  const coords=k=>[...new Set(pts.map(v=>+v[k].toFixed(6)))].sort((x,y)=>x-y)
  const xs=coords('x'),ys=coords('y')
  if(xs.length<2||ys.length<2||xs.length*ys.length!==pts.length||
   Math.max(Math.abs(xs[0]+width/2),Math.abs(xs.at(-1)-width/2),Math.abs(ys[0]+height/2),Math.abs(ys.at(-1)-height/2))>tol+1e-6){reject('Grid');continue}
  const key=(x,y)=>x+','+y
  const lookup=new Map(pts.map(v=>[key(+v.x.toFixed(6),+v.y.toFixed(6)),v.id]))
  if(lookup.size!==pts.length){reject('Ambiguous');continue}
  const cells=[]
  for(let i=1;i<xs.length;i++)for(let j=1;j<ys.length;j++){
   const x=xs[i-1],y=ys[j-1],X=xs[i],Y=ys[j]
   const ids=[[x,y],[X,y],[X,Y],[x,Y]].map(q=>lookup.get(key(...q)))
   cells.push({wall,ids,w:X-x,h:Y-y,t,E,nu,mark,a:a.toArray(),b:b.toArray(),offset:Math.max(...pts.map(o=>Math.abs(o.z)))})
  }
  const keys=cells.map(c=>c.ids.slice().sort((a,b)=>a-b).join(','))
  if(keys.some(k=>seen.has(k))||cells.some(c=>Math.min(c.w,c.h)<1e-4))throw Error('Duplicate / tiny Q4 · P'+mark)
  keys.forEach(k=>seen.add(k));panels.push(...cells)
 }
 return {panels,excluded}
}
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
export function membrane(p,u){
 const {w,h,t,E,nu,ids}=p
 const C=E*1e6/(1-nu*nu),G=E*1e6/(2*(1+nu)),dv=w*h*t/4
 const dofs=ids.flatMap(i=>[6*i,6*i+1,6*i+2]),f=new Float64Array(12)
 const K=Array.from({length:12},()=>new Float64Array(12))
 const stresses=[]
 const pts=[-1/Math.sqrt(3),1/Math.sqrt(3)]
 for(const r of pts)for(const s of pts){
  const dx=[s-1,1-s,1+s,-1-s].map(x=>x/(2*w))
  const dy=[r-1,-1-r,1+r,1-r].map(x=>x/(2*h))
  const a=p.a.slice(),b=p.b.slice()
  if(u)for(let i=0;i<12;i++){
   a[i%3]+=dx[Math.floor(i/3)]*u[dofs[i]]
   b[i%3]+=dy[Math.floor(i/3)]*u[dofs[i]]
  }
  const ex=(dot(a,a)-1)/2,ey=(dot(b,b)-1)/2,xy=dot(a,b)
  if(Math.max(Math.abs(ex),Math.abs(ey),Math.abs(xy))>.05)throw Error('Q4 strain > 0.05')
  const sx=C*(ex+nu*ey),sy=C*(ey+nu*ex),tau=G*xy
  stresses.push([sx/1000,sy/1000,tau/1000,Math.sqrt(sx*sx-sx*sy+sy*sy+3*tau*tau)/1000])
  const B=dofs.map((_,i)=>{
   const j=i%3,k=Math.floor(i/3)
   return [dx[k]*a[j],dy[k]*b[j],dx[k]*b[j]+dy[k]*a[j],dx[k],dy[k]]
  })
  B.forEach(([x,y,z,l,m],i)=>{
   f[i]+=dv*(x*sx+y*sy+z*tau)
   B.forEach(([X,Y,Z,L,M],j)=>{
    K[i][j]+=dv*(C*(x*X+y*Y+nu*(x*Y+y*X))+G*z*Z+(i%3===j%3?sx*l*L+sy*m*M+tau*(l*M+m*L):0))
   })
  })
 }
 return {dofs,K,f,stresses}
}
