import assert from 'node:assert/strict'
import {toRow,sectionFrom,principal} from '../client/ifcImport.js'
assert.equal(sectionFrom('Beam X P12 IPE 400'),'IPE 400')
assert.equal(sectionFrom('HEB300'),'HEB 300')
assert.equal(sectionFrom('W14X90'),'W14x90')
assert.equal(sectionFrom('nothing'),null)
// Box points helper: centre, size, then optional rotation of the long axis.
function box(c,s,dir=[1,0,0]){
 const pts=[],u=dir,up=[0,1,0],side=[u[1]*up[2]-u[2]*up[1],u[2]*up[0]-u[0]*up[2],u[0]*up[1]-u[1]*up[0]]
 // build an orthonormal frame with u along the length
 const sl=Math.hypot(...side)||1,sd=side.map(x=>x/sl),uu=[sd[1]*u[2]-sd[2]*u[1],sd[2]*u[0]-sd[0]*u[2],sd[0]*u[1]-sd[1]*u[0]]
 for(let i=0;i<=10;i++)for(const a of [-1,1])for(const b of [-1,1]){const t=(i/10-.5)*s[0];pts.push(...[0,1,2].map(k=>c[k]+u[k]*t+uu[k]*a*s[1]/2+sd[k]*b*s[2]/2))}
 return pts
}
let r=toRow('column',box([2,1.5,3],[3,.3,.3],[0,1,0]),'HEB 300')
assert.deepEqual(r.row.slice(0,4),[0,2,0,3]);assert.equal(r.row[7],'HEB 300')
r=toRow('beam',box([3,3.3,0],[5.7,.4,.18]),'IPE 400')
assert.equal(r.row[0],1);assert(Math.abs(r.row[4]-5.7)<1e-6);assert(Math.abs(r.row[2]-3.1)<1e-6);assert.equal(r.angle,0)
r=toRow('beam',box([0,3.3,3],[5.7,.4,.18],[0,0,1]),'IPE 400')
assert.equal(r.row[0],2);assert(Math.abs(r.row[6]-5.7)<1e-6)
const a=30*Math.PI/180
r=toRow('member',box([2,2,0],[4,.1,.1],[Math.cos(a),Math.sin(a),0]),'CHS 114.3x5')
assert.equal(r.row[0],1);assert(Math.abs(r.pitch-30)<.01,r.pitch);assert(Math.abs(r.angle)<.01);assert(Math.abs(r.row[4]-4)<1e-3)
// sloped and turned in plan: direction (cos p cos y, sin p, -cos p sin y)
const p=20*Math.PI/180,y=40*Math.PI/180
r=toRow('member',box([0,2,0],[5,.1,.1],[Math.cos(p)*Math.cos(y),Math.sin(p),-Math.cos(p)*Math.sin(y)]),null)
assert(Math.abs(r.pitch-20)<.05&&Math.abs(r.angle-40)<.05,r.pitch+' '+r.angle)
r=toRow('plate',box([1,1,1],[.4,.3,.02],[1,0,0]),null)
assert.equal(r.row[8][14],0);assert.deepEqual(r.row[8].slice(3,6),[400,300,20])
console.log('IFC import geometry: columns, beams, braces, turned members and plates passed')
