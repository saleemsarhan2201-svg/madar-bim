import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {building,buildingFiles,defaults} from '../client/building.js'
import {auditEnds} from '../client/endAudit.js'
import {follow} from '../client/links.js'
import {matPlan} from '../client/autoMat.js'
for(const name of ['app','app-he','app-en']){
 const code=readFileSync('client/'+name+'.js','utf8')
 assert(code.includes('studio({action,jointRow'))
 const {jointRow,validJoint}=Function(code.slice(code.indexOf('function validJoint('),code.indexOf('function renderJoint('))+';return {jointRow,validJoint}')()
 const rows=building([],defaults,0,jointRow)
 assert.equal(rows.length,53)
 assert.equal(rows.filter(p=>p.cage).length,42)
 assert.equal(rows.filter(p=>matPlan(p)).length,11)
 const files=new Map(buildingFiles(rows))
 assert.equal(files.size,7)
 rows.at(-1)[4]+=2
 assert.notEqual(new Map(buildingFiles(rows)).get('parts-register.csv'),files.get('parts-register.csv'))
 for(let k=1;k<=25;k++){
 const v=defaults.slice();v[6]=.65;v[8]=.8
 const frame=building(rows,v,k,jointRow)
 assert.equal(frame.length,101)
 assert(frame.every(p=>p.group===2))
 assert(frame.filter(p=>p.host).every(validJoint))
 assert.equal(auditEnds(follow(frame,jointRow)).issues.length,0)
 assert.equal(new Set([...rows,...frame].map(p=>p.mark)).size,154)
 }
 assert.throws(()=>building([],defaults.map((v,i)=>i===0?1.5:v),0,jointRow))
 assert.throws(()=>building([],defaults.map((v,i)=>i<3?20:v),1,jointRow))
}
const src=readFileSync('client/app.js','utf8')
const jr=Function(src.slice(src.indexOf('function jointRow('),src.indexOf('function jointData('))+';return jointRow')()
const named=building([],defaults,1,jr,{name:'IPE 300',h:300,b:150})
assert(named.filter(p=>[1,2].includes(p[0])).every(p=>p[7]==='IPE 300'&&p[5]===.3))
assert.equal(auditEnds(named).issues.length,0)
import {resizeStory} from '../client/building.js'
for(const mode of [0,1]){
 const a=building([],defaults,mode,jr),other=building(a,defaults,0,jr)
 const b=resizeStory([...a,...other],1,0,4.2,jr)
 assert.equal(b.at(-1),other.at(-1))
 assert(Math.abs(a.find(p=>p[0]===0)[5]-3.22)<1e-6)
 assert(Math.abs(b.find(p=>p[0]===0)[5]-4.02)<1e-6)
 assert.equal(b[0][2],a[0][2])
 assert.equal(auditEnds(b).issues.length,0)
 const upper=b.find(p=>p.group===1&&p[0]===0&&p.level>0)
 assert(Math.abs(upper.level-4.2)<1e-6)
 const c=resizeStory(b,1,upper.level,3,jr)
 assert(Math.abs(c[a.length-1][2]+defaults[9]-7.2)<1e-6)
 for(const h of [NaN,0,.4,501])assert.throws(()=>resizeStory(a,1,0,h,jr))
}
import {distances} from '../client/building.js'
assert.deepEqual(distances('٤٫٢، ٣٫٤',2,'Y'),[4.2,3.4])
for(const v of ['5,','', '3,0','Infinity','3,4,5'])assert.throws(()=>distances(v,2,'X'))
for(const mode of [0,1]){
 const rows=building([],defaults,mode,jr,null,['4,6','3,5','4.2,3.4'])
 const files=new Map(buildingFiles(rows))
 assert(files.get('grid.csv').includes('Y,3,7.6,3400'))
 assert(files.get('side-elevation.svg').includes('Z / Y'))
 assert.equal(rows.find(p=>p[0]===0&&p.level>0).level,4.2)
 assert.equal(new Set(rows.filter(p=>p[0]===1).map(p=>p[4])).size,2)
 assert.equal(rows.at(-1)[4],10.45)
 assert.equal(auditEnds(rows).issues.length,0)
 assert.throws(()=>building([],defaults,mode,jr,null,['4,498',4,3]))
}
import {resizeBay} from '../client/building.js'
for(const mode of [0,1]){
 const original=building([],defaults,mode,jr)
 const a=resizeBay(original,1,1,0,5,6,jr)
 const b=resizeBay(a,1,3,4,8,3,jr)
 const expected=building([],defaults,mode,jr,null,['6,5','4,3',3.4])
 assert.equal(auditEnds(b).issues.length,0)
 assert.equal(original.at(-1)[4],10.45)
 b.forEach((p,i)=>p.slice(1,7).forEach((x,j)=>assert(Math.abs(x-expected[i][j+1])<1e-7)))
 for(const width of [1,NaN,600])assert.throws(()=>resizeBay(a,1,1,0,6,width,jr))
}
