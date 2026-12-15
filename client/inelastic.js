// Small material strains. Stress in kPa, thresholds supplied in MPa.
export function principal(s){
 const m=(s[0]+s[4]+s[8])/3,a=s[0]-m,b=s[4]-m,c=s[8]-m
 const d=s[1],e=s[2],f=s[5]
 const p=Math.sqrt((a*a+b*b+c*c+2*(d*d+e*e+f*f))/6)
 if(!p)return m
 const r=(a*b*c+2*d*e*f-a*f*f-b*e*e-c*d*d)/(2*p**3)
 return m+2*p*Math.cos(Math.acos(Math.max(-1,Math.min(1,r)))/3)
}
export function updateMaterial(s,material,old){
 const {law,limit,param,mu}=material
 const threshold=limit*1000
 if(law==='Crack'){
 const peak=Math.max(old?.peak||0,principal(s))
 const ratio=peak/threshold
 const damage=ratio<=1?0:1-Math.max(0,(param-ratio)/(param-1))/ratio
 for(let i=0;i<9;i++)s[i]*=1-damage
 return {peak,damage}
 }
 const ep=old?.ep||new Float64Array(9),alpha=old?.alpha||0
 for(let i=0;i<9;i++)s[i]-=2*mu*ep[i]
 const mean=(s[0]+s[4]+s[8])/3
 let norm=0
 for(let i=0;i<9;i++)norm+=(s[i]-(i%4===0?mean:0))**2
 const seq=Math.sqrt(1.5*norm),H=param*1000
 const delta=(seq-threshold-H*alpha)/(3*mu+H)
 if(delta<=0)return {ep,alpha}
 const next=ep.slice()
 for(let i=0;i<9;i++){
 const de=1.5*delta*(s[i]-(i%4===0?mean:0))/seq
 next[i]+=de;s[i]-=2*mu*de
 }
 return {ep:next,alpha:alpha+delta}
}
