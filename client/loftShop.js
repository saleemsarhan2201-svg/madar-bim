import {loft,obj} from './loft.js'
import {cutFiles} from './loftCuts.js'
import {zip} from './packet.js'
import {evidence} from './evidence.js'
import * as T from './three.module.js'
export function checkedSTL({vertices,faces}){
 const points=vertices.map(p=>new T.Vector3(...p)),edges=new Map(),normal=new T.Vector3(),lines=['solid REVIEW_MM_Y_UP']
 for(const face of faces){
 const [a,b,c]=face.map(i=>points[i])
 T.Triangle.getNormal(a,b,c,normal)
 if(!(normal.lengthSq()>.99))throw Error('Δ triangle')
 lines.push('facet normal '+normal.toArray().join(' '),'outer loop')
 face.forEach((u,i)=>{
 const v=face[(i+1)%3],k=Math.min(u,v)*points.length+Math.max(u,v)
 const prior=edges.get(k),sign=u<v?1:-1
 if(prior===undefined)edges.set(k,sign)
 else if(prior===-sign)edges.set(k,0)
 else throw Error('Edge')
 lines.push('vertex '+vertices[u].join(' '))
 })
 lines.push('endloop','endfacet')
 }
 for(const v of edges.values())if(v!==0)throw Error('Open edge')
 return [...lines,'endsolid REVIEW_MM_Y_UP'].join('\n')
}
export async function shopLoft(item,id){
 const {stations,n,inset}=item,m=loft(stations,n,inset)
 const files=[['review.json',JSON.stringify({id,status:'DRAFT / NO CNC RELEASE',units:'mm',up:'Y',sections:'X,Z',edgeCheck:'paired opposite edges only',selfIntersection:'not checked',volume_mm3:m.volume,area_mm2:m.area,...item},null,2)],
 [id+'.stl',checkedSTL(m)],[id+'.obj',obj(m)],
 ['stations.csv',['Section,Y_mm,X_mm,Z_mm,W_mm,D_mm,Yaw_deg',...stations.map((r,i)=>['S'+(i+1),...r].join(','))].join('\r\n')],
 ...cutFiles(m,stations.map(r=>r[0]))]
 files.push(['manifest.json',await evidence(files)])
 return files
}
export function loftShop({rows,body,t,btn,pick,note,download}){
 if(!rows.lofts?.length){note(t('أضف جسمًا متغيّر المقطع أولًا','Add a loft first','הוסיפו גוף תחילה'));return}
 note(t('للمراجعة فقط. المقاطع أفقية X/Z بالملم، والمحور الرأسي Y. يُفحص إغلاق الحواف دون التقاطع الذاتي أو سماحات التشغيل. لا ترسل الحزمة مباشرة إلى الماكينة.','Review only. Horizontal X/Z sections in mm, Y up. Checks edge closure only, not self-intersections or machining allowances. Do not send directly to a machine.','לעיון בלבד. חתכי X/Z במ״מ, Y כלפי מעלה. נבדקת סגירת קצוות בלבד, ללא חיתוך עצמי או מרווחי עיבוד. אין לשלוח למכונה.'),'warn')
 const choose=pick(body,rows.lofts.map(({stations},i)=>'L'+(i+1)+' · '+stations.length+' × DXF'))
 const run=btn(body,'↓ STL + OBJ + SVG + DXF + CSV + SHA-256',async()=>{
 run.disabled=true
 try{
 const i=choose.selectedIndex
 const files=await shopLoft(rows.lofts[i],'L'+(i+1))
 download('zip',zip(files))
 }catch(e){note('⚠ '+e.message,'warn')}finally{run.disabled=false}
 })
}
