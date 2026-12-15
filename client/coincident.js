// Each slot keeps a reference to a complete response vector at one location.
// Strict comparisons keep the first case in the event of a tie.
export function capture(bank,id,values,load,node,segment,end,ratio){
 if(values.length!==6||!values.every(Number.isFinite)||(ratio!=null&&!Number.isFinite(ratio)))throw Error('Non-finite response '+id)
 let slots=bank.get(id)
 if(!slots){slots=[];bank.set(id,slots)}
 let sample
 function take(k){
 if(!sample)sample={load,node,segment,end,values:Array.from(values),ratio}
 slots[k]=sample
 }
 for(let i=0;i<6;i++){
 if(!slots[i*2]||values[i]<slots[i*2].values[i])take(i*2)
 if(!slots[i*2+1]||values[i]>slots[i*2+1].values[i])take(i*2+1)
 }
 if(ratio!=null&&(!slots[12]||ratio>slots[12].ratio))take(12)
}
const forces=['N','Vy','Vz','T','My','Mz'],reactions=['Fx','Fy','Fz','Mx','My','Mz']
export function vectorRows(bank,id,support=false){
 const names=support?reactions:forces
 return (bank.get(id)||[]).map(({load,node,segment,end,values,ratio},i)=>[
 (support?'#':'P')+id,i===12?'η':names[i>>1],i%2||i===12?'MAX':'MIN',load,node,segment??'',end??'',...values,ratio??''])
}
export function headings(support){
 return ['ID','Component','Limit','Case','Node','Segment','End',...(support?reactions:forces).map((n,i)=>n+(i<3?' kN':' kNm')),'η elastic']
}
export function vectorFile(bank,support){
 const chunks=['\ufeff'+headings(support).join(',')+'\r\n']
 let block=''
 for(const id of bank.keys()){
 for(const row of vectorRows(bank,id,support))block+=row.join(',')+'\r\n'
 if(block.length>200000){chunks.push(block);block=''}
 }
 return new Blob([...chunks,block],{type:'text/csv;charset=utf-8'})
}
export function vectorUI({results,out,t,el,btn,line,pick,table,fmt,download,factors}){
 const box=el('details',out)
 el('summary',box,t('القوى والعزوم المتزامنة','Concurrent forces and moments','כוחות ומומנטים בו זמנית')).style='cursor:pointer;font-weight:bold;padding:12px'
 el('p',box,t('كل صف من حالة واحدة. المحوري موجب للشد. بقية مركّبات العنصر محلية عند الطرف المحدد، وردود المساند عالمية. عند التعادل تظهر أول نتيجة.','Each row is from one case. Axial tension is positive. Other member components are local end actions. Support reactions use global axes. First result wins ties.','כל שורה ממצב יחיד. מתיחה חיובית. יתר כוחות הקצה מקומיים והתגובות גלובליות. בשוויון מוצגת התוצאה הראשונה.'))
 const bar=line(box),mode=pick(bar,[t('عناصر','Members','מוטות'),t('مساند','Supports','סמכים')])
 const id=el('input',bar);id.type='number';id.min=1;id.style.width='95px';id.setAttribute('aria-label','P / #')
 const field=pick(bar,[]),info=el('p',box),view=el('div',box)
 const bank=()=>mode.selectedIndex?results.supportVectors:results.memberVectors
 const support=()=>mode.selectedIndex===1
 const list=()=>vectorRows(bank(),id.valueAsNumber,support()).filter(r=>!field.selectedIndex||r[1]===field.selectedOptions[0].text)
 function update(){
 const rows=list()
 view.replaceChildren()
 info.textContent=rows.length?'':t('لا نتائج لهذا الرقم أو المركّبة','No results for this ID or component','אין תוצאה למספר או לרכיב')
 one.disabled=!rows.length
 if(!rows.length)return
 view.append(table(headings(support()),rows.map(r=>r.map(fmt))))
 const cases=[...new Set(rows.map(r=>r[3]))]
 view.append(table(['Case','G','Q','Wx','Wz','Ex','Ez'],cases.map(c=>[c,...factors[Number(c.slice(1))-1]])))
 }
 function reset(){
 field.replaceChildren(...[t('الكل','All','הכול'),...(support()?reactions:[...forces,'η'])].map(s=>new Option(s)))
 id.value=bank().keys().next().value??''
 update()
 }
 const one=btn(bar,'↓ CSV',()=>download('csv','\ufeff'+[headings(support()),...list()].map(r=>r.join(',')).join('\r\n')))
 btn(bar,t('كل الأرقام CSV','All IDs CSV','כל המספרים CSV'),()=>download('csv',vectorFile(bank(),support())))
 mode.onchange=reset;field.onchange=id.oninput=update
 box.ontoggle=()=>{if(box.open&&!field.options.length)reset()}
}
