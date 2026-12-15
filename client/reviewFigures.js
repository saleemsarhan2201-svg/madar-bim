import {contours} from './clearances.js'
const svg=body=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 350" style="display:block;width:100%;direction:ltr;background:#f5f9fc" font-family="Arial" font-size="15" fill="#163753">'+body+'</svg>'
const fmt=n=>+n.toPrecision(5)
export function displacementPlot(trace,linear){
 const peak=Math.max(linear,...trace.map(r=>r[4]))||1
 const x=p=>70+4.9*p,y=v=>274-217*v/peak
 let body='<text x="20" y="26">Peak |u| (mm)</text><text x="480" y="322">Load (%)</text>'
 for(let i=0;i<=4;i++){
 const h=y(peak*i/4),v=x(i*25)
 body+='<path d="M70 '+h+'H560 M'+v+' 57V274" stroke="#ccdce4"/><text text-anchor="end" x="65" y="'+(h+5)+'">'+fmt(peak*i/4)+'</text><text text-anchor="middle" x="'+v+'" y="296">'+25*i+'</text>'
 }
 body+='<path d="M70 274L560 '+y(linear)+'" stroke="#c46220" stroke-dasharray="6 4" stroke-width="3"/><text x="75" y="328" fill="#a84511">– – Linear</text><text x="210" y="328" fill="#087279">● Newton · REVIEW</text>'
 const points=trace.map(r=>[x(r[1]),y(r[4])])
 body+='<polyline points="70,274 '+points.join(' ')+'" fill="none" stroke="#087279" stroke-width="3"/>'
 points.forEach(([a,b],i)=>{body+='<circle cx="'+a+'" cy="'+b+'" r="4" fill="#087279"><title>'+fmt(trace[i][1])+'% · '+fmt(trace[i][4])+' mm</title></circle>'})
 return svg(body)
}
export function platePlot({item,state,flags},profile){
 const {w,h,d,holes,p}=item,s=Math.min(530/w,235/h)
 const margin=profile?.margin||0
 const bad=new Set([...state.matchAll(/\bH(\d+)\b/g)].map(m=>'H'+m[1]))
 for(const [a,b] of flags){bad.add(a);bad.add(b)}
 let body='<text x="24" y="27">'+Number(w)+' × '+Number(h)+' × '+Number(d)+' mm · REVIEW</text>'
 body+='<svg x="34" y="48" width="'+w*s+'" height="'+h*s+'" viewBox="0 0 '+w+' '+h+'" overflow="hidden"><g transform="translate(0 '+h+') scale(1 -1)"><rect width="'+w+'" height="'+h+'" fill="#d9e8ef" stroke="#20455e" stroke-width="'+3/s+'"/>'
 for(const ring of contours(p?.windowCut))body+='<polygon points="'+ring.map(([x,y])=>[+x+w/2,+y+h/2]).join(' ')+'" fill="white" stroke="#755090" stroke-width="'+1/s+'"/>'
 for(const [x,y,r,t] of profile?.zones||[]){
 body+='<rect x="'+x+'" y="'+y+'" width="'+(r-x)+'" height="'+(t-y)+'" fill="#f19732" stroke="#f19732" stroke-width="'+(2*margin)+'" stroke-linejoin="round" opacity=".44"/>'
 }
 holes.forEach(([x,y,diam],i)=>{
 const id='H'+(i+1)
 body+='<circle cx="'+x+'" cy="'+y+'" r="'+diam/2+'" fill="'+(bad.has(id)?'#bb2735':'#176781')+'"><title>'+id+' · '+fmt(x)+', '+fmt(y)+' · Ø '+fmt(diam)+'</title></circle>'
 })
 return svg(body+'</g></svg><text x="32" y="309">0,0   X →   Y ↑</text><text x="32" y="334" fill="#ad5018">■ Zone + margin</text><text x="217" y="334" fill="#bb2735">● Flagged hole</text><text x="431" y="334">● Hole</text>')
}
