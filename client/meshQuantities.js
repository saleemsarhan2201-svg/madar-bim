import {matPlan} from './autoMat.js'
const dec=n=>+n.toFixed(6)
export function meshQuantities(snapshot){
 const sets=new Map()
 for(const [mark,entry] of snapshot){
 const [row,m]=JSON.parse(entry)
 if(!m.matRule)continue
 if(!row.slice(4,7).every(v=>Number.isFinite(v)&&v>0&&v<=1e6))throw Error('mesh P'+mark)
 const a=matPlan(Object.assign(row,{role:m.role,cage:m.cage,windowCut:m.windowCut,matRule:m.matRule}))
 if(!a||!Number.isFinite(a.meters))throw Error('mesh P'+mark)
 for(const {axis,n,length,pitch} of a.sets){
 const qty=n*a.l,meters=qty*length/1000,kg=meters*Math.PI*a.d*a.d*.00785/4
 const key='P'+mark+'-'+axis
 sets.set(key,{key,qty,meters,kg,d:a.d,length,pitch,l:a.l})
 }
 }
 return sets
}
export function meshDelta(before,after){
 const rows=[],totals=[0,0,0,0,0,0]
 for(const key of new Set([...before.keys(),...after.keys()])){
 const a=before.get(key),b=after.get(key)
 const status=!a?'added':!b?'removed':JSON.stringify(a)===JSON.stringify(b)?'same':'modified'
 const values=[a?.qty||0,b?.qty||0,a?.meters||0,b?.meters||0,a?.kg||0,b?.kg||0]
 values.forEach((v,i)=>totals[i]+=v)
 const specs=v=>v?[v.d,dec(v.length),v.l,dec(v.pitch)]:['','','','']
 rows.push([key,status,...specs(a),...specs(b),...columns(values)])
 }
 function columns([a,b,c,d,e,f]){return [a,b,b-a,c,d,d-c,e,f,f-e].map(dec)}
 return {rows,totals:columns(totals),csv:['ID,Change,Old_d_mm,Old_L_mm,Old_layers,Old_pitch_mm,New_d_mm,New_L_mm,New_layers,New_pitch_mm,Old_qty,New_qty,Delta_qty,Old_m,New_m,Delta_m,Old_kg,New_kg,Delta_kg',...rows.map(r=>r.join(',')),['TOTAL',...Array(9).fill(''),...columns(totals)].join(',')].join('\r\n')}
}
// Local coordinates about the part center. Each LINE is one straight bar centerline.
export function meshDXF(p){
 const plan=matPlan(p)
 if(!plan)throw Error('mesh')
 const {wall,x,y,t,c,d,l,sets}=plan
 const out=[0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1015',9,'$INSUNITS',70,4,0,'ENDSEC',0,'SECTION',2,'ENTITIES']
 for(let layer=0;layer<l;layer++)sets.forEach(({n,pitch,length,axis},i)=>{
 const z=(layer?-1:1)*(t/2-c-d*(.5+i))
 for(let j=0;j<n;j++){
 const offset=(j-(n-1)/2)*pitch
 out.push(0,'LINE',100,'AcDbEntity',8,'M'+(layer+1)+'_'+axis,100,'AcDbLine')
 for(let end=0;end<2;end++){
 const v=(end-.5)*length,u=i?offset:v,w=i?v:offset
 out.push(10+end,dec(u),20+end,dec(wall?w:z),30+end,dec(wall?z:w))
 }
 }
 })
 return [...out,0,'ENDSEC',0,'EOF',''].join('\r\n')
}
