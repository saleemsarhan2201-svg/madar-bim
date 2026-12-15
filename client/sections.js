// Nominal sharp-corner sections. Tube masses are geometric estimates.
import {catalog} from './catalog.js'
export const family=name=>String(name).match(/^(W|IPE|HEA|HEB|HEM|UPN|UB|UC|RHS|CHS|I|L)/)?.[1]||'?'
export function extend(c){
 for(const [name,d] of Object.entries(catalog))if(!Object.hasOwn(c,name))c[name]=d
 for(const [name,d] of Object.entries({'IPE 100':[100,55,4.1,5.7,8.1,10.3],'IPE 120':[120,64,4.4,6.3,10.4,13.2],'IPE 140':[140,73,4.7,6.9,12.9,16.4],'IPE 160':[160,82,5,7.4,15.8,20.1],'IPE 180':[180,91,5.3,8,18.8,23.9],'IPE 270':[270,135,6.6,10.2,36.1,45.9],'IPE 300':[300,150,7.1,10.7,42.2,53.8],'IPE 330':[330,160,7.5,11.5,49.1,62.6],'IPE 360':[360,170,8,12.7,57.1,72.7],'HEA 240':[230,240,7.5,12,60.3,76.8],'HEA 260':[250,260,7.5,12.5,68.2,86.8],'HEB 220':[220,220,9.5,16,71.5,91],'HEB 240':[240,240,10,17,83.2,106],'HEB 260':[260,260,10,17.5,93,118.4],'UPN 100':[100,50,6,8.5,10.6,13.5],'UPN 120':[120,55,7,9,13.4,17],'UPN 160':[160,65,7.5,10.5,18.8,24],'UPN 200':[200,75,8.5,11.5,25.3,32.2]}))c[name]=d
 for(const [h,b] of [[60,40],[80,40],[100,50],[120,60],[150,100],[200,100],[100,100],[150,150]])for(const w of [3,4,5,6]){
 let a=h*b-(h-2*w)*(b-2*w)
 c['RHS '+[h,b,w].join('x')]=[h,b,w,w,+(a*.00785).toFixed(3),a/100]
 }
 for(const h of [48.3,60.3,76.1,88.9,114.3,139.7,168.3,219.1])for(const w of [3.2,4,5]){
 let a=Math.PI*w*(h-w)
 c['CHS '+h+'x'+w]=[h,h,w,w,+(a*.00785).toFixed(3),a/100]
 }
}
export function sectionShape(T,name,points,h,b,w,f){
 if(name.startsWith('UPN'))points=[[-.5,-.5],[.5,-.5],[.5,f/h-.5],[w/b-.5,f/h-.5],[w/b-.5,.5-f/h],[.5,.5-f/h],[.5,.5],[-.5,.5]]
 // Angles: vertical leg on the left, horizontal leg at the bottom.
 if(/^L\s?\d/.test(name))points=[[-.5,-.5],[.5,-.5],[.5,f/h-.5],[w/b-.5,f/h-.5],[w/b-.5,.5],[-.5,.5]]
 if(!/^(RHS|CHS)/.test(name))return new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
 let shape=new T.Shape(),hole=new T.Path()
 function loop(q,x,y){
 if(name.startsWith('CHS'))q.absarc(0,0,x,0,2*Math.PI,q===hole)
 else{q.moveTo(-x,-y);q.lineTo(x,-y);q.lineTo(x,y);q.lineTo(-x,y);q.closePath()}
 }
 loop(shape,.5,.5);loop(hole,.5-w/b,.5-w/h);shape.holes.push(hole);return shape
}
export function sectionPreview(svg,name,h,b,w,f){
 if(name.startsWith('UPN'))svg.lastChild.setAttribute('x',0)
 if(/^L\s?\d/.test(name))svg.innerHTML='<path d="M0 0H'+w+'V'+(h-f)+'H'+b+'V'+h+'H0Z" style="fill:#128c85"/>'
 if(name.startsWith('RHS'))svg.innerHTML='<rect x="'+w/2+'" y="'+w/2+'" width="'+(b-w)+'" height="'+(h-w)+'" style="fill:none;stroke:#128c85;stroke-width:'+w+'"/>'
 if(name.startsWith('CHS'))svg.innerHTML='<circle cx="'+h/2+'" cy="'+h/2+'" r="'+(h-w)/2+'" style="fill:none;stroke:#128c85;stroke-width:'+w+'"/>'
}

