export function parseMaterials(text,sources,nonlinear){
 const allowed=new Set(sources),out={}
 for(const row of text.split(/\r?\n/)){
 if(!row.trim())continue
 const fields=row.split(/[,،;]/).map(v=>v.trim())
 const [id,e,v,law='']=fields,E=Number(e),nu=Number(v)
 if(!allowed.has(id)||!/^[PL]\d+$/.test(id)||out[id])throw Error('ID · '+id)
 if(fields.length<3||fields.length>6||!v||!(E>0&&E<=1000&&nu>=0&&nu<=.45))throw Error(id+' · E / ν')
 if(law==='J2'||law==='Crack'){
 const limit=Number(fields[4]),param=Number(fields[5])
 if(!nonlinear||!fields[5]||!(limit>0&&limit<=1e5&&Number.isFinite(param)&&param<=1e7&&(law==='J2'?param>=0:param>1)))throw Error(id+' · '+law)
 out[id]={E,nu,law,limit,param};continue
 }
 if(fields.length>4)throw Error(id+' · 3–4')
 if(law&&(!nonlinear||!['StVK','Neo-Hookean'].includes(law)))throw Error(id+' · StVK / Neo-Hookean')
 out[id]={E,nu,law}
 }
 return out
}
export function elastic(E,nu,law){
 const mu=E*1e6/(2*(1+nu))
 return {mu,lam:2*mu*nu/(1-2*nu),law}
}
