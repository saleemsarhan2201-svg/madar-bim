import {contours} from './clearances.js'
export function plateBoxes(p){
 const [x,y,z,w,h,t]=p[8],axis=p[8][14],sign=p.end===-1?-1:1
 if(![0,1,2].includes(axis)||![x,y,z,w,h,t].every(Number.isFinite)||Math.min(w,h,t)<=0)throw Error('Plate')
 const loops=contours(p.windowCut).slice()
 for(const [a,b,d] of p.holes||[]){
 // Central band spans half the diameter. Two equal shoulders preserve net area.
 const r=d/2,s=r/2,k=r*(Math.PI/2-1)
 loops.push([[-r,-k],[-s,-k],[-s,-r],[s,-r],[s,-k],[r,-k],[r,k],[s,k],[s,r],[-s,r],[-s,k],[-r,k]].map(([u,v])=>[a+u,b+v]))
 }
 const cuts=new Set([-w/2,w/2])
 for(const loop of loops)loop.forEach(([u,v],i)=>{
 const [a,b]=loop[(i+1)%loop.length]
 if((u!==a&&v!==b)||!(Math.abs(u)<w/2&&Math.abs(v)<h/2))throw Error('Plate contour')
 cuts.add(u)
 })
 const xs=[...cuts].sort((a,b)=>a-b),boxes=[]
 function point(u,v,f){
 const [a,b,c]=axis===1?[sign*f,v,-sign*u]:axis===2?[sign*u,sign*f,-v]:[sign*u,v,sign*f]
 return [x+a/1000,z+c/1000,y+b/1000]
 }
 function add(u,v,a,b){
 if(v>=b)throw Error('Plate gap')
 const l=point(u,v,-t/2),r=point(a,b,t/2)
 boxes.push([...l.map((q,i)=>Math.min(q,r[i])),...l.map((q,i)=>Math.max(q,r[i]))])
 }
 for(let i=1;i<xs.length;i++){
 const l=xs[i-1],r=xs[i],mid=(l+r)/2,gaps=[]
 for(const loop of loops){
 const crossings=[]
 loop.forEach(([u,v],j)=>{if((u>mid)!==(loop[(j+1)%loop.length][0]>mid))crossings.push(v)})
 crossings.sort((a,b)=>a-b)
 for(let j=0;j<crossings.length;j+=2)gaps.push([crossings[j],crossings[j+1]])
 }
 let bottom=-h/2
 for(const [a,b] of gaps.sort((a,b)=>a[0]-b[0])){add(l,bottom,r,a);bottom=b}
 add(l,bottom,r,h/2)
 if(boxes.length>9500)throw Error('Plate size')
 }
 return boxes
}