export function registerSection(c,name){
 if(Object.hasOwn(c,name))return true
 if(typeof name!=='string'||name.length>45)return false
 const match=name.match(/^(I|UPN|RHS|CHS) CUSTOM (\d{1,4}(?:\.\d{1,2})?(?:x\d{1,4}(?:\.\d{1,2})?){1,3})$/)
 if(!match)return false
 const kind=match[1],values=match[2].split('x').map(Number)
 if(values.length!==({I:4,UPN:4,RHS:3,CHS:2})[kind]||values.some(v=>v<.1||v>5000))return false
 let [h,b,w,f]=values
 if(kind==='CHS'){w=b;b=h}
 if(!f)f=w
 if(h<=2*f||b<=(kind==='RHS'?2:1)*w)return false
 const area=kind==='CHS'?Math.PI*w*(h-w):kind==='RHS'?h*b-(h-2*w)*(b-2*w):2*f*b+w*(h-2*f)
 c[name]=[h,b,w,f,+(area*.00785).toFixed(4),area/100]
 return true
}

const mt=(ar,en,he)=>({ar,en,he})[document.documentElement.lang]
// Slabs (k=3) are cut like a vertical member: the top and bottom ends, along X (gable panels).
const kindOf=p=>p[0]===3?0:p[0]
export function miterEdges(p,side=.5){
 const k=kindOf(p),L=p[[5,4,6][k]],D=p[k===0?6:5]
 const [a,b]=(p.miter||[0,0]).map(v=>Math.tan(v*Math.PI/180)*D)
 const W=p[k===1?6:4]
 const [u,v]=[p.miter?.[2]||0,p.miter?.[3]||0].map(x=>W*Math.tan(x*Math.PI/180))
 const i=Math.abs(u)/2+side*u,j=Math.abs(v)/2+side*v
 return [Math.max(a,0)+i,L-Math.max(b,0)-j,L+Math.min(b,0)-j,Math.max(-a,0)+i]
}
export function validMiter(p){
 if(p.miter==null)return true
 if(p[0]>3||!Array.isArray(p.miter)||![2,4].includes(p.miter.length)||!p.miter.every(x=>Number.isFinite(x)&&Math.abs(x)<=75))return false
 return [-.5,.5].every(v=>{const [a,b,c,d]=miterEdges(p,v);return Math.min(b-a,c-d)>.00001})
}
export function cutShape(base,p){
 const geo=base.clone(),v=geo.attributes.position,k=kindOf(p),L=p[[5,4,6][k]]
 for(let i=0;i<v.count;i++){
 const u=[v.getY(i),v.getX(i),v.getZ(i)][k]+.5
 const t=(k===0?v.getZ(i):v.getY(i))+.5
 const edges=miterEdges(p,k===1?v.getZ(i):v.getX(i))
 const start=edges[3]*(1-t)+edges[0]*t,end=edges[2]*(1-t)+edges[1]*t
 const x=(start*(1-u)+end*u)/L-.5
 if(k===0)v.setY(i,x);else if(k===1)v.setX(i,x);else v.setZ(i,x)
 }
 geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere()
 return geo
}
export function miterEditor(panel,p,rows,apply){
 const b=document.createElement('button')
 b.type='button';b.id='miterOpen';b.textContent=mt('قص طرفي العنصر بزاوية','Miter ends','חיתוך קצוות בזווית')
 b.style='width:100%;background:#d7f1ed;color:#075954;margin:8px 0'
 panel.querySelector('h3').after(b)
 b.onclick=()=>{
 const dlg=document.createElement('dialog');dlg.id='miter'
 dlg.innerHTML='<h3></h3><p></p><div class="fields"></div><canvas width="680" height="320"></canvas><output></output><p></p><section></section>'
 document.body.append(dlg)
 const [title,help,fields,cv,out,msg,bar]=dlg.children
 title.textContent=b.textContent+' · P'+p.mark
 help.textContent=mt('زاوية من القطع القائم ±75°. الموجب يقص من جهة المحور المحلي الموجب، والسالب من الجهة المقابلة. الرسم توضيحي. يطبّق على الأبعاد المحفوظة.','±75° from square. Positive trims the positive local side, negative the opposite. Schematic uses saved dimensions.','עד 75° מחיתוך ישר. חיובי מקצר בצד החיובי של הציר המקומי ושלילי בצד השני. תרשים לפי מידות שמורות.')
 cv.style='position:static;width:100%;height:auto;margin:10px 0';out.dir='ltr'
 const names=[mt('البداية','Start','התחלה'),mt('النهاية','End','סוף')]
 const inputs=[0,1,2,3].map(i=>names[i%2]+' · '+(i<2?(p[0]===0?'Z':'Y'):(p[0]===1?'Z':'X'))).map((label,i)=>{
 const l=document.createElement('label'),x=document.createElement('input')
 l.textContent=label+' °';Object.assign(x,{type:'number',required:true,min:-75,max:75,step:'any',value:p.miter?.[i]||0})
 x.oninput=paint;l.append(x);fields.append(l);return x
 })
 function button(label,fn){let e=document.createElement('button');e.textContent=label;e.onclick=fn;bar.append(e);return e}
 button(mt('إلغاء','Cancel','ביטול'),()=>dlg.close())
 button('0°',()=>{inputs.forEach(e=>e.value=0);paint()})
 let next
 const save=button(mt('تطبيق','Apply','החלה'),()=>{if(next){dlg.close();panel.close();apply(next)}})
 save.className='primary'
 function paint(){
 const c=cv.getContext('2d'),angles=inputs.map(x=>x.valueAsNumber),q=Object.assign(p.slice(),p,{miter:angles,stage:0})
 c.direction='ltr';c.clearRect(0,0,680,320);next=null;save.disabled=true;out.textContent=''
 if(!validMiter(q)){msg.textContent=mt('تحقق من الزوايا وتقاطع الطرفين','Check angles and end overlap','בדקו זוויות וחפיפה');return}
 const [a,b,c1,d]=miterEdges(q),L=p[[5,4,6][p[0]]],axis=p[0]===0?'Z':'Y'
 c.fillStyle='#edf3f6';c.fillRect(54,65,570,185)
 c.fillStyle='#b6e8e2';c.strokeStyle='#006659';c.lineWidth=4;c.beginPath()
 ;[a,b,c1,d].forEach((n,i)=>c.lineTo(54+570*n/L,i<2?65:250));c.closePath();c.fill();c.stroke()
 c.textAlign='center';c.fillStyle='#14364a';c.font='bold 27px Arial'
 const mm=v=>+(v*1000).toFixed(2)
 c.fillText('+'+axis+'   '+mm(b-a)+' mm',340,43);c.fillText('−'+axis+'   '+mm(c1-d)+' mm',340,295)
 out.textContent='L '+mm(L)+' mm   /   Δ '+mm(Math.abs(a-d))+' · '+mm(Math.abs(b-c1))+' mm'
 if(angles[2]||angles[3]){
 const [u,v,x,y]=miterEdges(q,-.5)
 c.strokeStyle='#b94f20';c.setLineDash([10,7]);c.beginPath()
 ;[u,v,x,y].forEach((n,i)=>c.lineTo(54+570*n/L,i<2?65:250));c.closePath();c.stroke();c.setLineDash([])
 out.textContent+=' · '+(p[0]===1?'Z':'X')+'− '+mm(v-u)+' / '+mm(x-y)+' mm'
 }else q.miter=angles.slice(0,2)
 if(rows.some(r=>r.host===p.mark&&(angles[r.end===-1?0:1]||angles[r.end===-1?2:3]))){msg.textContent=mt('افصل الوصلة المرتبطة بالطرف المائل أولًا','Detach the linked end detail first','נתקו תחילה את החיבור בקצה');return}
 msg.textContent=mt('تبقى أطوال الخام وحسابات التداخل على الغلاف الأصلي.','Stock lengths and clash checks use the original envelope.','אורכי חומר ובדיקת התנגשויות לפי המעטפת המקורית.')
 if(!angles.some(Boolean))q.miter=null
 next=q;save.disabled=false
 }
 dlg.onclose=()=>dlg.remove();paint();dlg.showModal()
 }
}
