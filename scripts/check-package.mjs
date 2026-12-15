import assert from 'node:assert/strict'
import {jointCheck} from '../client/jointCheck.js'
import {hash,evidence} from '../client/evidence.js'
import {auditArchive} from '../client/verifyPackage.js'
import {gate,gateFiles} from '../client/plateGate.js'
import {zip} from '../client/packet.js'
const close=(x,y)=>assert(Math.abs(x-y)<1e-9)
close(jointCheck(0,[250,400,1000,800,120]).ratio,120/144)
close(jointCheck(1,[250,400,1000,800,120]).ratio,120/96)
close(jointCheck(2,[250,400,1000,800,100,300,1]).ratio,100/202.5)
close(jointCheck(3,[250,400,1000,800,100,300,.5]).ratio,100/105)
assert.throws(()=>jointCheck(3,[250,400,1000,800,100,300,.6]))
assert.throws(()=>jointCheck(0,[250,400,1000,1200,120]))
const bolt=jointCheck(4,[250,1.25,72,72])
assert.equal(bolt.state,'OVER');close(bolt.ratio,.75+.5/1.4)
assert.equal(jointCheck(4,[250,1.25,0,145]).control,'T')
const p=Object.assign([4,0,0,0,.3,.2,.01,null,[0,0,0,300,200,10,1,1,1,1,1,1,1,1,0]],{grade:'S235',mark:1,holes:[[0,0,20]]})
const source=JSON.stringify({version:2,parts:[p],metadata:[{mark:1,grade:p.grade}],holes:[p.holes]})
const files=gateFiles(gate([p],0,0),0,0)
files.push(['model.json',source],['review.json',JSON.stringify({sha256:await hash(source),status:'UNVERIFIED',edge_mm:0,gap_mm:0,machineProfile:null})],['README.txt','Draft'])
const archive=async f=>zip([...f,['manifest.json',await evidence(f)]])
const good=await archive(files)
assert.equal((await auditArchive(good,source)).matches,true)
const modified=JSON.parse(source)
modified.holes[0][0][0]=1
modified.metadata[0].grade='S355'
const diff=await auditArchive(good,JSON.stringify(modified))
assert.equal(diff.matches,false)
assert.equal(diff.changes[0].fields.holes_mm.before[0][0],0)
assert.equal(diff.changes[0].fields.holes_mm.after[0][0],1)
assert.equal(diff.changes[0].fields.grade.after,'S355')
modified.metadata[0].mark=2
assert.deepEqual((await auditArchive(good,JSON.stringify(modified))).changes.map(c=>c.state),['removed','added'])
assert.deepEqual((await auditArchive(good,source)).changes,[])
assert.deepEqual((await auditArchive(good,JSON.stringify({...JSON.parse(source),budget:42}))).changes,[])
assert.equal((await auditArchive(good)).drafts,1)
await assert.rejects(auditArchive(await archive(files.filter(([n])=>!n.startsWith('review/')))))
await assert.rejects(auditArchive(await archive([...files,files[0]])))
await assert.rejects(auditArchive(zip([...files.slice(0,-1),['README.txt','changed'],['manifest.json',await evidence(files)]])))
await assert.rejects(auditArchive(await archive([...files,['../danger','']])))
console.log('AISC J4, EC3 bolts, archive verification and negative tests passed')
assert.equal((await auditArchive(good)).verifiedHoles,1)
for(const [name,from,to] of [['review/P1.nc1.txt','150.000s','151.000s'],['clearances.csv','REVIEW,0','REVIEW,1'],['review.json','"machineProfile":null','"machineProfile":{"machine":"A","x":10,"y":200,"min":1,"max":20,"tools":[20]}']]){
 const changed=files.map(([n,s])=>[n,n===name?s.replace(from,to):s])
 assert.notDeepEqual(changed,files)
 await assert.rejects(auditArchive(await archive(changed)),/MODEL/)
}
close(jointCheck(5,[20,30,10,400,108]).ratio,1)
close(jointCheck(6,[20,60,10,400,96]).ratio,1)
close(jointCheck(7,[30,10,400,1.25,100]).ratio,100/(57.6*Math.PI))
close(jointCheck(8,[1000,200,360]).ratio,1)
assert.equal(jointCheck(8,[1000,200,359]).state,'OVER')
assert.throws(()=>jointCheck(7,[30,10,400,0,100]))
const {packageUI}=await import('../client/verifyPackage.js')
let active=source,downloads=0
const fields=[],buttons=[]
const dialog=()=>({
 el(tag){const node={replaceChildren(){this.selectedIndex=0},add(){},append(){}};if(tag==='input')fields.push(node);return node},
 button(label,run){const node={run};buttons.push(node);return node}
})
globalThis.document={createElement:()=>({style:{},append(){}})}
globalThis.Option=class{}
packageUI({dialog,t:ar=>ar,action:(_,open)=>open(),pack:()=>active,download:()=>downloads++})
fields[0].files=[good]
fields[1].files=fields[2].files=[]
await buttons[0].run()
assert.equal(buttons[1].disabled,false)
buttons[1].run()
assert.equal(downloads,1)
active=JSON.stringify(modified)
buttons[1].run()
assert.equal(downloads,1)
assert.equal(buttons[1].disabled,true)
close(jointCheck(9,[250,400,1000,600,180]).ratio,1)
close(jointCheck(10,[250,400,1000,600,120]).ratio,1)
assert.equal(jointCheck(9,[250,400,1000,900,226]).control,'J4-1')
assert.throws(()=>jointCheck(10,[250,400,1000,1001,120]))
assert.deepEqual((await auditArchive(good)).plates[0].holes_mm,[[150,100,20]])
const {reviewSeal,verifySeal}=await import('../client/reviewSeal.js')
const {inspectionTemplate}=await import('../client/inspectionCSV.js')
const csv=new Blob([inspectionTemplate(await auditArchive(good)).slice(0,-3)+',150,100,20'])
const opts={model:new Blob([source]),archive:good,csv,center:.1,diameter:.1}
const record=await reviewSeal(opts)
assert.equal(JSON.parse(record).measurements.outside,0)
const kp=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify'])
const key=new Blob([await crypto.subtle.exportKey('spki',kp.publicKey)])
const sig=new Blob([await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},kp.privateKey,new TextEncoder().encode(record))])
assert.equal((await verifySeal(record,key,sig)).manifestSHA256,await hash(record))
await assert.rejects(verifySeal(await reviewSeal({...opts,center:.2}),key,sig))
await assert.rejects(reviewSeal({...opts,model:new Blob([JSON.stringify(modified)])}))
await assert.rejects(reviewSeal({...opts,archive:null}))
