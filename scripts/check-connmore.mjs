// Seven added library connections: geometry and validity against the real model checker rules.
import assert from 'node:assert/strict'
import {extraKinds,findApex,apex,doubler,embed,endCap,lugs,seat,findSagBays,sagRods} from '../client/connMore.js'
import {findFlangeBeams,cutBack} from '../client/connLib.js'
import {catalog} from '../client/catalog.js'
import {meta} from '../client/assembly.js'
const pr=catalog
assert.equal(extraKinds.length,12)
// Rafters of a 20 m portal: rise 2, meeting at x=0.
const a=Math.atan2(2,10)*180/Math.PI,L=Math.hypot(10,2)
const left=Object.assign([1,-5,7+1-.2,0,L,.4,.18,'IPE 400'],{pitch:a,mark:1}),right=Object.assign([1,5,7+1-.2,0,L,.4,.18,'IPE 400'],{pitch:-a,mark:2})
const ap=findApex([left,right]);assert.equal(ap.length,1)
const r=apex(...ap[0],pr);assert(!r.skip,r.skip)
const pl=r.rows.filter(x=>x.k===4);assert.equal(pl.length,2)
assert(Math.abs(pl[0].a[0]+pl[1].a[0])<1e-9&&Math.abs(Math.abs(pl[0].a[0])-pl[0].a[5]/2000)<1e-9,'plates either side of the ridge')
assert(pl[0].a[4]>400/Math.cos(a*Math.PI/180),'plate covers the sloped cut')
// Cut back along the slope: the end moves back along the rafter axis by the plate thickness.
const cut=cutBack([left,right],r.cuts),endOf=p=>{const q=(p.pitch)*Math.PI/180,s=p[1]<0?1:-1;return [p[1]+s*p[4]/2*Math.cos(q),p[2]+p[5]/2+s*p[4]/2*Math.sin(q)]}
const e0=endOf(left),e1=endOf(cut[0]),th=pl[0].a[5]/1000
assert(Math.abs(Math.hypot(e0[0]-e1[0],e0[1]-e1[1])-th)<1e-6,'cut along axis')
assert(Math.abs(endOf(Object.assign(cut[0].slice(),{pitch:a}))[1]-e1[1])<1e-9)
// Doubler on a column web where a beam frames into the flange.
const col=Object.assign([0,0,0,0,.3,4,.3,'HEB 300'],{mark:3}),beam=Object.assign([2,0,3.6,3.15,.18,.4,6,'IPE 400'],{mark:4})
const fb=findFlangeBeams([col,beam]);assert.equal(fb.length,1)
const db=doubler(fb[0][0],fb[0][1],fb[0][2],pr);assert(!db.skip,db.skip)
assert(Math.abs(db.rows[0].a[0]-(.011/2+db.rows[0].a[5]/2000))<1e-6,'doubler against the web')
// Embed, end cap, lugs, seat.
const b2=Object.assign([1,3,3,0,6,.4,.18,'IPE 400'],{mark:5})
const em=embed(b2,pr,1);assert(!em.skip);assert(em.rows[0].a[0]>6,'embed beyond the end');assert.equal(em.cut.gap,.015)
const tube=Object.assign([0,0,0,0,.2,3,.2,'RHS 200x200x10'],{mark:6})
assert(pr['RHS 200x200x10'],'catalog RHS 200x200x10')
const ec=endCap(tube,pr,1);assert(!ec.skip);assert(Math.abs(ec.rows[0].a[1]-(3+ec.rows[0].a[5]/2000))<1e-9);assert.equal(ec.rows[0].a[14],2)
assert(endCap(b2,pr,1).skip,'I section has no cap')
const ll=lugs(b2,pr);assert.equal(ll.rows.filter(x=>x.k===4).length,2);assert(ll.rows[0].a[1]>3.4)
const st=seat(b2,pr,-1);assert(!st.skip);assert(st.rows[0].a[1]<3&&st.rows[0].a[0]<0.2,'seat under the start end')
// Sag rods across a generated hangar roof.
const {generate}=await import('../client/assembly.js')
const rows=generate(2,{x:0,y:0,z:0,w:20,d:36,h:7,r:2,b:6,n:8},'IPE 400',pr).map((p,i)=>Object.assign(p,{mark:i+1}))
const bays=findSagBays(rows);assert(bays.length>=2,'sag bays '+bays.length)
const sr=sagRods(...bays[0],pr);assert(!sr.skip);assert.equal(sr.rows.length,bays[0][2].length-1)
for(const m of sr.rows){assert.equal(m.member.length,7);assert(Math.abs(m.pitch)<45)}
// Tags survive the model's metadata filter.
for(const tag of ['AP:1:2','DP:3:4','EM:5:1','EC:6:-1','LL:5:1','BT:5:-1','SR:7:8'])assert.equal(meta({connLib:tag}).connLib,tag)
console.log('Apex, doubler, embed, end cap, lugs, seat and sag rods passed')
// Shear check of a fin plate connection: 3 × M20 8.8 against bearing on a 10 mm plate and the web.
{
 const {shearTab}=await import('../client/connLib.js'),{connectionRatios,connectionCapacity}=await import('../client/connMore.js')
 const beam=Object.assign([1,3,3,0,6,.4,.18,'IPE 400'],{mark:9,grade:'S355'})
 const st=shearTab(beam,pr,1);assert(!st.skip)
 const parts=st.rows.map(x=>Object.assign([x.k,...x.a.slice(0,3),.1,.1,.1,null,x.a.slice()],{connLib:'ST:9:1'}))
 const n=st.rows.filter(x=>x.k===5).reduce((a,x)=>a+x.a[6]*x.a[7],0)
 const shear=n*.6*800*245/1.25/1000,bearing=n*2.5*(40/66)*510*20*8.6/1.25/1000
 const cap=connectionCapacity(parts,beam,pr)
 assert(Math.abs(cap[1]-Math.min(shear,bearing))<1e-6||cap[0]==='weld','capacity '+cap+' '+shear+' '+bearing)
 const r=connectionRatios([beam,...parts],new Map([[9,{mark:9,V:cap[1]/2}]]),pr).get(9)
 assert(Math.abs(r.ratio-.5)<1e-9&&r.code==='ST')
 // Lifting lug carries a shackle hole.
 assert.equal(lugs(beam,pr).rows[0].holes.length,1)
 console.log('Connection shear check passed')
}
// Bracing and secondary steel on a generated hangar.
{
 const M=await import('../client/connMore.js'),{buildRows,parse}=await import('../client/assistant.js')
 const jr=(k,a)=>Object.assign([k,a[0],a[1],a[2],.1,.1,.1,null,a])
 const rows=buildRows(parse('Hangar 20x36 m, height 7'),{jointRow:jr})
 assert.equal(M.extraKinds.length,12)
 // A bar between two points has its ends exactly there.
 const ends=m=>{const p=m.member,a=m.angle*Math.PI/180,b=m.pitch*Math.PI/180,d=[Math.cos(a)*Math.cos(b),Math.sin(b),-Math.sin(a)*Math.cos(b)],c=[p[1],p[2]+p[5]/2,p[3]];return [-1,1].map(s=>c.map((v,i)=>v+s*d[i]*p[4]/2))}
 const bays=M.findRoofBays(rows);assert.equal(bays.length,2)
 const wb=M.roofBracing(...bays[0],pr);assert.equal(wb.rows.length,4)
 const [e0,e1]=ends(wb.rows[0]),A=bays[0][0].eaveL,D=bays[0][1].ridge
 assert(Math.hypot(...e0.map((v,i)=>v-A[i]))<1e-4&&Math.hypot(...e1.map((v,i)=>v-D[i]))<1e-4,'roof rod ends '+e0+' '+e1)
 const wl=M.findWallBays(rows);assert.equal(wl.length,4)
 const vb=M.wallBracing(...wl[0],pr);assert(!vb.skip);assert.equal(vb.rows.length,2)
 const gl=M.findGirtLines(rows);assert.equal(gl.length,2);assert.deepEqual(gl.map(g=>g[1]).sort(),[-1,1])
 const gr=M.girts(...gl[0],pr);assert(!gr.skip,gr.skip)
 const rails=gr.rows.filter(r=>r.member);assert(rails.length>=6&&rails.every(r=>r.member[1]<-10),'girts outside the left wall')
 const seats=M.findSagBays?(await import('../client/connLib.js')).findPurlinSeats(rows):[]
 const fb=M.flyBraces(...seats.find(s=>Math.abs(s[0][1])>2&&Math.abs(s[0][1])<9),pr);assert(!fb.skip,fb.skip);assert.equal(fb.rows.length,2)
 const tr=M.findTrusses(rows);assert.equal(tr.length,7)
 const tn=M.nodeGussets(tr[0],pr);assert(tn.rows.filter(r=>r.k===4).length>=7)
 console.log('Roof and wall bracing, girts, fly braces and truss gussets passed')
}
