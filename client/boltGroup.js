import {jointCheck} from './jointCheck.js'
export function boltLoad(p,values){
 if(![5,7].includes(p[0])||values.length!==5||!values.every(Number.isFinite))throw Error('P / F')
 const [fx,fy,ex,ey,m]=values,[c,r,u,v]=p[8].slice(6,10)
 if(![c,r].every(x=>Number.isInteger(x)&&x>0)||c*r>10000||c>1&&!(u>0)||r>1&&!(v>0))throw Error('Grid')
 const M=m*1000+ex*fy-ey*fx,N=c*r,points=[]
 let J=0
 for(let i=0;i<c;i++)for(let j=0;j<r;j++){
 const x=c===1?0:(i-(c-1)/2)*u,y=r===1?0:(j-(r-1)/2)*v
 J+=x*x+y*y;points.push([x,y])
 }
 if(!J&&M)throw Error('J = 0 · M ≠ 0')
 const k=J?M/J:0
 let sx=0,sy=0,sm=0
 const data=points.map(([x,y],i)=>{
 const a=fx/N-k*y,b=fy/N+k*x
 sx+=a;sy+=b;sm+=x*b-y*a
 return [i+1,x,y,a,b,Math.hypot(a,b)]
 })
 const peak=data.reduce((a,b)=>a[5]>=b[5]?a:b)
 const err=[sx-fx,sy-fy,(sm-M)/1000]
 if(![J,M,peak[5],...err].every(Number.isFinite)||err.some((e,i)=>Math.abs(e)>1e-8*Math.max(1,Math.abs([fx,fy,M/1000][i]))))throw Error('Σ F / M')
 return {data,peak,err,J,M:M/1000}
}
export function diagram({data,peak}){
 const xs=data.map(r=>r[1]),ys=data.map(r=>r[2])
 const sx=Math.max(...xs),sy=Math.max(...ys)
 const scale=Math.min(sx?205/sx:Infinity,sy?118/sy:Infinity,10)
 const gain=peak[5]?Math.min(39,Math.max(9,145/Math.sqrt(data.length)))/peak[5]:0
 let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 540 360" style="width:100%;max-width:700px;direction:ltr"><rect width="540" height="360" rx="12" fill="#102e42"/><path d="M20 180H520M270 25V335" stroke="#436273" stroke-dasharray="5 5"/><text x="18" y="23" fill="white">+X →   +Y ↑</text>'
 for(const [id,x,y,a,b,f] of data){
 const c=f===peak[5]?'#ffc16e':'#7be4d4'
 svg+='<g transform="translate('+(270+x*scale)+' '+(180-y*scale)+')"><title>B'+id+' · '+f.toFixed(4)+' kN</title><circle r="4" fill="'+c+'"/>'
 if(f)svg+='<g transform="rotate('+(-Math.atan2(b,a)*180/Math.PI)+')"><path d="M0 0H'+f*gain+'" stroke="'+c+'" stroke-width="2"/><path transform="translate('+f*gain+' 0)" d="M0 0L-7 -4V4Z" fill="'+c+'"/></g>'
 if(data.length<=36)svg+='<text x="6" y="-7" fill="white" font-size="11">B'+id+'</text>'
 svg+='</g>'
 }
 return svg+'</svg>'
}
export function boltUI({rows,body,t,el,btn,pick,field,table,csv,note,download}){
 const parts=rows.filter(p=>p[0]===5||p[0]===7)
 if(!parts.length)return note(t('أضف مجموعة براغي أو وصلة صفيحة طرفية أولًا','Add bolts or an end plate first','הוסיפו ברגים או לוח קצה'))
 note(t('قص مرن في مستوى الوصلة. المحاور محلية من مركز المجموعة قبل دورانها. أدخل القوة وموقعها وعزمًا إضافيًا موجبًا عكس عقارب الساعة. صفيحة صلبة وبراغٍ متساوية الصلابة. الرسم للقص فقط.','Elastic in-plane shear. Local axes at group center before rotation. Enter force, offsets and an additional counterclockwise moment. Rigid plate and equal bolt stiffness. Diagram shows shear only.','גזירה אלסטית במישור. צירים מקומיים במרכז לפני סיבוב. הזינו כוח, מרחקים ומומנט נוסף חיובי נגד כיוון השעון. לוח קשיח וברגים זהים התרשים לגזירה בלבד.'),'warn')
 const sel=pick(body,parts.map(p=>'P'+p.mark+' · '+p[8][6]+' × '+p[8][7]+' · Ø'+p[8][10]))
 const grid=el('div',body,'','fields')
 const labels=['Fx kN','Fy kN','ex mm','ey mm','M kNm']
 const inputs=labels.map(k=>field(grid,k,0,-1e7,1e7))
 const extra=el('details',body)
 el('summary',extra,t('الشد والتفاعل والانزلاق','Tension, interaction and slip','מתיחה, שילוב והחלקה'))
 const mode=pick(extra,[t('قص فقط','Shear only','גזירה בלבד'),'EN 1993-1-8:2005 · 8.8 · ULS','8.8 · ULS + Category C · 3.9.2'])
 el('p',extra,t('شد مركزي كلي موزع بالتساوي. ثقوب عادية ومستوى قص واحد عبر السن. الفئة C لبراغٍ مسبقة الشد فقط. أدخل مساحة الشد ومعاملات التصميم وعدد أسطح الاحتكاك. لا يشمل تأثير الرفع أو الانحناء خارج المستوى أو مقاومة الصفيحة أو مقدار حركة الانزلاق.','Total centered tension shared equally. Normal holes, one shear plane through threads. Category C requires preloading. Enter tensile stress area, factors and friction plane count. Excludes prying, out-of-plane bending, plate capacity and slip displacement.','מתיחה מרכזית כוללת בחלוקה אחידה. חורים רגילים ומישור גזירה אחד בתבריג. קטגוריה C רק לדריכה מוקדמת. הזינו שטח מתיחה, מקדמים ומספר מישורי חיכוך. ללא מינוף, כפיפה מחוץ למישור, תסבולת הלוח או תזוזת החלקה.'))
 const keys=['T total kN','As mm²','γM2','μ','n','γM3']
 const params=keys.map((k,i)=>field(extra,k,i?'':0,0,1e7))
 const out=el('div',body)
 function draw(){
 out.replaceChildren()
 const count=[0,3,6][mode.selectedIndex]
 params.forEach((f,i)=>f.disabled=i>=count)
 try{
 const p=parts[sel.selectedIndex],vals=inputs.map(f=>f.valueAsNumber)
 if(!inputs.every(f=>f.checkValidity()))throw Error('F / M')
 const result=boltLoad(p,vals),{peak,data,M,J,err}=result
 el('p',out,'P'+p.mark+' · M = '+M.toFixed(4)+' kNm · max B'+peak[0]+' = '+peak[5].toFixed(4)+' kN','result')
 const svg=diagram(result)
 el('div',out).innerHTML=svg
 const head=['B','X mm','Y mm','Vx kN','Vy kN','V kN']
 const checks=[]
 if(count){
 const values=params.slice(0,count).map(f=>f.valueAsNumber)
 const report=combinedBolts(result,values)
 head.push('T kN','V/Vrd','T/Trd','Interaction',...(count===6?['FsRd kN','V/FsRd']:[]),'Max ratio')
 checks.push([mode.selectedOptions[0].text],keys.slice(0,count),values,['Vrd kN',report.V,'Trd kN',report.T,'Centered tension / no prying'])
 data.forEach((r,i)=>r.push(...report.rows[i]))
 el('p',out,'B'+report.id+' · η '+report.ratio.toFixed(4)+' · '+(report.ratio>1?'OVER':'REVIEW'),report.ratio>1?'warn':'result')
 }
 btn(out,'↓ CSV',()=>csv([['PARTIAL REVIEW / LOCAL SHEAR DIAGRAM','P'+p.mark],labels,vals,...checks,['M kNm',M,'J mm2',J],['Residual kN kN kNm',...err],head,...data]))
 btn(out,'↓ SVG',()=>download('svg',svg))
 out.append(table(head,data.map(r=>r.map(v=>+v.toFixed(5)))))
 }catch(e){el('p',out,'⚠ '+e.message)}
 }
 mode.onchange=sel.onchange=draw;inputs.concat(params).forEach(f=>f.oninput=draw);draw()
}

export function combinedBolts({data},values){
 const [total,A,g,mu,n,g3]=values
 if(!data.length||![3,6].includes(values.length)||!values.every(Number.isFinite)||total<0||A<=0||g<=0)throw Error('T / As / γM2')
 const tension=total/data.length,slip=values.length===6
 let cap
 if(slip){
 if(mu<=0||mu>1||!Number.isInteger(n)||n<1||g3<=0)throw Error('μ / n / γM3')
 cap=n*mu*(.7*800*A/1000-.8*tension)/g3
 if(!(cap>0))throw Error('Fs,Rd ≤ 0')
 }
 let id,ratio=-1,V,T
 const rows=data.map(row=>{
 const result=jointCheck(4,[A,g,row[5],tension])
 V=result.checks[0][1];T=result.checks[1][1]
 const value=Math.max(result.ratio,slip?row[5]/cap:0)
 if(value>ratio){ratio=value;id=row[0]}
 return [tension,...result.checks.map(c=>c[2]),...(slip?[cap,row[5]/cap]:[]),value]
 })
 return {rows,id,ratio,V,T}
}
