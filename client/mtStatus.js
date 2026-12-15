// Browser-side, user-initiated MTConnect snapshot. No commands or proxy.
export function statusXML(xml){
 if(xml.length>2e6||/<!DOCTYPE/i.test(xml))throw Error('XML')
 const doc=new DOMParser().parseFromString(xml,'application/xml')
 const list=(parent,tag)=>Array.from(parent.getElementsByTagNameNS('*',tag))
 if(doc.documentElement.localName!=='MTConnectStreams'||list(doc,'parsererror').length)throw Error('MTConnectStreams')
 const header=list(doc,'Header')[0]
 const created=header?.getAttribute('creationTime')
 if(!Number.isFinite(Date.parse(created)))throw Error('creationTime')
 const data=[]
 for(const device of list(doc,'DeviceStream')){
  const name=device.getAttribute('name')||device.getAttribute('uuid')||'—'
  for(const group of list(device,'ComponentStream')){
   for(const key of ['Availability','Execution','ControllerMode','EmergencyStop']){
    for(const e of list(group,key)){
     data.push([name,group.getAttribute('componentId')||'—',key,e.textContent.trim().slice(0,80),e.getAttribute('timestamp')||'—'])
     if(data.length>500)throw Error('Limit')
    }
   }
  }
 }
 if(!data.length)throw Error('No observations')
 return {created,data}
}
export function statusUI({t,el,body,btn,table,note}){
 note(t('قراءة حالة MTConnect فقط. أدخل رابط HTTPS ينتهي بـ /current ويدعم CORS. لا تُرسل ملفات أو أوامر. لا تعتمد على هذه الشاشة للسلامة.','Read-only MTConnect. Use an HTTPS /current endpoint with CORS. No file transfer or commands. Not for safety decisions.','קריאת MTConnect בלבד. נדרשת כתובת HTTPS המסתיימת ב־/current עם CORS. ללא פקודות או קבצים. לא לצורכי בטיחות.'))
 const input=el('input',body);input.type='url';input.placeholder='https://agent.example/current';input.id='mtURL'
 const read=btn(body,t('قراءة الآن','Read now','קריאה כעת'),connect)
 read.id='mtRead'
 const live=btn(body,t('متابعة كل 15 ثانية','Monitor every 15 s','מעקב כל 15 שניות'),()=>{if(running)reset();else{running=true;live.textContent=t('إيقاف المتابعة','Stop monitoring','הפסקת מעקב');connect()}})
 live.id='mtLive'
 const idle=live.textContent
 const file=el('input',body);file.type='file';file.accept='.xml';file.id='mtXML'
 const out=el('div',body)
 let version=0,controller,running=false,next,ageTimer,previous=new Map(),lastTime=0
 const log=el('div',body),history=[]
 function stop(){
  running=false;clearTimeout(next);live.textContent=idle
 }
 function clearRequest(){controller?.abort();version++;clearTimeout(next);clearInterval(ageTimer);out.replaceChildren();read.disabled=false}
 const dlg=body.closest('dialog')
 const observer=new MutationObserver(()=>{if(!out.isConnected){reset();observer.disconnect();dlg?.removeEventListener('close',reset)}})
 observer.observe(body,{childList:true})
 dlg?.addEventListener('close',reset)
 function reset(){stop();clearRequest();history.length=0;previous.clear();lastTime=0;log.replaceChildren()}
 input.oninput=reset
 function show(xml,source,remote=false){
  const {created,data}=statusXML(xml)
  out.replaceChildren()
  el('p',out,source+' · '+created,'warn')
  if(remote){
   const time=Date.parse(created)
   const age=el('p',out)
   const renderAge=()=>{
    if(!out.isConnected||dlg&&!dlg.open){reset();return}
    const secs=Math.floor((Date.now()-time)/1000)
    age.textContent=(secs<0?t('راجع ساعة الجهاز','Check clock','בדקו שעון'):t('عمر لقطة الوكيل بالثواني','Agent snapshot age in seconds','גיל צילום הסוכן בשניות')+' · '+secs)
    age.className=secs>30||secs<0?'warn':''
   }
   ageTimer=setInterval(renderAge,1000);renderAge()
   if(time<lastTime){stop();throw Error('Old snapshot')}
   lastTime=time
   const current=new Map()
   for(const [name,id,key,value,stamp] of data){
    const k=JSON.stringify([name,id,key])
    if(previous.has(k)&&previous.get(k)!==value)history.unshift([stamp,name,id,key,previous.get(k),value])
    current.set(k,value)
   }
   history.splice(50);previous=current;log.replaceChildren()
   if(history.length)log.append(table(['Time','Device','ID','Item','Before','After'],history))
  }
  out.append(table(['Device','ID','MTConnect','Value','UTC / timestamp'],data))
 }
 async function connect(){
  clearRequest()
  const id=version
  let timer
  try{
   const url=new URL(input.value)
   if(url.protocol!=='https:'||url.search||url.hash||url.username||url.password||!url.pathname.endsWith('/current'))throw Error('URL')
   read.disabled=true
   controller=new AbortController()
   const current=controller
   timer=setTimeout(()=>current.abort(),10000)
   const res=await fetch(url,{signal:current.signal,method:'GET',mode:'cors',credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',headers:{Accept:'application/xml'}})
   if(!res.ok||!res.body)throw Error('HTTP')
   const reader=res.body.getReader(),decoder=new TextDecoder()
   let text='',size=0
   while(true){
    const {done,value}=await reader.read()
    if(done)break
    size+=value.byteLength
    if(size>2e6){current.abort();throw Error('Size')}
    text+=decoder.decode(value,{stream:true})
   }
   if(version===id)show(text+decoder.decode(),t('لقطة من الوكيل','Agent snapshot','צילום מהסוכן'),true)
  }catch{
   if(id===version){stop();clearInterval(ageTimer);out.replaceChildren()}
   if(id===version)el('p',out,t('تعذرت القراءة. راجع الرابط والصلاحيات وتنسيق XML.','Read failed. Check URL, permissions and XML.','הקריאה נכשלה. בדקו כתובת, הרשאות ו־XML.'),'warn')
  }finally{
   clearTimeout(timer)
   if(id===version){
    read.disabled=false
    if(running)next=setTimeout(()=>{if(out.isConnected&&(!dlg||dlg.open))connect();else reset()},15000)
   }
  }
 }
 file.onchange=async()=>{
  reset();const id=version,f=file.files[0]
  if(!f)return
  try{
   if(f.size>2e6)throw Error()
   const text=await f.text()
   if(id===version)show(text,t('ملف محلي، دون اتصال','Offline file','קובץ מקומי'))
  }catch{if(id===version)el('p',out,'Invalid MTConnect XML','warn')}
 }
}
