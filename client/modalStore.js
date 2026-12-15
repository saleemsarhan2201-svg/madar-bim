import {factor} from './space.js'
const dbName='madar-flex-v1'
export function clearMatrices(){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.deleteDatabase(dbName)
  req.onsuccess=resolve
  req.onerror=req.onblocked=()=>reject(Error('IndexedDB'))
 })
}
async function digest(bytes){
 const hash=await crypto.subtle.digest('SHA-256',bytes)
 return Array.from(new Uint8Array(hash)).join('.')
}
// IndexedDB deletion may not release quota immediately. Leave room for
// all three response records before writing any further temporary blocks.
export async function reserveForResponses(bytes,n){
 if(!globalThis.navigator?.storage?.estimate)return
 let estimate
 try{estimate=await navigator.storage.estimate()}catch{return}
 const reserve=2*1024*1024+1024*n
 if(estimate.quota-estimate.usage<bytes+reserve)throw new DOMException('Response reserve','ResponseReserve')
}
export async function savedMatrix(m,E,nu,weights,notify,onStorageError=()=>{}){
 if(m.free.length||weights.length!==m.floors.length||weights.some(x=>!Number.isFinite(x)||x<=0))throw Error('Connectivity / W')
 const key=await digest(new TextEncoder().encode(JSON.stringify([m,E,nu,weights])))
 const ids=[],mass=[]
 m.floors.forEach(([,nodes],i)=>nodes.forEach(j=>{
  for(let k=0;k<3;k++){ids.push(6*j+k);mass.push(Math.sqrt(weights[i]/9.80665/nodes.length))}
 }))
 const n=ids.length,A=[]
 const db=await new Promise((resolve,reject)=>{
  const req=indexedDB.open(dbName,1)
  req.onupgradeneeded=()=>req.result.createObjectStore('columns')
  req.onsuccess=()=>resolve(req.result)
  req.onerror=()=>reject(req.error)
 })
 function access(i,value){
  return new Promise((resolve,reject)=>{
   const tx=db.transaction('columns',value?'readwrite':'readonly')
   const store=tx.objectStore('columns')
   const req=value?store.put(value,i):store.get(i)
   tx.oncomplete=()=>resolve(req.result)
   tx.onabort=()=>reject(tx.error||Error('IndexedDB'))
  })
 }
 let solve,reused=0,writable=true
 try{
  for(let i=0;i<n;i+=32){
   const count=Math.min(32,n-i)
   let written=false
   const saved=await access(i)
   if(saved?.key===key&&saved.data instanceof Float64Array&&saved.data.length===count*n&&await digest(saved.data)===saved.hash){
    for(let j=0;j<count;j++)A.push(saved.data.subarray(j*n,(j+1)*n))
    reused+=count
   }else{
    solve??=factor(m,E,nu)
    const rows=solve.columns(ids,mass,i,count)
    const data=new Float64Array(count*n)
    rows.forEach((row,j)=>data.set(row,j*n))
    if(writable){
     try{await reserveForResponses(data.byteLength,n);await access(i,{key,data,hash:await digest(data)});written=true}
     catch(e){writable=false;onStorageError(e)}
    }
    A.push(...rows)
   }
   notify(A.length,n,reused,written)
  }
  return A
 }finally{db.close()}
}

