import assert from 'node:assert/strict'
import {capture,vectorRows,vectorFile} from '../client/coincident.js'
import {mesh} from '../client/space.js'
import {solveFrame} from '../client/frameNewton.js'
import {envelope} from '../client/frameCases.js'
const b=new Map()
capture(b,2,[2,30,-1,0,4,-6],'C1',1,1,'i',.9)
capture(b,2,[-4,2,15,3,0,8],'C2',2,2,'j',.3)
const rows=vectorRows(b,2)
assert.equal(rows.length,13)
assert.deepEqual(rows[0],['P2','N','MIN','C2',2,2,'j',-4,2,15,3,0,8,.3])
assert.equal(rows[12][3],'C1')
assert.equal(rows[3][3],'C1')
assert.throws(()=>capture(b,3,[0,0,0,NaN,0,0],'C1',1))
const grid=mesh([Object.assign([0,0,0,0,.2,4,.3],{mark:1,grade:'S355'})],{},0)
grid.panels=[]
const tracker=envelope(355,1,true),answers=new Map()
for(const [c,f] of [['C1',10],['C2',-20],['C3',10]]){
 const loads=[[0,0,0],[f,-30,4]]
 const r=solveFrame(grid,200,.3,loads,3)
 tracker.collect(c,loads,grid,r)
 answers.set(c,r)
}
const res=tracker.finish()
for(const support of [true,false]){
 const bank=support?res.supportVectors:res.memberVectors
 const list=vectorRows(bank,1,support)
 for(const row of list){
 const [, , ,c,node, ,end]=row
 assert.notEqual(c,'C3')
 const original=answers.get(c),start=6*(support?node-1:end==='i'?0:1)
 const raw=Array.from((support?original.reactions:original.forces[0]).slice(start,start+6))
 if(end==='i')raw[0]*=-1
 assert.deepEqual(row.slice(7,13),raw)
 }
 const csv=await vectorFile(bank,support).text()
 assert.equal(csv.trim().split('\n').length,list.length+1)
 assert(csv.includes('C2'))
}
console.log('Signed extremes, complete force vectors, support reactions, ties, elastic ratio and CSV passed')
