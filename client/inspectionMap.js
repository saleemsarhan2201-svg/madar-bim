const palette={OUTSIDE:'#b32534',MISSING:'#975500',WITHIN:'#087467',EXCLUDED:'#64748b'}
export function plateRows(p,by){
 return p.holes_mm.map(([x,y,d],i)=>{
 const id='H'+(i+1),v=p.draft?by.get(p.mark+'/'+id):null
 return {id,x,y,d,v,state:!p.draft?'EXCLUDED':!v?'MISSING':v.outside?'OUTSIDE':'WITHIN'}
 })
}
export function mapSVG(p,rows,selected=-1){
 const [w,h]=p.size_mm,s=Math.min(530/w,270/h),x0=300-w*s/2,y0=183+h*s/2
 if(!/^P[1-9]\d*$/.test(p.mark)||!(w>0&&h>0))throw Error('Plate')
 let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 430" style="display:block;width:100%;direction:ltr" font-family="Arial" font-size="16" fill="#153b50"><rect width="600" height="430" fill="#f1f6fa"/>'
 const text=(x,y,str,color='#153b50')=>'<text x="'+x+'" y="'+y+'" fill="'+color+'">'+str+'</text>'
 svg+=text(18,26,p.mark+' · '+w+' × '+h+' mm · '+(p.draft?'TARGETS':'EXCLUDED')+' · REVIEW ONLY')
 svg+='<rect x="'+x0+'" y="'+(y0-h*s)+'" width="'+w*s+'" height="'+h*s+'" fill="white" stroke="#395a70"/>'
 rows.forEach(({id,x,y,d,state},i)=>{
 const cx=x0+x*s,cy=y0-y*s,r=Math.max(2,d*s/2)
 svg+='<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" fill="'+palette[state]+'"><title>'+id+' · '+state+'</title></circle>'
 if(rows.length<=16&&i!==selected)svg+=text(cx+4,cy-5,id)
 })
 const a=rows[selected]
 if(a){
 const x=x0+a.x*s,y=y0-a.y*s
 svg+='<circle cx="'+x+'" cy="'+y+'" r="'+(Math.max(2,a.d*s/2)+5)+'" fill="none" stroke="#071b33" stroke-width="2"/>'
 svg+=text(18,356,a.id+' · '+a.state+' · X '+a.x+'  Y '+a.y+'  Ø '+a.d+' mm')
 if(a.v)svg+=text(18,381,'ΔX '+(a.v.measured[0]-a.x).toFixed(4)+'   ΔY '+(a.v.measured[1]-a.y).toFixed(4)+'   ΔØ '+a.v.delta.toFixed(4)+' mm')
 }
 Object.entries(palette).forEach(([state,color],i)=>svg+=text(15+145*i,413,state+' '+rows.filter(r=>r.state===state).length,color))
 return svg+'</svg>'
}
export function mapUI({el,button,download,t,current}){
 const panel=el('details'),heading=el('summary',t('خريطة قياسات الثقوب','Hole inspection map','מפת מדידות קדחים'))
 const caption=el('p',t('المواضع المستهدفة من أسفل اليسار. أحمر خارج السماحية، برتقالي ناقص، أخضر ضمن السماحية، رمادي مستبعد.','Target locations from lower left. Red outside, amber missing, green within tolerance, gray excluded.','מיקומי יעד משמאל למטה. אדום חריגה, כתום חסר, ירוק בטווח, אפור מוחרג.'))
 const plates=el('select'),holes=el('select'),view=el('div'),info=el('p')
 let report,by,rows,svg
 function draw(){
 const p=report.plates[plates.selectedIndex],r=rows[holes.selectedIndex]
 view.innerHTML=svg=mapSVG(p,rows,holes.selectedIndex)
 info.textContent=r?.v?'X, Y, Ø · '+r.v.measured.join(', ')+' mm · Δ '+r.v.offset.toFixed(5)+' mm':p.state
 }
 function select(){
 const p=report.plates[plates.selectedIndex]
 rows=plateRows(p,by)
 holes.replaceChildren()
 rows.forEach(r=>holes.add(new Option(r.id+' · '+r.state)))
 const i=rows.findIndex(r=>r.state==='OUTSIDE'||r.state==='MISSING')
 if(i>=0)holes.selectedIndex=i
 holes.disabled=!rows.length;draw()
 }
 const save=button('↓ SVG',()=>{if(report&&report===current())download('svg',svg)})
 panel.append(heading,caption,plates,holes,view,info,save)
 plates.onchange=select;holes.onchange=draw
 panel.hidden=true
 return (r,result)=>{
 report=r;panel.hidden=!r?.plates.length;view.innerHTML='';info.textContent='';svg=null
 by=new Map((result?.values||[]).map(v=>[v.key,v]))
 plates.replaceChildren();holes.replaceChildren()
 if(panel.hidden)return
 for(const p of r.plates){
 const list=plateRows(p,by)
 plates.add(new Option(p.mark+' · '+(p.draft?'⚠ '+list.filter(v=>v.state!=='WITHIN').length+' / '+list.length:'EXCLUDED')))
 }
 select()
 }
}