// Alternate slots. Only publish a new manifest after every chunk has committed.
export async function savedEigen(m,E,nu,weights,send,steps){
 const key=await digest(new TextEncoder().encode(JSON.stringify(['eig-upper-v2',m,E,nu,weights])))
 const n=3*(m.nodes.length-m.fixed.length)
 const db=await new Promise((resolve,reject)=>{
  const req=indexedDB.open(dbName,1)
  req.onupgradeneeded=()=>req.result.createObjectStore('columns')
  req.onsuccess=()=>resolve(req.result)
  req.onerror=()=>reject(req.error)
 })
 function io(id,value){
  return new Promise((resolve,reject)=>{
   const tx=db.transaction('columns',value?'readwrite':'readonly')
   const store=tx.objectStore('columns')
   const req=value?store.put(value,id):store.get(id)
   tx.oncomplete=()=>resolve(req.result)
   tx.onabort=()=>reject(tx.error||Error('IndexedDB'))
  })
 }
 // The database holds one active model. Keep the last committed checkpoint
 // intact until the replacement and its cleanup commit atomically.
 function publish(manifest){
  return new Promise((resolve,reject)=>{
   const tx=db.transaction('columns','readwrite')
   const store=tx.objectStore('columns')
   const keep=new Set(manifest.chunks.map(([id])=>id))
   const keys=store.getAllKeys()
   keys.onsuccess=()=>{
    for(const id of keys.result){
     if(typeof id==='number'||String(id).startsWith('eig-')&&!keep.has(id))store.delete(id)
    }
    store.put(manifest,'eigen')
   }
   tx.oncomplete=resolve
   tx.onabort=()=>reject(tx.error||Error('IndexedDB'))
  })
 }
 const report=(s,restored)=>send({stage:s.next===n?3:s.phase,restored,done:s.phase===1?n-3-s.next:s.next,total:n,progress:Math.floor(8+18*(s.phase===0?.4*s.next/n:s.phase===1?.4+.2*(1-s.next/n):.6+.4*s.next/n))})
 try{
  let meta=await io('eigen'),state
  if(meta?.key===key&&meta.n===n){
   const {phase,next}=meta
   state={phase,next,n,A:[],Q:[]}
   for(const [id,kind,hash] of meta.chunks){
    const data=await io(id)
    if(!(data instanceof Float64Array)||await digest(data)!==hash){state=null;break}
    if(kind==='de'){state.d=data.slice(0,n);state.e=data.slice(n)}
    else if(kind==='upper'){
     let offset=0
     while(offset<data.length){
      const i=state.A.length
      if(i>=n||offset+n-i>data.length)throw Error('Invalid triangular checkpoint')
      const row=new Float64Array(n)
      row.set(data.subarray(offset,offset+n-i),i)
      state.A.push(row);offset+=n-i
     }
    }else for(let i=0;i<data.length;i+=n)state[kind].push(data.subarray(i,i+n))
   }
   if(state&&(state.d?.length!==n||state.e?.length!==n||
     state.A.length!==(phase===2?0:n)||
     state.Q.length!==(phase===2||phase===1&&!meta.inPlace&&next!==n-3?n:0)))state=null
   if(state)report(state,true)
  }
  let writable=true
  const A=state?.A||await savedMatrix(m,E,nu,weights,(done,total,reused,written)=>send({done,total,reused,written,progress:Math.floor(8*done/total)}),e=>{writable=false;send({storageError:e.name})})
  let previous=-1
  const it=steps(A,x=>{
   const phase=x<.4?0:x<.6?1:2
   const fraction=phase===0?x/.4:phase===1?(x-.4)/.2:(x-.6)/.4
   const percent=Math.floor(100*fraction)
   if(previous!==phase*101+percent){
    previous=phase*101+percent
    send({phase,percent,progress:Math.floor(8+18*x)})
   }
  },writable,state)
  while(true){
   const r=it.next()
   if(r.done)return r.value
   if(!writable)continue
   try{
   const s=r.value,slot=meta?.slot===1?0:1,chunks=[]
   async function write(kind,data){
    await reserveForResponses(data.byteLength,n)
    const id='eig-'+slot+'-'+chunks.length
    chunks.push([id,kind,await digest(data)])
    await io(id,data)
   }
   const pair=new Float64Array(2*n)
   pair.set(s.d);pair.set(s.e,n)
   await write('de',pair)
   for(const kind of ['A','Q'])for(let i=0;i<s[kind].length;i+=32){
    const rows=s[kind].slice(i,i+32)
    if(kind==='A'&&(s.phase===0||s.next===n-3)){
     // Householder and subsequent basis construction only read j >= i.
     const data=new Float64Array(rows.length*(n-i)-rows.length*(rows.length-1)/2)
     let offset=0
     rows.forEach((row,j)=>{data.set(row.subarray(i+j),offset);offset+=n-i-j})
     await write('upper',data)
    }else{
     const data=new Float64Array(n*rows.length)
     rows.forEach((row,j)=>data.set(row,n*j))
     await write(kind,data)
    }
   }
   meta={slot,chunks,key,n,inPlace:true,phase:s.phase,next:s.next}
   await publish(meta)
   report(s,false)
   }catch(error){
    writable=false
    await reclaim(db,key,false).catch(()=>{})
    send({storageError:error.name})
   }
  }
 }finally{db.close()}
}

