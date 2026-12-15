import {sawReview} from './saw.js'
import {clearances,contours} from './clearances.js'
import {inventory,planBars,planSheets,summarize} from './cutting.js'
import {fixtures} from './fabrication.js'
import {pdf} from './sheets.js'
const t=(ar,en,he)=>({ar,en,he})[document.documentElement.lang]
const title=t('الورشة وقوائم القص','Workshop & cutting','סדנה ורשימות חיתוך')
const num=v=>+v.toFixed(3)
const units='mm',colors=['#b7e5df','#b6d5f4','#f9d8a1','#cfd0ec','#a6d3c4']
const names={steel:t('مقاطع فولاذية','Steel profiles','פרופילי פלדה'),solid:t('مقاطع مستطيلة','Rectangular members','חתכים מלבניים'),rebar:t('قضبان التسليح','Rebar','מוטות זיון'),plate:t('صفائح','Plates','פלטות')}
const txt=(x,y,text,size=15,anchor='middle',color='#11384c')=>'<text x="'+x+'" y="'+y+'" font-size="'+size+'" text-anchor="'+anchor+'" fill="'+color+'">'+text+'</text>'
const rect=(x,y,w,h,fill,stroke='#244c60')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" stroke="'+stroke+'" fill="'+fill+'"/>'
const dimension=(x,y,w,v)=>'<path stroke="#28616a" d="M'+x+' '+y+'h'+w+'m0 -5v10m-'+w+' -10v10"/>'+txt(x+w/2,y-6,v,13)
const plateKey=p=>p.spec?p.thickness+' · '+p.spec:p.thickness
function sheetSVG(stock,no,total,W,H,kerf,margin,plate,missing){
let label=plate?W+' × '+H+' × '+plateKey(stock):stock.section+'   /   '+W
let s='<svg xmlns="http://www.w3.org/2000/svg" width="1120" height="792" viewBox="0 0 1120 792" font-family="Arial,sans-serif" direction="ltr">'+rect(0,0,1120,792,'white','none')+rect(18,18,1084,756,'white')+txt(46,62,'MADAR   /   BIM',22,'start')+txt(560,62,label+' mm',21)+txt(1070,62,'#'+no+' / '+total,19,'end')
s+='<path d="M18 84H1102 M18 704H1102" stroke="#30566c"/>'
if(plate){
let f=Math.min(900/W,490/H),x=(1120-W*f)/2,y=400-H*f/2
s+=rect(x,y,W*f,H*f,'#f2f5f7')+dimension(x,y-14,W)+'<g transform="translate('+(x-18)+' '+(y+H*f)+') rotate(-90)">'+dimension(0,0,H*f,H)+'</g>'
stock.parts.forEach((p,i)=>{
let X=x+p.x*f,Y=y+(H-p.y-p.h)*f,w=p.w*f,h=p.h*f
s+=rect(X,Y,w,h,colors[i%5])
if(w>47&&h>20)s+=txt(X+w/2,Y+h/2,p.id+(p.turned?' ↻':''),13)
if(w>87&&h>46)s+=txt(X+w/2,Y+h/2+16,p.w+' × '+p.h,11)
for(const loop of contours(p.windowCut))s+='<polygon fill="white" stroke="#264c63" points="'+loop.map(([u,v])=>[x+u*f,y+(H-v)*f].join(',')).join(' ')+'"/>'
for(let [u,v,d] of p.holes)s+='<circle cx="'+(x+u*f)+'" cy="'+(y+(H-v)*f)+'" r="'+(d*f/2)+'" fill="white" stroke="#264c63"/>'
})
s+=txt(560,679,'(0,0)  ↙     X →    Y ↑      ·      '+(100*stock.used/(W*H)).toFixed(1)+'%',17)
}else{
let f=980/W
s+=dimension(70,163,980,W)+rect(70,183,980,96,'#eef3f6')
stock.parts.forEach((p,i)=>{
let x=70+p.x*f,w=p.length*f
s+=rect(x,183,w,96,colors[i%5])
if(w>24)s+=txt(x+w/2,225,'#'+(i+1),14)
if(w>65)s+=txt(x+w/2,248,p.length,13)
})
s+=txt(70,329,t('تسلسل القطع من اليسار','Cut order from the left','סדר חיתוך משמאל'),17,'start')
stock.parts.slice(0,36).forEach((p,i)=>{
let x=70+330*Math.floor(i/12),y=365+i%12*24
s+=txt(x,y,(i+1)+'.  '+p.id+'    ·    '+p.length+' mm    @ '+num(p.x),14,'start')
})
if(stock.parts.length>36)s+=txt(560,670,'+ '+(stock.parts.length-36)+' → CSV')
s+=txt(1050,329,t('متبقّي','Remnant','שארית')+' '+num(stock.left)+' mm',17,'end')
}
s+=txt(46,746,'Kerf '+kerf+' mm   ·   Margin '+margin+' mm'+(missing?'   ·   '+t('قطع غير موزعة','Unplaced','לא שובצו')+' '+missing:''),15,'start')+txt(1070,746,t('تخطيط أولي للمراجعة، لا يُقاس من الورقة','Preliminary layout. Do not scale.','תכנון ראשוני לבדיקה בלבד'),15,'end')+'</svg>'
return s
}
function downloadTable(rows,download){download('csv','\ufeff'+rows.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n'))}
export function workshop({get,download,exportDXF,stopReview,focusStock}){
let dialog=document.createElement('dialog');dialog.id='workshop';document.body.append(dialog)
let style=document.createElement('style')
style.textContent=`#workshop{width:min(1080px,97vw);padding:17px;background:#f0f5f8}#workshop section{gap:6px;flex-wrap:wrap;margin:6px 0}#workshop select{width:auto;max-width:100%;background:white;flex:1}#workshop button{color:#0b5760;background:white}#workshop button.primary{background:#087d75;color:white}#workshop button:disabled{opacity:.48}#workshop .inputs{display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:7px}#workshop label{display:block;padding:0;font-size:13px}#workshop input[type=number]{width:100%;padding:8px;border:1px solid #cbd8de;border-radius:6px;margin:5px 0;height:36px;direction:ltr}#workshop svg{display:block;height:auto;width:100%;stroke:none}#workshop output{display:block;padding:11px;background:#d9efe9;border-radius:7px;color:#104e49;font-weight:bold;margin:10px 0}#workshop table{width:100%;background:white;border-collapse:collapse;text-align:center;font-size:13px}#workshop td,#workshop th{padding:7px 4px;border-bottom:1px solid #e0e9ed}#workshop .scroll{overflow:auto;max-height:280px}#workshop p{margin:6px 0;line-height:1.5}#workshop .notice{color:#9b4018;overflow-wrap:anywhere}#workshop .wide svg{min-width:780px}#workshop .preview{overflow:auto}#workshop .content{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:12px}@media(max-width:720px){#workshop .content{display:block}#workshop{padding:12px}#workshop button{font-size:12px;padding:9px}}`
document.head.append(style)
function button(root,text,fn,cls=''){let b=document.createElement('button');b.type='button';b.className=cls;b.textContent=text;b.onclick=fn;root.append(b);return b}
let launch=button(document.getElementById('fabricate'),title,open)
launch.style.cssText='grid-column:1/-1;background:#135567;color:white'
function open(){
stopReview()
let project=get(),data=inventory(project,fixtures),inspection=new Map()
dialog.innerHTML='<section><h3></h3></section><section></section><form class="inputs"></form><section></section><p></p><output></output><p class="notice"></p><div class="content"><div><section></section><div class="preview"></div></div><div><div class="scroll"></div><section></section></div></div><p class="foot"></p>'
let $=s=>dialog.querySelector(s)
let [header,choice,run,nav,files]=dialog.querySelectorAll('section')
$('h3').textContent=title
button(header,t('إغلاق','Close','סגירה'),()=>dialog.close())
let kind=document.createElement('select'),scope=document.createElement('select')
for(let [key,name] of Object.entries(names)){
let count=key==='plate'?data.plates.length:data.bars.filter(p=>p.kind===key).length
kind.add(new Option(name+' · '+count,key));kind.lastChild.disabled=!count
}
kind.selectedIndex=[...kind.options].findIndex(o=>!o.disabled)
if(kind.selectedIndex<0){$('p').textContent=t('أضف كمرة أو عمودًا أو صفيحة أو تسليحًا أولًا.','Add a beam, column, plate or rebar first.','הוסיפו קורה, עמוד, פלטה או זיון תחילה.');dialog.showModal();return}
scope.add(new Option(t('المشروع كاملًا','Whole project','כל הפרויקט'),''))
for(let g of new Set(project.map(p=>p.group).filter(Boolean)))scope.add(new Option('A'+g,'A'+g))
choice.append(kind,scope)
let form=$('form'),preview=$('.preview'),scroll=$('.scroll'),result=$('output'),notice=$('.notice')
let stock=[],rejected=[],items=[],W,H,kerf,margin,plate,idx=0,source,busy=false
let pick=document.createElement('select');nav.append(pick);pick.onchange=()=>{idx=+pick.value;render()}
button(nav,t('تكبير','Zoom','הגדלה'),()=>preview.classList.toggle('wide'))
function input(label,key,value,min=0,max=500000){
let l=document.createElement('label'),e=document.createElement('input');l.textContent=label;Object.assign(e,{type:'number',name:key,value,min,max,step:'.001',required:true});l.append(e);form.append(l)}
const panel=document.createElement('div')
panel.className='compare'
panel.style='overflow:auto;max-height:310px'
run.after(panel)
const pricing=document.createElement('details'),summary=document.createElement('summary'),currency=document.createElement('select'),rates=document.createElement('div'),total=document.createElement('p'),hint=document.createElement('p'),exports=document.createElement('div')
pricing.style='padding:10px;background:white;border-radius:8px;margin:8px 0'
summary.style='cursor:pointer;color:#075b58;font-weight:bold'
rates.className='inputs'
currency.setAttribute('aria-label',t('العملة','Currency','מטבע'))
for(let c of ['ILS','USD','EUR','JOD','AED','SAR','GBP'])currency.add(new Option(c,c))
hint.textContent=t('تُحفظ الأسعار على هذا المتصفح لكل عملة وفئة عبر المشاريع. النقل مرة واحدة للتوزيع الحالي. أدخل النسبة بنفسك.','Rates are saved in this browser across projects per currency and category. Freight is applied once per layout. Enter your own tax rate.','המחירים נשמרים בדפדפן לכל מטבע וקטגוריה בכל הפרויקטים. הובלה פעם אחת לפריסה. הזינו שיעור מס.')
const fees=document.createElement('div'),status=document.createElement('p'),actions=document.createElement('div')
fees.className='inputs'
function field(name,title,max){
 let l=document.createElement('label'),e=document.createElement('input')
 l.textContent=title
 Object.assign(e,{name,type:'number',min:0,max,step:0.01,value:0,required:true})
 l.append(e);fees.append(l);return e
}
const freight=t('نقل','Freight','הובלה'),taxLabel=t('ضريبة','Tax','מס'),material=t('الخامات','Materials','חומרים')
const ship=field('freight',freight,100000000),tax=field('tax',taxLabel+' %',100)
const taxable=document.createElement('input'),taxWrap=document.createElement('label')
taxable.type='checkbox'
taxWrap.append(taxable,' '+t('تطبيق الضريبة على النقل أيضًا','Tax freight too','מס גם על ההובלה'))
fees.append(taxWrap)
pricing.append(summary,hint,currency,rates,fees,total,exports,actions,status)
panel.before(pricing)
const account=document.querySelector('meta[name=rate-scope]')?.content
const prices=new Map(),prefix=account?'madar.rates.v2.'+account+'.':'madar.rates.v1.'
// Existing single-owner installations used unscoped local prices.
if(account)try{
 const legacy='madar.rates.v1.',owner='madar.rates.migration'
 if(!localStorage.getItem(owner))localStorage.setItem(owner,account)
 if(localStorage.getItem(owner)===account){
 for(let key of Object.keys(localStorage).filter(k=>k.startsWith(legacy))){
 let target=prefix+key.slice(legacy.length)
 if(localStorage.getItem(target)===null)localStorage.setItem(target,localStorage.getItem(key))
 localStorage.removeItem(key)
 }
 }
}catch{}
function read(id){
 try{return JSON.parse(localStorage.getItem(prefix+id))}catch{return null}
}
function save(id,value){
 try{
 if(value===null)localStorage.removeItem(prefix+id)
 else localStorage.setItem(prefix+id,JSON.stringify(value))
 status.textContent=t('حُفظ محليًا','Saved locally','נשמר מקומית')
 }catch{status.textContent=t('تعذر الحفظ على هذا المتصفح','Browser storage unavailable','השמירה בדפדפן נכשלה')}
}
const feeKey=()=>JSON.stringify([currency.value,kind.value,'fees',1])
let active=''
function validFees(){return ship.checkValidity()&&tax.checkValidity()}
fees.oninput=()=>{
 if(validFees())save(feeKey(),[ship.valueAsNumber,tax.valueAsNumber,taxable.checked])
 else status.textContent=t('راجع النقل ونسبة الضريبة','Check freight and tax','בדקו הובלה ומס')
 updatePrice()
}
button(actions,t('تصفير النقل والضريبة','Reset freight and tax','איפוס הובלה ומס'),()=>{ship.value=tax.value=0;taxable.checked=false;fees.oninput()})
const keyOf=p=>plate?plateKey(p):p.section
const priceKey=k=>JSON.stringify([currency.value,kind.value,k])
function quote(bins,w,h,missing,lookup,charges){
 if(missing||!bins.length)return null
 let counts=new Map(),lines=[],sum=0
 for(let bin of bins){let k=keyOf(bin);counts.set(k,(counts.get(k)||0)+1)}
 for(let [k,n] of counts){
 let price=lookup?lookup.get(k):prices.get(priceKey(k))
 if(!price)return null
 let qty=n*w*(plate?h:1)/(plate?1e6:1000),cents=Math.round(qty*price*100)
 if(!Number.isSafeInteger(sum+cents))return null
 sum+=cents
 lines.push([k,w,h||'',n,qty,plate?'m²':'m',price,currency.value,(cents/100).toFixed(2)])
 }
 if(!charges&&!validFees())return null
 const [delivery,percent,includes]=charges||[ship.valueAsNumber,tax.valueAsNumber,taxable.checked]
 let f=Math.round(delivery*100),pct=Math.round(percent*100)
 let levy=Number((BigInt(sum+(includes?f:0))*BigInt(pct)+5000n)/10000n)
 if(!Number.isSafeInteger(sum+f+levy))return null
 for(let [name,n] of [['SUBTOTAL',sum],['FREIGHT',f],['TAX '+percent+'% '+(includes?'incl freight':'materials only'),levy]])lines.push([name,'','','','','','',currency.value,(n/100).toFixed(2)])
 return {lines,cost:(sum+f+levy)/100,detail:[material,(sum/100).toFixed(2),' + ',freight,(f/100).toFixed(2),' + ',taxLabel,(levy/100).toFixed(2),currency.value].join(' ')}
}
function updatePrice(){
 invalidate()
 panel.replaceChildren();exports.replaceChildren()
 let q=quote(stock,W,H,rejected.length)
 summary.textContent=t('تكلفة شراء الخام','Material cost','עלות חומר')+(q?' · '+q.cost.toFixed(2)+' '+currency.value:'')
 total.textContent=rejected.length?t('التوزيع غير مكتمل. جرّب مقاسًا آخر.','Incomplete layout. Try another size.','פריסה חלקית. נסו מידה אחרת.'):q?q.detail:!validFees()?t('راجع النقل والضريبة','Check freight and tax','בדקו הובלה ומס'):t('أكمل الأسعار الموجبة لإظهار الإجمالي.','Enter all positive rates for a total.','הזינו את כל המחירים החיוביים לקבלת סכום.')
 if(q)button(exports,t('تكلفة CSV','Cost CSV','עלות CSV'),()=>downloadTable([[plate?'Thickness mm':'Section','Length mm','Width mm','Count','Quantity','Unit','Rate','Currency','Cost'],...q.lines,['TOTAL','','','','','','',currency.value,q.cost.toFixed(2)]],download))
}
function showPricing(){
 pricing.hidden=!items.length
 if(active!==feeKey()){
 active=feeKey()
 let v=read(active)
 if(!Array.isArray(v)||!v.slice(0,2).every(Number.isFinite))v=[]
 ship.value=v[0]??0;tax.value=v[1]??0;taxable.checked=v[2]===true
 status.textContent=''
 }
 rates.replaceChildren()
 for(let k of new Set(items.map(keyOf))){
 let label=document.createElement('label'),e=document.createElement('input'),id=priceKey(k)
 if(!prices.has(id)){
 let n=read(id)
 if(Number.isFinite(n)&&n>0&&n<=100000000)prices.set(id,n)
 }
 label.textContent=k+(plate?' mm':'')+' · '+currency.value+(plate?'/m²':'/m')
 Object.assign(e,{type:'number',min:'0.0001',max:'100000000',step:'0.0001',placeholder:'—',value:prices.get(id)??''})
 e.oninput=()=>{if(e.checkValidity()&&e.valueAsNumber>0)prices.set(id,e.valueAsNumber);else prices.delete(id);save(id,prices.get(id)??null);updatePrice()}
 label.append(e);rates.append(label)
 }
 updatePrice()
}
currency.onchange=showPricing
const sync=document.createElement('div'),note=document.createElement('p'),book=document.createElement('input'),versions=document.createElement('select'),review=document.createElement('div')
sync.style='border-top:1px solid #cad9de;padding:10px 0;display:flex;flex-wrap:wrap;gap:6px'
book.placeholder=t('اسم قائمة الأسعار','Price list name','שם מחירון')
book.maxLength=60
book.style='width:155px;padding:7px'
versions.style='width:100%;flex:auto'
versions.hidden=true
pricing.append(sync,note,review)
sync.append(book)
let epoch=0
function invalidate(){epoch++;review.replaceChildren();note.textContent='';versions.hidden=true}
function selectKeys(){return new Set(items.map(keyOf))}
async function transact(fn){
 const ticket=++epoch
 review.replaceChildren()
 note.textContent=t('جارٍ الاتصال…','Connecting…','מתחבר…')
 const url='/api/rates?unit='+currency.value+'&kind='+kind.value
 try{
 const result=await fn(url)
 if(ticket===epoch)result()
 }catch{if(ticket===epoch)note.textContent=t('تعذر الاتصال. بقيت القيم المحلية كما هي.','Sync failed. Local values unchanged.','הסנכרון נכשל. הערכים המקומיים נשמרו.')}
}
async function request(url,opts){
 const res=await fetch(url,opts)
 if(!res.ok)throw Error()
 return res.json()
}
button(sync,t('حفظ نسخة سحابية','Save cloud copy','שמירת עותק בענן'),()=>{
 let entries=[...selectKeys()].map(k=>[k,prices.get(priceKey(k))]).filter(p=>p[1])
 if(!entries.length||!validFees()){note.textContent=t('أدخل سعرًا وتحقق من الرسوم','Enter a rate and check fees','הזינו מחיר ובדקו חיובים');return}
 const body=JSON.stringify({name:book.value.trim()||currency.value+' · '+names[kind.value],entries,fees:[ship.valueAsNumber,tax.valueAsNumber,taxable.checked]})
 versions.hidden=true
 transact(async url=>{
 await request(url,{method:'POST',headers:{'Content-Type':'application/json'},body})
 return ()=>note.textContent=t('حُفظت نسخة جديدة. عدد الأسعار','Saved new copy. Rates','עותק חדש נשמר. מספר מחירים')+' · '+entries.length
 })
})
button(sync,t('نسخ الحساب','Cloud copies','עותקים בענן'),()=>transact(async url=>{
 const list=await request(url)
 return ()=>{
 versions.replaceChildren(new Option(t('اختر نسخة للمعاينة','Preview a copy','בחירה לתצוגה מקדימה'),''))
 for(let o of list)versions.add(new Option(o.name+' · '+new Date(o.date).toLocaleString(),o.id))
 versions.hidden=!list.length
 note.textContent=t('أحدث ٣٠ نسخة لهذه العملة والفئة','Latest 30 for this currency and category','עד 30 עותקים אחרונים למטבע ולקטגוריה')+' · '+list.length
 }
}))
button(sync,t('مقارنة الموردين','Compare suppliers','השוואת ספקים'),()=>{
 if(rejected.length||!stock.length){note.textContent=t('أكمل توزيع جميع القطع أولًا','Place all parts first','יש לשבץ את כל החלקים תחילה');return}
 versions.hidden=true
 transact(async url=>{
 const snapshots=(await request(url)).slice(0,10)
 const offers=[]
 for(let i=0;i<snapshots.length;i+=3){
 offers.push(...await Promise.all(snapshots.slice(i,i+3).map(async o=>({...o,...await request(url+'&id='+o.id)}))))
 }
 return ()=>{
 const current=t('الأسعار الحالية','Current rates','מחירים נוכחיים')
 let rows=[{name:current,entries:[...selectKeys()].map(k=>[k,prices.get(priceKey(k))]),fees:[ship.valueAsNumber,tax.valueAsNumber,taxable.checked]},...offers].map(o=>{
 const lookup=new Map(o.entries),missing=[...selectKeys()].filter(k=>!lookup.get(k))
 const q=!o.id&&!validFees()?null:quote(stock,W,H,0,lookup,o.fees)
 return {...o,q,missing}
 }).sort((a,b)=>(a.q?.cost??Infinity)-(b.q?.cost??Infinity))
 const best=rows[0].q?.cost
 note.textContent=t('الأسعار الحالية وآخر ١٠ نسخ لنفس التوزيع. العروض الناقصة خارج الترتيب.','Current rates and latest 10 copies for this layout. Incomplete offers excluded from ranking.','מחירים נוכחיים ועשרת העותקים האחרונים לאותה פריסה. הצעות חלקיות מחוץ לדירוג.')
 const box=document.createElement('div'),grid=document.createElement('table')
 box.style='overflow:auto;max-height:310px';box.append(grid);review.append(box)
 const headers=[t('العرض','Offer','הצעה'),material,freight,taxLabel,t('الإجمالي','Total','סך הכל')+' '+currency.value,t('فرق عن الأقل','Above lowest','פער מהזול'),t('ناقص','Missing','חסר')]
 const csv=[['Category','Scope','Length mm','Width mm','Currency',...headers,'Tax %','Tax freight']]
 function add(vals,head=false){let row=grid.insertRow();for(let v of vals){let c=document.createElement(head?'th':'td');c.textContent=v;c.dir='auto';row.append(c)}return row}
 add(headers,true)
 for(let o of rows){
 const q=o.q,delta=q?(q.cost-best).toFixed(2):'—'
 const vals=[o.name+(o.date?' · '+new Date(o.date).toLocaleString():''),...(q?q.lines.slice(-3).map(l=>l[8]):['—','—','—']),q?q.cost.toFixed(2):'—',delta,o.missing.join(', ')||(q?'—':t('راجع الرسوم','Check fees','בדקו חיובים'))]
 const tr=add(vals)
 if(q&&q.cost===best)tr.style.background='#d9efe9'
 csv.push([kind.value,scope.value||'ALL',W,H||'',currency.value,...vals,o.fees[1],o.fees[2]])
 }
 button(review,t('الموردون CSV','Suppliers CSV','ספקים CSV'),()=>downloadTable(csv.map(row=>row.map(v=>typeof v==='string'&&/^\s*[=+@-]/.test(v)&&v!=='—'?"'"+v:v)),download))
 }
 })
})
sync.append(versions)
versions.onchange=()=>{
 if(!versions.value){review.replaceChildren();epoch++;note.textContent='';return}
 transact(async url=>{
 const copy=await request(url+'&id='+versions.value)
 return ()=>{
 const keys=selectKeys(),matches=copy.entries.filter(([k])=>keys.has(k)),[f,p,b]=copy.fees
 note.textContent=t('أسعار مطابقة','Matching rates','מחירים תואמים')+' '+matches.length+'/'+keys.size+' · '+freight+' '+f+' '+currency.value+' · '+taxLabel+' '+p+'% '+(b?t('مع النقل','incl. freight','כולל הובלה'):'')
 let list=document.createElement('div')
 list.style='max-height:155px;overflow:auto;white-space:pre-line;direction:ltr'
 list.textContent=matches.map(([k,v])=>k+(plate?' mm':'')+'   '+(prices.get(priceKey(k))??'—')+' → '+v+' '+currency.value+(plate?'/m²':'/m')).join('\n')
 review.append(list)
 if(matches.length)button(review,t('استبدال الأسعار المطابقة والرسوم','Replace matching rates and fees','החלפת מחירים תואמים וחיובים'),()=>{
 for(let [k,v] of matches){prices.set(priceKey(k),v);save(priceKey(k),v)}
 ship.value=f;tax.value=p;taxable.checked=b;fees.oninput();showPricing()
 })
 }
 })
}
let custom=[]
function compare(){
 calculate()
 if(!items.length||!form.checkValidity()||2*margin>=W||plate&&2*margin>=H)return
 let presets=plate?[[2000,1000],[2500,1250],[3000,1500],[4000,2000],[6000,2000]]:[6000,9000,12000,15000,18000].map(w=>[w,0])
 if(!custom.some(([w,h])=>w===W&&h===H))custom.push([W,H])
 let options=[...new Map([...presets,...custom].map(pair=>[pair.join(),pair])).values()]
 let rows=[]
 for(let [w,h] of options){
 if(w<=margin*2||plate&&h<=margin*2)continue
 let {stock:s,rejected:r}=w===W&&h===H?{stock,rejected}:plate?planSheets(items,w,h,kerf,margin,form.elements.rotate.checked):planBars(items,w,kerf,margin)
 let gross=s.length*w*(h||1),used=s.reduce((a,b)=>a+b.used,0)
 rows.push({w,h,cost:quote(s,w,h,r.length)?.cost,count:s.length,missing:r.length,gross,unused:Math.max(0,gross-used),rate:gross?(100*used/gross).toFixed(2):'—'})
 }
 rows.sort((a,b)=>a.missing-b.missing||a.cost-b.cost||a.gross-b.gross||a.count-b.count)
 let info=document.createElement('p')
 info.textContent=t('مقاسات مقترحة مرتبة حسب عدد القطع غير الموزعة ثم إجمالي الخام. غير المستخدم يشمل الفاقد والهوامش. لتجربة مقاس آخر أدخله واضغط مقارنة.','Examples sorted by unplaced count then total stock. Unused includes kerf and margins. Enter another size and compare to add it.','דוגמאות לפי מספר חלקים שלא שובצו ואז כמות חומר כוללת. היתרה כוללת פחת ושוליים. הוסיפו מידה ולחצו שוב להשוואה.')
 let table=document.createElement('table'),unit=plate?'m²':'m',scale=plate?1e6:1e3
 if(rows[0]?.cost!=null) info.textContent=t('التوزيعات المكتملة مرتبة حسب الإجمالي مع النقل والضريبة.','Complete layouts sorted by total including freight and tax.','פריסות מלאות לפי עלות כולל הובלה ומס.')
 panel.append(info,table)
 function row(cells,head=false){
 let tr=table.insertRow()
 for(let v of cells){let td=document.createElement(head?'th':'td');td.textContent=v;td.dir='auto';tr.append(td)}
 return tr}
 row(['mm',t('العدد','Qty','כמות'),t('غير موزعة','Unplaced','לא שובצו'),t('الخام','Stock','מלאי')+' '+unit,t('غير المستخدم','Unused','יתרה')+' '+unit,t('الاستغلال','Yield','ניצולת')+' %',currency.value,''],true)
 let csv=[['Length mm','Width mm','Qty','Unplaced','Gross '+unit,'Unused '+unit,'Yield %','Total incl freight and tax '+currency.value,'Kerf mm','Margin mm','Rotation allowed','Scope','Category']]
 for(let {w,h,count,missing,gross,unused,rate,cost} of rows){
 let vals=[count,missing,num(gross/scale),num(unused/scale),rate,cost==null?'—':cost.toFixed(2)]
 csv.push([w,h||'',...vals,kerf,margin,plate&&form.elements.rotate.checked,scope.value||'ALL',kind.value])
 let tr=row([plate?w+'×'+h:w,...vals,''])
 if(missing)tr.cells[2].style.color='#a33912'
 if(w===W&&h===H){tr.style.background='#d9efe9';tr.lastChild.textContent=t('الحالي','Current','נוכחי')}
 else button(tr.lastChild,t('تطبيق','Apply','החלה'),()=>{
 form.querySelector('[name=length]').value=w
 if(plate)form.elements.height.value=h
 calculate()
 })
 }
 button(panel,t('مقارنة CSV','Comparison CSV','השוואה CSV'),()=>downloadTable(csv,download))
 button(panel,t('إخفاء','Hide','הסתרה'),()=>panel.replaceChildren())
}
function setup(){
custom=[]
form.replaceChildren();run.replaceChildren()
plate=kind.value==='plate'
input(t('طول الخام','Stock length','אורך מלאי')+' mm','length',plate?3000:12000,1)
if(plate)input(t('عرض اللوح','Sheet width','רוחב לוח')+' mm','height',1500,1)
input(t('فاقد القص','Kerf','רוחב חיתוך')+' mm','kerf',3)
input(t('هامش كل طرف','End margin','שוליים')+' mm','margin',0)
if(plate){let l=document.createElement('label');l.textContent=t('السماح بالتدوير','Allow rotation','לאפשר סיבוב')+' 90°';let cb=document.createElement('input');cb.type='checkbox';cb.name='rotate';l.append(cb);form.append(l)}
$('p').textContent=plate?t('مقاسات تجريبية. المسافات بين المستطيلات تساوي فاقد القص على الأقل. الإحداثيات من أسفل اليسار.','Example sizes. Spacing is at least the kerf. Origin at bottom left.','מידות לדוגמה. המרווח לפחות כרוחב החיתוך. הראשית בפינה השמאלית התחתונה.'):t('مقاسات تجريبية. يُخصم فاقد كل قطع من الخام المتبقي حتى نهاية الطول المتاح.','Example sizes. Kerf consumes the remaining stock up to its usable end.','מידות לדוגמה. רוחב החיתוך נגרע מהחומר שנותר עד הקצה השימושי.')
let b=button(run,t('حساب التوزيع','Calculate layout','חישוב פריסה'),calculate,'primary')
button(run,t('مقارنة المقاسات','Compare sizes','השוואת מידות'),compare)
form.oninput=()=>{invalidate();pricing.hidden=true;panel.replaceChildren();files.replaceChildren();preview.replaceChildren();scroll.replaceChildren();notice.textContent='';result.textContent=t('أعد الحساب لتحديث النتائج','Recalculate to update','יש לחשב מחדש');nav.style.display='none'}
form.onsubmit=e=>{e.preventDefault();b.click()}
calculate()
}
function table(head,rows){
let table=document.createElement('table')
for(let [i,row] of [head,...rows].entries()){
let tr=table.insertRow()
for(let cell of row){let td=document.createElement(i?'td':'th');td.dir='auto';td.textContent=cell;tr.append(td)}}
scroll.replaceChildren(table)}
function inspectStock(rows){
 const ids=new Set(rows.map(p=>Number(p.id.match(/^P(\d+)/)[1])))
 dialog.close()
 focusStock(ids,t('العودة للورشة','Return to workshop','חזרה לסדנה'),()=>{if(get()===project)dialog.showModal();else open()})
}
button(nav,t('عزل العناصر 3D','Isolate in 3D','בידוד בתלת ממד'),()=>inspectStock(stock[idx].parts))
function drilling(p){
 return p.holes.map(([x,y,d],i)=>{
 const u=x-p.x,v=y-p.y
 return ['H'+(i+1),num(d),num(p.turned?v:u),num(p.turned?p.height-u:v),num(x),num(y)]
 })
}
 const raw=part=>part.holes.map(([u,v,d])=>[u+part.width/2,v+part.height/2,d])
 const labels={OVERLAP:t('تداخل','Overlap','חפיפה'),TOUCH:t('تماس','Contact','מגע'),LOW:t('أقل من الحد','Below limit','מתחת לסף')}
const limits={edge:0,gap:0}
const overviewTitle=t('مراجعة كل الثقوب','Review all holes','סקירת כל הקדחים')
function overview(){
 const box=document.createElement('dialog')
 box.style='width:min(920px,96vw);padding:16px;border:0;border-radius:14px;color:#17354d;background:#f1f6f9'
 dialog.append(box)
 box.onclose=()=>box.remove()
 box.innerHTML='<section></section><p></p><div class="inputs"></div><output></output><div style="overflow:auto;max-height:48vh"><table></table></div>'
 const [bar,help,inputs,stats,wrapper]=box.children
 const grid=wrapper.firstChild
 button(bar,t('إغلاق','Close','סגירה'),()=>box.close())
 const heading=document.createElement('strong');heading.textContent=overviewTitle;bar.prepend(heading)
 help.textContent=t('كل الثقوب ضمن النطاق المختار، بما فيها القطع غير الموزعة. الفراغ من محيط الثقب بالملليمتر. الصفر يكشف التماس والتداخل فقط. لا يتحقق من الكود الإنشائي.','All holes in scope, including unplaced parts. Rim clearances in mm. Zero checks contact and overlap only. No code verification.','כל הקדחים בטווח כולל חלקים שלא שובצו. מרווחים מהיקף הקדח במ״מ. אפס בודק מגע וחפיפה בלבד. אין בדיקת תקן.')
 const filters={}
 for(const [key,name] of [['edge',t('فراغ الحافة','Edge clearance','מרווח שפה')],['gap',t('بين الثقوب','Hole gap','בין קדחים')]]){
 const l=document.createElement('label'),el=document.createElement('input')
 l.textContent=name+' mm';Object.assign(el,{type:'number',required:true,min:0,step:0.001,name:key,value:limits[key]})
 l.append(el);inputs.append(l);filters[key]=el
 }
 const filter=document.createElement('select')
 for(const title of [t('الكل','All','הכול'),t('للمراجعة','Flagged','לבדיקה'),t('الحافة','Edge','שפה'),t('بين الثقوب','Gap','מרווח'),t('غير موزعة','Unplaced','לא שובצו')])filter.add(new Option(title))
 const search=document.createElement('input')
 search.placeholder='P… / H…';search.type='search';search.style='min-width:0;padding:8px'
 inputs.append(filter,search)
 const byId=new Map(items.map(part=>[part.id,part]))
 const placed=new Map()
 stock.forEach((s,i)=>s.parts.forEach(p=>placed.set(p.id,[p,i+1])))
 const all=[]
 for(const part of items){
 const holes=raw(part)
 const [p,no]=placed.get(part.id)||[{...part,unplaced:true},0]
 clearances(part.width,part.height,holes,0,0,part.windowCut).forEach((c,i)=>all.push({p,no,c,i}))
 }
 let csv=[]
 const exportBtn=button(bar,t('النتائج CSV','Results CSV','תוצאות CSV'),()=>downloadTable(csv,download))
 let pages=[]
 const range=document.createElement('select')
 range.setAttribute('aria-label',t('صفحات التقرير','Report pages','עמודי דוח'))
 bar.append(range)
 const reportTitle=t('تقرير الثقوب PDF','Hole report PDF','דוח קדחים PDF')
 const printBtn=button(bar,reportTitle,async()=>{
 const start=+range.value||0,selected=pages.slice(start,start+40)
 if(!selected.length)return
 const locked=[...box.querySelectorAll('button,input,select')].filter(e=>!e.disabled)
 locked.forEach(e=>e.disabled=true)
 const cv=document.createElement('canvas');cv.width=2400;cv.height=1697
 const ctx=cv.getContext('2d'),images=[]
 const ink='#133249',teal='#006e68',red='#ac381a'
 function fill(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
 function text(x,y,s,size=16,color=ink,max=1100,align='center'){
 ctx.fillStyle=color;ctx.font='600 '+size+'px Arial,sans-serif';ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillText(String(s),x,y,max)
 }
 const failure=t('تعذر تصدير التقرير','Report export failed','ייצוא הדוח נכשל')
 try{
 ctx.scale(2,2);ctx.direction='ltr'
 for(const [j,page] of selected.entries()){
 if(!box.open)return
 printBtn.textContent=(j+1)+' / '+selected.length
 const {part,no,rows}=page
 fill(0,0,1200,849,'white');fill(0,0,1200,84,ink)
 text(40,42,'MADAR  /  BIM',24,'white',220,'left')
 text(600,42,t('تقرير فحص ثقوب الصفائح','Plate hole inspection','דוח בדיקת קדחים'),26,'white',580)
 text(1160,42,(start+j+1)+' / '+pages.length,19,'white',190,'right')
 text(38,120,part.id+'   ·   '+part.width+' × '+part.height+' × '+part.thickness+' mm',21,ink,455,'left')
 text(1162,120,no?'S'+no+'   /   '+(page.turned?90:0)+'°':t('غير موزعة','Unplaced','לא שובצה'),19,no?teal:red,245,'right')
 text(700,120,filter.options[filter.selectedIndex].text+'   ·   '+(search.value.trim()||'*')+'   ·   '+rows.length+' / '+part.holes.length,16,teal,375)
 fill(36,160,423,504,'#f1f6f8')
 const f=Math.min(350/part.width,385/part.height),x=247-part.width*f/2,y=402+part.height*f/2
 fill(x,y-part.height*f,part.width*f,part.height*f,'#dcebe9')
 ctx.strokeStyle=ink;ctx.strokeRect(x,y-part.height*f,part.width*f,part.height*f)
 const holes=raw(part)
 for(const [i,[u,v,d]] of holes.entries()){
 const row=rows.find(r=>r.i===i),color=!row?'#9cabb5':row.a||row.b?red:teal
 const X=x+u*f,Y=y-v*f,R=d*f/2
 ctx.beginPath();ctx.arc(X,Y,R,0,2*Math.PI);ctx.fillStyle=row?color:'white';ctx.fill();ctx.strokeStyle=color;ctx.stroke()
 if(row)text(X,Y-R-10,'H'+(i+1),13,color)
 }
 text(247,637,'(0,0)  ↙     X →     Y ↑     ·     mm',15)
 const cols=[504,563,636,710,814,946,1090]
 fill(475,160,690,42,ink)
 ;['ID','Ø','X','Y',t('الحافة','Edge','שפה'),t('الأقرب','Nearest','קרוב'),t('الملاحظات','Findings','ממצאים')].forEach((v,k)=>text(cols[k],181,v,15,'white',k<4?55:103))
 rows.forEach(({i,c,a,b},r)=>{
 const [u,v,d]=holes[i],Y=202+r*42
 fill(475,Y,690,42,a||b?'#ffefe5':r%2?'#f6f8fa':'#e7f3f1')
 ;['H'+(i+1),num(d),num(u),num(v),c.side+' '+num(c.edge),c.nearest?c.nearest+' '+num(c.gap):'—'].forEach((v,k)=>text(cols[k],Y+21,v,15,ink,k<4?57:115))
 const flags=[a&&c.side+' '+labels[a],b&&c.nearest+' '+labels[b]].filter(Boolean)
 if(!flags.length)text(cols[6],Y+21,'✓',17,teal)
 flags.forEach((s,k)=>text(cols[6],Y+(flags.length===1?21:12+18*k),s,13,red,137))
 })
 text(600,704,t('الحد الأدنى من محيط الثقب','Minimum rim clearance','מרווח מינימלי מהיקף הקדח')+'   ·   '+t('الحافة','Edge','שפה')+' '+limits.edge+' mm    /    '+t('بين الثقوب','Gap','בין קדחים')+' '+limits.gap+' mm',18,ink)
 text(600,748,t('الإحداثيات للقطعة قبل التدوير. الأحمر للمراجعة والرمادي خارج نتائج الصفحة.','Local coordinates before rotation. Red requires review. Grey is outside this page’s results.','קואורדינטות לפני סיבוב. אדום לבדיקה, אפור מחוץ לתוצאות העמוד.'),17)
 fill(36,781,1128,2,teal)
 text(600,812,t('للمراجعة فقط وفق حدود المستخدم. لا يُقاس من الرسم ولا يُعتمد للتحقق من الكود.','Review only against user limits. Do not scale. No code verification.','לבדיקה לפי ספי המשתמש בלבד. אין למדוד מהשרטוט. אין בדיקת תקן.'),16,red)
 const image=await new Promise(resolve=>cv.toBlob(resolve,'image/jpeg',.94))
 if(!image)throw Error()
 images.push(image)
 }
 if(box.open)download('pdf',pdf(images,cv.width,cv.height))
 }catch{stats.textContent=failure}finally{locked.forEach(e=>e.disabled=false);printBtn.textContent=reportTitle}
 })
 function refresh(){
 grid.replaceChildren()
 pages=[];range.replaceChildren();range.hidden=true;printBtn.disabled=true
 exportBtn.disabled=true
 if(!filters.edge.checkValidity()||!filters.gap.checkValidity()){stats.textContent=t('راجع الحدود','Check limits','בדקו ספים');return}
 for(const k of ['edge','gap'])limits[k]=filters[k].valueAsNumber
 const q=search.value.trim().toUpperCase()
 csv=[['Part','Sheet','Hole','Side','Edge mm','Edge limit','Edge result','Nearest','Gap mm','Gap limit','Gap result']]
 let count=0,flagged=0
 const head=grid.insertRow()
 for(const h of ['ID','S','H',t('الحافة','Edge','שפה'),t('الأقرب','Nearest','קרוב'),t('الملاحظات','Findings','ממצאים'),''])head.insertCell().textContent=h
 head.style='background:#cee1e9;position:sticky;top:0'
 for(const {p,no,c,i} of all){
 const a=c.a||(c.edge+1e-7<limits.edge?'LOW':''),b=c.b||(c.gap+1e-7<limits.gap?'LOW':'')
 if(a||b)flagged++
 const id='H'+(i+1)
 if(![true,a||b,a,b,!no][filter.selectedIndex]||!(p.id+' / '+id).includes(q))continue
 count++
 let page=pages.at(-1)
 if(!page||page.part.id!==p.id||page.rows.length===11){
 page={part:byId.get(p.id),no,turned:p.turned,rows:[]};pages.push(page)
 }
 page.rows.push({i,c,a,b})
 csv.push([p.id,no||'UNPLACED',id,c.side,num(c.edge),limits.edge,a||'OK',c.nearest||'',c.nearest?num(c.gap):'',limits.gap,c.nearest?b||'OK':'N/A'])
 const row=grid.insertRow()
 for(const value of [p.id,no||'—',id,c.side+' '+num(c.edge),c.nearest?c.nearest+' '+num(c.gap):'—',[a&&c.side+' '+labels[a],b&&c.nearest+' '+labels[b]].filter(Boolean).join(' / ')||'✓'])row.insertCell().textContent=value
 if(a||b)row.style.background='#fff0dc'
 button(row.insertCell(),t('عرض','View','הצגה'),()=>drillView(p,no,i,()=>{for(const k of ['edge','gap'])filters[k].value=limits[k];refresh()}))
 }
 stats.textContent=t('للمراجعة','Flagged','לבדיקה')+' '+flagged+' / '+all.length+' · '+t('المعروض','Visible','מוצגים')+' '+count
 for(let i=0;i<pages.length;i+=40)range.add(new Option('PDF '+(i+1)+' – '+Math.min(pages.length,i+40),i))
 range.hidden=pages.length<=40;printBtn.disabled=!count
 exportBtn.disabled=!count
 }
 inputs.oninput=refresh;refresh();box.showModal()
}
function drillView(p,sheetNo=idx+1,selected=-1,after){

 const rows=p.unplaced?raw(p).map(([u,v,d],i)=>['H'+(i+1),num(d),num(u),num(v),'—','—']):drilling(p),modal=document.createElement('dialog')
 modal.style='width:min(920px,95vw);max-height:90dvh;overflow:auto;border:0;border-radius:14px;padding:15px;background:#f1f6f9;color:#17354d'
 dialog.append(modal)
 modal.onclose=()=>{modal.remove();after?.()}
 const tools=document.createElement('section'),view=document.createElement('div'),body=document.createElement('div'),note=document.createElement('p')
 modal.append(tools,note,view,body)
 button(tools,t('رجوع','Back','חזרה'),()=>modal.close())
 note.textContent=t('الأبعاد بالملليمتر من أسفل اليسار. X وY للقطعة قبل التدوير، وS للوح بعد التوزيع. اختر صفًا لتمييز الثقب.','Millimetres from bottom left. X and Y refer to the unrotated part, S to the sheet. Select a row to highlight a hole.','מידות במ״מ מהפינה השמאלית התחתונה. X ו-Y לפני סיבוב החלק, S בלוח. בחרו שורה לסימון הקדח.')
 const f=Math.min(710/p.width,400/p.height),x=(900-f*p.width)/2,y=(580-f*p.height)/2
 let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 610" width="900" height="610" direction="ltr" font-family="Arial">'+rect(0,0,900,610,'white','none')+txt(450,38,'MADAR   /   '+p.id+'    ·    '+p.width+' × '+p.height+' × '+p.thickness+' mm    ·    '+(sheetNo?'S'+sheetNo:'UNPLACED')+' / '+(p.turned?90:0)+'°',20)+rect(x,y,p.width*f,p.height*f,'#e1f3f1')
 rows.forEach(([id,d,u,v])=>{
 let a=x+u*f,b=y+(p.height-v)*f,r=d*f/2
 svg+='<g><circle cx="'+a+'" cy="'+b+'" r="'+r+'" fill="white" stroke="#075664"/>'+txt(a,b-r-5,id,14)+'</g>'
 })
 svg+=txt(x,y+p.height*f+25,'(0,0)   X →   Y ↑',15,'start')+txt(450,584,t('للمراجعة فقط','For review only','לבדיקה בלבד'),15)+'</svg>'
 view.innerHTML=svg
 button(tools,'SVG · '+p.id,()=>download('svg',svg))
 const grid=document.createElement('table')
 body.className='scroll';body.append(grid);grid.dir='ltr'
 const groups=view.querySelectorAll('g')
 ;[['ID','Ø','X','Y','SX','SY'],...rows].forEach((row,i)=>{
 let tr=grid.insertRow()
 for(let val of row)tr.insertCell().textContent=val
 if(!i){tr.style.background='#cee1e9';tr.style.position='sticky';tr.style.top='0';return}
 const g=groups[i-1]
 tr.tabIndex=0;tr.style.cursor=g.style.cursor='pointer'
 tr.onclick=tr.onfocus=()=>{
 for(let el of groups)el.firstChild.setAttribute('fill','white')
 for(let el of [...grid.rows].slice(1))el.style.background=''
 g.firstChild.setAttribute('fill','#fb923c');tr.style.background='#ffe7c6'
 }
 g.onclick=()=>{tr.focus();tr.scrollIntoView({block:'nearest'})}
 })
 const controls=document.createElement('div'),feedback=document.createElement('p')
 controls.className='inputs';view.before(controls,feedback)
 function threshold(label,name){
 const el=document.createElement('input'),l=document.createElement('label')
 Object.assign(el,{name,type:'number',min:0,step:0.001,required:true,value:limits[name]})
 l.textContent=label+' · mm';l.append(el);controls.append(l);return el
 }
 const edge=threshold(t('أقل فراغ للحافة','Minimum edge clearance','מרווח מינימלי לשפה'),'edge')
 const gap=threshold(t('أقل فراغ بين الثقوب','Minimum clear gap','מרווח מינימלי בין קדחים'),'gap')
 note.textContent+=' '+t('الفراغ من محيط الثقب. الصفر يفحص التلامس والتداخل فقط. الحدود يحددها المستخدم ولا تمثل كودًا إنشائيًا.','Clearances start at the hole rim. Zero checks contact and overlap only. User limits are not code checks.','מרווחים מהיקף הקדח. אפס בודק מגע וחפיפה בלבד. הספים אישיים ואינם בדיקת תקן.')
 const current=items.find(a=>a.id===p.id)
 const report=button(tools,t('فحص الصفائح CSV','Plate checks CSV','בדיקת פלטות CSV'),()=>{
 const out=[['Part','Sheet','Hole','X mm','Y mm','Diameter mm','Side','Clear edge mm','Edge limit mm','Edge result','Nearest','Clear gap mm','Gap limit mm','Gap result']]
 const sheet=new Map()
 stock.forEach((s,i)=>s.parts.forEach(part=>sheet.set(part.id,i+1)))
 for(const part of items){
 const holes=raw(part)
 clearances(part.width,part.height,holes,limits.edge,limits.gap,part.windowCut).forEach((c,i)=>{
 out.push([part.id,sheet.get(part.id)||'UNPLACED','H'+(i+1),...holes[i].map(num),c.side,num(c.edge),limits.edge,c.a||'OK',c.nearest||'',c.nearest?num(c.gap):'',limits.gap,c.nearest?c.b||'OK':'N/A'])
 })
 }
 downloadTable(out,download)
 })
 for(let title of [t('الحافة','Edge','שפה'),t('الأقرب','Nearest','קרוב'),t('الفحص','Check','בדיקה')])grid.rows[0].insertCell().textContent=title
 function refresh(){
 report.disabled=!edge.checkValidity()||!gap.checkValidity()
 for(let i=0;i<rows.length;i++){
 const tr=grid.rows[i+1]
 while(tr.cells.length>6)tr.deleteCell(-1)
 groups[i].firstChild.setAttribute('stroke','#075664')
 }
 if(report.disabled){feedback.textContent=t('أدخل حدودًا غير سالبة','Enter nonnegative limits','הזינו ספים לא שליליים');return}
 limits.edge=edge.valueAsNumber;limits.gap=gap.valueAsNumber
 let count=0
 clearances(p.width,p.height,raw(current),limits.edge,limits.gap,current.windowCut).forEach((c,i)=>{
 const tr=grid.rows[i+1]
 tr.insertCell().textContent=c.side+' · '+num(c.edge)
 tr.insertCell().textContent=c.nearest?c.nearest+' · '+num(c.gap):'—'
 const flag=tr.insertCell()
 flag.textContent=[c.a&&c.side+' '+labels[c.a],c.b&&c.nearest+' '+labels[c.b]].filter(Boolean).join(' / ')||'✓'
 if(c.a||c.b){count++;flag.style.color='#a22d10';groups[i].firstChild.setAttribute('stroke','#c02d13');groups[i].firstChild.setAttribute('stroke-width','3')}
 else groups[i].firstChild.setAttribute('stroke-width','1')
 })
 feedback.textContent=t('ثقوب تستدعي المراجعة في هذه القطعة','Holes to review on this part','קדחים לבדיקה בחלק זה')+' · '+count+' / '+rows.length
 }
 controls.oninput=refresh
 refresh()
 modal.showModal()
 if(selected>=0){grid.rows[selected+1].focus({preventScroll:true});grid.rows[selected+1].onclick();body.scrollTop=grid.rows[selected+1].offsetTop-grid.rows[1].offsetTop}
}
function render(){
let bin=stock[idx]
if(!bin)return
source=sheetSVG(bin,idx+1,stock.length,W,H,kerf,margin,plate,rejected.length)
preview.innerHTML=source
let rows=bin.parts.map(p=>plate?[p.id,p.w+'×'+p.h,num(p.x),num(p.y),p.turned?90:0]:[p.id,p.length,num(p.x),num(p.x+p.length)])
table(plate?['ID','mm','X','Y','°']:['ID','mm',t('بداية','Start','התחלה'),t('نهاية','End','סוף')],rows)
for(let [i,tr] of [...scroll.querySelectorAll('tr')].entries())if(i){
let td=tr.insertCell()
const part=bin.parts[i-1]
if(plate&&part.holes.length)button(td,t('الثقوب','Holes','קדחים'),()=>drillView(part))
button(td,'3D',()=>inspectStock([stock[idx].parts[i-1]]))
}
}
function calculate(){
panel.replaceChildren()
if(!form.reportValidity())return
W=form.querySelector('[name=length]').valueAsNumber
H=plate?form.elements.height.valueAsNumber:0;kerf=form.elements.kerf.valueAsNumber;margin=form.elements.margin.valueAsNumber
if(margin*2>=W||plate&&margin*2>=H){notice.textContent=t('الهامش أكبر من المتاح','Margins exceed stock','השוליים גדולים מדי');return}
items=(plate?data.plates:data.bars.filter(p=>p.kind===kind.value)).filter(p=>!scope.value||p.group===scope.value)
let plan=plate?planSheets(items,W,H,kerf,margin,form.elements.rotate.checked):planBars(items,W,kerf,margin)
stock=plan.stock;rejected=plan.rejected;idx=0;showPricing()
let used=stock.reduce((n,b)=>n+b.used,0),gross=stock.length*W*(plate?H:1)
result.textContent=t('الخامات','Stock','מלאי')+' '+stock.length+' · '+t('القطع الموزعة','Placed','שובצו')+' '+(items.length-rejected.length)+' / '+items.length+' · '+t('الاستغلال','Utilization','ניצולת')+' '+(gross?100*used/gross:0).toFixed(1)+'%'
if(!plate)result.textContent+=' · '+t('فاقد القص','Kerf','פחת')+' '+num(stock.reduce((n,b)=>n+b.loss,0))+' mm · '+t('الباقي','Remnants','שאריות')+' '+num(stock.reduce((n,b)=>n+b.left,0))+' mm'
notice.textContent=rejected.length?t('قطع لا تتسع','Does not fit','לא נכנס')+' ('+rejected.length+') · '+rejected.slice(0,16).map(p=>p.id).join(', ')+(rejected.length>16?' …':''):''
pick.replaceChildren();preview.replaceChildren();scroll.replaceChildren();files.replaceChildren()
nav.style.display=stock.length?'flex':'none'
stock.forEach((s,i)=>pick.add(new Option('#'+(i+1)+' · '+(plate?plateKey(s)+' mm':s.section),i)))
render()
if(items.length){
if(plate&&items.some(part=>part.holes.length))button(files,overviewTitle,overview)
if(rejected.length)button(files,t('عزل غير الموزع 3D','Isolate unplaced 3D','בידוד חלקים שלא שובצו'),()=>inspectStock(rejected))
if(stock.length)button(files,t('طلب خام CSV','Stock order CSV','הזמנת מלאי CSV'),()=>{
 let order=new Map()
 for(let bin of stock){
 let key=keyOf(bin)
 order.set(key,(order.get(key)||0)+1)
 }
 downloadTable([[plate?'Thickness mm':'Section','Length mm','Width mm','Qty','Scope','Unplaced in scope','Status'],...[...order].map(([key,n])=>[key,W,H||'',n,scope.value||'ALL',rejected.length,rejected.length?'INCOMPLETE':'REVIEW'])],download)
})
button(files,t('حصر CSV','Parts CSV','ריכוז CSV'),()=>{
let rows=summarize(items).map(g=>{let p=g[0];return [plate?p.width+'x'+p.height+'x'+plateKey(p):p.section,plate?p.holes.length:p.length,g.length,g.map(x=>x.id).join(' ')]})
downloadTable([[plate?'W x H x T mm':'Profile',plate?'Holes':'Length mm','Qty','Part IDs'],...rows],download)})
button(files,t('توزيع CSV','Layout CSV','פריסה CSV'),()=>{
let rows=[['Stock','ID','Assembly','Section','Length mm','Width mm','X mm','Y mm','Rotation','Stock L','Stock W','Kerf','Margin','Status']]
stock.forEach((bin,i)=>bin.parts.forEach(p=>rows.push([i+1,p.id,p.group,keyOf(p),plate?p.w:p.length,plate?p.h:'',num(p.x),plate?num(p.y):'',p.turned?90:0,W,H,kerf,margin,'OK'])))
for(let p of rejected)rows.push(['',p.id,p.group,keyOf(p),plate?p.width:p.length,plate?p.height:'','','','',W,H,kerf,margin,'UNPLACED'])
downloadTable(rows,download)})
}
if(stock.length){
if(!plate&&kind.value!=='rebar')button(files,t('بطاقة القص والفحص','Cut inspection','בדיקת חיתוך'),()=>sawReview({inspection,stock,rejected,project,panel,t,button,downloadTable,download,W,margin,kerf}))
button(files,'SVG',()=>download('svg',source))
if(plate&&stock.some(b=>b.parts.some(p=>p.holes.length)))button(files,t('ثقوب CSV','Holes CSV','קדחים CSV'),()=>{
const rows=[['Sheet','Part','Thickness mm','Rotation deg','Hole','Diameter mm','Part X mm','Part Y mm','Sheet X mm','Sheet Y mm']]
stock.forEach((bin,i)=>{for(let p of bin.parts)for(let row of drilling(p))rows.push([i+1,p.id,p.thickness,p.turned?90:0,...row])})
downloadTable(rows,download)
})
if(plate)button(files,'DXF · 1:1',()=>{
let lines=[],holes=[]
function outline(k,x,y,w,h){lines.push([k,x,y,x+w,y],[k,x+w,y,x+w,y+h],[k,x+w,y+h,x,y+h],[k,x,y+h,x,y])}
outline(10,0,0,W,H)
for(let p of stock[idx].parts){outline(4,p.x,p.y,p.w,p.h);holes.push(...p.holes);for(const loop of contours(p.windowCut))loop.forEach((a,i)=>lines.push([4,...a,...loop[(i+1)%loop.length]]))}
exportDXF(lines,holes)})
button(files,'PDF',async()=>{
let cv=document.createElement('canvas');cv.width=2240;cv.height=1584
let pages=[],all=[...dialog.querySelectorAll('button,select,input')];all.forEach(b=>b.disabled=true);busy=true
try{
for(let i=0;i<stock.length;i++){
if(!dialog.open||!busy)return
let svg=sheetSVG(stock[i],i+1,stock.length,W,H,kerf,margin,plate,rejected.length)
let url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml;charset=utf-8'})),img=new Image()
try{img.src=url;await img.decode()}finally{URL.revokeObjectURL(url)}
cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height)
let page=await new Promise(resolve=>cv.toBlob(resolve,'image/jpeg',.94))
if(!page)throw Error()
pages.push(page)
if(pages.length===60||i===stock.length-1){download('pdf',pdf(pages,cv.width,cv.height));pages=[]}
}
}catch{notice.textContent=t('تعذر إنشاء الملف','Export failed','הייצוא נכשל')}finally{all.forEach(b=>b.disabled=false);busy=false}
},'primary')
}
}
dialog.onclose=()=>busy=false
kind.onchange=setup;scope.onchange=calculate
$('.foot').textContent=t('توزيع تقريبي للمراجعة فقط. تُفصل الخامات والتشطيبات المسجّلة. راجع القطع غير المحددة. راجع الخامة والتثبيت والسماحات. PDF للقطع الموزعة فقط، وDXF للوح المعروض.','Review layout only. Assigned grades and finishes are separated. Check unspecified stock. Verify material, workholding and allowances. PDF covers placed parts only. DXF covers the selected sheet.','פריסה לבדיקה בלבד. חלוקה לפי חומר וגימור שהוגדרו. יש לבדוק חומר, קיבוע וסבולות. PDF לחלקים ששובצו בלבד. DXF ללוח הנבחר.')
setup();dialog.showModal();dialog.scrollTop=0
}
}
