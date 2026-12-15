import assert from 'node:assert/strict'
import {build} from 'esbuild'
const result=await build({stdin:{contents:"export * from './client/chordReview.js';export {reviewMass} from './client/massReview.js';export * from './client/sectionClass.js';export {beamColumn} from './client/interaction.js';export {auditModes} from './client/modeAudit.js';export * from './client/lateral.js';export * from './client/resistance.js';export * from './client/allModes.js';export {flexural} from './client/stability.js';export * from './client/nodal.js';export * from './client/space.js';export * from './client/spectrum.js'",resolveDir:process.cwd()},bundle:true,format:'esm',write:false})
const {chordRows,floorLimits,tubeShear,reviewMass,sectionClass,classReport,eigenSteps,steelSummary,resistanceUI,momentShear,compression,shearReduction,factor,beamColumn,auditModes,lateral,verifyAreas,allModes,eigen,flexural,nodal,mesh,solve,grossCheck,spectrum,parseSpectrum}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'))
const curve=parseSpectrum('0 0.4\n100 0.4')
const eq=(x,y)=>assert(Math.abs(x-y)<1e-6*Math.max(1,Math.abs(y)),x+' vs '+y)
for(const n of [1,2,3,15,80]){
 const A=Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>i===j?n+2:Math.cos((i+1)*(j+1))))
 for(const {lambda,v} of eigen(A.map(r=>r.slice()))){
  for(let i=0;i<n;i++)eq(A[i].reduce((s,x,j)=>s+x*v[j],0),v[i]*lambda)
 }
}
console.log('Eigenpair residuals passed')
const rows=[]
for(let i=0;i<6;i++)for(let j=0;j<5;j++)for(let k=0;k<4;k++){
 if(k)rows.push([0,i,k-1,j,.2,1,.2])
 if(i)rows.push([1,i-.5,k-.1,j,1,.2,.2])
 if(j)rows.push([2,i,k-.1,j-.5,.2,.2,1])
}
const m=mesh(rows,{},0),full=allModes(m,200,.3,[100,100,100],0,curve,.05)
eq(full.modes.length,270);eq(full.modes.at(-1).percent,100)
const quick=nodal(m,200,.3,[100,100,100],0,curve,.05)
console.log('270 modes',full.base,quick.base)
for(const axis of [0,2]){
 const model=mesh([Object.assign([0,0,0,0,.2,4,.3],{angle:31})],{},0)
 const args=[model,200,.3,[100],axis,curve,.05]
 const a=allModes(...args),b=nodal(...args)
 eq(a.base,b.base)
 a.nodes[1].forEach((x,i)=>eq(x,b.nodes[1][i]))
}
const big=[]
for(let i=0;i<6;i++)for(let j=0;j<5;j++)for(let k=0;k<100;k++){
 if(k)big.push([0,i,k-1,j,.2,1,.2])
 if(i)big.push([1,i-.5,k-.1,j,1,.2,.2])
 if(j)big.push([2,i,k-.1,j-.5,.2,.2,1])
}
for(let k=0;k<99;k++)for(let i=0;i<5;i++)for(let j=0;j<5&&big.length<9000;j++)big.push(Object.assign([1,i+.5,k+.4,j,Math.SQRT2,.2,.2],{pitch:45}))
const max=mesh(big,{},0)
assert.equal(max.nodes.length,3000);assert.equal(max.bars.length,9000)
const {reactions}=solve(max,200,.3,max.nodes.map(v=>[0,v.y===99?-1:0,0]))
eq(max.fixed.reduce((s,i)=>s+reactions[6*i+1],0),30)
console.log('3000 nodes 9000 members passed')
const f=[0,50,100,0,0,0,250,-50,-100,0,0,0]
const check=verifyAreas(.002,f,250,1,[1000,400,1.25,500,500])
eq(check[1],288);eq(check[7],125/Math.sqrt(3))
assert.equal(check.at(-1),'OVER')
assert.throws(()=>verifyAreas(.002,f,250,1,[2200,400,1.25,500,500]))
console.log('Net area and shear checks passed')
const vertical=allModes(mesh([[0,0,0,0,.2,4,.3]],{},0),200,.3,[100],1,curve,.05)
eq(vertical.base,40);eq(vertical.nodes[1][5],40*4*1000/(200e6*.06))
console.log('Vertical spectrum passed')
const lt=lateral(150,1000,250,250,'b',1)
eq(lt[0],1);eq(lt[1],1/(1.136+Math.sqrt(1.136**2-1)))
assert.equal(lt.at(-1),'OVER')
assert.throws(()=>lateral(90,1000,250,-1,'b',1))
console.log('LTB checks passed')
const checkInteraction=chi=>beamColumn(100,20,10,500,400,250,1,[1000,500,chi,1,.5,.6,1])
checkInteraction(.8).slice(0,5).forEach((v,i)=>eq(v,[200,125,.34,.39,.39][i]))
assert.throws(()=>checkInteraction(1.1))
const testBasis=data=>auditModes({floors:[[1,[1]]],free:[],bars:[]},200,.3,[9.80665],'XYZ',curve,.05,new Blob([new Float64Array(data)]))
await assert.rejects(testBasis([]),/File size/)
await assert.rejects(testBasis(Array(21).fill(NaN)),/λ/)
await assert.rejects(testBasis([1,2,3,1,...Array(17).fill(0)]),/Kφ/)
const single=mesh([[0,0,0,0,.2,4,.3]],{},0)
const shared={solve:factor(single,200,.3),tick(){}}
for(const axis of [0,1,2]){
 const args=[single,200,.3,[100],axis,axis===1?[[0,.2],[100,.2]]:curve,.05]
 const x=nodal(...args,shared)
 eq(x.coverage,100)
 eq(x.base,allModes(...args).base)
}
eq(compression(.01,-1775,355,1)[2],.5)
assert.equal(compression(.01,-3551,355,1)[3],'OVER')
assert.equal(compression(.01,100,355,1)[3],'N/A')
assert.throws(()=>compression(0,-1,355,1))
eq(shearReduction(.5,0),0)
eq(shearReduction(.75,0),.25)
eq(shearReduction(1,0),1)
assert.equal(shearReduction(1.1,0),'OVER')
assert.equal(shearReduction(.7,1),'TORSION')
const mv=V=>momentShear(1000,4000,10,355,1,V,100,330)
eq(mv(50)[2],355)
eq(mv(75)[2],319.5)
assert.equal(mv(75)[4],'OVER')
assert.equal(mv(101)[4],'V OVER')
assert.throws(()=>momentShear(1,4000,10,355,1,0,100,10))
const fields=[]
const checks=resistanceUI({form:{},el:(tag,_)=>{const field={style:{}};if(tag==='textarea')fields.push(field);return field},t:x=>x,bars:[{p:{mark:1,grade:'S355'},props:[.02]}]})
fields[0].value='P1,18000,510,1.25,6000,5000'
fields[1].value='P1,z,1000,4000,10'
for(const k of [-1,0,2,3,4]){
 const forces=Array(12).fill(0)
 forces[1]=200;forces[5]=25;if(k>=0)forces[k]=10
 const tables=[]
 checks({scope:'1',fy:355,g0:1,forces:[forces],add:(name,head,rows)=>tables.push({name,rows}),ltb:new Set(),interaction:new Set()})
 const status=tables.find(t=>t.name.includes('6.30')).rows[0].at(-1)
 assert.equal(status,k<0?'REVIEW':'OUTSIDE SCOPE · N/T/BIAXIAL')
 assert.equal(tables.at(-1).rows[0][10],k<0?'CHECKED':'—')
}
const review=steelSummary([
 {head:['P','Material','LTB','Connections'],rows:[[1,'STEEL','CHECKED','NOT CHECKED'],[2,'STEEL','—','NOT CHECKED'],[3,'UNASSIGNED','—','NOT CHECKED']]},
 {head:['P','N+ / Npl,Rd'],label:'Tension',rows:[[1,.8],[2,1.1]]},
 {head:['P','Axis','η','Status'],label:'Buckling',rows:[[1,'y',.6,'REVIEW'],[1,'z',1.2,'OVER'],[3,'STEEL ?']]}
])
assert.deepEqual(review.map(r=>r[4]),['OVER','OVER','NOT CHECKED'])
assert.equal(review[0][3],'Buckling · z')
assert.equal(review[1][6],'LTB / Connections')
const fBatch=factor(m,200,.3)
const dofs=m.floors.flatMap(([,nodes])=>nodes.flatMap(i=>[6*i,6*i+1,6*i+2]))
const roots=dofs.map((_,i)=>1+i%7)
for(const start of [0,256]){
 const batch=fBatch.columns(dofs,roots,start,Math.min(32,dofs.length-start))
 batch.forEach((row,k)=>{
  const loads=m.nodes.map(()=>[0,0,0]),id=dofs[start+k]
  loads[Math.floor(id/6)][id%6]=roots[start+k]
  const {u}=fBatch(loads,true)
  row.forEach((x,j)=>assert(Math.abs(x-roots[j]*u[dofs[j]])<1e-12))
 })
}
// Force a checkpoint at each eligible step. A resumed run must reproduce
// every eigenvalue and vector, including those within a repeated cluster.
const testA=Array.from({length:50},(_,i)=>Float64Array.from({length:50},(_,j)=>i===j?60:Math.cos(i+j)))
const uninterrupted=eigen(structuredClone(testA))
const checkpoints=eigenSteps(testA,()=>{},true,{},-1)
const phases=new Set()
for(const item of checkpoints){
 assert.equal(item.A.length+item.Q.length,50)
 const state=structuredClone(item)
 const restored=eigenSteps(state.A,()=>{},false,state).next()
 assert(restored.done)
 assert.deepEqual(restored.value,uninterrupted)
 phases.add(item.phase)
}
assert.equal(phases.size,3)
const classes=(h,b=100)=>sectionClass('I CUSTOM test',[h,b,5,10],235).slice(3,5)
assert.deepEqual(classes(185,95),[1,1])
assert.deepEqual(classes(210),[2,1])
assert.deepEqual(classes(230),[3,1])
assert.deepEqual(classes(231),[4,1])
assert.deepEqual(classes(380),[4,1])
assert.deepEqual(classes(435),[4,2])
assert.deepEqual(classes(640),[4,3])
assert.deepEqual(classes(641),[4,4])
assert.deepEqual(classes(150,285),[3,3])
assert.deepEqual(classes(150,286),[4,4])
for(const [d,c] of [[100,1],[140,2],[180,3],[181,4]]){
 const r=sectionClass('CHS test',[d,d,2,2],235)
 assert.deepEqual(r.slice(3,5),[c,c])
}
assert.deepEqual(sectionClass('RHS test',[200,100,4,4],235).slice(3,5),[4,1])
assert.deepEqual(sectionClass('IPE 200',[200,100,5.6,8.5],355).slice(3,5),[3,1])
assert.equal(sectionClass('IPE 200',[200,100,5.6,8.5],690),null)
assert.equal(classReport([{p:{mark:3}}],{},235)[0].at(-1),'NOT CHECKED')
const massList=shares=>shares.map((share,i)=>({T:10-i,share}))
assert.deepEqual(reviewMass(massList([50,40,5,5])),{n90:2,total:100,dominant:1,significant:[1,2]})
assert.deepEqual(reviewMass(massList([45,45,10])).significant,[1,2,3])
assert.throws(()=>reviewMass(massList([60,20])))
assert.throws(()=>reviewMass(massList([101,-1])))
assert.throws(()=>reviewMass([{T:1,share:25},{T:2,share:75}]))
// D=100, t=5: Av=950 mm². Set fy so the shear stress limit is 100 MPa.
const tCap=100*Math.PI*(100**4-90**4)/(32*50*1e6)
const tube=(V,T)=>tubeShear(100,5,100*Math.sqrt(3),1,V,T)
const half=tube(47.5,tCap/2)
for(const [i,x] of [950,50,100,95,47.5,1,1].entries())eq(half[i],x)
assert.equal(tube(48,tCap/2).at(-1),'OVER')
assert.equal(tube(0,2*tCap).at(-1),'OVER')
assert.equal(tube(0,2*tCap)[5],'—')
eq(tube(-10,-tCap*.25)[6],10/95+.25)
assert.throws(()=>tubeShear(10,5,355,1,0,0))
// Recover both shear components and torque from a 4 m vertical cantilever.
const tubeProfiles={'CHS CUSTOM 100x5':[100,100,5,5]}
const cantilever=mesh([Object.assign([0,0,0,0,.1,4,.1,'CHS CUSTOM 100x5'],{mark:9})],tubeProfiles,0)
const loading=solve(cantilever,200,.3,[[0,0,0],[3,0,4,0,2,0]])
const torsionCheck=resistanceUI({form:{},el:()=>({style:{},value:''}),t:a=>a,bars:cantilever.bars,profiles:tubeProfiles})
const tubeTables=[]
torsionCheck({scope:'1',fy:355,g0:1,forces:loading.forces,add:(name,head,rows)=>tubeTables.push({name,head,rows}),ltb:new Set(),interaction:new Set()})
const tubeRow=tubeTables.find(t=>t.name.includes('6.28')).rows[0]
eq(tubeRow[4],5)
eq(tubeRow[5],2)
eq(tubeRow[12],tubeShear(100,5,355,1,5,2)[6])
eq(loading.u[10],2*4/((200e6/2.6)*cantilever.bars[0].props[3]))
console.log('CHS cantilever torsion and shear passed')
const chords=chordRows([[1,2,4,4,.1],[2,3,4,8,.2]],[[1,2,4,6,.15],[2,3,4,5,.125]])
assert.deepEqual(chords.map(r=>[r[0],r[7],r[8]]),[[2,.2,'X'],[1,.15,'Z']])
assert.throws(()=>chordRows([[1,2,4,4,.1]],[[3,4,4,4,.1]]))
const driftCases=[[3,0,0,.5,.25],[6,0,0,.51,.25],[9,0,0,.52,.26],[12,0,0,0,.27]]
assert.deepEqual(floorLimits(driftCases,.5,2,4,.5).map(r=>r[7]),['—','X','X + Z','Z'])
for(const limit of [.75,1])assert(floorLimits(driftCases,limit,2,4,.5).every(r=>r[7]==='—'))
for(const params of [[0,1,1,1],[.5,0,1,1],[.5,1,1,1.1],[.5,1,NaN,.5]])assert.throws(()=>floorLimits(driftCases,...params))
