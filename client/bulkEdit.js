import {expand,placeDetails} from './linkedBatch.js'
// Keep whole columns for predictable RAM usage and exact undo, including revision flags.
export function transform(m,rows,{dx=0,dy=0,dz=0,yaw=0,pitch=0,stage=null,scale=1,orbit=false}={}){
 if(!rows.length||![dx,dy,dz,yaw,pitch,scale].every(Number.isFinite)||scale<=0||Math.abs(yaw)>360||Math.abs(pitch)>360||stage!==null&&(!Number.isInteger(stage)||stage<0||stage>5))throw Error('Δ / S / ×')
 if(!dx&&!dy&&!dz&&!yaw&&!pitch&&stage===null&&scale===1)throw Error('Δ = 0')
 if(m.linked){

 rows=expand(m,rows)
 }
 const data=m.data.slice(),angles=m.angles.slice(),stages=m.stages.slice(),changes=m.changes.slice(),drawings=m.drawings.slice()
 let cx=0,cz=0
 if(orbit&&yaw){
 let n=0
 for(const i of rows)if(!m.linked||m.linked.roots[i]===i){cx+=data[6*i];cz+=data[6*i+2];n++}
 cx/=n;cz/=n
 }
 const c=Math.cos(yaw*Math.PI/180),s=Math.sin(yaw*Math.PI/180)
 for(const i of rows){
 if(!Number.isInteger(i)||i<0||i>=m.n)throw Error('Index')
 const j=i*6
 const host=m.linked&&m.linked.roots[i]===i
 if(host&&(yaw||pitch||scale!==1)){
 const meta=m.linked.doc.metadata[i]
 if(![1,2].includes(m.types[i])||pitch&&m.types[i]!==1||Math.abs(angles[2*i+1]+pitch)>90||scale!==1&&(meta.cage||meta.miter||meta.windowCut))throw Error(m.marks[i]+' · X / Z')
 }
 if(orbit&&yaw){
 const x=data[j]-cx,z=data[j+2]-cz
 data[j]=cx+c*x+s*z;data[j+2]=cz-s*x+c*z
 }
 data[j]+=dx;data[j+1]+=dy;data[j+2]+=dz
 for(let k=0;k<3;k++){
 if(!m.linked||host&&k===(m.types[i]===1?0:2))data[j+3+k]*=scale
 if(Math.abs(data[j+k])>1e6||!Number.isFinite(data[j+k])||data[j+3+k]<1e-6||data[j+3+k]>1e6)throw Error(m.marks[i]+' · m')
 }
 if(yaw)angles[2*i]=(angles[2*i]+yaw)%360
 if(pitch)angles[2*i+1]=(angles[2*i+1]+pitch)%360
 if(stage!==null)stages[i]=stage
 if(m.linked&&(dx||dy||dz||yaw||pitch||scale!==1))stages[i]=0
 if(stage!==null&&stage===m.stages[i]&&!dx&&!dy&&!dz&&!yaw&&!pitch&&scale===1)continue
 if(changes[i]!=='added')changes[i]='modified'
 if(scale!==1)drawings[i]='-'
 }
 if(m.linked&&(yaw||pitch||scale!==1))placeDetails(m,rows,data,angles)
 return {...m,data,angles,stages,changes,drawings}
}
export function bulkUI({el,button,t,download,current,selection,replace,serialize}){
 const panel=el('details'),summary=document.createElement('summary')
 panel.append(summary);panel.style='padding:10px;background:#e0eff2;border-radius:10px;margin:10px 0'
 summary.style='cursor:pointer;font-weight:bold'
 summary.textContent=t('تحرير مجموعة العناصر','Batch edit','עריכה קבוצתית')
 function add(tag,label){const node=el(tag,label);panel.append(node);return node}
 add('p',t('التعديلات على نسخة عمل. لا تتحدث الوصلات أو المخططات الأصلية. احفظ النسخة قبل إغلاق النافذة.','Edits affect a working copy. Original connections and drawings are unchanged. Save before closing.','השינויים בעותק עבודה. החיבורים והשרטוטים המקוריים לא מתעדכנים. שמרו לפני סגירה.'))
 add('p',t('في JSON، اختر كمرات فقط لتغيير الطول أو الدوران. المعامل يغيّر الطول حول المركز دون المقطع. الميل لكمرات X فقط. تشمل العملية كل الوصلات التابعة حتى المخفية.','In JSON select beams only to rotate or scale length about the center. Section stays fixed. Pitch is for X beams only. Hidden linked details are included.','ב־JSON בחרו רק קורות לסיבוב או לשינוי אורך סביב המרכז. החתך נשמר. שיפוע לקורות X בלבד. חיבורים מוסתרים נכללים.'))
 const scope=add('select')
 scope.add(new Option(t('العنصر المحدد','Selected part','רכיב נבחר'),'one'))
 scope.add(new Option(t('كل العناصر المعروضة','All visible parts','כל הרכיבים המוצגים'),'visible'))
 const grid=add('div');grid.style='display:grid;grid-template-columns:repeat(auto-fit,minmax(115px,1fr));gap:6px;margin:8px 0'
 const inputs=['Δ X (m)','Δ Y (m)','Δ Z (m)','Δ Yaw °','Δ Pitch °',t('معامل الأبعاد','Size factor','מקדם מידות')].map((name,i)=>{
 const label=add('label',name),f=add('input')
 grid.append(label);label.append(f);f.type='number';f.step='any';f.value=i===5?1:0
 f.style='display:block;box-sizing:border-box;width:100%;padding:7px';return f})
 const stage=add('select')
 stage.add(new Option(t('إبقاء المرحلة','Keep stage','ללא שינוי שלב'),''))
 for(let i=0;i<=5;i++)stage.add(new Option('S'+i,i))
 const orbit=add('input');orbit.type='checkbox'
 const label=add('label',t('دوران أفقي حول متوسط المراكز','Rotate around mean center','סיבוב סביב המרכז הממוצע'));label.prepend(orbit)
 const msg=add('p');msg.role='status'
 const undo=[],redo=[]
 function btn(name,fn){const b=button(name,fn);panel.append(b);return b}
 function sync(){back.disabled=!undo.length;forward.disabled=!redo.length;full.disabled=!current()}
 function swap(a,b){if(!a.length)return;b.push(current());replace(a.pop());scope.value='one';msg.textContent='✓';sync()}
 function commit(next){
 undo.push(current());if(undo.length>3)undo.shift();redo.length=0
 replace(next);scope.value='one';sync()
 }
 const run=btn(t('تنفيذ التعديل','Apply edit','ביצוע עריכה'),()=>{
 const m=current(),rows=selection(scope.value)
 if(!m||!rows?.length){msg.textContent=t('حدّد عنصرًا أو اختر المجموعة','Select a part or visible set','בחרו רכיב או קבוצה');return}
 const [dx,dy,dz,yaw,pitch,scale]=inputs.map(f=>f.valueAsNumber)
 const total=m.linked?expand(m,rows).length:rows.length
 if(total>1&&!confirm(t('تعديل جميع العناصر المشمولة؟','Edit all affected parts?','לערוך את כל הרכיבים המושפעים?')+' × '+total))return
 try{
 const next=transform(m,rows,{dx,dy,dz,yaw,pitch,scale,stage:stage.value===''?null:+stage.value,orbit:orbit.checked})
 commit(next);msg.textContent='✓ × '+total
 }catch(e){msg.textContent='⚠ '+e.message}
 })
 const back=btn(t('تراجع','Undo','ביטול'),()=>swap(undo,redo)),forward=btn(t('إعادة','Redo','ביצוע חוזר'),()=>swap(redo,undo))
 const full=btn(t('حفظ المشروع CSV','Save full CSV','שמירת CSV מלא'),()=>{const m=current();download('csv',serialize(m,m.types.subarray(0,m.n).keys(),true))})
 const reset=()=>{undo.length=redo.length=0;msg.textContent='';scope.value='one';orbit.checked=false;inputs.forEach((f,i)=>f.value=i===5?1:0);stage.value='';sync()}
 reset.commit=commit
 return reset
}
