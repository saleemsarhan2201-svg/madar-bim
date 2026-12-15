import assert from 'node:assert/strict'
import {build} from 'esbuild'
const result=await build({stdin:{contents:"export {flexural} from './client/stability.js';export * from './client/nodal.js';export * from './client/space.js';export * from './client/spectrum.js'",resolveDir:process.cwd()},bundle:true,format:'esm',write:false})
const {flexural,nodal,mesh,solve,grossCheck,spectrum,parseSpectrum}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'))
const curve=parseSpectrum('0 0.4\n100 0.4')
const eq=(x,y)=>assert(Math.abs(x-y)<1e-6*Math.max(1,Math.abs(y)),x+' vs '+y)
const single=mesh([[0,0,0,0,.2,4,.3]],{},0)
for(const axis of [0,2]){
 const r=spectrum(single,200,.3,[100],axis,curve,.05)
 const K=3*200e6*single.bars[0].props[axis===0?1:2]/64
 eq(r.base,40);eq(r.list.find(x=>x.percent>99).T,2*Math.PI*Math.sqrt(100/9.80665/K));eq(r.levels[0][2],40000/K)
}
assert.throws(()=>parseSpectrum('1 0.1\n0 0.3'))
assert.throws(()=>spectrum(single,200,.3,[100],0,[[0,1],[.001,1]],.05))
const rows=[]
for(let i=0;i<10;i++)for(let j=0;j<10;j++)for(let k=0;k<6;k++){
 if(k)rows.push([0,i,k-1,j,.2,1,.2])
 if(i)rows.push([1,i-.5,k-.1,j,1,.2,.2])
 if(j)rows.push([2,i,k-.1,j-.5,.2,.2,1])
}
const m=mesh(rows,{},0)
assert.equal(m.nodes.length,600)
const f=m.nodes.map(v=>[0,v.y===5?-1:0,0])
console.time('600 nodes')
const {reactions}=solve(m,200,.3,f)
eq(m.fixed.reduce((s,i)=>s+reactions[6*i+1],0),100)
const r=spectrum(m,200,.3,[100,100,100,100,100],0,curve,.05)
eq(r.list.reduce((s,v)=>s+v.percent,0),100)
console.timeEnd('600 nodes')
console.log(m.nodes.length,m.bars.length,r.base)
const [N,My,Mz,eta]=grossCheck(single.bars[0],[6000,0,0,0,0,300,0,0,0,0,0,0],200,1)
eq(N,12000);eq(My,400);eq(Mz,600);eq(eta,1)
const rotated=mesh([Object.assign([0,0,0,0,.2,4,.3],{angle:45})],{},0)
const coupled=spectrum(rotated,200,.3,[100],0,curve,.05)
coupled.list.forEach(v=>eq(v.percent,50))
const beta=2/3,z=.05
const rho=8*z*z*(1+beta)*beta**1.5/((1-beta**2)**2+4*z*z*beta*(1+beta)**2)
eq(coupled.base,Math.sqrt(800*(1+rho)))
assert.throws(()=>parseSpectrum('0,\n1,0.4'))
assert.throws(()=>spectrum(single,200,.3,[0],0,curve,.05))
assert.throws(()=>mesh(Array.from({length:2001},(_,i)=>[0,i,0,0,.2,1,.2]),{},0))
console.log('Coupled modes, CQC, invalid data and node guard passed')
for(const axis of [0,2]){
 const n=nodal(single,200,.3,[100],axis,curve,.05)
 eq(n.coverage,100);eq(n.base,40);eq(n.nodes[1][4+axis],40000/(3*200e6*single.bars[0].props[axis===0?1:2]/64))
}
eq(nodal(rotated,200,.3,[100],0,curve,.05).base,coupled.base)
const big=[]
for(let i=0;i<6;i++)for(let j=0;j<6;j++)for(let k=0;k<50;k++){
 if(k)big.push([0,i,k-1,j,.2,1,.2])
 if(i)big.push([1,i-.5,k-.1,j,1,.2,.2])
 if(j)big.push([2,i,k-.1,j-.5,.2,.2,1])
}
for(let k=0;k<49;k++)for(let i=0;i<5&&big.length<5000;i++)big.push(Object.assign([1,i+.5,k+.4,0,Math.SQRT2,.2,.2],{pitch:45}))
const model=mesh(big,{},0)
assert.equal(model.nodes.length,1800);assert.equal(model.bars.length,5000)
console.time('1800 nodes 5000 bars')
const res=solve(model,200,.3,model.nodes.map(v=>[0,v.y===49?-1:0,0]))
eq(model.fixed.reduce((a,i)=>a+res.reactions[6*i+1],0),36)
console.timeEnd('1800 nodes 5000 bars')
console.time('nodal')
const large=nodal(model,200,.3,model.floors.map(()=>100),0,curve,.05)
console.log(large.base,large.coverage,large.list.length)
assert(large.coverage>90)
console.timeEnd('nodal')
const peak=nodal(single,200,.3,[100],0,curve,.05).member(0)
eq(peak[0][4],40);eq(peak[0][6],160);eq(peak[1][6],0)
console.log('Member CQC passed')
const column=flexural(.06,.0002,8,.21,200,355,1)
eq(column[0],6168.50275);eq(column[3],5432.993)
eq(flexural(.06,.0002,.2,.76,200,355,1)[2],1)
assert.throws(()=>mesh(Array(10001).fill(big[0]),{},0))
console.log('Flexural buckling and member limit passed')
