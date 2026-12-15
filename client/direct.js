import {MAX_PARTS,MAX_DETAILS} from './limits.js'
import * as T from './three.module.js'
const V=(...a)=>new T.Vector3(...a)
const lengthAxis=p=>[1,0,2][p[0]]
const center=p=>V(p[1],p[2]+p[5]/2,p[3])
const rotation=p=>new T.Euler(0,(p.angle||0)*Math.PI/180,(p.pitch||0)*Math.PI/180,'YXZ')
export function direction(p){
 return V().setComponent(lengthAxis(p),1).applyEuler(rotation(p))
}
// All edits are based on the original member, never on a rounded preview.
export function transform(p,mode,offset,angle,side,length){
 const q=Object.assign(p.slice(),p,{stage:0})
 const delta=V()
 if(mode==='length'){
  const index=lengthAxis(p)+4
  delta.copy(direction(p)).multiplyScalar(side*(length-p[index])/2)
  if(index===5)delta.y-=(length-p[index])/2
  q[index]=length
 }else if(mode==='rotate')q.angle=((p.angle||0)+angle)%360
 else delta.fromArray(offset)
 for(let i=0;i<3;i++)q[i+1]+=delta.getComponent(i)
 if(q.level!=null&&delta.y)q.level+=delta.y
 if(mode==='copy'){q.mark=0;q.group=0;q.host=0}
 return q
}
export function gridOffsets(dims,step){
 const [nx,ny,nz]=dims
 if(dims.some(n=>!Number.isInteger(n)||n<1)||nx*ny*nz>201)return []
 const result=[]
 for(let y=0;y<ny;y++)for(let z=0;z<nz;z++)for(let x=0;x<nx;x++){
  if(x||y||z)result.push([x,y,z].map((n,i)=>n*step[i]))
 }
 return result
}
// Y is vertical. A closed ring omits the coincident final point.
export function polarOffsets(p,{cx,cz,total,sweep,turn,rise}){
 if(!Number.isInteger(total)||total<2||total>201||!sweep||Math.abs(sweep)>360)return []
 const x=p[1]-cx,z=p[3]-cz
 if(Math.hypot(x,z)<1e-6)return []
 const step=sweep/(Math.abs(sweep)===360&&!rise?total:total-1)
 return Array.from({length:total-1},(_,i)=>{
  const n=i+1,a=n*step*Math.PI/180,c=Math.cos(a)-1,s=Math.sin(a)
  return [x*c+z*s,n*rise,z*c-x*s,turn?n*step:0]
 })
}
export function placementError(rows,p,positions,include){
 if(!positions.length||positions.length>200)return 'limit'
 const links=include?rows.filter(r=>r.host===p.mark).length:0
 if(rows.length+(links+1)*positions.length>MAX_PARTS||rows.filter(r=>r[0]>=4).length+links*positions.length>MAX_DETAILS)return 'limit'
 const key=v=>v.map(x=>Math.round(x*1e6)).join(',')
 const stamp=(point,a)=>key(point)+':'+Math.round(((a%360)+360)%360*1e6)%360000000
 const occupied=new Set(rows.filter(r=>r[0]===p[0]&&r.slice(4,7).every((v,i)=>Math.abs(v-p[i+4])<1e-6)&&
  (r.pitch||0)===(p.pitch||0)).map(r=>stamp(r.slice(1,4),r.angle||0)))
 for(const delta of positions){
  const point=delta.slice(0,3).map((x,i)=>x+p[i+1])
  if(point.some(x=>!Number.isFinite(x)||Math.abs(x)>500))return 'range'
  const k=stamp(point,(p.angle||0)+(delta[3]||0))
  if(occupied.has(k))return 'duplicate'
  occupied.add(k)
 }
 return ''
}
export function copySeries(rows,p,positions,include,moved){
 if(placementError(rows,p,positions,include))return null
 const count=positions.length
 const source=[p,...(include?rows.filter(r=>r.host===p.mark):[])]
 let mark=Math.max(...rows.map(r=>r.mark)),group=Math.max(0,...rows.map(r=>r.group||0))
 const size=source.length*count
 if(!Number.isInteger(count)||count<1||count>200||rows.length+size>MAX_PARTS||
    mark+size>=1e9||group+count>=1e9||rows.filter(r=>r[0]>=4).length+(source.length-1)*count>MAX_DETAILS)return null
 const result=[]
 for(const delta of positions){
  const host=mark+1
  group++
  for(const r of source){
   const part=moved(r,...delta)
   result.push(Object.assign(part,{mark:++mark,group:source.length>1?group:0,stage:0,host:r===p?0:host}))
  }
 }
 return result
}
export function directEditor({view,cam,card,lines,t,button,create,redraw,scene,commit,rows,close,back}){
 const style=create(document.head,'style')
 style.textContent=`
 #dimCard.live:not([hidden]){bottom:68px;padding:9px 11px;max-width:calc(100% - 12px);width:420px;box-shadow:0 6px 24px #00233433;font-size:13px;max-height:43%;overflow:auto}
 #dimCard.live button{touch-action:manipulation;min-height:34px;flex:1;padding:7px 5px;white-space:nowrap}
 #dimCard.live section:first-child{display:grid;grid-template-columns:repeat(3,1fr);gap:3px}
 #dimCard.live button.on,#dimCard.live button.apply{background:#36ddbf;color:#082b35}
 #dimCard.live button:disabled{opacity:.45}
 #dimCard.live input,#dimCard.live select{background:white;color:#17354a;width:100%;min-width:0;min-height:35px;font:16px Arial;padding:4px;border:0;border-radius:6px;margin:0;text-align:center}
 #dimCard.live label{display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px;flex:1;min-width:0;background:none;color:white;font-size:12px;padding:0}
 #dimCard.live output{display:block;margin-top:5px;color:#9ef6e7;font-size:12px}
 #view .axisGrip{position:absolute;transform:translate(-50%,-50%);touch-action:none;user-select:none;cursor:grab;width:36px;height:36px;border:2px solid white;box-shadow:0 2px 8px #15374755;border-radius:50%;z-index:1;color:white;font:bold 15px Arial;padding:0}
 #view .axisGrip:active{cursor:grabbing}
 @media(max-height:550px){#dimCard.live:not([hidden]){bottom:5px;left:6px;transform:none;max-height:70%;width:265px}}
 `
 let current=null
 const colors=['#c83640','#087e60','#285fc5']
 function clear(){
  if(!current)return
  const {ghost,handles,extra}=current;scene.remove(extra)
  current=null
  cam.clearViewOffset()
  handles.forEach(b=>b.remove())
  scene.remove(ghost);ghost.material.dispose()
  queueMicrotask(redraw)
  card.classList.remove('live')
 }
 function start(item,mesh){
  clear()
  const p=item.p,stretch=p[0]<3&&!p.miter,axis=lengthAxis(p)
  let mode='move',side=1,angle=0,offset=[0,0,0],length=stretch?p[4+axis]:0,step=10,drag=null
  const ghost=new T.Mesh(mesh.geometry,new T.MeshBasicMaterial({color:0x00cbb5,transparent:true,opacity:.52,depthWrite:false,depthTest:false,side:T.DoubleSide}))
  ghost.renderOrder=50;scene.add(ghost)
  const handles=[]
  const linked=rows().filter(r=>r.host===p.mark).length
  const extra=new T.Group();scene.add(extra)
  let count=1,include=true,span=false,positions=[]
  const dims=[2,1,2],grid=[5,3,5]
  const arc={cx:p[1]-5,cz:p[3],total:8,sweep:360,turn:true,rise:0}
  const copying=()=>mode==='copy'||mode==='grid'||mode==='arc'
  const distances=()=>mode==='grid'?grid:offset
  current={ghost,handles,paint,extra,copying}
  card.classList.add('live')
  const project=v=>{v.project(cam);return [(v.x+1)*view.clientWidth/2,(1-v.y)*view.clientHeight/2]}
  const vec=i=>mode==='length'?direction(p).multiplyScalar(side):V().setComponent(i,1)
  const spacing=()=>mode==='grid'?grid.map((v,i)=>dims[i]===1?0:v/(span?dims[i]-1:1)):mode==='copy'&&span?offset.map(v=>v/count):offset
  const proposed=()=>transform(p,copying()?'copy':mode,copying()?positions[0]||[0,0,0]:spacing(),angle,side,length)
  let fields=[],status,apply
  const round=x=>+x.toFixed(6)
  function value(i){return mode==='rotate'?angle:mode==='length'?length*1000:distances()[i]*1000}
  function put(i,x){
   if(mode==='rotate')angle=x
   else if(mode==='length')length=x/1000
   else distances()[i]=x/1000
  }
  function update(){
   const valid=fields.every(f=>f.checkValidity()&&Number.isFinite(f.valueAsNumber))
   positions=mode==='arc'?polarOffsets(p,arc):mode==='grid'?gridOffsets(dims,spacing()):mode==='copy'?Array.from({length:count},(_,i)=>spacing().map(v=>v*(i+1))):[]
   const error=copying()&&valid?placementError(rows(),p,positions,include):''
   const changed=mode==='arc'||mode==='grid'?positions.length>0:mode==='length'?Math.abs(length-p[4+axis])>1e-8:mode==='rotate'?!!(angle%360):offset.some(x=>x!==0)
   apply.disabled=!valid||!changed||!!error
   ghost.visible=valid&&changed&&!error
   const copies=copying()&&ghost.visible?positions.length-1:0
   while(extra.children.length>copies)extra.remove(extra.children.at(-1))
   while(extra.children.length<copies)extra.add(new T.Mesh(mesh.geometry,ghost.material))
   if(valid){
    const q=proposed()
    ghost.position.copy(center(q));ghost.scale.set(...q.slice(4,7));ghost.rotation.copy(rotation(q));ghost.rotation.y+=(positions[0]?.[3]||0)*Math.PI/180
    extra.children.forEach((m,i)=>{
     m.position.copy(center(p)).add(V(...positions[i+1]))
     m.scale.copy(ghost.scale);m.rotation.copy(rotation(p));m.rotation.y+=(positions[i+1][3]||0)*Math.PI/180;m.renderOrder=50
    })
    status.textContent='P'+p.mark+' · X / Y / Z (mm)  '+q.slice(1,4).map(n=>+(n*1000).toFixed(2)).join(' / ')
    if(copying())status.textContent='× '+positions.length+' · Δ mm '+spacing().map(x=>round(x*1000)).join(' / ')
    if(mode==='arc')status.textContent='R '+round(Math.hypot(p[1]-arc.cx,p[3]-arc.cz)*1000)+' mm · Δ '+round(arc.sweep/(Math.abs(arc.sweep)===360&&!arc.rise?arc.total:arc.total-1))+'° · +'+positions.length
    if(linked&&!copying())status.textContent+=' · '+t('وصلات تتبع التطبيق','Linked details on apply','פרטים בעדכון')+' '+linked
   }else status.textContent=t('راجع القياسات','Check dimensions','בדקו מידות')
   status.style.color=error?'#ffb6a3':''
   if(error)status.textContent={
    duplicate:t('موضع مكرر، غيّر التباعد','Duplicate placement. Change spacing','מיקום כפול, שנו מרווח'),
    range:t('خارج حدود النموذج','Outside model bounds','מחוץ לגבולות המודל'),
    limit:t('اختر 1–200 نسخة ضمن حدود المشروع','Choose 1–200 copies within project limits','בחרו 1–200 עותקים בגבולות הפרויקט')
   }[error]
   if(mode==='arc'&&valid&&!positions.length)status.textContent=t('غيّر المركز أو أدخل زاوية غير صفرية','Change center or enter a nonzero angle','שנו מרכז או הזינו זווית שאינה אפס')
   redraw()
  }
  function paint(){
   const ctx=lines.getContext('2d'),q=ghost.visible?proposed():p
   cam.updateMatrixWorld()
   if(mode==='arc'&&ghost.visible){
    const origin=center(p),pivot=project(V(arc.cx,origin.y,arc.cz))
    ctx.save();ctx.strokeStyle='#007e94';ctx.lineWidth=2;ctx.setLineDash([5,4])
    ctx.beginPath();ctx.moveTo(...pivot);ctx.lineTo(...project(origin.clone()))
    const steps=96,complete=Math.abs(arc.sweep)===360&&!arc.rise
    const path=polarOffsets(p,{...arc,total:steps+1,rise:arc.rise*(arc.total-1)/steps})
    for(const v of path)ctx.lineTo(...project(origin.clone().add(V(...v))))
    if(complete)ctx.lineTo(...project(origin))
    ctx.stroke();ctx.setLineDash([]);ctx.beginPath();ctx.arc(...pivot,5,0,Math.PI*2);ctx.stroke();ctx.restore()
    return
   }
   const mid=mode==='grid'&&ghost.visible?center(p).add(V(...(span?positions.at(-1):spacing()))):mode==='copy'&&span&&ghost.visible?center(p).add(V(...offset)):center(q),base=project(mid.clone()),w=view.clientWidth,h=view.clientHeight
   const clamp=(x,min,max)=>Math.max(min,Math.min(max,x))
   const top=card.getBoundingClientRect().top-view.getBoundingClientRect().top
   const maxY=top>170?top-22:h-80
   const occupied=[]
   for(const [i,b] of handles.entries()){
    const dir=vec(i),u=project(mid.clone().add(dir)),dx=u[0]-base[0],dy=u[1]-base[1],norm=Math.hypot(dx,dy)
    b.hidden=norm<.5||maxY<86
    if(b.hidden)continue
    const reach=mode==='length'?norm*q[axis+4]/2+23:Math.min(90,w*.19)
    let x=clamp(base[0]+dx/norm*reach,22,w-22),y=clamp(base[1]+dy/norm*reach,82,maxY)
    for(let n=0;n<6&&occupied.some(([a,c])=>Math.hypot(a-x,c-y)<40);n++){
     x=clamp(x+(x>w/2?-40:40),22,w-22)
     y=clamp(y+(y>maxY/2?-20:20),82,maxY)
    }
    occupied.push([x,y])
    b.style.left=x+'px';b.style.top=y+'px'
    b.vector=[dx,dy]
    ctx.strokeStyle=b.style.backgroundColor;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(...base);ctx.lineTo(x,y);ctx.stroke()
   }
  }
  function render(){
   drag=null;handles.splice(0).forEach(b=>b.remove());fields=[]
   card.replaceChildren()
   const modes=create(card,'section')
   for(const [key,title] of [['move',t('تحريك','Move','הזזה')],['copy',t('نسخ','Copy','העתקה')],['grid',t('شبكة','Grid','רשת')],['arc',t('دائري','Polar','מעגל')],['rotate',t('تدوير','Rotate','סיבוב')],['length',t('طول','Length','אורך')]]){
    if(key==='length'&&!stretch)continue
    const b=button(modes,title,()=>{mode=key;render()});b.dataset.mode=key;b.classList.toggle('on',key===mode)
   }
   if(mode==='arc'){
    const centerRow=create(card,'section'),params=create(card,'section')
    centerRow.dir=params.dir='ltr'
    function input(row,key,label,scale,min,max){
     const f=create(create(row,'label',label),'input')
     Object.assign(f,{id:'arc-'+key,type:'number',step:key==='total'?1:'any',required:true,min,max,value:round(arc[key]*scale)})
     fields.push(f);f.oninput=()=>{if(f.checkValidity())arc[key]=f.valueAsNumber/scale;update()}
    }
    input(centerRow,'cx',t('مركز X','Center X','מרכז X'),1000,-500000,500000)
    input(centerRow,'cz',t('مركز Z','Center Z','מרכז Z'),1000,-500000,500000)
    input(params,'total',t('العدد','Total','סה״כ'),1,2,201)
    input(params,'sweep',t('قوس °','Arc °','קשת °'),1,-360,360)
    input(params,'rise','ΔY mm',1000,-500000,500000)
   }else{
   const bar=create(card,'section');bar.dir='ltr'
   const xyz=mode==='move'||copying()
   if(mode==='length'){
    const sign=button(bar,side===1?t('طرف +','End +','קצה +'):t('طرف −','End −','קצה −'),()=>{side*=-1;render()})
    sign.id='lengthSide'
   }
   for(let i=0;i<(xyz?3:1);i++){
    const label=xyz?'XYZ'[i]+(mode==='grid'?' mm':''):mode==='length'?'L mm':'Δ°'
    const field=create(create(bar,'label',label),'input')
    fields.push(field)
    Object.assign(field,{type:'number',required:true,step:'any',min:mode==='length'?.001:-500000,max:500000,value:round(value(i))})
    field.setAttribute('aria-label',label)
    field.oninput=()=>{if(Number.isFinite(field.valueAsNumber))put(i,+field.value);update()}
    if(mode==='rotate'){
     for(const n of [-90,90])button(bar,(n>0?'+':'')+n+'°',()=>{field.value=angle+=n;update()})
     continue
    }
    const grip=button(view,xyz?'XYZ'[i]:'↔',()=>{})
    handles.push(grip);grip.className='axisGrip';grip.style.backgroundColor=xyz?colors[i]:'#bd550e'
    grip.setAttribute('aria-label',label)
    grip.onpointerdown=e=>{
     if(!e.isPrimary||!grip.vector)return
     e.preventDefault();grip.setPointerCapture(e.pointerId)
     drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:value(i),v:grip.vector}
    }
    grip.onpointermove=e=>{
     if(!drag||drag.id!==e.pointerId)return
     const [x,y]=drag.v
     const mm=((e.clientX-drag.x)*x+(e.clientY-drag.y)*y)*1000/(x*x+y*y)
     const val=round(Math.max(+field.min,Math.min(+field.max,drag.start+Math.round(mm/step)*step)))
     field.value=val;put(i,val);update()
    }
    grip.onpointerup=grip.onlostpointercapture=()=>{drag=null}
    grip.onpointercancel=()=>{if(drag){field.value=drag.start;put(i,drag.start);drag=null;update()}}
   }
   }
   if(copying()){
    if(mode==='grid'){
     const counts=create(card,'section');counts.dir='ltr'
     for(let i=0;i<3;i++){
      const n=create(create(counts,'label','XYZ'[i]+' ×'),'input')
      Object.assign(n,{id:'grid'+'XYZ'[i],type:'number',min:1,max:201,step:1,required:true,value:dims[i]})
      fields.push(n);n.oninput=()=>{if(n.checkValidity())dims[i]=n.valueAsNumber;update()}
     }
    }
    const row=create(card,'section')
    if(mode==='arc'){
     const toggle=button(row,'',()=>{arc.turn=!arc.turn;syncArc();update()})
     toggle.id='arcTurn'
     function syncArc(){
      toggle.textContent=arc.turn?t('دوران مع القوس','Rotate along arc','סיבוב עם הקשת'):t('اتجاه ثابت','Fixed direction','כיוון קבוע')
      toggle.classList.toggle('on',arc.turn);toggle.setAttribute('aria-pressed',arc.turn)
     }
     syncArc()
    }else{
    if(mode==='grid')create(row,'small',t('العدد يشمل الأصل','Counts include original','כולל המקור'))
    else{
    const n=create(create(row,'label',t('عدد النسخ','Copies','עותקים')),'input')
    Object.assign(n,{id:'copyCount',type:'number',min:1,max:50,step:1,required:true,value:count})
    fields.push(n);n.oninput=()=>{if(n.checkValidity())count=n.valueAsNumber;update()}
    }
    const distribution=button(row,'',()=>{span=!span;sync();update()})
    distribution.id='copySpan'
    function sync(){
     distribution.textContent=span?t('مسافة كلية','Total span','מרחק כולל'):t('تباعد','Spacing','מרווח')
     distribution.classList.toggle('on',span);distribution.setAttribute('aria-pressed',span)
    }
    sync()
    }
    if(linked){
     const toggle=button(row,'',()=>{include=!include;refresh();update()})
     toggle.id="copyLinks"
     function refresh(){
      toggle.textContent=t('مع الوصلات','With links','עם חיבורים')+' ('+linked+') '+(include?'✓':'–')
      toggle.classList.toggle('on',include);toggle.setAttribute('aria-pressed',include)
     }
     refresh()
    }
   }
   const controls=create(card,'section')
   if(mode==='arc')create(controls,'small',t('المركز بالملم · العدد يشمل الأصل','Center in mm · Total includes original','מרכז במ״מ · כולל המקור'))
   else if(mode!=='rotate'){
    const snap=create(controls,'select')
    snap.style.width='92px';snap.setAttribute('aria-label',t('خطوة السحب','Drag step','צעד גרירה'))
    for(const n of [1,5,10,25,50,100,500])snap.add(new Option(n+' mm',n))
    snap.value=step;snap.onchange=()=>step=+snap.value
   }
   button(controls,t('إلغاء','Cancel','ביטול'),()=>{clear();back(item);redraw()}).id='directCancel'
   apply=button(controls,t('تطبيق','Apply','החלה'),()=>{
    if(!commit(p,proposed(),copying(),positions,include))status.textContent=t('تعذّر التطبيق. راجع الأبعاد والروابط.','Check dimensions and links.','בדקו מידות וקישורים.')
   })
   apply.className='apply';apply.id='directApply'
   status=create(card,'output');status.dir='ltr'
   update()
  }
  render()
 }
 return {start,clear,draw:()=>current?.paint(),prepare(w,h){
  if(!current)return false
  const top=card.getBoundingClientRect().top-view.getBoundingClientRect().top
  const shift=top>160?Math.max(0,(h-top-60)/2):0
  cam.setViewOffset(w,h,0,shift,w,h)
  return current.copying()
 }}
}
