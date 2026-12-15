import assert from 'node:assert/strict'
import {screen,verifyExternal,evidence} from '../client/evidence.js'
import {clause,cageInput} from '../client/standards.js'
const lr=clause(0,[250,400,1000,600,190])
assert.equal(lr.a,225);assert.equal(lr.b,180);assert.equal(lr.state,'OVER')
assert.equal(clause(1,[250,400,1000,600,110]).limit,120)
assert(Math.abs(clause(2,[250,400,1000,600,110,1,1.25]).limit-172.8)<1e-9)
assert.throws(()=>clause(0,[250,400,1000,1300,190]))
assert.throws(()=>clause(3,[30,600,300,450,300]))
assert.equal(clause(3,[25,420,300,450,400]).limit,450)
assert.equal(clause(3,[36,420,300,450,500]).control,'9.6.1.2(a)')
assert.deepEqual(cageInput(Object.assign([1,0,0,0,5,.5,.3],{cage:[30,20,10,200]})),[300,450,200*Math.PI])
const rows=[{text:'draft',state:'REVIEW',item:{w:300,h:400,d:12,holes:[[25,25,21.6]]}}]
const profile={x:300,y:400,min:5,max:12,tools:[21.6]}
assert.equal(screen(rows,profile)[0].text,'draft')
for(const override of [{x:299},{y:399},{max:11},{min:13,max:14},{tools:[22]}])assert.equal(screen(rows,{...profile,...override})[0].text,'')
const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify'])
const pub=await crypto.subtle.exportKey('spki',pair.publicKey)
const data=new TextEncoder().encode(await evidence([['draft','test']]))
const signature=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},pair.privateKey,data)
assert(await verifyExternal(data,pub,signature))
data[1]^=1
assert(!await verifyExternal(data,pub,signature))
console.log('clause arithmetic, machine dimensions, signed manifest and tampering passed')
const {parseZones}=await import('../client/evidence.js')
const checkZone=(value,margin=0)=>screen(rows,{...profile,zones:parseZones(value),margin})[0]
assert.equal(checkZone('35.8,10,50,40').text,'')
assert.equal(checkZone('36,10,50,40').text,'draft')
assert.equal(checkZone('36,10,50,40',.2).text,'')
assert.equal(checkZone('33,33,50,50').text,'draft')
assert.match(checkZone('33,33,50,50;20،20،30،30').state,/H1 Z2/)
for(const s of ['1,,3,4','0,0,301,400','3,3,3,4','a,1,2,3'])assert.throws(()=>checkZone(s))
const {reviewLog}=await import('../client/standards.js')
const file=new File(['abc'],'review.pdf')
const log=await reviewLog('{}','Reviewer',[{id:'SI 413',file},{id:'ACI 318'}])
assert.equal(log.references[0].document.sha256,'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
assert.equal(log.references[0].status,'NOT VERIFIED')
assert(log.references[1].missing.includes('document'))
await assert.rejects(reviewLog('{}','',[{file:new File([],'empty')}]))
