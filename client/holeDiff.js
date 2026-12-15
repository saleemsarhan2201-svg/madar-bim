const mm=n=>+n.toFixed(5)
function centers(d){
 const map=new Map()
 if(d){
 const [,,,cols,n,u,v,bolt]=d
 for(let i=0;i<cols;i++)for(let j=0;j<n;j++){
 const x=mm((i-(cols-1)/2)*u),y=mm((j-(n-1)/2)*v)
 map.set(x+','+y,{x,y,d:mm(bolt*1.08)})
 }
 }
 return map
}
export function holeDiff(a,b){
 const old=centers(a),now=centers(b)
 return [...new Set([...old.keys(),...now.keys()])].map(k=>{
 const left=old.get(k),right=now.get(k),{x,y}=left||right
 return {x,y,from:left?.d,to:right?.d,state:!left?'added':!right?'removed':left.d!==right.d?'resized':'same'}
 })
}
export function holeCSV(rows){
 const lines=['Mark,Status,X_from_center_mm,Y_from_center_mm,Previous_diameter_mm,New_diameter_mm']
 for(const r of rows){
 if(r.status==='excluded'){lines.push('P'+r.id+',excluded,,,,');continue}
 for(const h of r.holes)if(h.state!=='same')lines.push(['P'+r.id,h.state,h.x,h.y,h.from,h.to].join(','))
 }
 return lines.join('\r\n')
}
export function holeSVG(r){
 const {before:a,after:b,holes,id}=r
 const scale=Math.min(186/Math.max(a?.[0]||0,b?.[0]||0),210/Math.max(a?.[1]||0,b?.[1]||0))
 const colors={same:'#8194a6',removed:'#c43635',added:'#007c63',resized:'#995700'}
 let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 460 310" font-family="Arial,sans-serif" text-anchor="middle" font-size="15" fill="#163649"><rect width="460" height="310" rx="12" fill="#eef4f8"/>'
 svg+='<text x="230" y="21">P'+id+' · mm</text>'
 for(const [i,d] of [a,b].entries()){
 const cx=115+i*230
 svg+='<text x="'+cx+'" y="43">'+(i?'B':'A')+' · '+(d?d.slice(0,3).join(' × '):'—')+'</text>'
 if(!d)continue
 const w=d[0]*scale,h=d[1]*scale
 svg+='<g transform="translate('+cx+' 160)"><rect x="'+(-w/2)+'" y="'+(-h/2)+'" width="'+w+'" height="'+h+'" fill="white" stroke="#35516b"/><path stroke="#bdceda" stroke-dasharray="4 3" d="M-99 0H99 M0 -108V108"/>'
 const diam=new Set()
 for(const p of holes){
 const size=i?p.to:p.from
 if(!size)continue
 diam.add(size)
 svg+='<circle cx="'+p.x*scale+'" cy="'+(-p.y*scale)+'" r="'+size*scale/2+'" stroke="'+colors[p.state]+'" fill="'+colors[p.state]+'" fill-opacity=".4"><title>'+[p.x,p.y,'Ø '+size].join(' · ')+'</title></circle>'
 }
 svg+='</g><text x="'+cx+'" y="291">'+d[3]*d[4]+' × Ø '+[...diam].join(', ')+'</text>'
 }
 return svg+'</svg>'
}
