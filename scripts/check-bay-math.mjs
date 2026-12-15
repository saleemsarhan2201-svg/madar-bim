import assert from 'node:assert/strict'
import {mesh} from '../client/space.js'
import {spanPlan,createBay} from '../client/bay.js'
import {follow} from '../client/links.js'
import {meta} from '../client/assembly.js'
const opt={height:.24,width:.18,plate:.01,top:3}
for(const angle of [-120,0,35,90]){
 const x=Math.cos(angle*Math.PI/180),z=-Math.sin(angle*Math.PI/180)
 const p=Object.assign([0,0,0,0,.4,4,.4],{mark:1,angle})
 const q=Object.assign([0,5*x,0,5*z,.6,4,.4],{mark:2,angle})
 const plan=spanPlan(p,q,opt)
 assert(Math.abs(plan.L-4.48)<1e-9)
 const joint=(k,a)=>[k,0,0,0,.01,.24,.18,null,a]
 const rows=createBay([p,q],plan,joint)
 assert(meta(rows[1]).fitBeam)
 for(let i=1;i<=2;i++){
  const a=rows[i][8],d=i===1?.205:4.695
  assert(Math.hypot(a[0]-x*d,a[2]-z*d)<1e-9)
 }
 rows[0][5]=.3
 assert.equal(follow(rows,joint)[1][8][4],300)
 q.angle+=9
 assert.throws(()=>spanPlan(p,q,opt))
}
const rows=Array.from({length:3999},(_,i)=>Object.assign([0,0,i,0,.1,1,.1],{mark:i+1})).reverse()
for(let i=3999;i<10000;i++)rows.push(rows[i%3999].slice())
const start=performance.now(),m=mesh(rows,{},0)
assert.equal(m.nodes.length,4000)
assert.equal(m.bars.length,10000)
assert.deepEqual(m.free,[])
console.log('4 rotations, dynamic plate fit, synthetic mesh 4000 nodes 10000 members ms',performance.now()-start)
