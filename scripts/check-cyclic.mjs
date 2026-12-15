import assert from 'node:assert/strict'
import {build} from 'esbuild'
const result=await build({stdin:{contents:"export * from './client/cyclic.js';export * from './client/resistance.js';export * from './client/allModes.js';export {flexural} from './client/stability.js';export * from './client/nodal.js';export * from './client/space.js';export * from './client/spectrum.js'",resolveDir:process.cwd()},bundle:true,format:'esm',write:false})
const {cyclic,verifyAreas,allModes,eigen,flexural,nodal,mesh,solve,grossCheck,spectrum,parseSpectrum}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'))
const curve=parseSpectrum('0 0.4\n100 0.4')
const eq=(x,y)=>assert(Math.abs(x-y)<1e-6*Math.max(1,Math.abs(y)),x+' vs '+y)
import {ring} from './ring.mjs'
for(const N of [5,6]){
 const m=mesh(ring(N,2,3),{},0)
 for(const axis of [0,1,2]){
  const args=[m,200,.3,[130,95],axis,[[0,.5],[1,.1],[100,.05]],.05]
  const ref=allModes(...args),res=cyclic(...args,N)
  res.modes.forEach((v,i)=>eq(v.T,ref.modes[i].T))
  eq(ref.base,res.base)
  assert.equal(res.local.length,ref.local.length)
  res.local.forEach((r,i)=>r.forEach((x,j)=>eq(x,ref.local[i][j])))
  res.nodes.forEach((r,i)=>r.forEach((x,j)=>eq(x,ref.nodes[i][j])))
  res.levels.forEach((r,i)=>r.forEach((x,j)=>eq(x,ref.levels[i][j])))
 }
 m.bars.pop()
 assert.throws(()=>cyclic(m,200,.3,[100,100],0,curve,.05,N))
}
console.log('Odd/even sectors and asymmetric rejection passed')
const full=mesh(ring(),{},0)
const r=cyclic(full,200,.3,Array(7).fill(100),0,curve,.05,100)
console.log(full.nodes.length,full.bars.length,r.modes.length,r.base,r.modes[0].T,r.modes.at(-1).T)
assert.equal(full.nodes.length,4000)
assert.equal(full.bars.length,10000)
assert.equal(r.modes.length,10500)
eq(r.base,234.66920664563327)
eq(r.modes[0].T,0.02132978559475907)
eq(r.modes.at(-1).T,0.00012538786384283133)
