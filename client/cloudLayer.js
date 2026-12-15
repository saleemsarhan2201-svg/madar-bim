import * as T from './three.module.js'
export function parseXYZ(raw,scale,zUp,shift){
 const coords=[]
 let line=0
 for(const row of raw.split(/\r?\n/)){
  line++
  const text=row.trim()
  if(!text||text.startsWith('#'))continue
  const v=text.split(/[\s,;]+/).map(Number)
  if(v.length<3||!v.slice(0,3).every(Number.isFinite)||coords.length>=750000)throw Error('#'+line)
  const [x,y,z]=v
  const pt=(zUp?[x,z,-y]:[x,y,z]).map((a,i)=>a*scale+shift[i])
  if(pt.some(a=>!Number.isFinite(a)||Math.abs(a)>10000))throw Error('#'+line)
  coords.push(...pt)
 }
 if(!coords.length)throw Error('XYZ')
 return new Float32Array(coords)
}
export function cloudUI({scene,action,home,draw,side}){
 const t=(ar,en,he)=>({ar,en,he})[document.documentElement.lang]
 let layer
 function clear(){
  if(!layer)return
  scene.remove(layer);layer.material.dispose();layer.geometry.dispose();layer=null
 }
 const title=t('نقاط المسح XYZ','XYZ point cloud','ענן נקודות XYZ')
 action(title,()=>{
  const d=document.createElement('dialog');document.body.append(d);d.onclose=()=>d.remove()
  d.style.cssText='width:min(440px,94vw);max-height:88dvh;overflow:auto;padding:16px;border:0;border-radius:12px;background:#f6fcff;color:#123145'
  function el(tag,text=''){const e=document.createElement(tag);d.append(e);e.textContent=text;e.style.cssText='display:block;width:100%;margin:6px 0;padding:7px;box-sizing:border-box';return e}
  el('h3',title)
  el('p',t('مرجع مؤقت لا يُحفظ. حتى 250 ألف نقطة، 16 MB. أول ثلاثة أعمدة أرقام. الإزاحة بالمتر بعد تحويل المحاور.','Temporary overlay, not saved. Up to 250k points, 16 MB. First three columns numeric. Offset in metres after axis conversion.','שכבת ייחוס זמנית שאינה נשמרת. עד 250 אלף נקודות, 16 MB. שלוש עמודות מספריות. היסט במטרים לאחר המרת צירים.'))
  const file=el('input');file.type='file';file.accept='.xyz,.txt,.csv';file.id='cloudFile'
  const unit=el('select');unit.add(new Option('m',1));unit.add(new Option('mm',.001))
  const axis=el('select');axis.add(new Option('Y ↑ · X,Y,Z'));axis.add(new Option('Z ↑ · X,Z,−Y'))
  const offsets=['X','Y','Z'].map(k=>{el('label','Δ '+k+' m');const e=el('input');e.type='number';e.step='any';e.value=0;return e})
  const status=el('output',layer?layer.geometry.attributes.position.count+' XYZ':'')
  const load=el('button',t('عرض النقاط','Show points','הצגת נקודות'));load.id='cloudApply'
  load.onclick=async()=>{
   load.disabled=true
   try{
    const f=file.files[0]
    if(!f||f.size>16000000)throw Error('XYZ ≤ 16 MB')
    const data=parseXYZ(await f.text(),+unit.value,axis.selectedIndex,offsets.map(e=>e.valueAsNumber))
    if(!d.open)return
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.BufferAttribute(data,3))
    clear()
    layer=new T.Points(geometry,new T.PointsMaterial({color:0xe3631b,size:3,sizeAttenuation:false}))
    scene.add(layer);d.close();side.classList.remove('open');home()
   }catch(e){status.textContent=t('راجع الملف والإزاحة','Check file and offsets','בדקו קובץ והיסט')+' '+e.message}
   finally{load.disabled=false}
  }
  if(layer){
   el('button',layer.visible?t('إخفاء','Hide','הסתרה'):t('إظهار','Show','הצגה')).onclick=()=>{layer.visible=!layer.visible;home();d.close()}
   el('button',t('إزالة النقاط','Remove points','הסרת נקודות')).onclick=()=>{clear();draw();d.close()}
  }
  el('button',t('إغلاق','Close','סגירה')).onclick=()=>d.close()
  d.showModal()
 })
 return {clear,visible:()=>layer?.visible?layer:null}
}
