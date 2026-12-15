import assert from 'node:assert/strict'
import {parse,validSpec,buildRows} from '../client/assistant.js'
let s=parse('مبنى ٣ طوابق 4x3 فتحات كل 6 متر ارتفاع الطابق 3.5 أعمدة HEB 300 كمرات IPE 400 مع وصلات وبلاطات وتربيط')
assert.deepEqual([s.kind,s.floors,s.nx,s.nz,s.spanX,s.height,s.column,s.beam],['frame',3,4,3,6,3.5,'HEB 300','IPE 400'])
assert(s.basePlates&&s.shearTabs&&s.splices&&s.slab&&s.bracing&&!s.stiffeners)
assert(validSpec(s))
s=parse('Hangar 24x40 m, height 8, frames every 6 m')
assert.deepEqual([s.kind,s.width,s.length,s.height,s.spacing],['hangar',24,40,8,6])
s=parse('בניין 2 קומות 3x2 מפתחים כל 5 מ׳ עמודים HEA 260 קורות IPE 300 עם חיבורים ומומנט')
assert.deepEqual([s.floors,s.nx,s.nz,s.spanX,s.column,s.beam,s.stiffeners],[2,3,2,5,'HEA 260','IPE 300',true])
s=parse('office 24x18 m, 2 floors, span 6 m, W14x90 columns, W18x50 beams')
assert.deepEqual([s.nx,s.nz,s.column,s.beam],[4,3,'W14x90','W18x50'])
// Rows: geometry only
const f=parse('3 floors 4x3 bays every 6 m with slabs')
const rows=buildRows(f)
assert.equal(rows.filter(r=>r[0]===0).length,3*5*4)
assert.equal(rows.filter(r=>r[0]===1).length,3*4*4)
assert.equal(rows.filter(r=>r[0]===2).length,3*5*3)
assert.equal(rows.filter(r=>r[0]===3).length,3)
assert.equal(new Set(rows.map(r=>r.mark)).size,rows.length)
console.log('Design assistant: Arabic, English and Hebrew descriptions passed')
{
 const e=parse('3 floors, 4x3 bays every 6 m, floor height 3.5, columns HEB 300, beams IPE 400, with connections')
 assert.deepEqual([e.column,e.beam],['HEB 300','IPE 400'])
 console.log('English prefix roles passed')
}
{
 const st=parse('درج عرض 1.2 ارتفاع 3.2 و18 درجة')
 assert.deepEqual([st.kind,st.width,st.height,st.steps],['stairs',1.2,3.2,18]);assert(validSpec(st));assert(buildRows(st).length>18)
 const r=parse('Handrail length 9 m height 1.1')
 assert.deepEqual([r.kind,r.length,r.height],['rail',9,1.1]);assert(validSpec(r));assert(buildRows(r).length>=6)
 const pc=parse('مبنى خرسانة مسبقة الصب طابقين 3x2 فتحات كل 7.2 متر ارتفاع 4')
 assert.deepEqual([pc.kind,pc.floors,pc.nx,pc.nz,pc.spanX,pc.height],['precast',2,3,2,7.2,4]);assert(validSpec(pc))
 const rows=buildRows(pc)
 assert(rows.every(p=>p.grade==='C50/60'&&/^Precast/.test(p.finish)))
 assert.equal(rows.filter(p=>p[0]===0&&p.finish==='Precast').length,2*4*3)
 const planks=rows.filter(p=>p[0]===3)
 assert(planks.every(p=>p[6]<=1.2))
 console.log('Stairs, handrails and precast passed')
}
{
 const sp=parse('درج حلزوني قطر 2 ارتفاع 3.4 و18 درجة')
 assert.deepEqual([sp.kind,sp.diameter,sp.height,sp.steps],['spiral',2,3.4,18]);assert(validSpec(sp))
 const rows=buildRows(sp)
 assert.equal(rows.filter(r=>r[0]===4).length,18);assert.equal(rows.filter(r=>r[7]==='CHS 48.3x3.2').length,18)
 const top=rows.filter(r=>r[7]==='CHS 48.3x3.2').at(-1);assert(Math.abs(top[2]-3.4)<1e-9)
 const hg=parse('هنجر 20x36 متر ارتفاع 7 مع تكسية ساندويتش');assert(hg.cladding)
 const hr=buildRows(hg);assert.equal(hr.filter(r=>r.finish==='Cladding').length,2+2+4)
 {const {miterEdges,validMiter}=await import('../client/sections.js'),g=hr.filter(r=>r.miter)
  assert.equal(g.length,4);assert(g.every(validMiter))
  // Each gable panel is full height at the ridge and drops by the rise toward the eaves.
  for(const p of g){const inner=Math.sign(-p[1])*.5,ridge=miterEdges(p,inner)[1],eave=miterEdges(p,-inner)[1];assert(Math.abs(ridge-p[5])<1e-9&&Math.abs(ridge-eave-hg.rise*(p[4])/(hg.width/2))<1e-6,'gable '+[ridge,eave])}}
 const pc=buildRows(parse('مبنى خرسانة مسبقة الصب طابقين 3x2 فتحات كل 7.2 متر ارتفاع 4'))
 assert.equal(pc.filter(r=>r.finish==='Precast corbel').length,2*4*2*2)
 console.log('Spiral stairs, cladding and precast corbels passed')
}
