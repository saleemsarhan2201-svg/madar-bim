import assert from 'node:assert/strict'
import {build} from 'esbuild'
const result=await build({stdin:{contents:"export * from './client/resistance.js';export * from './client/allModes.js';export {flexural} from './client/stability.js';export * from './client/nodal.js';export * from './client/space.js';export * from './client/spectrum.js'",resolveDir:process.cwd()},bundle:true,format:'esm',write:false})
const {threeAxes,denseModes,verifyAreas,allModes,eigen,flexural,nodal,mesh,solve,grossCheck,spectrum,parseSpectrum}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'))
const curve=parseSpectrum('0 0.4\n100 0.4')
const eq=(x,y)=>assert(Math.abs(x-y)<1e-6*Math.max(1,Math.abs(y)),x+' vs '+y)
const example=mesh([[0,0,0,0,.2,2,.4],[0,1,0,0,.3,2,.3],[0,1,2,0,.2,2,.2]],{},0)
for(const axis of [0,1,2]){
 const args=[example,200,.3,[100,70],axis,curve,.05]
 const a=allModes(...args),b=denseModes(...args)
 eq(a.base,b.base)
 assert.equal(a.local.length,axis===1?0:3)
 for(const row of a.local){
  const reference=b.local.find(r=>r[0]===row[0]&&r[1]===row[1])
  assert(reference)
  row.forEach((v,j)=>eq(v,reference[j]))
 }
 a.levels.forEach((r,i)=>r.forEach((x,j)=>eq(x,b.levels[i][j])))
}
for(const width of [3,4]){
 const rows=[],start=performance.now()
 for(let u=0;u<100;u++){
  const off=u*6,end=rows.length+(width===3?90:100)
  for(let k=0;k<5;k++)for(let i=0;i<width;i++)for(let j=0;j<2;j++){
   if(k)rows.push([0,off+i,k-1,j,.2,1,.2])
   if(i)rows.push([1,off+i-.5,k-.1,j,1,.2,.2])
   if(j)rows.push([2,off+i,k-.1,j-.5,.2,.2,1])
  }
  for(let k=0;k<4;k++)for(let i=0;i<width-1;i++)for(let j=0;j<2;j++)for(const pitch of [45,-45])if(rows.length<end)rows.push(Object.assign([1,off+i+.5,k+.4,j,Math.SQRT2,.2,.2],{pitch}))
 }
 const model=mesh(rows,{},0)
 if(width===4)for(const r of threeAxes(model,200,.3,[100,100,100,100],curve,[[0,.2],[100,.2]],.05)){assert.equal(r.nodes.length,4000);assert.equal(r.modes.length,9600);eq(r.modes.at(-1).percent,100);console.log("XYZ",r.base,r.nodes.length,r.modes.length)}
 const r=allModes(model,200,.3,[100,100,100,100],0,curve,.05)
 eq(r.modes.at(-1).percent,100)
 assert.equal(r.modes.length,3*width*2*4*100)
 assert.equal(r.blocks,100)
 assert.equal(r.local.length,width*2*4*100)
 for(const [a,b,h,delta,percent] of r.local){
  const lo=model.nodes[a-1],hi=model.nodes[b-1]
  eq(lo.x,hi.x);eq(lo.z,hi.z);eq(hi.y-lo.y,h)
  eq(delta/(10*h),percent)
 }
 console.log(model.nodes.length,model.bars.length,r.modes.length,r.base,performance.now()-start,'ms',process.resourceUsage().maxRSS/1024,'MiB')
}
// The cached basis must give the same result for both axes as independent extraction.
for(const model of [example,mesh([[0,0,0,0,.2,2,.3],[0,0,2,0,.2,2,.3]],{},0)]){
 const pair=allModes(model,200,.3,[100,70],'XZ',curve,.05)
 for(const axis of [0,2]){
  const a=axis?pair.z:pair.x,b=denseModes(model,200,.3,[100,70],axis,curve,.05)
  eq(a.base,b.base)
  a.nodes.forEach((row,i)=>row.forEach((v,j)=>eq(v,b.nodes[i][j])))
  a.levels.forEach((row,i)=>row.forEach((v,j)=>eq(v,b.levels[i][j])))
 }
}
console.log('Two-axis modal reuse passed')
// Non-orthogonal members and a nonconstant spectrum must also retain the same signed basis.
const skew=mesh([
 Object.assign([0,0,0,0,.2,3,.35],{angle:22}),
 Object.assign([0,4,0,2,.24,3,.31],{angle:56}),
 Object.assign([1,2,2.9,1,Math.sqrt(20),.2,.1],{angle:-Math.atan2(2,4)*180/Math.PI})
],{},0)
assert.equal(skew.nodes.length,4)
const input=[[0,.1],[.05,.52],[.5,.06],[50,.001]]
const xz=allModes(skew,200,.3,[100],'XZ',input,.03)
for(const d of [0,2]){
 const fast=nodal(skew,200,.3,[100],d,input,.03)
 const both=d?xz.z:xz.x
 eq(fast.base,both.base)
 fast.nodes.forEach((r,i)=>r.forEach((v,j)=>eq(v,both.nodes[i][j])))
}
console.log('Skew, varying Sa and directional displacements passed')
for(const model of [skew,example]){
 const weights=model.floors.map(()=>100)
 const vertical=input.map(([x,y])=>[x,y*.5])
 threeAxes(model,200,.3,weights,input,vertical,.03).forEach((r,i)=>{
  const ref=denseModes(model,200,.3,weights,i,i===1?vertical:input,.03)
  eq(r.base,ref.base)
  r.nodes.forEach((row,k)=>row.forEach((v,j)=>eq(v,ref.nodes[k][j])))
  r.levels.forEach((row,k)=>row.forEach((v,j)=>eq(v,ref.levels[k][j])))
 })
}
