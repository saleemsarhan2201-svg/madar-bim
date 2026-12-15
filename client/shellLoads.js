import {meshData,surface,usable} from './shell.js'
// Equivalent dead load only. Integrate bilinear corner shares over the
// developed face. Use the radial centroid of each annular sector.
export function gravity(s,m){
 if(!s||!usable(s)||!s.mm||!s.density)return {error:'material'}
 const {R,A,xyz,mass}=surface(s),depth=s.mm/1000
 const radius=R-depth/2+depth**2/(12*(R-depth/2))
 const ids=[],fixed=new Set(m.fixed)
 for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
  const [x,y,z]=xyz(u,v)
  const matches=[]
  m.nodes.forEach((p,i)=>{if(Math.hypot(p.x-x,p.y-y,p.z-z)<=.001)matches.push(i)})
  if(matches.length!==1||fixed.has(matches[0])||ids.includes(matches[0]))return {error:'support'}
  ids.push(matches[0])
 }
 const {uv}=meshData(s),q=[0,0,0,0]
 for(let i=0;i<uv.length;i+=6){
  const [a,b,c,d,e,f]=uv.slice(i,i+6)
  const area=Math.abs((c-a)*(f-b)-(d-b)*(e-a))/2
  for(const [x,y] of [[a,b],[c,d],[e,f]]){
   const u=(a+c+e+3*x)/6,v=(b+d+f+3*y)/6
   const r=.5+radius*Math.sin((2*u-1)*A)/s.w
   q[0]+=area*(1-r)*(1-v);q[1]+=area*r*(1-v)
   q[2]+=area*r*v;q[3]+=area*(1-r)*v
  }
 }
 const sum=q.reduce((a,b)=>a+b),weight=mass*9.80665/1000
 if(!(sum>0&&weight>0))return {error:'material'}
 return {weight,rows:ids.map((id,i)=>[i+1,id+1,q[i]/sum,-weight*q[i]/sum])}
}
