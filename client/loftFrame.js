import {Vector3} from './three.module.js'
import {mesh,solve} from './space.js'

export function combined(rows,count,profiles={}){
 if(![1,2,4,8,16,32].includes(count))throw Error('n')
 const parts=rows.filter(p=>p[0]<3),ids=new Map(),axes=[]
 let mark=Math.max(0,...parts.map(p=>p.mark||0))
 for(const [i,item] of rows.lofts.entries()){
 const {stations,n,inset}=item,[,x,z,,,angle]=stations[0],name='L'+(i+1)
 if(stations.some(p=>(n!==4&&p[3]!==p[4]))||n===4&&inset)throw Error(name+' · XYZ / θ / Ø')
 const start=stations[0][0],end=stations.at(-1)[0]
 function at(y){
 const j=stations.findIndex(p=>p[0]>=y)
 if(j===0)return stations[0]
 const a=stations[j-1],b=stations[j],t=(y-a[0])/(b[0]-a[0])
 return a.map((v,k)=>v+(b[k]-v)*t)
 }
 function coincides(low,high,other){
 const cuts=[...new Set([...stations,...other].map(r=>r[0]).concat(low,high).filter(v=>v>=low&&v<=high))].sort((a,b)=>a-b)
 function equal(y){
 const j=other.findIndex(p=>p[0]>=y),a=other[Math.max(0,j-1)],b=other[j],t=j?(y-a[0])/(b[0]-a[0]):0,p=at(y)
 return Math.hypot(...[1,2].map(k=>p[k]-a[k]-(b[k]-a[k])*t))<.0001
 }
 return cuts.some((v,j)=>j&&v-cuts[j-1]>.0001&&equal(v)&&equal(cuts[j-1]))
 }
 for(const other of axes)if(coincides(Math.max(start,other[0][0]),Math.min(end,other.at(-1)[0]),other))throw Error(name+' · duplicate')
 axes.push(stations)
 const levels=stations.map(p=>p[0])
 for(const p of rows)if(p[0]<3){
 if(!p[0]&&coincides(Math.max(start,1000*p[2]),Math.min(end,1000*(p[2]+p[5])),[p[2],p[2]+p[5]].map(y=>[1000*y,p[1]*1000,p[3]*1000])))throw Error(name+' · P'+p.mark+' duplicate')
 const axis=[2,1,3][p[0]],a=(p.angle||0)*Math.PI/180,b=(p.pitch||0)*Math.PI/180
 const half=p[axis+3]*500
 for(const sign of [-1,1]){
 const r=sign*half,dx=axis===1?r*Math.cos(b):0,dz=axis===3?r:0
 const y=1000*p[2]+500*p[5]+(axis===2?r:axis===1?r*Math.sin(b):0)
 if(y>start+.0001&&y<end-.0001&&Math.hypot(p[1]*1000+dx*Math.cos(a)+dz*Math.sin(a)-at(y)[1],p[3]*1000+dz*Math.cos(a)-dx*Math.sin(a)-z)<.0001)levels.push(y)
 }
 }
 levels.sort((a,b)=>a-b)
 const cuts=levels.filter((y,j)=>!j||y-levels[j-1]>.0001)
 for(let k=1;k<cuts.length;k++){
 const lo=cuts[k-1],pieces=Math.max(count,Math.ceil(Math.abs(at(cuts[k])[5]-at(lo)[5])/5)),step=(cuts[k]-lo)/pieces
 if(step<.02||parts.length+pieces>10000)throw Error(name+' · L / n')
 const idx=stations.findIndex(p=>p[0]>lo+.0001),a=stations[idx-1],b=stations[idx]
 for(let j=0;j<pieces;j++){
 const y=lo+j*step,t=(y+step/2-a[0])/(b[0]-a[0])
 const dim=d=>(a[d]+t*(b[d]-a[d]))/1000
 const point=h=>{const row=at(Math.min(end,h));return new Vector3(row[1],h,row[2]).multiplyScalar(.001)}
 const p=Object.assign([0,dim(1)/1000,y/1000,dim(2)/1000,dim(3),step/1000,dim(4)],{angle:dim(5),mark:++mark})
 ids.set(p,{name,n,inset,start:point(y),end:point(y+step)});parts.push(p)
 }
 }
 }
 const m=mesh(parts,profiles,0,ids)
 if(m.free.length)throw Error('Disconnected · '+m.free.slice(0,5).join(','))
 for(const bar of m.bars){
 const spec=ids.get(bar.p)
 if(spec&&spec.n!==4){
 const D=bar.p[4],d=spec.inset?D-2*spec.inset/1000:0
 const I=Math.PI*(D**4-d**4)/64
 bar.props=[Math.PI*(D*D-d*d)/4,I,I,2*I]
 }
 }
 return {m,ids}
}
export function loftFrameUI({rows,profiles,body,t,el,btn,field,pick,table,csv,note}){
 if(!rows.lofts?.length)return note(t('أضف جسمًا أولًا','Add a loft first','הוסיפו גוף'))
 note(t('دراسة مرنة خطية مستقلة للإطار والأجسام بمحور مقسّم عند مراكز المقاطع. مستطيل مصمت أو دائرة مثالية مصمتة أو مجوفة بدوران محلي. خصائص منتصف القطعة ومادة موحدة واتصالات صلبة عند الأطراف المتطابقة. تثبيت أدنى العقد. لا وزن تلقائي أو بلاطات أو فحص مقاومة أو اعتماد.','Separate linear elastic study. Piecewise straight centerline, rotating solid rectangles or ideal solid or hollow circles. Midpoint properties, common material, rigid coincident ends, lowest nodes fixed. No automatic weight, slabs, capacity checks or approval.','ניתוח ליניארי נפרד לצירים מקוטעים עם סיבוב חתכים. מלבן מלא או עיגול אידיאלי מלא או חלול. תכונות באמצע מקטע, חומר אחיד, קצוות חופפים קשיחים וריתום למטה. ללא משקל אוטומטי, תקרות או אישור.'),'warn')
 const n=pick(body,[1,2,4,8,16,32].map(k=>'n = '+k)),E=field(body,'E GPa','',.001,1000),nu=field(body,'ν','',0,.499)
 const load=['Fx','Fy','Fz'].map(k=>field(body,k+' kN',0,-1e8,1e8))
 const target=el('select',body),msg=el('p',body),out=el('div',body)
 let state
 function reset(){out.replaceChildren();msg.textContent=''}
 function refresh(){
 reset();state=null;target.replaceChildren()
 try{
 state=combined(rows,2**n.selectedIndex,profiles)
 const {m}=state
 m.nodes.forEach((v,i)=>{if(!m.fixed.includes(i))target.add(new Option((i+1)+' · XYZ m '+v.toArray().map(a=>+a.toFixed(6)).join(', '),i))})
 target.selectedIndex=0
 msg.textContent=m.nodes.length+' × nodes · '+m.bars.length+' × bars'
 }catch(e){msg.textContent='⚠ '+e.message}
 }
 n.onchange=refresh;target.onchange=reset
 for(const f of [...load,E,nu])f.oninput=reset
 refresh()
 btn(body,t('حل حمل عقدي','Solve nodal load','פתרון עומס צומתי'),()=>{
 if(!state)return
 reset()
 try{
 if(![E,nu,...load].every(f=>f.checkValidity())||!load.some(f=>+f.value))throw Error('E / ν / F')
 const {m,ids}=state,forces=m.nodes.map(()=>[0,0,0])
 forces[+target.value]=load.map(f=>+f.value)
 const result=solve(m,+E.value,+nu.value,forces)
 const head=['Node','X m','Y m','Z m','Ux mm','Uy mm','Uz mm','Rx kN','Ry kN','Rz kN']
 const data=m.nodes.map((v,i)=>[i+1,...v.toArray(),...Array.from(result.u.slice(i*6,i*6+3),u=>u*1000),...result.reactions.slice(i*6,i*6+3)])
 const bars=m.bars.map((b,index)=>[ids.get(b.p)?.name||'P'+b.p.mark,b.i+1,b.j+1,b.L,...b.props,...result.forces[index]])
 out.append(table(head,[data[+target.value],...m.fixed.slice(0,50).map(i=>data[i])]))
 btn(out,'↓ CSV',()=>csv([['PRELIMINARY / NO RELEASE','E GPa',+E.value,'nu',+nu.value,'n',2**n.selectedIndex],['Node',+target.value+1,'F kN',...forces[+target.value]],head,...data,['Member','i','j','L m','A m2','Iy m4','Iz m4','J m4',...['i','j'].flatMap(k=>['Fx','Fy','Fz','Mx','My','Mz'].map(f=>k+' '+f))],...bars]))
 }catch(e){msg.textContent='⚠ '+e.message}
 })
}
