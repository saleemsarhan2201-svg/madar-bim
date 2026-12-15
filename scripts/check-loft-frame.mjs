import assert from 'node:assert/strict'
import {combined} from '../client/loftFrame.js'
import {solve} from '../client/space.js'
const item={stations:[[0,0,0,400,400,0],[4000,0,0,400,400,0]],n:64,inset:20}
const rows=Object.assign([],{lofts:[item]})
const near=(a,b)=>assert(Math.abs(a-b)<Math.abs(b)*1e-6+1e-12,a+' vs '+b)
for(const n of [1,4,16]){
 const {m}=combined(rows,n)
 const loads=m.nodes.map(()=>[0,0,0]);loads[n]=[10,-50,0]
 const r=solve(m,200,.3,loads)
 near(r.reactions[1],50)
 near(r.u[6*n+1],-50*4/(200e6*Math.PI*(.4**2-.36**2)/4))
 near(r.u[6*n],10*64/(3*200e6*Math.PI*(.4**4-.36**4)/64))
}
const tapered={stations:[[0,0,0,400,400,0],[4000,0,0,200,200,0]],n:4,inset:0}
rows.lofts=[tapered]
let error=Infinity
for(const n of [1,4,16,32]){
 const {m}=combined(rows,n)
 const loads=m.nodes.map(()=>[0,0,0]);loads[n]=[0,-100,0]
 const u=solve(m,200,.3,loads).u[6*n+1]
 const e=Math.abs(u+400/(200e6*.4*.2))
 assert(e<error);error=e
}
rows.push([0,0,0,0,.3,4,.3])
assert.throws(()=>combined(rows,1))
rows[0]=[1,1,1.9,0,2,.2,.2]
const {m}=combined(rows,1)
assert.equal(m.nodes.length,4)
const loads=m.nodes.map(()=>[0,0,0]);loads[m.nodes.findIndex(v=>v.x===2)]=[0,-10,0]
near(solve(m,200,.3,loads).reactions[1],10)
import {checkRows} from '../client/standards.js'
const batch=checkRows(0,'250,400,1000,800,100\n250,400,1000,800,500\n250,,1,2,3')
assert.equal(batch[1].result.state,'OVER')
assert.equal(batch[0].result.state,'REVIEW')
assert.equal(batch[2].error,'Number')
for(const mode of [0,1,2,3,4,5,6,7]){
 const input=['250,400,1000,800,100','250,400,1000,800,100','250,400,1000,800,100,1,1.25','30,420,300,400,600','250,1000,40,40,3000,3000,100','250,1000,40,40,3000,3000,100','10,5,5,100,100,100','10,5,5,100,100,100'][mode]
 assert(!checkRows(mode,input)[0].error,mode+'')
}
const curved=Object.assign([],{lofts:[{stations:[[0,0,0,300,150,0],[2000,400,0,300,150,35],[4000,1000,500,300,150,90]],n:4,inset:0}]})
let prev
for(const count of [16,32]){
 const {m}=combined(curved,count)
 const loads=m.nodes.map(()=>[0,0,0]);loads[loads.length-1]=[0,-10,0]
 const {reactions:r,u}=solve(m,200,.3,loads)
 near(r[1],10);near(r[3],-5);near(r[5],10)
 if(prev)assert(Math.abs(u.at(-5)/prev-1)<.01)
 prev=u.at(-5)
}
