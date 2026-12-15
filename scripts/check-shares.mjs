import assert from 'node:assert/strict'
import worker from '../worker/index.js'
// In-memory stand-in for the R2 bucket API used by the worker.
const store=new Map()
const obj=(key,v)=>({key,uploaded:new Date(v.t).toISOString(),customMetadata:v.meta,etag:String(v.t),json:async()=>JSON.parse(v.body),text:async()=>v.body})
let clock=1
const BUCKET={
 async put(key,body,o={}){store.set(key,{body:String(body),meta:o.customMetadata||{},t:clock++})},
 async get(key){const v=store.get(key);return v?obj(key,v):null},
 async head(key){const v=store.get(key);return v?obj(key,v):null},
 async delete(keys){for(const k of [].concat(keys))store.delete(k)},
 async list({prefix,limit=1000}){return {objects:[...store].filter(([k])=>k.startsWith(prefix)).slice(0,limit).map(([k,v])=>obj(k,v)),truncated:false}}
}
const env={BUCKET},origin='https://madar.test'
async function call(user,path,body){
 const headers={'oai-authenticated-user-id':user}
 const init={method:body?'POST':'GET',headers}
 if(body){init.body=JSON.stringify(body);headers.Origin=origin;headers['Content-Type']='application/json';headers['content-length']=String(init.body.length)}
 const r=await worker.fetch(new Request(origin+path,init),env)
 return [r.status,await r.json()]
}
const model={version:2,parts:[[0,0,0,0,.3,3,.3]],angles:[0]}
let [s,r]=await call('alice','/api/projects',{name:'Tower',model});assert.equal(s,200);const id=r.id
;[s,r]=await call('alice','/api/shares',{action:'create',id,role:'view'});assert.equal(s,200);const view=r.token
;[s,r]=await call('alice','/api/shares',{action:'create',id,role:'edit'});const edit=r.token
;[s]=await call('bob','/api/shares',{action:'create',id,role:'edit'});assert.equal(s,404,'only the owner shares')
;[s,r]=await call('bob','/api/shares?token='+view);assert.equal(s,200);assert.equal(r.role,'view');assert.equal(r.name,'Tower');assert.deepEqual(r.model,model)
;[s]=await call('bob','/api/shares',{action:'save',token:view,name:'x',model});assert.equal(s,403,'view cannot save')
;[s,r]=await call('bob','/api/shares',{action:'save',token:edit,name:'Tower · Bob',model});assert.equal(s,200)
;[s,r]=await call('alice','/api/projects');assert.equal(r.length,2);assert(r.some(p=>p.editor&&decodeURIComponent(p.name)==='Tower · Bob'))
;[s,r]=await call('alice','/api/shares?id='+id);assert.equal(r.length,2)
;[s]=await call('bob','/api/shares',{action:'revoke',token:edit});assert.equal(s,404,'only the owner revokes')
;[s]=await call('alice','/api/shares',{action:'revoke',token:edit});assert.equal(s,200)
;[s]=await call('bob','/api/shares?token='+edit);assert.equal(s,404,'revoked link is dead')
;[s]=await call('','/api/shares?token='+view);assert.equal(s,401)
;[s]=await call('bob','/api/shares?token=../../x');assert.equal(s,400)
const bad=await worker.fetch(new Request(origin+'/api/shares',{method:'POST',headers:{'oai-authenticated-user-id':'bob',Origin:'https://evil.test','Content-Type':'application/json'},body:'{}'}),env)
assert.equal(bad.status,403,'cross-origin writes refused')
console.log('Project sharing: roles, save-as-version, revoke and origin checks passed')
{
 // Element locks and live state
 const m2={version:2,parts:[[0,0,0,0,.3,3,.3],[1,0,3,0,4,.3,.2]],angles:[0,0],metadata:[{mark:1},{mark:2}],holes:[[],[]]}
 let [s,r]=await call('carol','/api/projects',{name:'Live',model:m2});const id2=r.id
 ;[s,r]=await call('carol','/api/shares',{action:'create',id:id2,role:'edit'});const tk=r.token
 ;[s,r]=await call('dave','/api/shares',{action:'lock',token:tk,marks:[2]});assert.deepEqual(r.done,[2])
 ;[s,r]=await call('erin','/api/shares',{action:'lock',token:tk,marks:[2,1]});assert.deepEqual(r.done,[1]);assert.equal(r.denied[0][0],2)
 const changed=JSON.parse(JSON.stringify(m2));changed.parts[1][4]=5
 ;[s,r]=await call('erin','/api/shares',{action:'save',token:tk,name:'Live · E',model:changed});assert.equal(s,409);assert.deepEqual(r.locked,[2])
 const ok=JSON.parse(JSON.stringify(m2));ok.parts[0][5]=3.2
 ;[s,r]=await call('erin','/api/shares',{action:'save',token:tk,name:'Live · E',model:ok});assert.equal(s,200);const v1=r.id
 ;[s,r]=await call('dave','/api/shares?token='+tk+'&live=1');assert.equal(r.latest,v1);assert.equal(r.locks.length,2)
 ;[s,r]=await call('dave','/api/shares?token='+tk+'&latest=1');assert.equal(r.model.parts[0][5],3.2)
 ;[s,r]=await call('dave','/api/shares',{action:'save',token:tk,name:'Live · D',model:Object.assign(r.model,{parts:[r.model.parts[0],[1,0,3,0,6,.3,.2]]})});assert.equal(s,200,'owner of the lock may change it')
 ;[s,r]=await call('dave','/api/shares',{action:'unlock',token:tk,all:true});assert.equal(r.released,1)
 console.log('Live editing: element locks, protected saves and latest version passed')
}
{
 const m3={version:2,parts:[[0,0,0,0,.3,3,.3]],metadata:[{mark:1}],angles:[0],holes:[[]]}
 let [s,r]=await call('fay','/api/projects',{name:'Sync',model:m3});const id3=r.id
 ;[s,r]=await call('fay','/api/shares',{action:'create',id:id3,role:'edit'});const tk=r.token
 ;[s,r]=await call('gus','/api/shares',{action:'save',token:tk,name:'Sync · live',model:m3,live:true});const k1=r.id;assert.equal(r.rev,1)
 ;[s,r]=await call('hal','/api/shares',{action:'save',token:tk,name:'Sync · live',model:m3,live:true});assert.equal(r.id,k1,'one working copy');assert.equal(r.rev,2)
 ;[s,r]=await call('gus','/api/shares?token='+tk+'&live=1');assert.equal(r.rev,2)
 ;[s,r]=await call('fay','/api/projects');assert.equal(r.filter(p=>decodeURIComponent(p.name)==='Sync · live').length,1)
 console.log('Live sync working copy and revision counter passed')
}
