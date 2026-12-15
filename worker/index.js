function json(data,status=200){return Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}})}
async function projects(req,env,url){
let uid=req.headers.get('oai-authenticated-user-id')
if(!uid)return json({},401)
let prefix='v1/'+encodeURIComponent(uid)+'/',id=url.searchParams.get('id')
let meta='meta/'+encodeURIComponent(uid)+'/'
async function all(prefix){
let objects=[],cursor
do{let page=await env.BUCKET.list({prefix,cursor,limit:500,include:['customMetadata']});objects.push(...page.objects);cursor=page.truncated?page.cursor:null}while(cursor)
return objects
}
if(req.method==='GET'){
if(!id){
let [objects,labels]=await Promise.all([all(prefix),all(meta)])
let tags=new Map(labels.map(o=>[o.key.slice(meta.length),o.customMetadata]))
return json(objects.map(o=>{
let id=o.key.slice(prefix.length),tag=tags.get(id)
return {id,name:tag?.name||o.customMetadata?.name,date:o.uploaded,archived:tag?.archived==='1',count:o.customMetadata?.count,editor:o.customMetadata?.editor}
}))
}
if(!/^[a-f0-9-]{36}$/.test(id))return json({},400)
let project=await env.BUCKET.get(prefix+id)
if(!project)return json({},404)
return json(await project.json())
}
if(req.method!=='POST'||req.headers.get('Origin')!==url.origin||req.headers.get('Content-Type')!=='application/json')return json({},403)
if(Number(req.headers.get('content-length'))>26000000)return json({},413)
let {name,model,archived}=await req.json()
if(id!==null){
if(!/^[a-f0-9-]{36}$/.test(id)||typeof archived!=='boolean'||typeof name!=='string'||!name.trim()||name.length>70)return json({},400)
if(!await env.BUCKET.get(prefix+id))return json({},404)
await env.BUCKET.put(meta+id,'{}',{customMetadata:{name:encodeURIComponent(name.trim()),archived:archived?'1':'0'}})
return json({id})
}
if(typeof name!=='string'||!name.trim()||name.length>70||model?.version!==2||!Array.isArray(model.parts)||model.parts.length>30000)return json({},400)
let body=JSON.stringify(model)
if(body.length>25000000)return json({},413)
let key=crypto.randomUUID()
await env.BUCKET.put(prefix+key,body,{customMetadata:{name:encodeURIComponent(name.trim()),count:String(model.parts.length)}})
return json({id:key})
}
async function rateBooks(req,env,url){
 const uid=req.headers.get('oai-authenticated-user-id')
 if(!uid)return json({},401)
 const unit=url.searchParams.get('unit'),kind=url.searchParams.get('kind')
 if(!['ILS','USD','EUR','JOD','AED','SAR','GBP'].includes(unit)||!['steel','rebar','solid','plate'].includes(kind))return json({},400)
 const prefix='rates/'+encodeURIComponent(uid)+'/'+unit+'/'+kind+'/'
 if(req.method==='GET'){
 const id=url.searchParams.get('id')
 if(id!==null){
 if(!/^\d{13}-[a-f0-9-]{36}$/.test(id))return json({},400)
 let obj=await env.BUCKET.get(prefix+id)
 return obj?json(await obj.json()):json({},404)
 }
 let page=await env.BUCKET.list({prefix,limit:30,include:['customMetadata']})
 return json(page.objects.map(o=>({id:o.key.slice(prefix.length),date:o.uploaded,name:decodeURIComponent(o.customMetadata.name)})))
 }
 if(req.method!=='POST'||req.headers.get('Origin')!==url.origin||req.headers.get('Content-Type')!=='application/json')return json({},403)
 if(+req.headers.get('content-length')>150000)return json({},413)
 const data=await req.json().catch(()=>null)
 const {name,fees,entries}=data||{}
 const valid=(n,max)=>Number.isFinite(n)&&n>=0&&n<=max
 if(typeof name!=='string'||!name.trim()||name.length>60||!Array.isArray(fees)||fees.length!==3||!valid(fees[0],1e8)||!valid(fees[1],100)||typeof fees[2]!=='boolean'||!Array.isArray(entries)||!entries.length||entries.length>3000||!entries.every(p=>Array.isArray(p)&&p.length===2&&((kind==='plate'&&valid(p[0],1e6))||typeof p[0]==='string'&&p[0].length<=120)&&valid(p[1],1e8)&&p[1]>0))return json({},400)
 const id=(9999999999999-Date.now())+'-'+crypto.randomUUID()
 await env.BUCKET.put(prefix+id,JSON.stringify({name,fees,entries}),{customMetadata:{name:encodeURIComponent(name)}})
 return json({id})
}
async function reviewRoom(req,env,url){
 const uid=req.headers.get('oai-authenticated-user-id')
 if(!uid)return json({},401)
 if(req.method!=='POST'||req.headers.get('Origin')!==url.origin||req.headers.get('Content-Type')!=='application/json')return json({},403)
 if(Number(req.headers.get('content-length'))>8500000)return json({},413)
 const {action,id,token,writer,kind,data,seen,entry,history,peer}=await req.json()
 const safe=s=>typeof s==='string'&&/^[a-f0-9-]{36}$/.test(s)
 if(action==='create'){
 const key=crypto.randomUUID(),host=crypto.randomUUID(),guest=crypto.randomUUID()
 await env.BUCKET.put('review/'+key,JSON.stringify({uid,host,guest,history:history===true,writer:writer===true,until:Date.now()+3600000}))
 return json({id:key,host,guest})
 }
 if(!safe(id)||!safe(token))return json({},400)
 const prefix='review/'+id,obj=await env.BUCKET.get(prefix)
 if(!obj)return json({},404)
 const meta=await obj.json(),owner=token===meta.host&&uid===meta.uid
 if(!owner&&token!==meta.guest)return json({},403)
 const archive=prefix+'/history/'
 const historyKeys=async role=>(await env.BUCKET.list({prefix:archive+role,limit:1000})).objects.map(o=>o.key).sort()
 const slots=['host-note','host-model','guest-note','guest-model']
 if(meta.until<Date.now()||action==='end'&&owner){
 if(meta.history){const keys=await historyKeys('');if(keys.length)await env.BUCKET.delete(keys)}
 await env.BUCKET.delete([prefix,...slots.map(k=>prefix+'/'+k)])
 return json({},410)
 }
 if(action==='history'&&meta.history){
 const keys=await historyKeys('')
 return json(keys.map(k=>k.slice(archive.length)))
 }
 if(action==='version'&&meta.history){
 if(typeof entry!=='string'||!/^(host|guest)-[0-9]{13}-[0-9a-f-]{36}$/.test(entry))return json({},400)
 const obj=await env.BUCKET.get(archive+entry)
 return obj?json({data:await obj.text()}):json({},404)
 }
 if(action==='read'){
 const updates={}
 for(const k of slots.filter(k=>k.startsWith(owner?'guest':'host'))){
 const path=prefix+'/'+k
 const info=await env.BUCKET.head(path)
 if(info&&info.etag!==seen?.[k]){
 const f=await env.BUCKET.get(path)
 if(f)updates[k]={etag:f.etag,data:await f.text()}
 }}
 return json({writer:meta.writer,history:!!meta.history,updates})
 }
 if(action!=='write'||!['note','model'].includes(kind)||(!owner&&!meta.writer&&kind==='model'))return json({},403)
 if(typeof data!=='string'||data.length>(kind==='note'?6000:8200000))return json({},413)
 if(kind==='model'&&peer!==undefined){
 const remote=await env.BUCKET.head(prefix+'/'+(owner?'guest':'host')+'-model')
 if((remote?.etag??null)!==peer)return json({stale:true},409)
 }
 if(kind==='model'&&meta.history){
 const role=owner?'host-':'guest-'
 await env.BUCKET.put(archive+role+(9999999999999-Date.now())+'-'+crypto.randomUUID(),data)
 const stale=(await historyKeys(role)).slice(8)
 if(stale.length)await env.BUCKET.delete(stale)
 }
 await env.BUCKET.put(prefix+'/'+(owner?'host':'guest')+'-'+kind,data)
 return json({ok:true})
}
// Project sharing. The owner creates a link with a role: view (open and download) or
// edit (also save new versions into the owner's project list). Links can be revoked.
async function userTag(uid){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(uid))).slice(0,4),n=>n.toString(16).padStart(2,'0')).join('')}
// Part fingerprints by mark, used to refuse changes to parts locked by someone else.
function partsByMark(model){
 const out=new Map()
 if(!Array.isArray(model?.parts))return out
 model.parts.forEach((p,i)=>{const mark=model.metadata?.[i]?.mark;if(Number.isInteger(mark))out.set(mark,JSON.stringify([p,model.metadata[i],model.angles?.[i],model.holes?.[i]]))})
 return out
}
async function shares(req,env,url){
 const uid=req.headers.get('oai-authenticated-user-id')
 if(!uid)return json({},401)
 const own='v1/'+encodeURIComponent(uid)+'/',index='shareidx/'+encodeURIComponent(uid)+'/'
 const token=url.searchParams.get('token'),id=url.searchParams.get('id')
 const okToken=t=>typeof t==='string'&&/^[a-f0-9-]{36}$/.test(t),okId=okToken
 async function link(t){const o=await env.BUCKET.get('share/'+t);return o?await o.json():null}
 if(req.method==='GET'){
  if(id!==null){
   if(!okId(id))return json({},400)
   const page=await env.BUCKET.list({prefix:index+id+'/',limit:100,include:['customMetadata']})
   return json(page.objects.map(o=>({token:o.key.split('/').pop(),role:o.customMetadata?.role,date:o.uploaded})))
  }
  if(!okToken(token))return json({},400)
  const s=await link(token)
  if(!s)return json({},404)
  const room='live/'+encodeURIComponent(s.owner)+'/'+s.id
  if(url.searchParams.get('live')==='1'){
   const live=await env.BUCKET.get(room).then(o=>o?o.json():{}).catch(()=>({}))
   const page=await env.BUCKET.list({prefix:room+'/lock/',limit:1000,include:['customMetadata']})
   const now=Date.now()
   const locks=page.objects.map(o=>[+o.key.split('/').pop(),o.customMetadata?.by,+o.customMetadata?.until]).filter(l=>l[2]>now)
   return json({latest:live.latest||null,rev:live.rev||0,date:live.date||null,by:live.by||null,locks,me:await userTag(uid)})
  }
  const live=await env.BUCKET.get(room).then(o=>o?o.json():{}).catch(()=>({}))
  const obj=await env.BUCKET.get('v1/'+encodeURIComponent(s.owner)+'/'+(url.searchParams.get('latest')==='1'&&live.latest?live.latest:s.id))
  if(!obj)return json({},404)
  const tag=await env.BUCKET.get('meta/'+encodeURIComponent(s.owner)+'/'+s.id)
  const name=decodeURIComponent(tag?.customMetadata?.name||obj.customMetadata?.name||'')
  return json({role:s.role,name,mine:s.owner===uid,model:await obj.json()})
 }
 if(req.method!=='POST'||req.headers.get('Origin')!==url.origin||req.headers.get('Content-Type')!=='application/json')return json({},403)
 if(Number(req.headers.get('content-length'))>26000000)return json({},413)
 const body=await req.json().catch(()=>null)
 if(!body||typeof body!=='object')return json({},400)
 if(body.action==='create'){
  if(!okId(body.id)||!['view','edit'].includes(body.role))return json({},400)
  if(!await env.BUCKET.head(own+body.id))return json({},404)
  const existing=await env.BUCKET.list({prefix:index+body.id+'/',limit:100})
  if(existing.objects.length>=20)return json({},429)
  const t=crypto.randomUUID()
  await env.BUCKET.put('share/'+t,JSON.stringify({owner:uid,id:body.id,role:body.role,date:Date.now()}))
  await env.BUCKET.put(index+body.id+'/'+t,'',{customMetadata:{role:body.role}})
  return json({token:t,role:body.role})
 }
 if(body.action==='revoke'){
  if(!okToken(body.token))return json({},400)
  const s=await link(body.token)
  if(!s||s.owner!==uid)return json({},404)
  await env.BUCKET.delete(['share/'+body.token,index+s.id+'/'+body.token])
  return json({ok:true})
 }
 if(body.action==='lock'||body.action==='unlock'){
  if(!okToken(body.token))return json({},400)
  const s=await link(body.token)
  if(!s)return json({},404)
  if(s.role!=='edit')return json({},403)
  const marks=Array.isArray(body.marks)?body.marks.filter(m=>Number.isInteger(m)&&m>0&&m<1e9).slice(0,500):[]
  const me=await userTag(uid),room='live/'+encodeURIComponent(s.owner)+'/'+s.id+'/lock/',now=Date.now()
  const done=[],denied=[]
  if(body.action==='unlock'&&body.all===true){
   const page=await env.BUCKET.list({prefix:room,limit:1000,include:['customMetadata']})
   const mine=page.objects.filter(o=>o.customMetadata?.by===me).map(o=>o.key)
   if(mine.length)await env.BUCKET.delete(mine)
   return json({released:mine.length})
  }
  for(const m of marks){
   const cur=await env.BUCKET.head(room+m),owner=cur?.customMetadata?.by,live=cur&&+cur.customMetadata?.until>now
   if(live&&owner!==me){denied.push([m,owner]);continue}
   if(body.action==='lock')await env.BUCKET.put(room+m,'',{customMetadata:{by:me,until:String(now+Math.min(120,Math.max(5,body.minutes||30))*60000)}})
   else if(cur)await env.BUCKET.delete(room+m)
   done.push(m)
  }
  return json({done,denied})
 }
 if(body.action==='save'){
  if(!okToken(body.token))return json({},400)
  const s=await link(body.token)
  if(!s)return json({},404)
  if(s.role!=='edit')return json({},403)
  const {name,model}=body
  if(typeof name!=='string'||!name.trim()||name.length>70||model?.version!==2||!Array.isArray(model.parts)||model.parts.length>30000)return json({},400)
  const text=JSON.stringify(model)
  if(text.length>25000000)return json({},413)
  // Parts locked by someone else must be unchanged from the latest version.
  const room='live/'+encodeURIComponent(s.owner)+'/'+s.id,me=await userTag(uid),now=Date.now()
  const lockPage=await env.BUCKET.list({prefix:room+'/lock/',limit:1000,include:['customMetadata']})
  const foreign=lockPage.objects.filter(o=>o.customMetadata?.by!==me&&+o.customMetadata?.until>now).map(o=>+o.key.split('/').pop())
  const live=await env.BUCKET.get(room).then(o=>o?o.json():{}).catch(()=>({}))
  if(foreign.length){
   const baseObj=await env.BUCKET.get('v1/'+encodeURIComponent(s.owner)+'/'+(live.latest||s.id))
   const base=partsByMark(baseObj?await baseObj.json():null),mine=partsByMark(model)
   const touched=foreign.filter(m=>base.get(m)!==mine.get(m))
   if(touched.length)return json({locked:touched},409)
  }
  // Live sync writes keep one working copy per shared project instead of a new version each time.
  const key=body.live===true&&typeof live.liveKey==='string'?live.liveKey:crypto.randomUUID(),editor=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(uid))).slice(0,4),n=>n.toString(16).padStart(2,'0')).join('')
  await env.BUCKET.put('v1/'+encodeURIComponent(s.owner)+'/'+key,text,{customMetadata:{name:encodeURIComponent(name.trim()),count:String(model.parts.length),editor}})
  await env.BUCKET.put(room,JSON.stringify({latest:key,date:now,by:me,rev:(live.rev||0)+1,liveKey:body.live===true?key:live.liveKey}))
  return json({id:key,rev:(live.rev||0)+1})
 }
 return json({},400)
}
export default {async fetch(req,env){
let url=new URL(req.url),path=url.pathname
if(path==='/api/review'){try{return await reviewRoom(req,env,url)}catch{return json({},500)}}
if(path==='/api/rates'){try{return await rateBooks(req,env,url)}catch{return json({},500)}}
if(path==='/api/projects'){try{return await projects(req,env,url)}catch{return json({},500)}}
if(path==='/api/shares'){try{return await shares(req,env,url)}catch{return json({},500)}}
if(path==='/')path='/index.html'
if(!Object.hasOwn(assets,path))return new Response('Not found',{status:404})
let mime=({js:'text/javascript',html:'text/html',wasm:'application/wasm'})[path.split('.').pop()]||'text/plain'
let data=Uint8Array.from(atob(assets[path]),c=>c.charCodeAt(0))
let body=new Response(data).body.pipeThrough(new DecompressionStream('gzip'))
if(path.endsWith('.html')){
 const uid=req.headers.get('oai-authenticated-user-id')
 if(uid){
 const scope=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(uid))),n=>n.toString(16).padStart(2,'0')).join('')
 body=(await new Response(body).text()).replace(/<html[^>]*>/i,m=>m+'<meta name="rate-scope" content="'+scope+'">')
 }
}
return new Response(body,{headers:{'content-type':mime,'cache-control':'private, no-cache'}})
}}
