import { session } from './match'
import { options, read } from './storage'
import { study } from '../school/progress'

// Never include the chat, private document URIs, engine binaries, cache or course database.
export const maxBytes = 6 * 1024 * 1024
export function exportText(){
  const data = {
    app:'Rokada',format:1,created:Date.now(),play:session.state.get(),
    options:options.get(),school:study.get(),spar:read('spar',null)
  }
  return JSON.stringify(data)
}

const codec = 'gzip+base64'
const checkSize = (n:number) => {
  if(n>maxBytes)throw new Error('Слишком большая копия')
}

// Use a portable JSON envelope so the Android document picker can open both
// generations. A gzip trailer checks for truncated or damaged file contents.
export async function compressCopy(json:string){
  const blob = new Blob([json])
  checkSize(blob.size)
  const zipped = blob.stream().pipeThrough(new CompressionStream('gzip'))
  const bytes = new Uint8Array(await new Response(zipped).arrayBuffer())
  let binary = ''
  for(let i=0;i<bytes.length;i+=16384)binary+=String.fromCharCode(...bytes.subarray(i,i+16384))
  const text = JSON.stringify({app:'Rokada',format:2,codec,data:btoa(binary)})
  checkSize(text.length)
  return text
}

export async function decodeCopy(text:string):Promise<unknown>{
  checkSize(new Blob([text]).size)
  const json=JSON.parse(text)
  if(json?.format!==2)return json
  if(json.app!=='Rokada'||json.codec!==codec||typeof json.data!=='string')throw new Error('Неверный формат')
  const raw=atob(json.data)
  const buffer=new Uint8Array(raw.length)
  for(let i=0;i<raw.length;i++)buffer[i]=raw.charCodeAt(i)
  const stream=new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'))
  const reader=stream.getReader()
  const utf8=new TextDecoder('utf-8',{fatal:true})
  const parts:string[]=[]
  let size=0
  try{
    for(;;){
      const {value,done}=await reader.read()
      if(done)break
      size+=value.byteLength
      checkSize(size)
      parts.push(utf8.decode(value,{stream:true}))
    }
    parts.push(utf8.decode())
  }finally{await reader.cancel().catch(()=>{})}
  // Only an ordinary format-1 snapshot may appear inside a compressed file.
  return JSON.parse(parts.join(''))
}

export const prettySize=(bytes:number)=>bytes<1024 ? bytes+' Б' :
  (bytes<1048576 ? (bytes/1024).toFixed(1)+' КБ' : (bytes/1048576).toFixed(1)+' МБ').replace('.',',')
