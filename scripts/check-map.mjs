import assert from 'node:assert/strict'
import {plateRows,mapSVG,mapUI} from '../client/inspectionMap.js'
const plate={mark:'P1',draft:true,size_mm:[100,100,10],holes_mm:[[10,10,8],[30,90,8],[50,50,8]]}
const values=[{key:'P1/H1',measured:[10,10,8],offset:0,delta:0,outside:false},{key:'P1/H2',measured:[32,89,9],offset:Math.sqrt(5),delta:1,outside:true}]
const by=new Map(values.map(v=>[v.key,v]))
const rows=plateRows(plate,by)
assert.deepEqual(rows.map(r=>r.state),['WITHIN','OUTSIDE','MISSING'])
const svg=mapSVG(plate,rows,1)
assert(svg.includes('ΔX 2.0000')&&svg.includes('ΔY -1.0000')&&svg.includes('ΔØ 1.0000'))
const ys=Array.from(svg.matchAll(/cy="([^"]+)"/g),v=>+v[1]);assert(Math.abs(ys[0]-291)<1e-9&&Math.abs(ys[1]-75)<1e-9)
assert(plateRows({...plate,draft:false},by).every(r=>r.state==='EXCLUDED'))
assert.throws(()=>mapSVG({...plate,mark:'<script>'},rows))
const nodes=[]
globalThis.Option=class{}
let output
const el=tag=>{const n={tag,append(){},add(){},replaceChildren(){this.selectedIndex=0}};nodes.push(n);return n}
const report={plates:[plate]}
const render=mapUI({el,button:(_,fn)=>Object.assign(el('button'),{fn}),t:(_,e)=>e,current:()=>report,download:(_,data)=>output=data})
render(report,{values})
nodes.at(-1).fn()
assert(output.includes('H2 · OUTSIDE'))
render(report,null)
nodes.at(-1).fn()
assert(output.includes('MISSING 3')&&!output.includes('ΔX'))
render(null,null)
assert(nodes[0].hidden)
