import assert from 'node:assert/strict'
import {drawingSet,reports,holesIn,assemblies,partMarks} from '../client/drawingSet.js'
import {shearTab,splice,cutBack} from '../client/connLib.js'
import {catalog as profiles} from '../client/catalog.js'
// Minimal jointRow (same as the app) for k 4,5,6
function jointRow(k,a){let [x,y,z,w,h,t,c,r,u,v,d,l,b,f,axis]=a
 let dims=k===4?[w,h,t]:k===6?[f,b,f]:[Math.max(0,(c-1)*u+2*d),Math.max(0,(r-1)*v+2*d),l+1.3*d]
 if(axis===1)dims.reverse();if(axis===2)[dims[1],dims[2]]=[dims[2],dims[1]]
 let [W,H,D]=dims.map(n=>n/1000);return [k,x,y-H/2,z,W,H,D,null,a]}
let mark=0
const M=(a)=>Object.assign(a,{mark:++mark,group:0,holes:[]})
let rows=[M([0,0,0,0,.3,3.5,.3,'HEB 300']),M([0,6,0,0,.3,3.5,.3,'HEB 300']),M([0,0,3.5,0,.3,3.5,.3,'HEB 300']),M([1,3,3.1,0,5.7,.4,.18,'IPE 400']),M([1,3,6.6,0,5.7,.4,.18,'IPE 400'])]
const made=[],cuts=[]
for(const b of rows.filter(p=>p[0]===1))for(const s of [1,-1]){const r=shearTab(b,profiles,s);r.rows.forEach(m=>made.push({...m,tag:'ST:'+b.mark+':'+s}));cuts.push(r.cut)}
const sp=splice(rows[0],rows[2],profiles);sp.rows.forEach(m=>made.push({...m,tag:'SP:1:3'}))
rows=cutBack(rows,cuts)
for(const m of made)rows.push(Object.assign(jointRow(m.k,m.a.slice()),{mark:++mark,group:0,holes:[],connLib:m.tag}))
rows.axes={x:[0,6],z:[0],show:true}
// F marks: equal geometry
const ref={byMark:new Map(),groups:new Map(),assemblies:new Map()}
const types=new Map();for(const p of rows){const k=JSON.stringify([p[0],p[7],p.slice(4,7).map(v=>+v.toFixed(4)),p[8]?.slice(3)]);if(!types.has(k))types.set(k,'F'+String(types.size+1).padStart(3,'0'));ref.byMark.set(p.mark,types.get(k))}
// beam web holes from fin plate bolts
const beam=rows.find(p=>p[0]===1)
const h=holesIn(beam,rows)
assert.equal(h.length,8,'4 bolts at each end')
assert(h.every(x=>x.d===22&&x.n===2))
// column flange holes from splice
const col=rows.find(p=>p.mark===1)
assert.equal(holesIn(col,rows).length,8)
const {list}=assemblies(rows,ref)
assert(list.some(a=>a.mark==='B1'&&a.instances.length===2),'two identical beam assemblies')
const set=drawingSet(rows,ref,profiles,{project:'Test',date:'2026-12-15'})
assert(set.sheets.length>=6)
for(const s of set.sheets){assert(s.svg.startsWith('<svg'));assert(!s.svg.includes('NaN'),s.id+' NaN');assert(!s.svg.includes('undefined'),s.id+' undefined')}
const r=reports(rows,ref,profiles)
assert(r.bolt.length>1&&r.mass.length>2&&r.part.length>3&&r.assembly.length>2)
const bolts=r.bolt.slice(1).reduce((n,b)=>n+b[2],0)
assert.equal(bolts,16+16)
import {writeFileSync,mkdirSync} from 'node:fs'
mkdirSync('/tmp/sheets',{recursive:true})
set.sheets.forEach((s,i)=>writeFileSync('/tmp/sheets/'+String(i).padStart(2,'0')+'_'+s.id+'.svg',s.svg))
console.log('Drawing set: '+set.sheets.length+' sheets, holes, assemblies and reports passed')
import {nc1Files} from '../client/drawingSet.js'
const nc=nc1Files(rows,ref,profiles)
assert(nc.length>=4)
const beamNC=nc.find(([,t])=>t.includes('IPE 400'))[1]
assert(beamNC.startsWith('ST\r\n')&&beamNC.trimEnd().endsWith('EN'))
const web=beamNC.split('\r\n').filter(l=>/^  v/.test(l))
assert.equal(web.length,8,'8 web holes in the beam')
assert(web.every(l=>/^  v\s+[\d.]+s\s+[\d.]+\s+22\.00$/.test(l)),web[0])
const colNC=nc.filter(([,t])=>t.includes('HEB 300')).map(([,t])=>t).find(t=>t.includes('\r\n  o'))
assert(colNC,'flange holes on the spliced column')
const plateNC=nc.find(([,t])=>t.includes('PL10*290'))[1]
assert.equal(plateNC.split('\r\n').filter(l=>/^  v/.test(l)).length,4)
console.log('DSTV NC1: '+nc.length+' files with web, flange and plate holes passed')
import {cleanSheets,dimValue} from '../client/drawingSet.js'
{
 const s=cleanSheets({marks:{B1:[{type:'dim',x1:10,y1:10,x2:50,y2:10,scale:25},{type:'cloud',x:5,y:5,w:20,h:10},{type:'dim',x1:-1,y1:0,x2:1,y2:1,scale:1},{type:'bad'}]},template:{company:'Acme Steel',drawn:'Drafter',checked:5}})
 assert.equal(s.marks.B1.length,2);assert.deepEqual(s.template,{company:'Acme Steel',drawn:'Drafter'})
 assert.equal(dimValue(s.marks.B1[0]),1000)
 rows.sheets=s
 const set2=drawingSet(rows,ref,profiles,{project:'Test',date:'2026-12-15'})
 const b1=set2.sheets.find(x=>x.id==='B1').svg
 assert(b1.includes('>1000<')&&b1.includes('Acme Steel')&&b1.includes('Drafter')&&b1.includes('stroke="#c0392b" stroke-width=".35"'))
 assert(!b1.includes('NaN'))
 delete rows.sheets
 console.log('Drawing editor markup: dimensions, clouds and template passed')
}
import {applyMoves,tokens} from '../client/drawingSet.js'
{
 const body='<rect x="10" y="10" width="5" height="5"/><text x="12" y="30" font-size="3">A&lt;</text><line x1="100" y1="100" x2="120" y2="100"/><svg x="50" y="50" width="10" height="10"><rect x="0" y="0"/></svg><path d="M5 5 a1 1 0 0 1 2 0"/>'
 assert.equal(tokens(body).length,5)
 const moved=applyMoves(body,[{x:0,y:0,w:40,h:40,dx:100,dy:5}])
 assert.equal((moved.match(/translate\(100 5\)/g)||[]).length,3,'rect, text and path move; line and svg stay')
 assert(moved.includes('<line x1="100"')&&!moved.includes('translate(100 5)"><line'))
 rows.sheets={moves:{B1:[{x:0,y:0,w:270,h:140,dx:10,dy:20}]}}
 const s3=drawingSet(rows,ref,profiles,{project:'T',date:'2026-12-15'}).sheets.find(x=>x.id==='B1').svg
 assert(s3.includes('translate(10 20)')&&!s3.includes('NaN'))
 delete rows.sheets
 console.log('Moving views passed')
}
import {levels,gridLines,planSheet,gridElevationSheet} from '../client/drawingSet.js'
import {parse,buildRows} from '../client/assistant.js'
{
 const b=buildRows(parse('3 floors 4x3 bays every 6 m with bracing'))
 const r2=Object.assign(b,{axes:{show:false}})
 assert.deepEqual(levels(r2),[3.5,7,10.5])
 const g=gridLines(r2);assert.deepEqual([g.x.length,g.z.length],[5,4])
 const ref2={byMark:new Map(),groups:new Map(),assemblies:new Map()}
 const set=drawingSet(r2,ref2,profiles,{project:'T',date:'2026-12-15',include:{ga:true,assemblies:false,parts:false}})
 const ids=set.sheets.map(s=>s.id)
 assert.equal(ids.filter(i=>i.startsWith('GA-P')).length,3)
 assert.equal(ids.filter(i=>i.startsWith('GA-E')).length,9)
 for(const s of set.sheets){assert(!s.svg.includes('NaN'),s.id);assert(!s.svg.includes('undefined'),s.id)}
 const p1=set.sheets.find(s=>s.id==='GA-P01').svg
 assert(p1.includes('>6000<')&&p1.includes('>24000<')&&p1.includes('+3.500'),'grid chain and level')
 const e1=set.sheets.find(s=>s.id==='GA-E01').svg
 assert(e1.includes('+10.500'),'levels on elevation')
 r2.sheets={template:{company:'Acme',approved:'Lead',client:'Client Co',notes:'All bolts 8.8\nSteel S355',logo:'data:image/png;base64,iVBORw0KGgo='}}
 const s3=drawingSet(r2,ref2,profiles,{project:'T',date:'2026-12-15',include:{ga:true,assemblies:false,parts:false}}).sheets
 const ga=s3.find(s=>s.id==='GA-P01').svg
 assert(ga.includes('All bolts 8.8')&&ga.includes('<image href="data:image/png')&&ga.includes('Client Co'))
 for(const [i,s] of s3.entries())writeFileSync('/tmp/sheets/ga_'+i+'_'+s.id+'.svg',s.svg)
 console.log('GA plans per level, grid elevations and company template passed')
}
