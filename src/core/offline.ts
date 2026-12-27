import { asset, pages } from './assets'
import { cell } from './storage'

type Ready='waiting'|'ready'|'upgrade'|'failed'
export const offline=cell<Ready>('waiting')
let active:ServiceWorkerRegistration|undefined

export async function cacheGame(){
  if(!pages)return
  if(!('serviceWorker' in navigator)){
    offline.set('failed')
    return
  }
  try{
    const registration=await navigator.serviceWorker.register(asset('sw.js'),{
      scope:asset(''),updateViaCache:'none'
    })
    active=registration
    const update=()=>{
      if(registration.waiting&&registration.active){
        offline.set('upgrade')
      }else if(registration.active?.state==='activated')offline.set('ready')
    }
    const watch=()=>{
      const worker=registration.installing
      if(!worker)return
      worker.addEventListener('statechange',()=>{
        if(worker.state==='redundant'&&!registration.active)offline.set('failed')
        else update()
      })
    }
    registration.addEventListener('updatefound',watch)
    watch()
    update()
    await navigator.serviceWorker.ready
    update()
  }catch{offline.set(navigator.serviceWorker.controller?'ready':'failed')}
}

export function updateGame(){
  if(!active?.waiting){void cacheGame();return}
  window.rokadaSuspend?.()
  navigator.serviceWorker.addEventListener('controllerchange',()=>location.reload(),{once:true})
  active.waiting.postMessage('use-new-version')
}
