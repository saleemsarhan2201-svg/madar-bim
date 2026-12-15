import {materialRule} from './cutCells.js'
import {eigen} from './allModes.js'
import {surface,usable} from './shell.js'
// Linear cylindrical first-order shear deformation, local arc/axis/normal.
// Bilinear interpolation; shear tied at opposing edge midpoints.
// Thickness coordinate q is positive outward. All internal units SI.
export function orthogonal(cut){
 if(!cut.length)return null
 const [x,y]=[0,1].map(i=>[...new Set(cut.map(v=>v[i]))].sort((a,b)=>a-b))
 if(cut.some(([u,v],i)=>u!==cut[(i+1)%cut.length][0]&&v!==cut[(i+1)%cut.length][1]))return null
 return [x,y]
}
function grid(n,pair){
 if(!pair)return Array.from({length:n+1},(_,i)=>i/n)
 const knots=[0,...pair,1],lengths=knots.slice(1).map((v,i)=>v-knots[i]),counts=lengths.map(()=>1)
 if(lengths.length>n)throw Error('Mesh too coarse')
 if(Math.min(...lengths)<.01)throw Error('Minimum strip 1%')
 for(let i=counts.length;i<n;i++){
  const size=counts.map((v,j)=>lengths[j]/v)
  counts[size.indexOf(Math.max(...size))]++
 }
 return [...counts.flatMap((k,j)=>Array.from({length:k},(_,i)=>knots[j]+lengths[j]*i/k)),1]
}
export function panel(s,E,nu,pressure,n,hz=0,damping=.02){
 if(!s||!usable(s)||!s.mm||!s.density||![4,6,8,10].includes(n)||
 ![E,nu,pressure].every(Number.isFinite)||E<=0||nu<0||nu>=.5)throw Error('Input')
 if(!Number.isFinite(hz)||hz<0||!Number.isFinite(damping)||damping<=0||damping>=1)throw Error('Frequency / damping')
 const hole=orthogonal(s.cut),xs=grid(n,hole?.[0]),ys=grid(n,hole?.[1])
 const clipped=!hole&&s.cut.length?materialRule(s.cut,n):null
 const gauss=[-1/Math.sqrt(3),1/Math.sqrt(3)]
 const full=gauss.flatMap(x=>gauss.map(y=>[x,y,.25]))
 const {R,A}=surface(s),h=s.mm/1000,r=R-h/2
 const nodes=new Map(),cells=[]
 let totalArea=0
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const x=(xs[i]+xs[i+1])/2,y=(ys[j]+ys[j+1])/2
  let inside=false
  for(let k=0;k<s.cut.length;k++){
   const [u,v]=s.cut[k],next=s.cut[(k+1)%s.cut.length]
   if(u>x&&(v>y)!==(next[1]>y))inside=!inside
  }
  if(!clipped&&inside)continue
  let rule=clipped?clipped(i,j):full
  const fraction=rule.reduce((a,p)=>a+p[2],0)
  if(fraction<1e-12)continue
  if(fraction<1e-5)throw Error('Tiny cut cell: change grid')
  if(Math.abs(fraction-1)<1e-12)rule=full
  const weights=[0,1,2,3].map(k=>rule.reduce((a,[x,y,w])=>a+w*(1+(k%2?x:-x))*(1+(k>=2?y:-y))/4,0))
  const dx=(xs[i+1]-xs[i])*2*A*r,dy=(ys[j+1]-ys[j])*s.l
  const ids=[]
  for(const [a,b] of [[i,j],[i+1,j],[i,j+1],[i+1,j+1]]){
   const k=b*(n+1)+a
   if(!nodes.has(k))nodes.set(k,a&&b&&a<n&&b<n?5*[...nodes.values()].filter(v=>v>=0).length:-1)
   for(let l=0;l<5;l++)ids.push(nodes.get(k)<0?-1:nodes.get(k)+l)
  }
  cells.push({i,j,dx,dy,ids,rule,weights});totalArea+=dx*dy*fraction
 }
 if(h/r>.1||h/Math.min(2*A*r,s.l)>.1)throw Error('t/R or t/L > 0.1')
 const C=E*1e9/(1-nu*nu),G=E*1e9/(2*(1+nu)),count=5*[...nodes.values()].filter(v=>v>=0).length
 const mat=k=>Array.from({length:k},()=>new Float64Array(k))
 const K=mat(count),M=new Float64Array(count),F=new Float64Array(count)
 function strain(x,y,q,dx,dy){
  const B=Array.from({length:5},()=>new Float64Array(20)),g=1+q/r
  for(let a=0;a<4;a++){
   const i=a*5,u=a%2?1:-1,v=a>=2?1:-1
   const X=u*(1+v*y)/(2*dx),Y=v*(1+u*x)/(2*dy)
   const Nx=(1+v*y)/4,Ny=(1+u*x)/4
   B[0][i]=X/g;B[0][i+2]=Nx/(r*g);B[0][i+3]=q*X/g
   B[1][i+1]=Y;B[1][i+4]=q*Y
   B[2][i]=Y;B[2][i+1]=X/g;B[2][i+3]=q*Y;B[2][i+4]=q*X/g
   B[3][i]=-Nx/(r*g);B[3][i+2]=X/g;B[3][i+3]=Nx/g
   B[4][i+2]=Y;B[4][i+4]=Ny
  }
  return B
 }
 const cache=new Map()
 for(const {dx,dy,ids,rule,weights} of cells){
 const key=rule===full?dx+','+dy:rule
 let ke=cache.get(key)
 if(!ke){
 ke=mat(20);cache.set(key,ke)
 for(const [x,y,wt] of rule)for(const z of gauss){
  const q=z*h/2,B=strain(x,y,q,dx,dy),w=dx*dy*h*(1+q/r)*wt/2
  for(let i=0;i<20;i++)for(let j=0;j<20;j++)
   ke[i][j]+=w*(C*((B[0][i]+nu*B[1][i])*B[0][j]+(B[1][i]+nu*B[0][i])*B[1][j])+G*(B[2][i]*B[2][j]+5/6*(B[3][i]*B[3][j]+B[4][i]*B[4][j])))
 }
 }
  ids.forEach((a,k)=>{
   if(a<0)return
   M[a]+=dx*dy*h*s.density*weights[Math.floor(k/5)]*(k%5>=3?h*h/12:1)
   if(k%5===2)F[a]-=pressure*1000*dx*dy*weights[Math.floor(k/5)]
   ids.forEach((b,l)=>{if(b>=0)K[a][b]+=ke[k][l]})
  })
 }
 if(Math.abs(totalArea-surface(s).volume/h)>1e-8*totalArea)throw Error('Area mismatch')
 const excluded=new Set(),hidden=new Set()
 if(clipped)for(const [id,k] of nodes){
  const x=xs[id%(n+1)],y=ys[Math.floor(id/(n+1))]
  let inside=false
  for(let i=0;i<s.cut.length;i++){
   const [u,v]=s.cut[i],[a,b]=s.cut[(i+1)%s.cut.length]
   if((v>y)!==(b>y)&&x<u+(y-v)*(a-u)/(b-v))inside=!inside
  }
  if(inside){excluded.add(id);if(k>=0)hidden.add(k/5)}
 }
 const root=M.map(Math.sqrt)
 const terms=[]
 const modes=eigen(K.map((row,i)=>row.map((k,j)=>k/(root[i]*root[j])))).reverse()
 const U=new Float64Array(count),real=new Float64Array(count),imag=new Float64Array(count),omega=2*Math.PI*hz
 let residual=0
 for(const {lambda,v} of modes){
  let force=0
  for(let i=0;i<count;i++)force+=F[i]*v[i]/root[i]
  const weight=new Float64Array(count/5)
  for(let i=2;i<count;i+=5)weight[(i-2)/5]=1000*v[i]*force/root[i]
  terms.push({lambda,weight})
  const a=lambda-omega**2,b=2*damping*omega*Math.sqrt(lambda),den=a*a+b*b
  for(let i=0;i<count;i++){
   const load=v[i]*force/root[i]
   U[i]+=load/lambda;real[i]+=load*a/den;imag[i]-=load*b/den
  }
 }
 const dot=(a,b)=>a.reduce((sum,x,i)=>sum+x*b[i],0)
 const norm=Math.max(1,Math.hypot(...F))
 residual=Math.hypot(...K.map((row,i)=>dot(row,U)-F[i]))/norm
 if(!Number.isFinite(residual)||residual>1e-4)throw Error('Residual')
 const values=v=>Array.from({length:(n+1)**2},(_,i)=>{
  const k=nodes.get(i)??-1
  return k<0||excluded.has(i)?0:v[k+2]
 })
 const harmonicStress=[],faceResults=[]
 const stresses=cells.map(({ids,dx,dy,rule,i,j})=>{
  const [u,re,im]=[U,real,imag].map(v=>ids.map(k=>k<0?0:v[k]))
  let peak=0,dynamic=0
  for(const q of [-h/2,h/2]){
   let stat=-1,cyclic=0,critical
   for(const [x,y] of rule){
    const B=strain(x,y,q,dx,dy)
    function recover(v){
     const a=dot(B[0],v),b=dot(B[1],v),c=dot(B[2],v)
     return [C*(a+nu*b)/1e6,C*(b+nu*a)/1e6,G*c/1e6]
    }
    const components=recover(u),vm=Math.sqrt(product(components,components))
    cyclic=Math.max(cyclic,cyclePeak(recover(re),recover(im)))
    if(vm>stat){
     stat=vm;critical=[xs[i]+(xs[i+1]-xs[i])*(1+x)/2,ys[j]+(ys[j+1]-ys[j])*(1+y)/2,...components]
    }
   }
   faceResults.push([i,j,q<0?'inner':'outer',...critical,stat,cyclic])
   peak=Math.max(peak,stat);dynamic=Math.max(dynamic,cyclic)
  }
  harmonicStress.push(dynamic)
  return peak
 })
 const im=values(imag),amplitude=values(real).map((v,i)=>1000*Math.hypot(v,im[i]))
 function scan(start,end){
  if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end<=start||end>1e5)throw Error('Hz')
  const points=new Set(Array.from({length:101},(_,i)=>start+(end-start)*i/100))
  for(const {lambda} of terms){
   const f=Math.sqrt(lambda)/(2*Math.PI)
   if(f>start&&f<end)points.add(f)
  }
  return [...points].sort((a,b)=>a-b).map(f=>{
   const omega=2*Math.PI*f,re=new Float64Array(count/5),im=new Float64Array(count/5)
   for(const {lambda,weight} of terms){
    const a=lambda-omega**2,b=2*damping*omega*Math.sqrt(lambda),d=a*a+b*b
    for(let i=0;i<weight.length;i++){re[i]+=weight[i]*a/d;im[i]-=weight[i]*b/d}
   }
   let peak=0
   for(let i=0;i<re.length;i++)if(!hidden.has(i))peak=Math.max(peak,Math.hypot(re[i],im[i]))
   return [f,peak]
  })
 }
 return {scan,n,residual,stresses,harmonicStress,faceResults,amplitude,xs,ys,totalArea,active:[...nodes.keys()].filter(i=>!excluded.has(i)),elements:cells.map(({i,j})=>[i,j]),w:values(U).map(x=>1000*x),freq:modes.map(m=>Math.sqrt(m.lambda)/(2*Math.PI)),
 shapes:modes.slice(0,8).map(m=>values(m.v.map((x,i)=>x/root[i])))}
}

// Max of the plane-stress invariant over phase, from its 2x2 Gram matrix.
function product([a,b,c],[x,y,z]){
 return a*x+b*y-(a*y+b*x)/2+3*c*z
}
export function cyclePeak(real,imag){
 const a=product(real,real),b=product(imag,imag),d=product(real,imag)
 return Math.sqrt((a+b+Math.hypot(a-b,2*d))/2)
}
