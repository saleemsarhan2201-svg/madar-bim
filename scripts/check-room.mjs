import assert from 'node:assert/strict'
import worker from '../worker/index.js'
import {plan,combine} from '../client/combine.js'
const map=new Map()
const BUCKET={
 put:async(k,v)=>map.set(k,v),
 get:async k=>map.has(k)?{json:()=>JSON.parse(map.get(k)),text:()=>map.get(k),etag:map.get(k)}:null,
 head:async k=>map.has(k)?{etag:map.get(k)}:null,
 list:async({prefix})=>({objects:[...map.keys()].filter(k=>k.startsWith(prefix)).map(key=>({key}))}),
 delete:async keys=>keys.forEach(k=>map.delete(k))
}
const origin='https://example.test'
async function call(action,params={},user='a',code=200){
 const req=new Request(origin+'/api/review',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','oai-authenticated-user-id':user},body:JSON.stringify({action,...params})})
 const response=await worker.fetch(req,{BUCKET})
 assert.equal(response.status,code,action)
 return response.json()
}
const {id,host,guest}=await call('create',{history:true,writer:false})
const h={id,token:host},g={id,token:guest}
await call('write',{...g,kind:'model',data:'x'},'b',403)
await call('history',h,'b',403)
for(let i=0;i<10;i++){await call('write',{...h,kind:'model',data:'cipher'+i});await new Promise(r=>setTimeout(r,3))}
const list=await call('history',g,'b')
assert.equal(list.length,8)
assert.equal((await call('version',{...g,entry:list[0]},'b')).data,'cipher9')
assert.equal((await call('read',g,'b')).updates['host-model'].data,'cipher9')
await call('end',h,'a',410);assert.equal(map.size,0)
const closed=await call('create')
await call('history',{id:closed.id,token:closed.host},'a',403)
const row=(w,grade)=>Object.assign([1,0,0,0,w,.2,.3],{mark:1,grade,stage:4})
const base=[row(4,'S235')],local=[row(5,'S235')],remote=[row(4,'S355')]
const [change]=plan(base,local,remote,x=>x)
assert(change.conflict&&change.mixed)
const {out}=combine(local,remote,new Set(),new Map([[change.key,change.mixed]]))
assert.equal(out[0][4],5);assert.equal(out[0].grade,'S355');assert.equal(out[0].stage,0)
assert(!plan(base,local,[row(7,'S355')],x=>x)[0].mixed)
assert(!plan(base,[row(4,'S275')],remote,x=>x)[0].mixed)
console.log('room history, permissions, cleanup, conflict and compatible edit tests passed')
import {ancestor,sessionState,rememberSend,currentMerge} from '../client/liveReview.js'
const mem={sent:new Map(),base:{id:'origin',raw:'base'},clean:'clean'}
assert.equal(sessionState(mem,'clean',false),'connected')
assert.equal(sessionState(mem,'clean',true),'incoming')
assert.equal(sessionState(mem,'new',true),'conflict')
assert.equal(sessionState(mem,'new',false),'local')
assert.equal(ancestor(mem,'origin'),'base')
for(let i=0;i<10;i++)rememberSend(mem,'r'+i,'copy'+i)
assert.equal(mem.sent.size,8)
assert.equal(ancestor(mem,'r0'),null)
assert.equal(ancestor(mem,'r9'),'copy9')
assert(currentMerge('x','x','a','a',false))
assert(!currentMerge('x','x','a','b',false))
assert(!currentMerge('x','y','a','a',false))
assert(!currentMerge('x','x','a','a',true))
const live=await call('create',{writer:true,history:true})
const user1={id:live.id,token:live.host},user2={id:live.id,token:live.guest}
await call('write',{...user1,kind:'model',peer:null,data:'first'})
await call('write',{...user2,kind:'model',peer:null,data:'late'},'b',409)
assert.equal((await call('history',user1)).length,1)
const peer=(await call('read',user2,'b')).updates['host-model'].etag
await call('write',{...user2,kind:'model',peer,data:'reply'},'b')
await call('write',{...user1,kind:'model',peer:null,data:'race'},'a',409)
assert.equal((await call('read',user1)).updates['guest-model'].data,'reply')
await call('write',{...user1,kind:'note',peer:null,data:'comment'})
await call('end',user1,'a',410)
console.log('session status, revision guards and two-way exchange passed')
