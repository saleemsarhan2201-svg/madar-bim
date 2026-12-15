import {updateMaterial} from './inelastic.js'
export function stack(items){
 if(!items.length)throw Error('L')
 const sorted=items.slice().sort((a,b)=>a.stations[0][0]-b.stations[0][0])
 const {n,inset}=sorted[0],stations=[]
 for(const item of sorted){
 if(item.n!==n||item.inset!==inset||stations.length&&stations.at(-1).some((v,i)=>v!==item.stations[0][i]))throw Error('Interface')
 stations.push(...item.stations.slice(stations.length?1:0))
 }
 return {n,inset,stations}
}
export function nonlinear({K,F,U,start,width,mu,lam,elements,steps,law="StVK"}){
 if(![4,8,16].includes(steps))throw Error('Steps')
 U.fill(0)
 const trace=[],R=new Float64Array(U.length),D=new Float64Array(9),S=D.slice(),P=D.slice(),C=D.slice()
 const tol=1e-8*Math.max(1,...F.map(Math.abs))
 for(let step=1;step<=steps;step++){
 for(let iter=0;;iter++){
 for(let i=0;i<R.length;i++)R[i]=-F[i]*step/steps
 let minJ=Infinity
 for(const e of elements){
 const {G,ids,volume,material:{mu,lam,law}}=e
 D.fill(0);D[0]=D[4]=D[8]=1
 for(let i=0;i<4;i++)for(let a=0;a<3;a++)for(let b=0;b<3;b++)D[a*3+b]+=U[3*ids[i]+a]*G[i][b]
 const J=D[0]*(D[4]*D[8]-D[5]*D[7])-D[1]*(D[3]*D[8]-D[5]*D[6])+D[2]*(D[3]*D[7]-D[4]*D[6])
 if(!(J>0))throw Error('J ≤ 0 · '+step)
 minJ=Math.min(minJ,J)
 if(law==='Neo-Hookean')neoStress(D,J,mu,lam,P)
 else{
 for(let i=0;i<3;i++)for(let j=0;j<3;j++)S[3*i+j]=mu*(D[i]*D[j]+D[3+i]*D[3+j]+D[6+i]*D[6+j]-(i===j?1:0))
 const p=lam*(S[0]+S[4]+S[8])/(2*mu)
 S[0]+=p;S[4]+=p;S[8]+=p
 if(law==='J2'||law==='Crack')e.trial=updateMaterial(S,e.material,e.state)
 for(let i=0;i<9;i+=3)for(let j=0;j<3;j++)P[i+j]=D[i]*S[j]+D[i+1]*S[3+j]+D[i+2]*S[6+j]
 }
 for(let i=0;i<4;i++)for(let a=0;a<3;a++)R[ids[i]*3+a]+=volume*(P[a*3]*G[i][0]+P[a*3+1]*G[i][1]+P[a*3+2]*G[i][2])
 if(step===steps){
 for(let i=0;i<9;i+=3)for(let j=0;j<3;j++)C[i+j]=(P[i]*D[3*j]+P[i+1]*D[3*j+1]+P[i+2]*D[3*j+2])/J
 const x=C[0],y=C[4],z=C[8]
 e.stress=[x,y,z,C[1],C[5],C[2],Math.sqrt(((x-y)**2+(y-z)**2+(z-x)**2)/2+3*(C[1]**2+C[5]**2+C[2]**2))].map(x=>x/1000)
 }
 }
 const residual=Math.max(...R.slice(start).map(Math.abs))
 if(residual<=tol){for(const e of elements)if(e.trial)e.state=e.trial;trace.push([step,iter,minJ,residual]);break}
 if(iter>=50||!Number.isFinite(residual))throw Error('No convergence · '+step+'/'+steps)
 // Modified Newton with the initial banded Cholesky factor.
 for(let i=start;i<R.length;i++){
 for(let j=Math.max(start,i-width+1);j<i;j++)R[i]-=K[i][i-j]*R[j]
 R[i]/=K[i][0]
 }
 for(let i=R.length-1;i>=start;i--){
 for(let j=i+1;j<Math.min(R.length,i+width);j++)R[i]-=K[j][j-i]*R[j]
 R[i]/=K[i][0];U[i]-=R[i]
 }
 }
 }
 return {R,trace,residual:trace.at(-1)[3]}
}

// Compressible neo-Hookean first Piola stress with logarithmic volumetric energy.
export function neoStress(D,J,mu,lam,P){
 const factor=(lam*Math.log(J)-mu)/J
 for(let i=0;i<3;i++)for(let j=0;j<3;j++){
 const a=3*((i+1)%3),b=3*((i+2)%3),c=(j+1)%3,d=(j+2)%3
 P[3*i+j]=mu*D[3*i+j]+factor*(D[a+c]*D[b+d]-D[a+d]*D[b+c])
 }
}
