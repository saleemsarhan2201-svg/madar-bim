import {contours,loopGap} from './clearances.js'
import * as T from './three.module.js'
const tr=(ar,en,he)=>({ar,en,he})[document.documentElement.lang]
export const defaultAxes=()=>({x:[-8,0,8],z:[-5,0,5],show:true,smart:true})
export function validAxes(a){
return a&&['x','z'].every(k=>Array.isArray(a[k])&&a[k].length>=2&&a[k].length<=26&&a[k].every((v,i)=>Number.isFinite(v)&&Math.abs(v)<=500&&(!i||v>a[k][i-1])))&&typeof a.show==='boolean'&&typeof a.smart==='boolean'
}
export function fixtures(p){
let result=[]
if(p[0]===7){
let [,,,,,,n,m,u,v,d]=p[8]
for(let i=0;i<n;i++)for(let j=0;j<m;j++)result.push([(i-(n-1)/2)*u,(j-(m-1)/2)*v,+(d*1.08).toFixed(5)])}
return result
}
export function holesOk(p){
let holes=p.holes??[]
if(!Array.isArray(holes)||holes.length>60)return false
if(!holes.length)return true
if(![4,7].includes(p[0]))return false
let [,,,w,h]=p[8],all=fixtures(p)
for(let a of holes){
if(!Array.isArray(a)||a.length!==3||!a.every(Number.isFinite))return false
let [x,y,d]=a
if(d<.1||Math.abs(x)*2+d>=w||Math.abs(y)*2+d>=h||all.some(([u,v,r])=>Math.hypot(u-x,v-y)<=(r+d)/2))return false
all.push(a)}
return true
}
function direction(p){
let a=(p.angle||0)*Math.PI/180,b=(p.pitch||0)*Math.PI/180
return p[0]===0?[0,1,0]:p[0]===1?[Math.cos(a)*Math.cos(b),Math.sin(b),-Math.sin(a)*Math.cos(b)]:[Math.sin(a),0,Math.cos(a)]
}
const fmt=v=>+v.toFixed(4)
export function fabrication({s,cam,c,draw,build,get,home,download,exportDXF,partName,focusJoint,axis,profiles,totals,makePDF,stopReview}){
const lines=new T.Group();s.add(lines)
let anchors=[]
function hide(){lines.visible=false;draw()}
function refresh(){
for(let obj of lines.children){obj.material.map?.dispose();obj.material.dispose();if(!obj.isSprite)obj.geometry.dispose()}
lines.clear();let rows=get(),a=rows.axes;lines.visible=a.show;anchors=[]
let path=(x,z,X,Z,label)=>{
let geo=new T.BufferGeometry().setFromPoints([new T.Vector3(x,0,z),new T.Vector3(X,0,Z)])
let l=new T.Line(geo,new T.LineDashedMaterial({color:0x13857b,dashSize:.4,gapSize:.14,transparent:true,opacity:.8}));l.computeLineDistances();lines.add(l)
let cv=document.createElement('canvas');cv.width=cv.height=100
let ctx=cv.getContext('2d');ctx.fillStyle='#0b6867';ctx.beginPath();ctx.arc(50,50,46,0,2*Math.PI);ctx.fill();ctx.fillStyle='white';ctx.font='bold 54px Arial';ctx.textAlign='center';ctx.fillText(label,50,69)
let map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace
let tag=new T.Sprite(new T.SpriteMaterial({map,depthTest:false}));tag.position.set(x,0,z);tag.scale.setScalar(.94);tag.renderOrder=10;lines.add(tag)
}
if(a.show){
a.x.forEach((x,i)=>path(x,a.z[0]-1.3,x,a.z.at(-1)+1,String.fromCharCode(65+i)))
a.z.forEach((z,i)=>path(a.x[0]-1.3,z,a.x.at(-1)+1,z,String(i+1)))}
rows.forEach((p,i)=>{
let [k,x,,z,w,,d]=p
anchors.push([x,z,i,tr('مركز','Center','מרכז')])
if(k===1||k===2){
let [u,,v]=direction(p)
for(let sign of [-1,1])anchors.push([x+sign*u*p[axis[k]]/2,z+sign*v*p[axis[k]]/2,i,tr('طرف','End','קצה')])
}else{
let r=(p.angle||0)*Math.PI/180
for(let u of [-w/2,w/2])for(let v of [-d/2,d/2])anchors.push([x+u*Math.cos(r)+v*Math.sin(r),z+v*Math.cos(r)-u*Math.sin(r),i,tr('زاوية','Corner','פינה')])
}})
}
function snap(x,z,round,skip){
let a=get().axes,result={x:round(x),z:round(z)}
if(!a?.smart)return result
let tolerance=11*(cam.right-cam.left)/(cam.zoom*c.clientWidth),best=tolerance
for(let [u,v,i,label] of anchors){
let distance=Math.hypot(u-x,v-z)
if(i!==skip&&distance<best){best=distance;result={x:u,z:v,label}}}
if(result.label||!a.show)return result
let near=(list,n)=>list.reduce((b,v,i)=>Math.abs(v-n)<(b<0?tolerance:Math.abs(list[b]-n))?i:b,-1)
let ix=near(a.x,x),iz=near(a.z,z)
if(ix>=0){result.x=a.x[ix];result.label=String.fromCharCode(65+ix)}
if(iz>=0){result.z=a.z[iz];result.label=(result.label||'')+(iz+1)}
return result
}
let dialog=document.createElement('dialog');dialog.id='fab';document.body.append(dialog)
let css=document.createElement('style');css.textContent='#fab{width:min(94vw,540px)}#fab input:not([type=checkbox]){display:block;width:100%;height:38px;border:1px solid #bacad4;border-radius:7px;padding:7px;direction:ltr}#fab label{display:block;padding:6px}#fab label input[type=checkbox]{vertical-align:middle;margin:5px}#fab section{flex-wrap:wrap;gap:4px}#fab button{background:#e4f4f2;color:#14635e}#fab .primary{background:#087d75;color:white}#fab table{width:100%;text-align:center;font-size:13px;border-collapse:collapse}#fab td,#fab th{padding:6px 3px;border-bottom:1px solid #d6e3ed}#fab .warning{color:#994518}#fab svg{width:100%;height:auto;stroke:none}#fabricate{display:grid;grid-template-columns:1fr 1fr;gap:5px;margin-bottom:12px}#fabricate button{font-size:13px;background:#e3ebf5;color:#234767;padding:9px 3px}'
document.head.append(css)
let tools=document.createElement('div');tools.id='fabricate';document.getElementById('sketch').before(tools)
let close=tr('إغلاق','Close','סגירה'),apply=tr('تطبيق','Apply','החלה')
function button(el,name,fn,primary=false){let b=document.createElement('button');b.type='button';b.textContent=name;b.onclick=fn;if(primary)b.className='primary';el.append(b);return b}
function setup(title,filter,render){
stopReview();dialog.innerHTML='<section style="margin-top:0"><h3></h3></section><div></div>'
dialog.querySelector('h3').textContent=title
button(dialog.querySelector('section'),close,()=>dialog.close())
let div=dialog.querySelector('div')
if(filter){
let select=document.createElement('select');div.before(select)
get().forEach((p,i)=>{if(filter(p))select.add(new Option(partName(i),i))})
if(select.length){select.onchange=()=>{div.replaceChildren();render(div,+select.value)};select.onchange()}
else div.textContent=tr('أضف عنصرًا مناسبًا من أدوات التصميم أولًا.','Add a compatible element first.','תחילה הוסיפו רכיב מתאים.')
}else render(div)
dialog.showModal();dialog.scrollTop=0
}
function tool(title,filter,render){button(tools,title,()=>setup(title,filter,render))}
function paragraph(root,text){let p=document.createElement('p');p.textContent=text;root.append(p);return p}
function field(el,name,value,type='number'){
let label=document.createElement('label'),input=document.createElement('input')
label.textContent=name;input.type=type;if(type==='checkbox')input.checked=value;else input.value=value
input.step='any';label.append(input);el.append(label);return input
}
tool(tr('المحاور والالتقاط','Grid & snap','צירים והצמדה'),null,div=>{
let settings=get().axes
paragraph(div,tr('إحداثيات بالمتر، من الأصغر إلى الأكبر. افصل القيم بفاصلة.','Enter ascending coordinates in meters, separated by commas.','הזינו קואורדינטות במטרים בסדר עולה עם פסיקים.'))
let x=field(div,'X · A–Z',settings.x.join(', '),'text'),z=field(div,'Z · 1–26',settings.z.join(', '),'text')
let show=field(div,tr('إظهار المحاور','Show axes','הצגת צירים'),settings.show,'checkbox'),smart=field(div,tr('التقاط المراكز والأطراف والزوايا والمحاور','Snap to centers, ends, corners and axes','הצמדה למרכזים, לקצוות, לפינות ולצירים'),settings.smart,'checkbox')
let msg=paragraph(div,'')
button(div,apply,()=>{
let parse=v=>v.value.trim().split(/[,،;\s]+/).map(Number)
let a={x:parse(x),z:parse(z),show:show.checked,smart:smart.checked}
if(!validAxes(a)){msg.textContent=tr('أدخل من 2 إلى 26 إحداثية مختلفة مرتبة بين ‎−500 و500.','Use 2–26 distinct ascending values between −500 and 500.','יש להזין 2–26 ערכים שונים בסדר עולה בין ‎−500 ל־500.');return}
let rows=get().slice();rows.axes=a;build(rows);dialog.close();side.classList.remove('open');home(1)
},true)
})
function dropdown(div,labels){let e=document.createElement('select');labels.forEach((l,i)=>e.add(new Option(l,i)));div.append(e);return e}
let millimeters=tr('مم','mm','מ״מ')
tool(tr('قص وتمديد','Trim & extend','קיצור והארכה'),p=>p[0]<3,(div,i)=>{
let rows=get(),p=rows[i],k=p[0],idx=axis[k],len=p[idx],dir=direction(p)
paragraph(div,tr('الطول الحالي','Current length','אורך נוכחי')+' · '+fmt(len*1000)+' '+millimeters)
let end=dropdown(div,k===0?[tr('الأعلى','Top','עליון'),tr('الأسفل','Bottom','תחתון')]:[tr('النهاية +','End +','קצה +'),tr('البداية −','Start −','התחלה −')])
let mode=dropdown(div,[tr('قص','Trim','קיצור'),tr('تمديد','Extend','הארכה'),tr('طول نهائي','Final length','אורך סופי')])
let targets=[]
if(k!==0)for(let [j,list] of [[0,rows.axes.x],[2,rows.axes.z]]){
if(Math.abs(dir[j])<1e-7)continue
list.forEach((n,index)=>{
targets.push((n-p[j+1])/dir[j])
mode.add(new Option(tr('حتى المحور ','To axis ','עד לציר ')+(j===0?String.fromCharCode(65+index):index+1)+' · '+n+' m',targets.length+2))
})}
let amount=field(div,millimeters,100),out=paragraph(div,'')
paragraph(div,tr('يبقى الطرف الآخر ثابتًا. التفاصيل المرتبطة تتبع حركة الطرف.','The opposite end stays fixed. Linked details follow the moving end.','הקצה הנגדי נשאר קבוע. פרטים מקושרים יעקבו אחר הקצה הנע.'))
let next
function preview(){
let sign=+end.value?-1:1,m=+mode.value,a=amount.valueAsNumber/1000
amount.parentNode.hidden=m>=3
let delta=m===0?-a:m===1?a:m===2?a-len:sign*targets[m-3]-len/2
let L=len+delta,q=Object.assign(p.slice(),{host:p.host,end:p.end,level:p.level,role:p.role,pitch:p.pitch,mark:p.mark,group:p.group,angle:p.angle})
q[idx]=L
if(k===0){if(sign<0)q[2]-=delta}
else{q[2]+=dir[1]*delta*sign/2;q[1]+=dir[0]*delta*sign/2;q[3]+=dir[2]*delta*sign/2}
next=(m>=3||a>0)&&L>=.001&&L<=500&&q.slice(1,4).every(v=>Math.abs(v)<=500)?q:null
out.textContent=next?'→ '+fmt(L*1000)+' '+millimeters:tr('القيمة خارج حدود العنصر','Invalid length or target','אורך או יעד לא תקינים')
}
end.onchange=mode.onchange=amount.oninput=preview;preview()
button(div,apply,()=>{preview();if(!next)return;let a=rows.slice();a[i]=next;build(a);home(k===0?2:1);side.classList.remove('open');dialog.close()},true)
})
function plateView(p,holes){
let [,,,w,h]=p[8],scale=Math.min(390/w,210/h)
let begin='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 460 268" width="460" height="268" direction="ltr"><rect width="460" height="268" fill="#f3f8fa"/><g transform="translate(230 136) scale('+scale+' '+(-scale)+')">'
return begin+'<rect x="'+(-w/2)+'" y="'+(-h/2)+'" width="'+w+'" height="'+h+'" fill="#d0e3ed" stroke="#174867" stroke-width="'+1.5/scale+'"/><path d="M'+(-w/2)+' 0H'+w/2+'M0 '+(-h/2)+'V'+h/2+'" stroke="#698697" stroke-dasharray="'+5/scale+'" stroke-width="'+1/scale+'"/>'+holes.map(([x,y,d],i)=>'<circle cx="'+x+'" cy="'+y+'" r="'+d/2+'" fill="white" stroke="'+(i<fixtures(p).length?'#be7416':'#007e75')+'" stroke-width="'+1.5/scale+'"/>').join('')+'</g><text x="230" y="19" text-anchor="middle" font-size="14">'+w+' × '+h+' mm</text><text x="230" y="259" text-anchor="middle" font-size="12">+X →    +Y ↑</text></svg>'
}
tool(tr('ثقوب الصفائح','Plate holes','חורים בפלטות'),p=>[4,7].includes(p[0]),(div,i)=>{
let p=get()[i],holes=p.holes.slice(),auto=fixtures(p)
paragraph(div,tr('الإحداثيات من مركز وجه الصفيحة بالملليمتر. البرتقالي لثقوب البراغي التلقائية.','Coordinates from plate center in mm. Orange holes belong to the bolt group.','קואורדינטות במ״מ ממרכז הפלטה. חורי הברגים האוטומטיים בכתום.'))
let drawing=document.createElement('div');div.append(drawing)
let fields=document.createElement('div');fields.className='fields';fields.style.gridTemplateColumns='repeat(3,1fr)';div.append(fields)
let inputs=['X','Y','Ø'].map((n,j)=>field(fields,n,j===2?20:0))
let msg=paragraph(div,''),items=document.createElement('div')
let controls=document.createElement('section');div.append(controls,items)
function render(){
drawing.innerHTML=plateView(p,auto.concat(holes));items.replaceChildren()
holes.forEach(([x,y,d],j)=>{let r=document.createElement('section');r.dir='ltr';r.textContent='#'+(j+1)+'   X '+x+'   Y '+y+'   Ø '+d;button(r,'×',()=>{holes.splice(j,1);render()});items.append(r)})
}
button(controls,tr('إضافة ثقب','Add hole','הוספת חור'),()=>{
let values=inputs.map(input=>input.valueAsNumber),test=Object.assign(p.slice(),{holes:holes.concat([values])})
if(!holesOk(test)){msg.textContent=tr('تحقق من القطر والحواف والتداخل. الحد 60 ثقبًا يدويًا.','Check diameter, edges and overlap. Maximum 60 manual holes.','בדקו קוטר, קצוות וחפיפות. עד 60 חורים ידניים.');return}
holes.push(values);msg.textContent='';render()
})
button(controls,apply,()=>{let rows=get().slice();rows[i]=Object.assign(p.slice(),{host:p.host,end:p.end,level:p.level,role:p.role,pitch:p.pitch,mark:p.mark,group:p.group,angle:p.angle,holes});build(rows);dialog.close();focusJoint(i)},true)
render()
})
let details=tr('تفاصيل التصنيع','Shop details','פרטי ייצור')
tool(details,()=>true,(div,i)=>{
let p=get()[i],k=p[0],a=p[8],plate=k===4||k===7,holes=fixtures(p).concat(p.holes||[])
let rows=[['ID',partName(i)],['X / Y / Z (mm)',p.slice(1,4).map(v=>fmt(v*1000)).join(' / ')],['Y °',fmt(p.angle||0)],['Pitch °',fmt(p.pitch||0)],['Assembly',p.group?'A'+p.group:'—']]
if(k<3)rows.push([tr('طول القطع','Cut length','אורך חיתוך')+' mm',fmt(p[axis[k]]*1000)])
if(!plate)rows.push(['X × Y × Z (mm)',p.slice(4,7).map(v=>fmt(v*1000)).join(' × ')])
if(p[7])rows.push(['Profile',p[7]],['h / b / tw / tf (mm)',profiles[p[7]].slice(0,4).join(' / ')],['kg',fmt(totals(p)[1])])
if(plate){
rows.push([tr('الصفيحة','Plate','פלטה')+' mm',a.slice(3,6).join(' × ')],['Ø · '+tr('عدد الثقوب','Hole count','מספר חורים'),holes.length],['mm² · '+tr('المساحة الصافية','Net area','שטח נטו'),fmt(a[3]*a[4]-holes.reduce((r,h)=>r+Math.PI*h[2]**2/4,0))])
let fig=document.createElement('div');fig.innerHTML=plateView(p,holes);div.append(fig)
}
if(k===5||k===7)rows.push(['Bolts · Ø × L (mm)',a[6]*a[7]+' · '+a[10]+' × '+a[11]],['Pitch (mm)',a[8]+' × '+a[9]])
if(k===6||k===7)rows.push(['Weld L × a (mm)',a[12]+' × '+a[13]])
if(k>=8)rows.push(['X · Ø'+a[7],a[8]+' × '+(a[3]-2*a[6])+' mm'],['Z · Ø'+a[7],a[9]+' × '+(a[4]-2*a[6])+' mm'])
if(k===8)rows.push(['Plate mm',a.slice(10,13).join(' × ')])
holes.forEach(([x,y,d],j)=>rows.push(['#'+(j+1)+' · X / Y / Ø (mm)',[x,y,d].map(fmt).join(' / ')]))
let table=document.createElement('table')
for(let row of rows){let r=table.insertRow();for(let v of row){let cell=r.insertCell();cell.dir='auto';cell.textContent=v}}
div.append(table)
let note=tr('للمراجعة فقط. مواقع الثقوب من مركز الصفيحة. لا يشمل سماحات التصنيع أو فحص المقاومة.','Review only. Hole origin is the plate center. No tolerances or strength checks.','לעיון בלבד. מיקום החורים ממרכז הפלטה. ללא סבולות ייצור או בדיקות חוזק.')
paragraph(div,note)
let controls=document.createElement('section');div.append(controls)
button(controls,'CSV',()=>download('csv','\ufeff'+rows.concat([[note]]).map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\n')))
if(plate)button(controls,'DXF · 1:1',()=>{
let w=a[3]/2,h=a[4]/2
exportDXF([[4,-w,-h,w,-h],[4,w,-h,w,h],[4,w,h,-w,h],[4,-w,h,-w,-h]],holes)
},true)
button(controls,tr('طباعة / PDF','Print / PDF','הדפסה / PDF'),()=>window.print())
})
css.textContent+='@media print{@page{size:A4;margin:14mm}body:has(#fab[open])>*:not(#fab){display:none!important}#fab[open]{position:static;display:block;max-height:none;max-width:none;width:100%;overflow:visible;padding:0}#fab::backdrop{background:white}#fab button,#fab select{display:none}#fab tr{break-inside:avoid}#fab svg{height:230px}}'
let marker=document.createElement('span')
marker.style.cssText='position:absolute;pointer-events:none;border-radius:3px;border:2px solid #fb6435;background:#fff9;width:14px;height:14px;transform:translate(-50%,-50%);z-index:1'
marker.hidden=true;c.parentNode.append(marker)
function clearMarker(){marker.hidden=true}
return {refresh,snap:(...args)=>{
let hit=snap(...args)
marker.hidden=!hit.label
if(hit.label){
let v=new T.Vector3(hit.x,0,hit.z).project(cam)
marker.style.left=(1+v.x)*50+'%';marker.style.top=(1-v.y)*50+'%'}
return hit},hide,clearMarker}
}

export function validWindow(p){
 if(p.windowCut==null)return true
 const cuts=contours(p.windowCut)
 return cuts.length<=12&&cuts.every(v=>single(p,v))&&cuts.every((v,i)=>cuts.slice(0,i).every(q=>loopGap(q,v)>1e-7))
}
function single(p,v){
 if(p[0]!==4||!Array.isArray(v)||v.length<3||v.length>60)return false
 const [w,h]=p[8].slice(3,5)
 if(!v.every(q=>Array.isArray(q)&&q.length===2&&q.every(Number.isFinite)&&Math.abs(q[0])*2<w&&Math.abs(q[1])*2<h))return false
 const cross=([x,y],[u,z],[s,t])=>(u-x)*(t-y)-(z-y)*(s-x)
 const next=i=>v[(i+1)%v.length]
 const overlap=(a,b,c,d)=>Math.max(Math.min(a,b),Math.min(c,d))<=Math.min(Math.max(a,b),Math.max(c,d))
 for(let i=0;i<v.length;i++){
 const a=v[i],b=next(i)
 if(Math.abs(cross(a,b,next(i+1)))<1e-6)return false
 for(let j=i+2;j<v.length;j++){
 if(i===0&&j===v.length-1)continue
 const c=v[j],d=next(j)
 if([0,1].every(k=>overlap(a[k],b[k],c[k],d[k]))&&cross(a,b,c)*cross(a,b,d)<=0&&cross(c,d,a)*cross(c,d,b)<=0)return false
 }
 }
 for(const [x,y,d] of p.holes||[]){
 let inside=false
 for(let i=0;i<v.length;i++){
 const [a,b]=v[i],[c,e]=next(i),dx=c-a,dy=e-b
 const u=Math.min(1,Math.max(0,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy)))
 if(Math.hypot(a+dx*u-x,b+dy*u-y)<=d/2)return false
 if((b>y)!==(e>y)&&x<a+dx*(y-b)/dy)inside=!inside
 }
 if(inside)return false
 }
 return true
}
import {readLines} from './exchange.js'
export function slots(x,y,w,h,angle){
 if(![x,y,w,h,angle].every(Number.isFinite)||Math.min(w,h)<=0)return []
 const r=Math.min(w,h)/2,l=Math.abs(w-h)/2,a=(angle+(h>w?90:0))*Math.PI/180
 const points=[]
 for(const side of [1,-1])for(let j=0;j<(l?19:18);j++){
 const b=(j-9)*Math.PI/18,u=side*(l+r*Math.cos(b)),v=side*r*Math.sin(b)
 points.push([x+u*Math.cos(a)-v*Math.sin(a),y+u*Math.sin(a)+v*Math.cos(a)].map(q=>+q.toFixed(5)))
 }
 return points
}
export function cutDialog(panel,p,save){
 const b=document.createElement('button');b.type='button';b.id='cutWindow'
 b.textContent=tr('فتحة مستطيلة أو حرة','Rectangle or polygon opening','פתח מלבני או מצולע')
 b.style='background:#dcf6f0;color:#125b55;width:100%';panel.querySelector('h3').after(b)
 b.onclick=()=>{
 const dialog=document.createElement('dialog');document.body.append(dialog)
 dialog.id='plateCut';dialog.innerHTML='<h3></h3><p></p><canvas width="700" height="510"></canvas><div class="fields"></div><section></section><output></output><section></section>'
 const [title,help,canvas,fields,tools,status,actions]=dialog.children
 title.textContent=b.textContent
 help.textContent=tr('المس نقاط الفتحة بالترتيب. الإحداثيات بالملليمتر من مركز الصفيحة المحفوظة. حتى 12 فتحة. الزر + يضيف فتحة، و× يحذف الحالية.','Tap vertices in order. Millimeters from saved plate center. Up to 12 openings. + adds one, × clears the current one.','בחרו קודקודים לפי הסדר במ״מ ממרכז הפלטה השמורה. עד 12 פתחים. + להוספה, × למחיקה.')
 canvas.style='position:static;width:100%;height:auto;touch-action:none'
 const [w,h]=p[8].slice(3,5),scale=Math.min(650/w,470/h),c=canvas.getContext('2d')
 const cuts=contours(p.windowCut).map(v=>v.slice())
 if(!cuts.length)cuts.push([])
 let index=0,points=cuts[0]
 const nav=document.createElement('section'),pick=document.createElement('select')
 canvas.before(nav);nav.append(pick)
 const addCut=btn(nav,'+',()=>{cuts.push([]);index=cuts.length-1;points=cuts[index];paint()})
 addCut.id='newCut'
 pick.onchange=()=>{index=+pick.value;points=cuts[index];paint()}
 btn(nav,'×',()=>{cuts.splice(index,1);if(!cuts.length)cuts.push([]);index=Math.min(index,cuts.length-1);points=cuts[index];paint()})
 function btn(parent,label,fn){const b=document.createElement('button');b.textContent=label;b.onclick=fn;parent.append(b);return b}
 const inputs=['X','Y','W','H'].map((name,i)=>{
 const l=document.createElement('label'),x=document.createElement('input');l.textContent=name
 Object.assign(x,{type:'number',step:'any',value:[0,0,w/3,h/3][i]});l.append(x);fields.append(l);return x
 })
 const update=()=>{
 const loops=cuts.filter(v=>v.length).map(v=>v.slice())
 return Object.assign(p.slice(),p,{stage:0,windowCut:loops.length>1?loops:loops[0]||null})
 }
 const ok=btn(actions,tr('تطبيق','Apply','החלה'),()=>{if(!validWindow(update()))return;dialog.close();panel.close();save(update())});ok.className='primary'
 btn(actions,tr('إلغاء','Cancel','ביטול'),()=>dialog.close())
 function paint(){
 c.setTransform(scale,0,0,-scale,350,255);c.fillStyle='#eef4f7';c.fillRect(-350/scale,-255/scale,700/scale,510/scale)
 c.fillStyle='#67acb2';c.fillRect(-w/2,-h/2,w,h)
 c.fillStyle='white'
 for(const [x,y,d] of p.holes||[]){c.beginPath();c.arc(x,y,d/2,0,2*Math.PI);c.fill()}
 cuts[index]=points
 pick.replaceChildren(...cuts.map((v,i)=>new Option('C'+(i+1)+' · '+v.length,i)))
 pick.value=index
 ok.disabled=!validWindow(update())
 addCut.disabled=ok.disabled||cuts.length>=12||cuts.some(v=>!v.length)
 for(const v of cuts)if(v!==points){
 c.beginPath();for(const [x,y] of v)c.lineTo(x,y)
 c.closePath();c.fill();c.strokeStyle='#37657c';c.lineWidth=2/scale;c.stroke()
 }
 c.beginPath();for(const [x,y] of points)c.lineTo(x,y)
 c.closePath();c.fill();c.strokeStyle=ok.disabled?'#b22':'#16425b';c.lineWidth=3/scale;c.stroke()
 c.fillStyle='#e9551d';for(const [x,y] of points)c.fillRect(x-5/scale,y-5/scale,10/scale,10/scale)
 status.style='display:block;direction:ltr;max-height:65px;overflow:auto'
 status.textContent=(ok.disabled?'⚠ ':'✓ ')+points.map(v=>'('+v.join(', ')+')').join(' ')
 }
 function add(x,y){if(points.length<60&&[x,y].every(Number.isFinite))points.push([+x.toFixed(3),+y.toFixed(3)]);paint()}
 canvas.onclick=e=>{const r=canvas.getBoundingClientRect();add(((e.clientX-r.left)/r.width-.5)*700/scale,(.5-(e.clientY-r.top)/r.height)*510/scale)}
 btn(tools,'+ XY',()=>add(...inputs.map(e=>e.valueAsNumber)))
 btn(tools,'▭ W × H',()=>{const [x,y,a,b]=inputs.map(e=>e.valueAsNumber);if(!(a>0&&b>0&&Number.isFinite(x+y)))return;points=[];for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]])add(x+i*a/2,y+j*b/2)})
 const rot=document.createElement('input');rot.type='number';rot.step='any';rot.value=0;rot.style='width:66px'
 tools.append(' ° ',rot)
 btn(tools,tr('شق مستدير ≈','Rounded slot ≈','חריץ מעוגל ≈'),()=>{
 const next=slots(...inputs.map(e=>e.valueAsNumber),rot.valueAsNumber)
 if(next.length){points=next;paint()}
 })
 btn(tools,tr('تدوير حول XY','Rotate about XY','סיבוב סביב XY'),()=>{
 const [x,y]=inputs.map(e=>e.valueAsNumber),r=rot.valueAsNumber*Math.PI/180
 if(!Number.isFinite(x+y+r))return
 points=points.map(([u,v])=>[x+(u-x)*Math.cos(r)-(v-y)*Math.sin(r),y+(u-x)*Math.sin(r)+(v-y)*Math.cos(r)].map(q=>+q.toFixed(5)));paint()
 })
 btn(tools,'⬭ ≈ 36 · W × H',()=>{
 const [x,y,a,b]=inputs.map(e=>e.valueAsNumber)
 if(!(a>0&&b>0&&Number.isFinite(x+y)))return
 points=Array.from({length:36},(_,i)=>[x+a/2*Math.cos(i*Math.PI/18),y+b/2*Math.sin(i*Math.PI/18)].map(v=>+v.toFixed(4)));paint()
 })
 const source=document.createElement('input');source.type='file';source.accept='.dxf'
 btn(tools,'DXF · mm · XY ≈ 10°',()=>source.click())
 source.onchange=async()=>{
 const f=source.files[0];source.value='';if(!f)return
 try{
 if(f.size>2e6)throw Error()
 const {segs,skip}=readLines(await f.text(),10)
 if(skip||segs.length<3||segs.length>60||segs.some(([x,y],i)=>{const prev=segs[(i+segs.length-1)%segs.length];return Math.hypot(x-prev[2],y-prev[3])>.001}))throw Error()
 points=segs.map(([x,y])=>[+x.toFixed(4),+y.toFixed(4)]);paint()
 }catch{alert(tr('يلزم مسار مغلق واحد مرتب من 3 إلى 60 ضلعًا حول مركز الصفيحة','Use one ordered closed loop of 3–60 edges relative to plate center','נדרש מסלול סגור ומסודר של 3–60 צלעות ביחס למרכז הלוח'))}
 }
 btn(tools,'↶',()=>{points.pop();paint()});btn(tools,tr('مسح النقاط','Clear points','ניקוי נקודות'),()=>{points=[];paint()})
 dialog.onclose=()=>dialog.remove();paint();dialog.showModal()
 }
}
