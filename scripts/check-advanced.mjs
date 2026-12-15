import assert from 'node:assert/strict'
import {curve,checks} from '../client/advancedPlate.js'
import {inspectNC} from '../client/ncPreview.js'
import {foldPlan} from '../client/folds.js'
const p={lengths:[100,200,100],turns:[90,-90],t:4,r:8,k:.4,depth:600,x:0,y:0,z:0,rotation:0,grid:[2,2,18,50,300]}
const v={E:200000,nu:.3,fy:355,fu:510,g0:1,g2:1.25,N:10,limit:.05,axis:'X'}
const a=checks(p,foldPlan(p),v)
assert(Math.abs(a.grossMM2-(400+10*Math.PI)*4)<1e-7)
assert(Math.abs(a.grossMM2-a.netMM2-144)<1e-7)
assert.equal(a.panels[0].criticalMPa,null)
assert(Math.abs(a.panels[1].criticalMPa-289.219)<.01)
assert(a.series.every(s=>Math.abs(s.axialKN-10)<.001))
const f=[[0,-50,10],[0,50,10]]
const c=curve(f,200000,250,0,'X',.1)
assert.equal(c[1].mKNm,.05)
assert.equal(c[20].mKNm,.25)
assert.equal(c[20].yieldPct,100)
const pre='G21\nG90\n'
assert.equal(inspectNC(pre+'G1 X3 Y4 F300',[10,10,10]).length,5)
for(const line of ['G1 X4','M3','G0 X11','G0 X2 X1','G91','G0 Z-1','G2 X5'])assert.throws(()=>inspectNC(pre+line,[10,10,10]))
console.log('passed')
