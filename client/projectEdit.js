export function projectCSV(rows){
 return ['mark,type,x_m,y_m,z_m,w_m,h_m,d_m,stage,drawing,change,angle_deg,pitch_deg',
 ...rows.filter(p=>p[0]<4).map(p=>['P'+p.mark,...p.slice(0,7),p.stage||0,'-','same',p.angle||0,p.pitch||0].join(','))].join('\n')
}
export function reconcile(rows,m){
 const changed=new Set(),linked=[]
 const next=rows.map(p=>{
 if(p[0]>=4)return p
 const i=m.ids.get('P'+p.mark),j=i*6
 if(i===undefined||m.types[i]!==p[0])throw Error('P'+p.mark)
 const values=Array.from(m.data.subarray(j,j+6)),angle=m.angles[i*2],pitch=m.angles[i*2+1]
 const resized=values.slice(3).some((v,k)=>v!==p[k+4])
 const moved=resized||values.some((v,k)=>v!==p[k+1])||angle!==(p.angle||0)||pitch!==(p.pitch||0)
 if(!moved&&m.stages[i]===(p.stage||0))return p
 if(values.some(v=>!Number.isFinite(v)||Math.abs(v)>500)||Math.abs(pitch)>90||pitch&&![1,3].includes(p[0])||resized&&(p[7]||p.cage||p.miter||p.windowCut||p.role==='door'||p.role==='window'))throw Error('P'+p.mark)
 const q=Object.assign(p.slice(),p,{angle,pitch,stage:moved?0:m.stages[i]})
 q.splice(1,6,...values)
 if(moved)changed.add(p.mark)
 return q
 })
 next.forEach((p,i)=>{
 if(!p.host||!changed.has(p.host))return
 linked.push(p.mark)
 next[i]=Object.assign(p.slice(),p,{stage:0})
 })
 return {next,linked,count:next.filter((p,i)=>p!==rows[i]).length}
}