// Recheck ownership in the deletion transaction. Preserve committed chunks
// unless a final axis needs the space.
function reclaim(db,key,release,matrixKey){
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('columns','readwrite'),store=tx.objectStore('columns')
  // A matrix can exhaust quota before the first eigen checkpoint.
  // Drop only matching blocks, newest first, retaining the reusable prefix.
  if(matrixKey){
   let freed=0
   const req=store.openCursor(IDBKeyRange.bound(0,Number.MAX_SAFE_INTEGER),'prev')
   req.onsuccess=()=>{
    const cursor=req.result
    if(!cursor)return
    const row=cursor.value
    if(row?.key===matrixKey&&row.data instanceof Float64Array){
     freed+=row.data.byteLength
     cursor.delete()
    }
    if(freed<24*1024*1024)cursor.continue()
   }
  }
  const manifest=store.get('eigen'),keys=store.getAllKeys()
  keys.onsuccess=()=>{
   const current=manifest.result
   if(current?.key!==key)return
   const keep=new Set(release?[]:current.chunks.map(([id])=>id))
   for(const id of keys.result)if(String(id).startsWith('eig-')&&!keep.has(id))store.delete(id)
   if(release)store.delete('eigen')
  }
  tx.oncomplete=resolve
  tx.onabort=()=>reject(tx.error)
 })
}

// A response depends on the excitation spectrum and damping as well as the
// model. Store each axis in one atomic record. Never mix horizontal and vertical.
export async function responseStore(m,args){
 const [E,nu,w,,h,d,v]=args
 const hash=x=>digest(new TextEncoder().encode(JSON.stringify(x)))
 const model=await hash(['cqc-2-chord',m,E,nu,w,d])
 const keys=await Promise.all([0,1,2].map(i=>hash([model,i,i===1?v:h])))
 const db=await new Promise((resolve,reject)=>{
  const req=indexedDB.open(dbName,1)
  req.onupgradeneeded=()=>req.result.createObjectStore('columns')
  req.onsuccess=()=>resolve(req.result)
  req.onerror=()=>reject(req.error)
 })
 function access(i,record){
  return new Promise((resolve,reject)=>{
   const tx=db.transaction('columns',record?'readwrite':'readonly')
   const store=tx.objectStore('columns'),id='response-'+i
   const req=record?store.put(record,id):store.get(id)
   tx.oncomplete=()=>resolve(req.result)
   tx.onabort=()=>reject(tx.error||Error('IndexedDB'))
  })
 }
 return {
  async read(i){
   const row=await access(i)
   if(!row||row.key!==keys[i]||row.digest!==await hash([keys[i],row.result]))return null
   return row.result
  },
  async save(i,result){
   const key=keys[i]
   const record={key,result,digest:await hash([key,result])}
   try{await access(i,record)}
   catch(error){
    if(error.name!=='QuotaExceededError')throw error
    await reclaim(db,await hash(['eig-upper-v2',m,E,nu,w]),true,await hash([m,E,nu,w]))
    await access(i,record)
   }
  },
  close:()=>db.close()
 }
}
