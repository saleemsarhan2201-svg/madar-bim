import assert from 'node:assert/strict'
import {shearTab,splice,findSplices,cutBack} from '../client/connLib.js'
import {catalog} from '../client/catalog.js'
const profiles=catalog
const beam=Object.assign([1,3,3.1,0,5.7,.4,.18,'IPE 400'],{mark:5})
for(const sign of [1,-1]){
 const r=shearTab(beam,profiles,sign)
 assert(!r.skip,r.skip)
 const [plate,bolts,w1,w2]=r.rows
 assert.equal(plate.k,4);assert.equal(bolts.k,5);assert.equal(w1.k,6)
 const end=3+sign*2.85
 // plate spans from the support face back into the beam
 assert(Math.abs(plate.a[0]-(end-sign*.055))<1e-9)
 // plate sits against the web, bolts pass through web and plate
 const tw=8.6
 assert(Math.abs(plate.a[2]*1000-(tw+10)/2)<1e-6)
 assert(Math.abs(bolts.a[2]*1000-5)<1e-6)
 assert(bolts.a[7]>=2&&bolts.a[7]<=6)
 // plate fits inside the clear web depth
 const [h,,,tf]=profiles['IPE 400']
 assert(plate.a[4]<=h-2*tf-2*Math.max(15,tf))
 const cut=cutBack([beam],[r.cut])[0]
 assert(Math.abs(cut[4]-5.685)<1e-9)
 assert(Math.abs((cut[1]+sign*cut[4]/2)-(end-sign*.015))<1e-9)
}
const z=Object.assign([2,0,3.1,3,.18,.4,5.7,'IPE 400'],{mark:8})
const rz=shearTab(z,profiles,1)
assert.equal(rz.rows[0].a[14],1)
assert(Math.abs(rz.rows[0].a[2]-(3+2.85-.055))<1e-9)
assert(shearTab(Object.assign(beam.slice(),{angle:30}),profiles,1).skip)
assert(shearTab(Object.assign([1,0,0,0,5,.2,.2,'RHS 200x100x5'],{mark:9}),profiles,1).skip)
const a=Object.assign([0,0,0,0,.3,3.5,.3,'HEB 300'],{mark:1}),b=Object.assign([0,0,3.5,0,.3,3.5,.3,'HEB 300'],{mark:3})
assert.equal(findSplices([a,b,Object.assign([0,1,3.5,0,.3,3.5,.3,'HEB 300'],{mark:4})]).length,1)
const s=splice(a,b,profiles)
assert.equal(s.rows.length,6)
for(const r of s.rows.filter(r=>r.k===4))assert(Math.abs(Math.abs(r.a[2])*1000-(150+10))<1e-6)
for(const r of s.rows.filter(r=>r.k===5)){assert.equal(r.a[6],2);assert(Math.abs(Math.abs(r.a[2])*1000-(150-19+(19+20)/2))<1e-6)}
console.log('Connection library: shear tabs, cut-back and splices passed')
import {findFlangeBeams,stiffeners,gusset} from '../client/connLib.js'
{
 const col=Object.assign([0,0,0,0,.3,4,.3,'HEB 300'],{mark:1})
 const bz=Object.assign([2,0,3.2,.15+2.85,.18,.4,5.7,'IPE 400'],{mark:2})
 const found=findFlangeBeams([col,bz])
 assert.equal(found.length,1);assert.equal(found[0][1],-1)
 const st=stiffeners(bz,col,profiles)
 assert.equal(st.rows.length,4)
 for(const r of st.rows){assert.equal(r.a[14],2);assert(Math.abs(r.a[4]-(300-2*19))<1e-9);assert(Math.abs(r.a[1]-3.2-.0135/2)<1e-9||Math.abs(r.a[1]-3.6+.0135/2)<1e-9)}
 const brace=Object.assign([1,2,1,0,4,.2,.1,'HEA 100'],{mark:3,pitch:30})
 const g=gusset(brace,profiles,1)
 assert.equal(g.rows.length,2);assert.equal(g.rows[1].pitch,30)
 const end=[2+2*Math.cos(Math.PI/6),1.1+2*Math.sin(Math.PI/6)]
 assert(Math.hypot(g.rows[0].a[0]-end[0],g.rows[0].a[1]-end[1])<.07,'gusset at brace end')
 assert(gusset(Object.assign(brace.slice(),{mark:4}),profiles,1).skip,'needs slope')
 console.log('Column stiffeners and brace gussets passed')
}
import {momentPlate} from '../client/connLib.js'
{
 const beam=Object.assign([1,3,3.1,0,5.7,.4,.18,'IPE 400'],{mark:5})
 const r=momentPlate(beam,profiles,1)
 assert(!r.skip,r.skip)
 const [plate,b1,b2]=r.rows
 assert.equal(plate.a[14],1);assert(plate.a[4]>400+100)
 // plate sits inside the original beam end, beam is cut back by its thickness
 assert(Math.abs(plate.a[0]-(5.85-plate.a[5]/2000))<1e-9)
 assert.equal(r.cut.gap,plate.a[5]/1000)
 // bolt rows straddle each flange
 const [,,,tf]=profiles['IPE 400']
 for(const b of [b1,b2]){const y=b.a[1]-3.3,rows=[y-b.a[9]/2000,y+b.a[9]/2000];assert(Math.abs(Math.abs(y)-(.2-tf/2000))<1e-9);assert(rows.some(v=>Math.abs(v)>.2)&&rows.some(v=>Math.abs(v)<.2-tf/1000))}
 console.log('Extended moment end plate passed')
}
import {findPurlinSeats,purlinCleat,findColumnTops,capPlate,corbel} from '../client/connLib.js'
import {generate} from '../client/assembly.js'
{
 const hangar=generate(2,{x:0,y:0,z:0,w:20,d:30,h:6,r:2,b:5,n:8},null,profiles).map((r,i)=>Object.assign(r,{mark:i+1}))
 const seats=findPurlinSeats(hangar)
 assert(seats.length>=5*6-2,'purlins on every frame: '+seats.length)
 const c=purlinCleat(...seats[0],profiles);assert.equal(c.rows.length,2)
 const tops=findColumnTops([Object.assign([0,0,0,0,.3,3,.3,'HEB 300'],{mark:1}),Object.assign([0,0,3,0,.3,3,.3,'HEB 300'],{mark:2})])
 assert.equal(tops.length,1);assert.equal(tops[0].mark,2)
 const cp=capPlate(tops[0],profiles);assert(Math.abs(cp.rows[0].a[1]-(6+.0075))<1e-9)
 const cb=corbel(Object.assign([0,0,0,0,.3,4,.3,'HEB 300'],{mark:3}),profiles,1,{level:3})
 assert.equal(cb.rows.length,2);assert(Math.abs(cb.rows[0].a[2]-(.15+.125))<1e-9)
 console.log('Purlin cleats, cap plates and corbels passed')
}
import {clipAngles,findBeamSplices,beamSplice,baseStiffeners} from '../client/connLib.js'
{
 // Corner of the angle (legs along +x and +z from it) after turning about Y, in world coordinates.
 const corner=(m,deg)=>{const a=deg*Math.PI/180,x=-m[4]/2,z=-m[6]/2;return [m[1]+x*Math.cos(a)+z*Math.sin(a),m[3]-x*Math.sin(a)+z*Math.cos(a)]}
 const tw=profiles['IPE 400'][2]/1000
 for(const [kind,sign] of [[1,1],[1,-1],[2,1],[2,-1]]){
  const beam=Object.assign(kind===1?[1,3,3.1,0,5.7,.4,.18,'IPE 400']:[2,0,3.1,3,.18,.4,5.7,'IPE 400'],{mark:7})
  const r=clipAngles(beam,profiles,sign)
  assert(!r.skip,r.skip)
  const angles=r.rows.filter(x=>x.member),face=(kind===1?3:3)+sign*2.85
  assert.equal(angles.length,2)
  for(const [i,a] of angles.entries()){
   const [cx,cz]=corner(a.member,a.angle),side=i===0?1:-1
   const along=kind===1?cx:cz,across=kind===1?cz:cx
   assert(Math.abs(along-face)<1e-6,'corner on the support face '+kind+' '+sign+' '+along)
   assert(Math.abs(across-side*tw/2)<1e-6,'corner on the web '+kind+' '+sign+' '+across)
  }
 }
 const a=Object.assign([1,3,3.1,0,6,.4,.18,'IPE 400'],{mark:1}),b=Object.assign([1,9,3.1,0,6,.4,.18,'IPE 400'],{mark:2})
 const pairs=findBeamSplices([a,b]);assert.equal(pairs.length,1)
 const sp=beamSplice(a,b,profiles);assert.equal(sp.rows.filter(x=>x.k===4).length,4);assert.equal(sp.rows.filter(x=>x.k===5).length,6)
 const col=Object.assign([0,0,0,0,.3,3.5,.3,'HEB 300'],{mark:3})
 const plate=Object.assign([7,0,-.025,0,.4,.5,.4,null,[0,-.0125,0,400,450,25,2,2,300,300,24,500,250,8,2]],{mark:4,host:3,end:-1})
 const st=baseStiffeners(plate,col,profiles);assert.equal(st.rows.length,2);assert(Math.abs(Math.abs(st.rows[0].a[2])-(.15+.075/2))<1e-9)
 console.log('Clip angles, beam splices and base plate stiffeners passed')
}
import {haunch} from '../client/connLib.js'
{
 for(const [kind,sign] of [[1,1],[1,-1],[2,1],[2,-1]]){
  const beam=Object.assign(kind===1?[1,3,3.1,0,5.7,.4,.18,'IPE 400']:[2,0,3.1,3,.18,.4,5.7,'IPE 400'],{mark:9})
  const r=haunch(beam,profiles,sign);assert(!r.skip,r.skip)
  const web=r.rows.filter(x=>!x.pitch),fl=r.rows.find(x=>x.pitch)
  assert.equal(web.length,4)
  // stepped web area equals the triangle
  const area=web.reduce((s,w)=>s+w.a[3]*w.a[4],0),[Lh,Hh]=[web.reduce((s,w)=>s+w.a[3],0),web[0].a[4]*8/7]
  assert(Math.abs(area-Lh*Hh/2)/(Lh*Hh/2)<.02)
  // lower end of the sloped flange at the support face
  const a=fl.pitch*Math.PI/180,yaw=(fl.angle||0)*Math.PI/180,half=fl.a[3]/2000
  const dir=[Math.cos(a)*Math.cos(yaw),Math.sin(a),-Math.cos(a)*Math.sin(yaw)]
  const ends=[1,-1].map(s=>fl.a.slice(0,3).map((v,i)=>v+s*dir[i]*half))
  const low=ends.sort((p,q)=>p[1]-q[1])[0],face=3+sign*2.85
  assert(Math.abs((kind===1?low[0]:low[2])-face)<.01,'low end at the face '+kind+' '+sign)
 }
 console.log('Beam haunch passed')
}
