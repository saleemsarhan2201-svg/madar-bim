import assert from 'node:assert/strict'
import {largeReview} from '../client/largeReview.js'
const nodes=[]
class Node{
 constructor(tag,text=''){this.tag=tag;this.value='';this.textContent=text;this.style={};this.validity={valid:true};nodes.push(this)}
 set style(x){this._style={}}
 get style(){return this._style}
 append(){}
 prepend(){}
 add(){}
 replaceChildren(){this.value=''}
 addEventListener(){}
 setAttribute(){}
 get valueAsNumber(){return +this.value}
 insertRow(){return new Node('tr')}
 insertCell(){return new Node('td')}
}
globalThis.document={createElement:tag=>new Node(tag)}
globalThis.Option=class{}
globalThis.ResizeObserver=class{observe(){}}
globalThis.confirm=()=>true
const btn=(label,fn)=>Object.assign(new Node('button',label),{onclick:fn})
let csv
const orig=console.error
console.error=()=>{}
largeReview({action:(name,go)=>go(),t:(a,e)=>e,download:(ext,data)=>csv=data,dialog:()=>({box:new Node('dialog'),el:(tag,text)=>new Node(tag,text),button:btn})})
const file=nodes.find(n=>n.type==='file')
file.files=[{size:99,text:async()=>'mark,type,x_m,y_m,z_m,w_m,h_m,d_m,stage,drawing,change\nP1,1,0,2,3,4,5,6,0,-,same\nP2,1,4,3,2,1,1,1,0,-,same'}]
await file.onchange()
console.error=orig
function click(name){const b=nodes.find(n=>n.textContent===name);assert(b&&!b.disabled,name);b.onclick()}
const field=nodes.find(n=>n.placeholder==='P125')
field.value='P1';click('Locate')
nodes.find(n=>n.type==='number'&&n.value===0).value=7
click('Apply edit');click('Save full CSV')
assert(csv.includes('P1,1,7,2,3')&&csv.includes('P2,1,4,3,2'))
click('Undo');click('Save full CSV');assert(csv.includes('P1,1,0,2,3'))
click('Redo');click('Save full CSV');assert(csv.includes('P1,1,7,2,3'))
console.log('table fallback, selected edit, undo, redo, CSV passed')
