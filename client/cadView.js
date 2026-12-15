export function parsePlan(bytes,angle){
 return new Promise((resolve,reject)=>{
 const w=new Worker(new URL('./cadWorker.js',import.meta.url),{type:'module'})
 const end=r=>{clearTimeout(timer);w.terminate();r?.items?resolve(r):reject(Error(r?.error||'DXF'))}
 const timer=setTimeout(()=>end(null),45000)
 w.onmessage=e=>end(e.data);w.onerror=()=>end(null);w.postMessage({bytes,angle})
 })
}
export function viewPlan({plan,root,el,btn,t,change,state}){
 const {items}=plan,groups=new Map(),hidden=state.hidden,excluded=state.excluded
 let l=Infinity,b=Infinity,r=-Infinity,h=-Infinity
 function extent(x,y){l=Math.min(l,x);r=Math.max(r,x);b=Math.min(b,y);h=Math.max(h,y)}
 for(const [index,p] of items.entries()){
 p.index=index
 groups.set(p.layer,(groups.get(p.layer)||0)+1)
 if(!state.ready&&p.off)hidden.add(p.layer)
 if(p.lines)for(const [x,y,u,v] of p.lines){extent(x,y);extent(u,v)}
 else extent(p.x,p.y)
 }
 state.ready=true
 if(groups.size>2000)throw Error('Layers > 2000')
 const panel=el('details',root)
 el('summary',panel,t('الطبقات','Layers','שכבות')+' · '+groups.size)
 panel.open=groups.size<=6
 const list=el('div',panel);list.style='max-height:160px;overflow:auto;display:flex;gap:10px;flex-wrap:wrap'
 const boxes=[]
 for(const [key,n] of groups){
 const label=el('label',list),check=el('input',label)
 check.type='checkbox';check.style.width='auto';check.checked=!hidden.has(key);label.append(' '+key+' ('+n+')')
 check.onchange=()=>{if(check.checked)hidden.delete(key);else hidden.add(key);sync()}
 boxes.push([key,check])
 }
 for(const on of [true,false])btn(panel,on?t('كل الطبقات','All layers','כל השכבות'):t('إخفاء الكل','Hide all','הסתר הכול'),()=>{
 for(const [key,c] of boxes){c.checked=on;if(on)hidden.delete(key);else hidden.add(key)}sync()
 })
 el('p',root,t('انقر لاستبعاد عنصر أو إعادته. اسحب للتحريك. الرمادي للمعاينة فقط.','Tap to exclude or restore an entity. Drag to pan. Gray is preview only.','לחצו להסרה או החזרה. גררו להזזה. אפור לתצוגה בלבד.'))
 const canvas=el('canvas',root);canvas.width=1200;canvas.height=660;canvas.style='width:100%;height:auto;display:block;background:#102334;touch-action:none;border-radius:10px'
 const ctx=canvas.getContext('2d')
 let cx=(l+r)/2,cy=(h+b)/2,z=1,drag,frame
 const fit=Math.min(1080/Math.max(r-l,1e-8),560/Math.max(h-b,1e-8))
 const X=x=>600+(x-cx)*fit*z,Y=y=>330-(y-cy)*fit*z
 function draw(){
 cancelAnimationFrame(frame)
 frame=requestAnimationFrame(()=>{
 ctx.fillStyle='#102334';ctx.fillRect(0,0,1200,660)
 for(const p of items){
 if(hidden.has(p.layer))continue
 ctx.strokeStyle=excluded.has(p.index)?'#566373':p.annotation?'#99aabb':p.color;ctx.lineWidth=2
 if(p.lines){
 ctx.beginPath()
 for(const [x,y,u,v] of p.lines){ctx.moveTo(X(x),Y(y));ctx.lineTo(X(u),Y(v))}
 ctx.stroke()
 }else{
 ctx.save();ctx.translate(X(p.x),Y(p.y));ctx.rotate(-p.rotation);ctx.fillStyle=p.color
 ctx.font=Math.max(13,Math.min(80,p.height*fit*z))+'px Arial';ctx.fillText(p.label,0,0);ctx.restore()
 }
 }
 })
 }
 function sync(){
 const segs=[]
 for(const p of items)if(!hidden.has(p.layer)&&!excluded.has(p.index)&&!p.annotation)for(const line of p.lines)segs.push(line)
 change(segs);draw()
 }
 function pos(e){const a=canvas.getBoundingClientRect();return [(e.clientX-a.left)*1200/a.width,(e.clientY-a.top)*660/a.height]}
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[...pos(e),cx,cy]}
 canvas.onpointermove=e=>{if(!drag)return;const [x,y]=pos(e);cx=drag[2]-(x-drag[0])/fit/z;cy=drag[3]+(y-drag[1])/fit/z;draw()}
 canvas.onpointercancel=()=>drag=null
 canvas.onpointerup=e=>{
 if(!drag)return
 const [x,y]=pos(e),moved=Math.hypot(x-drag[0],y-drag[1]);drag=null
 if(moved>9)return
 let best=15,found
 for(const p of items)if(!p.annotation&&!hidden.has(p.layer))for(const [a,d,u,v] of p.lines){
 const dx=X(u)-X(a),dy=Y(v)-Y(d),px=x-X(a),py=y-Y(d)
 const k=Math.max(0,Math.min(1,(px*dx+py*dy)/(dx*dx+dy*dy||1)))
 const dist=Math.hypot(px-k*dx,py-k*dy)
 if(dist<best){best=dist;found=p}
 }
 if(found){if(excluded.has(found.index))excluded.delete(found.index);else excluded.add(found.index);sync()}
 }
 for(const factor of [1.5,1/1.5,0])btn(root,factor===0?'⛶':factor>1?'+':'−',()=>{if(!factor){cx=(l+r)/2;cy=(h+b)/2;z=1}else z=Math.min(500,Math.max(.2,z*factor));draw()})
 btn(root,t('إعادة المستبعد','Restore exclusions','שחזור'),()=>{excluded.clear();sync()})
 btn(root,'↓ PNG',()=>{const a=document.createElement('a');a.href=canvas.toDataURL();a.download='CAD.png';a.click()})
 sync()
}
