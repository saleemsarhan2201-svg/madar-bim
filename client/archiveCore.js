// MADAR writes uncompressed ZIP archives. Never extract to disk.
const crcTable=Uint32Array.from({length:256},(_,i)=>{
 for(let j=0;j<8;j++)i=(i>>>1)^((i&1)?0xedb88320:0)
 return i
})
export function checksum(bytes){
 let crc=-1
 for(const x of bytes)crc=crcTable[(crc^x)&255]^(crc>>>8)
 return ~crc>>>0
}
function check(ok){if(!ok)throw Error('ZIP')}
async function readArchive(file,changes){
 check(file.size>=22&&file.size<=32e6)
 const buffer=await file.arrayBuffer(),view=new DataView(buffer)
 const word=i=>view.getUint16(i,true),long=i=>view.getUint32(i,true)
 const end=buffer.byteLength-22,count=word(end+10)
 check(long(end)===0x06054b50&&!long(end+4)&&!word(end+20)&&word(end+8)===count&&count<=(changes?610:602))
 const start=long(end+16)
 check(start+long(end+12)===end)
 let pos=start,local=0
 const decode=new TextDecoder('utf-8',{fatal:true}),files=[]
 const nameAt=(i,n)=>decode.decode(new Uint8Array(buffer,i,n))
 for(let i=0;i<count;i++){
  check(pos+46<=end&&long(pos)===0x02014b50&&long(pos+42)===local&&word(pos+34)===0)
  const size=long(pos+24),n=word(pos+28),flags=word(pos+8),crc=long(pos+16)
  check((flags===0||flags===2048)&&!word(pos+10)&&long(pos+20)===size&&size<=(changes?32e6:2e6)&&n>0&&n<=128)
  const name=nameAt(pos+46,n)
  if(changes==='manifest')check(/^(?:model[.]json|manifest[.]json|review[.]json|README[.]txt|clearances[.]csv|review\/P[1-9]\d{0,9}[.]nc1[.]txt)$/.test(name))
  else if(changes)check(/^(?:(?:index|checksums|review|quantities|shop|cages|drawings|findings|tasks|parts)\.csv|plates\/P[1-9]\d{0,9}\.svg)$/.test(name))
  else check(/^[a-zA-Z0-9_-]+\.nc1$/i.test(name)||name==='operations.csv'||name==='REVIEW.txt')
  check(local+30<=start&&long(local)===0x04034b50&&word(local+6)===flags&&!word(local+8))
  check(long(local+14)===crc&&long(local+18)===size&&long(local+22)===size&&word(local+26)===n&&nameAt(local+30,n)===name)
  const offset=local+30+n+word(local+28)
  check(offset+size<=start)
  const bytes=new Uint8Array(buffer,offset,size)
  check(checksum(bytes)===crc)
  if(changes)files.push([name,bytes])
  else if(/\.nc1$/i.test(name))files.push(new File([bytes],name))
  local=offset+size
  pos+=46+n+word(pos+30)+word(pos+32)
 }
 check(local===start&&pos===end&&files.length>0&&files.length<=(changes?610:600))
 return files
}

export const readReviewZip=file=>readArchive(file,false)
export const readChangeZip=file=>readArchive(file,true)

export const readGateZip=file=>readArchive(file,'manifest')
