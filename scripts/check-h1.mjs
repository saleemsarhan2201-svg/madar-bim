import assert from 'node:assert/strict'
import {h1,checkSet} from '../client/beamColumn.js'
import {clause} from '../client/standards.js'
import {mesh} from '../client/space.js'
import {solveFrame} from '../client/frameNewton.js'
const near=(x,y)=>assert(Math.abs(x-y)<1e-10)
near(h1(10,-20,30,100,100,100).ratio,.55)
assert.equal(h1(20,0,0,100,100,100).branch,'H1-1a')
near(clause(6,[20,45,-45,100,100,100]).ratio,1)
assert.equal(clause(7,[21,45,45,100,100,100]).status,'OVER')
assert.throws(()=>h1(-2,0,0,1,1,1))
assert.throws(()=>h1(1,1,1,0,1,1))
const p=Object.assign([0,0,0,0,.2,4,.3],{mark:1,grade:'S355'})
const grid=mesh([p],{},0)
const run=checkSet('P1,100,100,100',grid.bars,'LRFD')
for(const [c,n,my,mz,tor] of [['C1',80,0,0,0],['C2',0,80,0,0],['C3',60,-45,30,0],['C4',-5,0,0,0],['C5',5,1,1,10]]){
 run.collect(c,grid,{forces:[[n,0,0,tor,my,mz,-n,0,0,tor,0,0]]})
}
const a=run.finish()
assert.equal(a.governing[0][2],'C3')
near(a.governing[0][16],.6+8/9*.75)
assert.equal(a.cases.length,3)
assert.deepEqual(a.coverage[0].slice(5),[6,2,2,'INCOMPLETE'])
assert.throws(()=>checkSet('P1 1 1 1\nP1 2 2 2',grid.bars,'ASD'))
assert.throws(()=>checkSet('P9 1 1 1',grid.bars,'ASD'))
const real=checkSet('P1,200,100,100',grid.bars,'ASD')
real.collect('C1',grid,solveFrame(grid,200,.3,[[0,0,0],[0,-100,0]],3))
near(real.finish().governing[0][16],.5)
console.log('H1 checks passed')
