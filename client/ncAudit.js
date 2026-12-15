import {plateReview} from './exchange.js'
import {clearances} from './clearances.js'
export function boreOrder(holes){
 const pending=holes.map((v,i)=>({v,i})),order=[]
 let x=0,y=0
 while(pending.length){
  const dist=({v})=>Math.hypot(v[0]-x,v[1]-y)
  const best=pending.reduce((a,b)=>dist(a)<=dist(b)?a:b)
  order.push(best);pending.splice(pending.indexOf(best),1)
  ;[x,y]=best.v
 }
 return order
}
export function verifyNC(text,w,h,order,edge,gap){
 const {ak,bo,other}=plateReview(text)
 const shape=[[0,0,0],[w,0,0],[w,h,0],[0,h,0],[0,0,0]]
 const matches=(a,b)=>a.length===b.length&&a.every((row,i)=>row.every((v,j)=>Math.abs(v-b[i][j])<=.000501))
 return !other.length&&matches(ak,shape)&&matches(bo,order.map(o=>o.v))&&bo.every(v=>v[2]>0)&&
 clearances(ak[1][0],ak[2][1],bo,edge,gap).every(r=>!r.a&&!r.b)
}
