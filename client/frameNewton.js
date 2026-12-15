import {factor,solve} from './space.js'
// Euler-Bernoulli, moderate rotations, constant mean axial strain:
// extension = u2-u1 + 1/2 integral(v'^2+w'^2) dx.
// Differentiate the discrete strain energy twice for the consistent tangent.
export function response(K,q,L,EA){
 const g=new Float64Array(12),G=Array.from({length:12},()=>new Float64Array(12))
 for(const [ids,d] of [[[1,5,7,11],L],[[2,4,8,10],-L]]){
  const b=[[36,3*d,-36,3*d],[3*d,4*d*d,-3*d,-d*d],[-36,-3*d,36,-3*d],[3*d,-d*d,-3*d,4*d*d]]
  ids.forEach((i,a)=>ids.forEach((j,c)=>{
   G[i][j]=b[a][c]/(30*L);g[i]+=G[i][j]*q[j]
  }))
 }
 const k=EA/L,extra=.5*g.reduce((s,x,i)=>s+x*q[i],0),N=k*(q[6]-q[0]+extra)
 const B=i=>i===0?-1:i===6?1:0
 const f=K.map((row,i)=>row.reduce((s,x,j)=>s+x*q[j],0)+B(i)*k*extra+N*g[i])
 for(let i=0;i<12;i++)for(let j=0;j<12;j++)
  K[i][j]+=N*G[i][j]+k*(B(i)*g[j]+g[i]*B(j)+g[i]*g[j])
 return f
}
export function solveFrame(m,E,nu,loads,steps=6,progress=()=>{}){
 if(![3,6,12,24].includes(steps))throw Error('Steps')
 const linear=solve(m,E,nu,loads),u=new Float64Array(linear.u.length)
 const F=u.slice(),free=m.nodes.map((_,i)=>!m.fixed.includes(i))
 loads.forEach((row,i)=>F.set(row,6*i))
 const peak=v=>m.nodes.reduce((s,_,i)=>Math.max(s,Math.hypot(v[i*6],v[i*6+1],v[i*6+2])),0)
 const scale=Math.max(1,...F.map(Math.abs)),trace=[]
 for(let step=1;step<=steps;step++){
  const ratio=step/steps
  let done=false
  for(let iter=0;iter<18;iter++){
   const reactions=F.map(x=>-x*ratio),forces=[],stresses=[],bending=[]
   let rotation=0
   const tangent=factor(m,E,nu,(K,T,bar)=>{
    const ids=Array.from({length:12},(_,i)=>6*(i<6?bar.i:bar.j)+i%6)
    const q=T.map(row=>row.reduce((s,x,j)=>s+x*u[ids[j]],0))
    rotation=Math.max(rotation,Math.hypot(q[7]-q[1],q[8]-q[2])/bar.L,Math.hypot(...q.slice(3,6)),Math.hypot(...q.slice(9,12)))
    const f=response(K,q,bar.L,E*1e6*bar.props[0])
    forces.push(f)
    ids.forEach((id,i)=>{reactions[id]+=T.reduce((s,row,j)=>s+row[i]*f[j],0)})
   },{u,reactions,stresses,bending})
   for(let i=m.frameCount??m.nodes.length;i<m.nodes.length;i++)rotation=Math.max(rotation,Math.hypot(u[6*i+3],u[6*i+5]))
   if(rotation>.15)throw Error('Rotation > 0.15 rad')
   let residual=0
   const rhs=m.nodes.map((_,i)=>Array.from({length:6},(_,j)=>{
    const x=reactions[6*i+j]
    if(!free[i])return 0
    residual=Math.max(residual,Math.abs(x))
    return -x
   }))
   if(residual<=1e-7*scale*ratio){
    progress(step,steps);trace.push([step,100*ratio,iter,residual,1000*peak(u),rotation])
    if(step===steps)return {u,reactions,forces,stresses,bending,trace,linearMM:1000*peak(linear.u)}
    done=true;break
   }
   const delta=tangent(rhs,true).u
   for(let i=0;i<u.length;i++)u[i]+=delta[i]
  }
  if(!done)throw Error('Newton · '+step+'/'+steps)
 }
}
