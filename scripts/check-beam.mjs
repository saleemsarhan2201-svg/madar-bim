import assert from 'node:assert/strict'
import {build} from 'esbuild'
const result=await build({stdin:{contents:"export * from './client/beam.js'; export {corners} from './client/saw.js'",resolveDir:process.cwd()},bundle:true,format:'esm',write:false})
const {solveBeam,inertia,corners}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'))
function eq(a,b){assert(Math.abs(a-b)<1e-7*Math.max(1,Math.abs(b)),a+' vs '+b)}
for(const L of [2,5,12]){
 const w=4,E=200,I=8000,EI=E*I*.01
 for(const mode of ['SS','CF','FF','FS']){
  const cfg={mode,w,E,I,L,loads:[]}
  const s=solveBeam(cfg)
  eq(s.RA+s.RB,w*L);eq(s.MA+s.RA*L-w*L*L/2,s.MB)
  eq(s.points[0][3],0)
  if(mode!=='CF')eq(s.points.at(-1)[3],0)
  if(mode!=='SS')eq(s.points[0][4],0)
  if(mode==='FF')eq(s.points.at(-1)[4],0)
  eq(s.RA,w*L*({SS:.5,CF:1,FF:.5,FS:.625}[mode]))
  if(mode!=='FS')eq(s.peaks[2][3],-1000*w*L**4/EI*({SS:5/384,CF:1/8,FF:1/384}[mode]))
  const point=solveBeam({...cfg,w:0,loads:[[L/2,7]]})
  if(mode==='SS'||mode==='FF')eq(point.peaks[2][3],-7000*L**3/EI/(mode==='SS'?48:192))
  const mixed=solveBeam({...cfg,loads:[[L/3,3],[L/3,4],[.7*L,-2]]})
  eq(mixed.RA+mixed.RB,w*L+5)
  const jump=mixed.points.filter(p=>p[0]===L/3)
  eq(jump[0][1]-jump.at(-1)[1],7)
 }
}
eq(inertia([1,0,0,0,5,.3,.2],{}),45000)
const p=Object.assign([1,0,0,0,5,.3,.2],{miter:[45,0,0,45]})
assert.deepEqual(corners(p,10).map(r=>r.slice(2)),[[10,5010,5000],[310,5010,4700],[10,4810,4800],[310,4810,4500]])
console.log('Beam boundary conditions, equilibrium, displacements, shear jumps and compound cut passed')
