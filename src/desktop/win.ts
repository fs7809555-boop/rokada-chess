import { cell } from '../core/storage'

export const windows=import.meta.env?.MODE==='windows'
export const modes=['auto','wide','tall'] as const
export type Mode=typeof modes[number]
export const layout=cell<Mode>('auto')
type Transport={
  postMessage:(s:string)=>void
  addEventListener:(type:'message',listener:(event:MessageEvent<string>)=>void)=>void
}
const bridge=()=> (window as Window&{chrome?:{webview?:Transport}}).chrome?.webview
const key='rokada.desktop.layout'
const valid=(value:unknown):value is Mode=>modes.includes(value as Mode)
export function sendDesktop(value:string){if(windows)bridge()?.postMessage(value)}
export function changeMode(mode:Mode){
  if(layout.get()===mode)return
  layout.set(mode)
  try{localStorage.setItem(key,mode)}catch{/* The native host still remembers the layout. */}
  sendDesktop('layout:'+mode)
}

function startDesktop(){
  const native=bridge()
  const requested=new URL(location.href).searchParams.get('layout')
  try{
    const previous=localStorage.getItem(key)
    layout.set(valid(previous)?previous:valid(requested)?requested:'auto')
  }catch{if(valid(requested))layout.set(requested)}
  if(!native)return
  native.postMessage('ready:'+layout.get())
  let pending=''
  const limit=6*1024*1024
  window.RokadaFiles={
    clear(){pending=''},
    addChunk(s){if(pending.length+s.length>limit)return false;pending+=s;return true},
    save(){native.postMessage('save:'+pending);pending=''},
    load(){pending='';native.postMessage('load')},
    readChunk(offset){return pending.slice(offset,offset+32768)}
  }
  native.addEventListener('message',({data})=>{
    if(typeof data!=='string')return
    if(data.startsWith('json:')){
      pending=data.slice(5)
      window.rokadaFileResult?.('ready')
      pending=''
    }else if(data==='saved'||data==='cancel'||data==='error')window.rokadaFileResult?.(data)
    else if(data==='suspend')window.rokadaSuspend?.()
    else if(data.startsWith('mode:')){
      const choice=data.slice(5)
      if(valid(choice))changeMode(choice)
    }
  })
}
if(windows)startDesktop()
