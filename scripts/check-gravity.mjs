import assert from 'node:assert/strict'
import {gravity} from '../client/shellLoads.js'
import {mesh,solve} from '../client/space.js'
import {surface} from '../client/shell.js'
const rows=[[-6,0],[6,0],[6,8],[-6,8]].map(([x,z],i)=>Object.assign([0,x,0,z,.4,5,.4],{mark:i+1}))
const m=mesh(rows,{},0)
const s={x:0,y:5,z:0,w:12,h:3,l:8,mm:12,density:7850,cut:[]}
assert(gravity(s,m).rows.every(r=>Math.abs(r[2]-.25)<1e-8))
s.cut=[[.1,.1],[.4,.1],[.4,.4],[.1,.4]]
const g=gravity(s,m)
assert(g.rows[0][2]<g.rows[2][2])
const loads=m.nodes.map(()=>[0,0,0])
for(const [,i,,fy] of g.rows)loads[i-1][1]+=fy
const {reactions}=solve(m,200,.3,loads)
assert(Math.abs(m.fixed.reduce((v,i)=>v+reactions[i*6+1],0)-surface(s).mass*.00980665)<1e-7)
assert.equal(gravity({...s,x:.005},m).error,'support')
assert.equal(gravity({...s,density:0},m).error,'material')
console.log('Static reaction balance, eccentric cut, exclusion passed')
