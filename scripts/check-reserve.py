"""Serve repo on 8065. Pass direct.json from the 4000-node browser run."""
import json,os,sys
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox'])
 t=b.new_page()
 origin='http://127.0.0.1:8065'
 t.goto(origin+'/client/space.js')
 c=t.context.new_cdp_session(t)
 c.send('Storage.overrideQuotaForOrigin',{'origin':origin,'quotaSize':16000000})
 print(t.evaluate("""async data=>{
 const {responseStore,reserveForResponses}=await import('/client/modalStore.js')
 const m={tag:'quota'},args=[200,.3,[100],'FULL3',[[0,.4]],.05,[[0,.2]]]
 const cache=await responseStore(m,args)
 const matrixBytes=new TextEncoder().encode(JSON.stringify([m,200,.3,[100]]))
 const key=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',matrixBytes))).join('.')
 const db=await new Promise(resolve=>{const r=indexedDB.open('madar-flex-v1');r.onsuccess=()=>resolve(r.result)})
 const a=new Float64Array(125000)
 for(let i=0;i<a.length;i++)a[i]=Math.random()
 let count=0
 try{
 for(;count<25;count++){await reserveForResponses(a.byteLength,11880);await new Promise((resolve,reject)=>{
 const tx=db.transaction('columns','readwrite')
 tx.objectStore('columns').put({key,data:a},count)
 tx.onabort=()=>reject(tx.error);tx.oncomplete=resolve
 })}
 }catch(e){if(e.message!=='Response reserve')throw e}
 if(count===25)throw Error('quota not triggered')
 const before=await navigator.storage.estimate()
 for(let i=0;i<3;i++)await cache.save(i,data[i])
 cache.close()
 const second=await responseStore(m,args)
 for(let i=0;i<3;i++)if(JSON.stringify(await second.read(i))!==JSON.stringify(data[i]))throw Error('response '+i)
 return [count,before.usage,(await navigator.storage.estimate()).usage,'all 3 restored']
 }""",json.load(open(sys.argv[1]))))
