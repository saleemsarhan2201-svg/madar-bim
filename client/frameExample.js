import {spaceUI} from './spaceUI.js'
export function example(t,slab=false){
 const body=document.createElement('dialog')
 body.id='pro';document.body.append(body)
 const rows=[[0,0,0,0,.2,4,.3],[0,5,0,0,.2,4,.3],[1,2.5,3.8,0,5,.4,.2]].map((p,i)=>Object.assign(p,{mark:i+1,grade:'S355'}))
 rows.push(Object.assign([3,2.5,0,0,5,4,.15],{mark:4,role:'wall'}))
 if(slab){
  rows.length=0
  for(const x of [0,2,4])for(const z of [0,2,4])rows.push(Object.assign([0,x,0,z,.2,4,.3],{mark:rows.length+1,grade:'S355'}))
  for(const k of [0,2,4])for(const c of [1,3]){
   rows.push(Object.assign([1,c,3.8,k,2,.4,.2],{mark:rows.length+1,grade:'S355'}))
   rows.push(Object.assign([2,k,3.8,c,.2,.4,2],{mark:rows.length+1,grade:'S355'}))
  }
  rows.push(Object.assign([3,2,3.9,2,4,.2,4],{mark:rows.length+1}))
 }
 const pack=()=>JSON.stringify({example:true,parts:rows,grade:'S355'})
 function download(ext,data){
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data]));a.download='Frame.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 }
 const el=(tag,parent,text='',cls='')=>{let e=document.createElement(tag);e.textContent=text;e.className=cls;parent.append(e);return e}
 el('style',body,`
 #pro{width:min(1110px,97vw);max-height:94dvh;padding:18px;background:#f2f6f8;color:#12364c;border:0;border-radius:15px}
 #mergeReview .line,#pro .line{display:flex;gap:7px;flex-wrap:wrap;align-items:center;margin:9px 0}
 @media screen and (max-width:760px){#pro .tabs{flex-wrap:nowrap;overflow:auto;scrollbar-width:thin}#pro .tabs button{white-space:nowrap;min-height:42px}#pro{padding:10px}}
 #pro .tabs{border-bottom:1px solid #c9dadd;padding-bottom:10px}
 #pro button{padding:10px;background:white;color:#125866;border:1px solid #c5dade;font-size:14px}
 #mergeReview button.on,#pro button.on{color:white;background:#086c66}
 #pro .fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(142px,1fr));gap:9px}
 #pro :is(input,select){min-width:0;width:100%;padding:8px;border:1px solid #bdced7;border-radius:7px;background:white}
 #pro label{display:block;font-size:13px}#pro .line :is(select,input){width:auto;max-width:100%}
 #pro .scroll{overflow:auto;max-height:45vh}#pro table{border-collapse:collapse;width:100%;background:white;font-size:14px}
 #pro td{padding:8px;white-space:nowrap;border-bottom:1px solid #e3ebef;text-align:center}
 #pro tr:first-child{position:sticky;top:0;font-weight:bold;background:#d9e6ec}
 #pro .warn{color:#953e1e}#mergeReview .result,#pro .result{padding:13px;background:#d8efe9;border-radius:7px;font-weight:bold;margin:10px 0}
 #pro canvas{display:block;position:static;height:auto;width:100%;background:white}#pro p{margin:10px 0;line-height:1.5}
 @media print{body:has(#pro[open])>*:not(#pro){display:none!important}#pro[open]{position:static;margin:0;inset:auto;width:100%;max-height:none;overflow:visible;background:white}#pro::backdrop{background:white}#pro .line,#pro .fields,#pro button{display:none!important}#pro .scroll{max-height:none;overflow:visible}#pro tr{break-inside:avoid}#pro td{white-space:normal;overflow-wrap:anywhere;font-size:11px;padding:4px}#pro td input{width:65px;border:0;padding:0}body:has(#pro[open]),html:has(#pro[open]){height:auto;overflow:visible}}
 `)
 function btn(root,text,fn,on=false){let e=el('button',root,text,on?'on':'');e.type='button';e.onclick=fn;return e}
 const line=root=>el('div',root,'','line')
 function field(root,label,value,min=0,max=1e8,step='any'){
 const l=el('label',root,label),e=el('input',l)
 Object.assign(e,{type:'number',required:true,min,max,step,value});return e}
 function pick(root,values){const s=el('select',root);values.forEach((v,i)=>s.add(new Option(v,i)));return s}
 const note=(s,c='')=>el('p',body,s,c)
 function table(head,rows){
 const wrap=el('div',body,'','scroll'),grid=el('table',wrap)
 for(const row of [head,...rows]){
 const tr=grid.insertRow()
 for(const v of row){const cell=tr.insertCell();if(v instanceof Node)cell.append(v);else cell.textContent=v}
 }
 return wrap}
 function csv(rows){download('csv','\ufeff'+rows.map(row=>row.map(v=>{let s=String(v);if(typeof v==='string'&&/^\s*[+=@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}).join(',')).join('\r\n'))}

 btn(body,'×',()=>body.close())
 if(slab)note(t('بلاطة 4 × 4 م على تسعة أعمدة و12 كمرة • ضغط تجريبي 5 كيلو باسكال','4 × 4 m slab on nine columns and 12 beams • example pressure 5 kPa','תקרה 4 × 4 מ׳ על תשעה עמודים ו-12 קורות • לחץ לדוגמה 5 kPa'))
 else note(t('مثال منفصل • عمودان وكمرة وجدار اختياري • قيم توضيحية','Separate example • two columns, one beam and optional wall • illustrative values','דוגמה נפרדת • שני עמודים, קורה וקיר לבחירה • ערכי דוגמה'))
 spaceUI({rows,profiles:{},body,t,el,btn,line,field,pick,note,table,csv,pack,download})
 const inputs=body.querySelectorAll('form .fields input')
 ;[200,.3,0,1,0,slab?0:400,slab?0:20,1].forEach((v,i)=>inputs[i].value=v)
 body.querySelector('#frameMethod').selectedIndex=2
 if(slab){
  for(const key of ['plateLink','plateMode']){
   const pick=body.querySelector('#'+key)
   pick.selectedIndex=1;pick.onchange()
  }
  body.querySelector('#platePressure').value=5
  body.querySelector('#edgeTies').selectedIndex=1
  body.querySelector('#plateDensity').selectedIndex=2
  body.querySelector('#plateLink').closest('details').open=true
 }
 body.onclose=()=>{body.querySelector('form')?.dispatchEvent(new Event('input'));body.remove()}
 body.showModal()
}
