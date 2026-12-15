export const properties=(m,i)=>m.attributes?.[i]??m.linked?.doc.metadata[i]??{}
export function criteria(m,f){
 const num=k=>{const v=(f[k]??'').trim();if(!v)return null;if(!Number.isFinite(+v))throw Error(k);return +v}
 const x=num('X min'),X=num('X max'),z=num('Z min'),Z=num('Z max'),level=num('Level'),group=num('Group')
 if((x??-Infinity)>(X??Infinity)||(z??-Infinity)>(Z??Infinity))throw Error('min ≤ max')
 const keys=['Profile','Grade','Finish'].map(k=>String(f[k]||'').trim().toUpperCase())
 if(!m.linked&&(level!==null||group!==null||keys.some(Boolean)))throw Error('model.json')
 return i=>{
 const j=i*6,d=m.data
 if(x!==null&&d[j]<x||X!==null&&d[j]>X||z!==null&&d[j+2]<z||Z!==null&&d[j+2]>Z)return false
 if(!m.linked)return true
 const p=properties(m,i)
 return (level===null||Number.isFinite(p.level)&&Math.abs(p.level-level)<1e-6)&&(group===null||(p.group??0)===group)&&
 (!keys[0]||String(m.linked.doc.parts[i][7]??'').toUpperCase()===keys[0])&&
 (!keys[1]||String(p.grade??'').toUpperCase()===keys[1])&&(!keys[2]||String(p.finish??'').toUpperCase()===keys[2])
 }
}
export function editSpecs(m,rows,grade,finish){
 if(!m?.linked||!rows?.length)throw Error('model.json · P')
 const patch={}
 for(const [k,v] of Object.entries({grade,finish})){
 const value=v.trim()
 if(!value)continue
 if(!/^[a-zA-Z0-9][a-zA-Z0-9 ._-]{0,23}$/.test(value))throw Error(k+' · A–Z / 0–9 · 24')
 patch[k]=value
 }
 if(!Object.keys(patch).length)throw Error('Grade / Finish')
 const attributes=m.attributes?.slice()??new Array(m.n),changes=m.changes.slice(),stages=m.stages.slice(),drawings=m.drawings.slice()
 let count=0
 for(const i of rows){
 if(!Number.isInteger(i)||i<0||i>=m.n)throw Error('P')
 const p=properties(m,i)
 if((!patch.grade||patch.grade===p.grade)&&(!patch.finish||patch.finish===p.finish))continue
 attributes[i]={...p,...patch};changes[i]='modified';stages[i]=0;drawings[i]='-';count++
 }
 if(!count)throw Error('Δ = 0')
 return {next:{...m,attributes,changes,stages,drawings},count}
}
export function quantities(m,rows){
 if(!m.linked)throw Error('model.json')
 const groups=new Map()
 for(const i of rows){
 const p=properties(m,i),k=m.types[i]
 const fields=[k,p.group,p.level,m.linked.doc.parts[i][7],p.grade,p.finish,m.stages[i]]
 const key=JSON.stringify(fields)
 if(!groups.has(key))groups.set(key,{fields,n:0,length:0})
 const g=groups.get(key);g.n++
 if(k<=2)g.length+=m.data[i*6+[4,3,5][k]]
 }
 const safe=v=>{const s=String(v??'');return '"'+(/^[\s]*[=+@-]/.test(s)&&typeof v!=='number'?"'":'')+s.replaceAll('"','""')+'"'}
 const lines=['Type,Group,Level_m,Profile,Grade,Finish,Stage,Count,Member_axis_length_m']
 for(const g of groups.values())lines.push([...g.fields,g.n,g.fields[0]<=2?+g.length.toFixed(6):''].map(safe).join(','))
 return lines.join('\r\n')
}
