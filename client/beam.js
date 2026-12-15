// Euler–Bernoulli, constant EI. kN, m. Positive sagging, upward displacement.
export function solveBeam({L,w,E,I,mode,loads}){
 if(![L,E,I].every(x=>Number.isFinite(x)&&x>0)||!Number.isFinite(w)||!['SS','CF','FF','FS'].includes(mode)||loads.some(([x,p])=>!(x>0&&x<L&&Number.isFinite(p))))throw RangeError()
 const EI=E*I*.01
 const sum=fn=>loads.reduce((s,[x,p])=>s+p*fn(x),0)
 const total=w*L+sum(()=>1),Q=w*L**2/2+sum(x=>L-x)
 const A=w*L**3/6+sum(x=>(L-x)**2/2),B=w*L**4/24+sum(x=>(L-x)**3/6)
 let R=Q/L,M=0,S=(B-R*L**3/6)/L
 if(mode!=='SS'){
  S=0
  if(mode==='CF'){R=total;M=Q-R*L}
  if(mode==='FF'){R=12*(A*L/2-B)/L**3;M=A/L-R*L/2}
  if(mode==='FS'){R=3*(Q*L**2/2-B)/L**3;M=Q-R*L}
 }
 function at(x,left=false){
  let v=R-w*x,m=M+R*x-w*x*x/2,s=S+M*x+R*x*x/2-w*x**3/6,y=S*x+M*x*x/2+R*x**3/6-w*x**4/24
  for(const [a,p] of loads){
   const d=x-a
   if(d<0||left&&d===0)continue
   v-=p;m-=p*d;s-=p*d*d/2;y-=p*d**3/6
  }
  return [x,v,m,y*1000/EI,s/EI]
 }
 // Split each smooth interval at stationary points before locating the next derivative's roots.
 const nodes=new Set([0,L,...loads.map(([a])=>a)])
 const sorted=()=>[...nodes].sort((a,b)=>a-b)
 for(const k of [1,2,4]){
  const a=sorted()
  for(let i=1;i<a.length;i++){
   let lo=a[i-1],hi=a[i],f=at(lo)[k]
   if(f*at(hi,true)[k]>=0)continue
   for(let j=0;j<48;j++){
    const mid=(lo+hi)/2
    if(at(mid)[k]*f>0)lo=mid;else hi=mid
   }
   nodes.add((lo+hi)/2)
  }
 }
 for(let j=1;j<120;j++)nodes.add(L*j/120)
 const points=sorted().flatMap(x=>loads.some(([a])=>a===x)?[at(x,true),at(x)]:[at(x)])
 const peaks=[1,2,3].map(k=>points.reduce((best,p)=>Math.abs(p[k])>Math.abs(best[k])?p:best))
 return {at,points,peaks,RA:R,RB:total-R,MA:M,MB:at(L)[2]}
}
export function inertia(p,profiles){
 const name=p[7],dims=profiles[name]
 if(!name)return p[p[0]===1?6:4]*p[5]**3*1e8/12
 if(!dims)return ''
 const [h,b,tw,tf]=dims
 if(name.startsWith('CHS'))return Math.PI*(h**4-(h-2*tw)**4)/64e4
 const inner=name.startsWith('RHS')?b-2*tw:b-tw
 return (b*h**3-inner*(h-2*tf)**3)/12e4
}
