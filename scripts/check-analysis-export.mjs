import assert from 'node:assert/strict'
import {s2k,analysisCSV} from '../client/analysisExport.js'
import {catalog as profiles} from '../client/catalog.js'
const rows=[[0,0,0,0,.3,3.5,.3,'HEB 300'],[0,6,0,0,.3,3.5,.3,'HEB 300'],[1,3,3.1,0,5.7,.4,.18,'IPE 400']].map((r,i)=>Object.assign(r,{mark:i+1}))
const r=s2k(rows,profiles,{tol:.3})
assert.equal(r.nodes,4);assert.equal(r.bars,3);assert.equal(r.fixed,2)
for(const t of ['JOINT COORDINATES','CONNECTIVITY - FRAME','FRAME SECTION ASSIGNMENTS','JOINT RESTRAINT ASSIGNMENTS','END TABLE DATA'])assert(r.text.includes(t),t)
assert(!r.text.includes('NaN')&&!r.text.includes('undefined'))
assert(/Joint=\d+\s+CoordSys=GLOBAL\s+CoordType=Cartesian\s+XorR=6\s+Y=0\s+Z=3.5/.test(r.text),'Z up')
assert(analysisCSV(rows,profiles,.3).split('\r\n').length===1+4+3)
console.log('SAP2000 / ETABS export passed')
import {readForces,ratios,props} from '../client/analysisExport.js'
{
 const r=s2k(rows,profiles,{tol:.3})
 assert(/Frame=P3_1\s+JointI/.test(r.text),'frame labels carry marks')
 const csv='TABLE:  Element Forces - Frames\nFrame,Station,OutputCase,CaseType,P,V2,V3,T,M2,M3\nText,m,Text,Text,KN,KN,KN,KN-m,KN-m,KN-m\nP3_1,0,DEAD,LinStatic,-2,45,0,0,0,-60\nP3_1,2.85,DEAD,LinStatic,-2,0,0,0,0,120\nP1_1,0,DEAD,LinStatic,-150,5,0,0,0,10\n'
 const f=readForces(csv)
 assert.equal(f.get(3).M3,120);assert.equal(f.get(3).V,45);assert.equal(f.get(1).N,-150)
 const pr=props('IPE 400',profiles);assert(Math.abs(pr.Wy*1e6-1156)/1156<.06,'Wel IPE 400 ≈ 1156 cm³: '+pr.Wy*1e6)
 const list=ratios(f,rows,profiles);assert.equal(list[0].mark,3);assert(Math.abs(list[0].ratio-(2/(pr.A*355000)+120/(pr.Wy*355000)))<1e-9)
 console.log('Analysis results import: forces by mark and stress ratios passed')
}
