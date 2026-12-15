import assert from 'node:assert/strict'
import {vault,audit} from '../client/vault.js'
import {miterEdges} from '../client/sections.js'
for(const rise of [.1,3,6])for(const n of [3,24,160]){
 const {rows}=vault({span:12,rise,depth:8,thick:.12,n,x:0,y:4,z:0},1)
 function corner(p,i){
  const x=miterEdges(p)[i]-p[4]/2,y=(i<2?.5:-.5)*p[5],a=p.pitch*Math.PI/180
  return [p[1]+x*Math.cos(a)-y*Math.sin(a),p[2]+p[5]/2+x*Math.sin(a)+y*Math.cos(a)]
 }
 for(let i=1;i<n;i++)for(const [a,b] of [[1,0],[2,3]]){
  const p=corner(rows[i-1],a),q=corner(rows[i],b)
  assert(Math.hypot(p[0]-q[0],p[1]-q[1])<1e-9)
 }
 assert(Math.abs(corner(rows[0],0)[0]+6)<1e-9)
}
const member=(mark,x)=>Object.assign([1,x,0,0,2,.3,.2],{mark})
assert.equal(audit([member(1,0),member(2,2.003)],.005)[0][3],3)
assert.equal(audit([member(1,0),member(2,2.003)],.002).length,0)
assert.equal(audit([member(1,0),member(2,0)],.002)[0][0],'coincident')
console.log('Nine vault seam cases, gap and overlap passed')
const shape={span:12,rise:3,depth:8,n:24,thick:.12,x:0,y:4,z:0}
const a={first:3,last:6,start:1,end:4},b={first:5,last:8,start:3,end:6}
for(const openings of [[a,b],[b,a],[a,b,a]]){
 const v=vault({...shape,openings},1)
 assert(Math.abs(v.removed-22*v.L)<1e-9)
 assert(Math.abs(v.net+v.removed-24*8*v.L)<1e-9)
 assert.deepEqual(v.layout[4],[[0,1],[6,8]])
}
assert.throws(()=>vault({...shape,openings:Array(21).fill(a)},1))
console.log('Overlap area, order, duplicates and limit passed')
