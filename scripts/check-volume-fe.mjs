import {continuum} from '../client/volumeFE.js'
import assert from 'node:assert/strict'
const near=(x,y)=>assert(Math.abs(x-y)<1e-7, x+' '+y)
for(const inset of [0,50]){
 const item={n:4,inset,stations:[[0,0,0,400,300,0],[2000,0,0,400,300,0]]}
 const {U,R,base,elements}=continuum(item,3,8,200,0,[0,-100,0])
 const A=inset?.06:.12
 near(elements.reduce((v,e)=>v+e.volume,0),A*2)
 near(U.at(-2),-200/(200e6*A))
 near(R.slice(0,3*base).filter((_,i)=>i%3===1).reduce((s,v)=>s+v,0),100)
 elements.forEach(e=>near(e.stress[1],-.1/A))
}
const item={n:4,inset:0,stations:[[0,0,0,400,300,0],[1000,50,0,350,250,15],[2000,200,70,300,220,40]]}
for(const h of [8,16]){
 const {R,F,nodes,base}=continuum(item,3,h,200,.3,[5,-10,3])
 const sum=[0,0,0],torque=[0,0,0]
 nodes.forEach((p,i)=>{
 const a=p.toArray(),f=a.map((_,j)=>F[i*3+j]+(i<base?R[i*3+j]:0))
 for(let j=0;j<3;j++){
 const k=(j+1)%3,l=(j+2)%3
 sum[j]+=f[j];torque[j]+=a[k]*f[l]-a[l]*f[k]
 }
 })
 ;[...sum,...torque].forEach(v=>near(v,0))
}
assert.throws(()=>continuum(item,3,4,200,.499,[1,2,3]))
for(const inset of [0,30]){
 const circle={n:64,inset,stations:[[0,0,0,600,400,0],[1000,0,0,600,400,0]]}
 let prev=Infinity
 for(const q of [2,4,5]){
 const r=continuum(circle,q,4,100,0,[0,-5,0])
 const area=r.elements.reduce((s,e)=>s+e.volume,0)
 const error=Math.abs(area-Math.PI*(.06-(inset?.27*.17:0)))
 assert(error<prev);prev=error
 near(r.U.at(-2),-5/(1e8*area))
 }
}
