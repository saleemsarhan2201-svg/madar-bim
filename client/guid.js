// Stable identifiers: the same part always gets the same IFC GUID, so IFC and BCF files match across exports.
const IFC64='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$'
// 128-bit hash (four FNV-1a lanes) of a text, as bytes.
export function hash128(text){
 const out=new Uint8Array(16)
 for(let lane=0;lane<4;lane++){
  let h=(0x811c9dc5^(lane*0x9e3779b1))>>>0
  for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0}
  h^=h>>>15;h=Math.imul(h,0x2c1b3c6d)>>>0;h^=h>>>12
  out.set([h>>>24,h>>>16&255,h>>>8&255,h&255],lane*4)
 }
 return out
}
// IFC compressed GUID (22 characters) from 16 bytes.
export function compress(bytes){
 let n=0n;for(const b of bytes)n=(n<<8n)|BigInt(b)
 let s=''
 for(let i=0;i<22;i++){s=IFC64[Number(n&63n)]+s;n>>=6n}
 return s
}
export const ifcGuid=key=>compress(hash128('madar:'+key))
export function uuid(key){
 const b=hash128('madar-bcf:'+key);b[6]=(b[6]&15)|0x40;b[8]=(b[8]&63)|0x80
 const h=Array.from(b,x=>x.toString(16).padStart(2,'0')).join('')
 return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20)
}
