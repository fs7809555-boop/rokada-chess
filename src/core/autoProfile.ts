import { cell, onSaved } from './storage'
import { exportText } from './portable'

type ErrorType=''|'error'|'changed'
type Info={enabled:boolean,at:number,bytes:number,name:string,error:ErrorType}
const blank:Info={enabled:false,at:0,bytes:0,name:'',error:''}
function readInfo():Info{
  try{return window.RokadaProfile ? JSON.parse(window.RokadaProfile.info()) : blank}
  catch{return {...blank,error:'error'}}
}
export const automatic=cell({...readInfo(),busy:false})
let timer:ReturnType<typeof setTimeout>|undefined
let dirty=false
let firstUpdate=0
let suspended=false

// The WebView bridge uses UTF-16 offsets. Do not divide a surrogate pair.
export function sendChunks(text:string,add:(part:string)=>boolean){
  for(let i=0;i<text.length;){
    let end=Math.min(text.length,i+32768)
    if(end<text.length && (text.codePointAt(end-1)||0)>65535)end--
    if(!add(text.slice(i,end)))throw Error('Ошибка передачи')
    i=end
  }
}
function save(connect:boolean){
  const files=window.RokadaProfile
  if(!files||suspended)return
  clearTimeout(timer)
  firstUpdate=0
  dirty=false
  automatic.set({...automatic.get(),busy:true,error:''})
  try{
    files.clear()
    sendChunks(exportText(),part=>files.append(part))
    if(connect)files.connect()
    else files.update()
  }catch{
    files.clear()
    automatic.set({...readInfo(),busy:false,error:'error'})
  }
}
export function connectProfile(){save(true)}
export function saveProfile(){save(false)}
export function disconnectProfile(){
  clearTimeout(timer)
  dirty=false
  firstUpdate=0
  window.RokadaProfile?.disconnect()
  automatic.set({...blank,busy:false})
}
export function beforeRestart(){
  // Import must not overwrite the previously linked file on pagehide.
  suspended=true
  disconnectProfile()
}
export function flushProfile(){
  const {enabled,error}=automatic.get()
  if(dirty&&enabled&&!error)save(false)
}

export function startProfile(){
  if(!window.RokadaProfile)return
  const stop=onSaved(key=>{
    if(!['play','school','spar','options'].includes(key)||suspended)return
    const {enabled,error}=automatic.get()
    if(!enabled || error)return
    dirty=true
    const now=Date.now()
    if(!firstUpdate)firstUpdate=now
    clearTimeout(timer)
    timer=setTimeout(flushProfile,Math.max(0,Math.min(1700,firstUpdate+15000-now)))
  })
  window.rokadaProfileResult=status=>{
    const current=readInfo()
    if(status==='error'||status==='changed')current.error=status
    if(status==='cancel'&&!current.enabled)current.error=''
    automatic.set({...current,busy:false})
  }
  return ()=>{
    stop()
    clearTimeout(timer)
    delete window.rokadaProfileResult
  }
}
