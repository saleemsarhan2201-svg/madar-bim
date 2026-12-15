// EN 1993-1-1:2005 Table 5.2. Nominal sharp corners as used by space.section.
// Two reference stress patterns only, not the class under combined loading.
export function sectionClass(name,dimensions,fy){
 if(!Array.isArray(dimensions)||!(fy>=235&&fy<=460))return null
 const [h,b,tw,tf]=dimensions,eps=Math.sqrt(235/fy)
 if(![h,b,tw,tf].every(x=>Number.isFinite(x)&&x>0)||h<=2*tf)return null
 const grade=(ratio,limits,multiplier=eps)=>{
  const index=limits.findIndex(limit=>ratio<=limit*multiplier)
  return index<0?4:index+1
 }
 if(name.startsWith('CHS ')){
  if(h!==b||tw!==tf)return null
  const ratio=h/tw,c=grade(ratio,[50,70,90],235/fy)
  return [eps,ratio,'—',c,c,c>3?'EN 1993-1-6':'REVIEW']
 }
 const box=name.startsWith('RHS ')
 if(!box&&!/^(IPE|HEA|HEB|I CUSTOM) /.test(name))return null
 if(b<=(box?2:1)*tw)return null
 const web=(h-2*tf)/tw,flange=(box?b-2*tw:(b-tw)/2)/tf
 const uniform=[33,38,42]
 const fc=grade(flange,box?uniform:[9,10,14])
 const compression=Math.max(fc,grade(web,uniform))
 const bending=Math.max(fc,grade(web,[72,83,124]))
 return [eps,web,flange,compression,bending,compression>3?'CLASS 4 REVIEW':'REVIEW']
}
export function classReport(bars,profiles,fy){
 return bars.map(({p})=>{
  const name=p[7]
  const r=name&&sectionClass(name,profiles[name],fy)
  return [p.mark,name||'—',fy,...(r||['—','—','—','—','—','NOT CHECKED'])]
 })
}
