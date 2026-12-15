"""Run against the repository served on localhost:8065. Playwright uses a fresh context."""
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox'])
 t=b.new_page()
 t.goto('http://127.0.0.1:8065/client/space.js')
 print(t.evaluate("""async()=>{
 const {responseStore}=await import('/client/modalStore.js')
 const m={tag:'quota'},args=[200,.3,[100],'FULL3',[[0,.4]],.05,[[0,.2]]]
 const cache=await responseStore(m,args)
 const bytes=new TextEncoder().encode(JSON.stringify(['eig-upper-v2',m,200,.3,[100]]))
 const key=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).join('.')
 const matrixBytes=new TextEncoder().encode(JSON.stringify([m,200,.3,[100]]))
 const matrixKey=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',matrixBytes))).join('.')
 const db=await new Promise(resolve=>{const r=indexedDB.open('madar-flex-v1');r.onsuccess=()=>resolve(r.result)})
 const original=IDBObjectStore.prototype.put
 await cache.save(0,{base:10})
 for(const foreign of [true,false]){
  const s=db.transaction('columns','readwrite').objectStore('columns')
  s.put({key:matrixKey,data:new Float64Array(64)},0)
  s.put({key:'other',data:new Float64Array(64)},32)
  s.put({key:foreign?'other':key},'eigen')
  for(const id of ['eig-0-0','eig-1-0','keep'])s.put(1,id)
  let calls=0
  IDBObjectStore.prototype.put=function(value,id){
   if(id==='response-1'&&calls++===0)throw new DOMException('quota','QuotaExceededError')
   return original.call(this,value,id)
  }
  await cache.save(1,{base:20})
  IDBObjectStore.prototype.put=original
  const ids=await new Promise(resolve=>{const r=db.transaction('columns').objectStore('columns').getAllKeys();r.onsuccess=()=>resolve(r.result)})
  if(ids.includes(0)||!ids.includes(32)||calls!==2||!ids.includes('keep')||ids.filter(x=>String(x).startsWith('eig')).length!==(foreign?3:0)
    ||(await cache.read(0)).base!==10||(await cache.read(1)).base!==20)throw Error(ids)
 }
 cache.close();db.close();return 'quota retry OK'
 }"""))
