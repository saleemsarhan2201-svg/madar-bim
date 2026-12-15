import {meta,numberParts} from '../client/assembly.js'
import {follow,jointCoords} from '../client/links.js'
import {layouts,endDims,endPlan,endDXF} from '../client/smartEnds.js'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
for(const file of ['app','app-en','app-he']){
 const code=readFileSync('client/'+file+'.js','utf8')
 const {jointRow,validJoint,jointData}=Function(code.slice(code.indexOf('function validJoint('),code.indexOf('function renderJoint('))+';return {jointRow,validJoint,jointData}')()
 const beam=Object.assign([1,0,0,0,4,.4,.2],{mark:1})
 const other=Object.assign([2,0,0,0,.2,.4,4],{mark:2})
 const manual=Object.assign([4],{host:2,end:1})
 for(const r of layouts){
  const plan=endPlan([beam,other,manual],beam,1,0,r,true)
  assert.equal(plan.filter(x=>x.status==='new').length,3)
  const rows=[beam,other]
  for(const {host,dims,end} of plan.slice(0,3)){
   const a=[0,0,0,...dims,0];jointCoords(7,a,host,end)
   const p=Object.assign(jointRow(7,a),{host:host.mark,end,endRule:r,stage:3})
   assert(validJoint(p));assert.equal(jointData(p)[1],2*r[8])
   assert.equal(endDXF(dims).match(/CIRCLE/g).length,2*r[8])
   rows.push(p)
  }
  numberParts(rows)
  const restored=rows.map(p=>Object.assign(JSON.parse(JSON.stringify(p)),meta(JSON.parse(JSON.stringify(meta(p))))))
  restored[0][5]=.5;restored[1][4]=.25
  const after=follow(restored,jointRow)
  assert.equal(after[2][8][4],500+2*r[1]);assert.equal(after[4][8][3],250+2*r[0])
  assert.equal(after[2].stage,0)
  assert.equal(after[2].mark,rows[2].mark)
  assert.equal(endPlan(after,after[0],0,0,r,true)[0].status,'update')
  assert.equal(endPlan(after,after[0],0,0,r,false)[0].status,'occupied')
  assert(after.slice(2).every(validJoint))
 }
 assert.equal(endDims(beam,[0,0,1,20,30,5,1,1,2]),null)
}
console.log('Three languages, 25 layouts, X/Z, numbering, manual conflicts, restore, resizing, quantity and DXF passed')
const {plateMass,massReport,drawEnd}=await import('../client/smartEnds.js')
for(const rule of layouts){
 const dims=endDims([1,0,0,0,4,.4,.2],rule)
 const [w,h,t,,rows,,,d]=dims
 const m=plateMass(dims)
 assert(Math.abs(m.net-(w*h-2*rows*Math.PI/4*(1.08*d)**2)*t*7.85e-6)<1e-8)
 assert(m.gross>m.net&&m.net>0)
 const report=massReport([{dims,refs:['P1','P2']}])
 assert.equal(report.split('\r\n').at(-1).split(',')[6],(m.net*2).toFixed(4))
 const svg=drawEnd(dims)
 assert(svg.includes('X₀ '+rule[6])&&!svg.includes('NaN'))
}
