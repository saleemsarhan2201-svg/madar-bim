// AVL lower bound on (remaining length, insertion order). Remove before mutating left.
const height=n=>n?.height||0
const compare=(a,b)=>a.bin.left-b.bin.left||a.id-b.id
function update(n){
 n.height=1+Math.max(height(n.l),height(n.r))
 return n
}
function turn(n,side){
 const other=side==='l'?'r':'l',top=n[side]
 n[side]=top[other];top[other]=update(n)
 return update(top)
}
function balance(n){
 const delta=height(n.l)-height(n.r)
 if(Math.abs(delta)<2)return update(n)
 const a=delta>0?'l':'r',b=a==='l'?'r':'l'
 if(height(n[a][b])>height(n[a][a]))n[a]=turn(n[a],b)
 return turn(n,a)
}
function insert(n,item){
 if(!n)return {item,height:1}
 const side=compare(item,n.item)<0?'l':'r'
 n[side]=insert(n[side],item)
 return balance(n)
}
function remove(n,item){
 const cmp=compare(item,n.item)
 if(cmp===0){
 if(!n.l||!n.r)return n.l||n.r
 let next=n.r
 while(next.l)next=next.l
 n.item=next.item;n.r=remove(n.r,next.item)
 }else{
 const side=cmp<0?'l':'r'
 n[side]=remove(n[side],item)
 }
 return balance(n)
}
export function stockIndex(){
 let root
 return {
 add(item){root=insert(root,item)},
 take(length,tol){
 let n=root,best
 while(n){
 if(n.item.bin.left-length>=-tol){best=n.item;n=n.l}
 else n=n.r
 }
 if(best)root=remove(root,best)
 return best
 }
 }
}
