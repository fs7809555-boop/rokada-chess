const PREFIX="rokada-chess:",CACHE=PREFIX+"8bc0aa0abd8bc937e265",FILES=["art/badges.png","art/cast.png","art/dusk.png","art/library.png","assets/Backup-CNKoaxWr.js","assets/Coach-DDYg0UHg.js","assets/Coach-KTmVK5MI.css","assets/School-BsSMbkaI.js","assets/School-DxoDuIRw.css","assets/analysis-DE4VGsEA.js","assets/coach-CQx06lt3.js","assets/guides-CTwR4p3r.js","assets/index-ChhyM5JQ.js","assets/index-DNVZnJiK.css","assets/lora-cyrillic-wght-normal-DRKzfQ0F.woff2","assets/lora-latin-wght-normal-DT495e1J.woff2","assets/onest-cyrillic-ext-wght-normal-CkEkC8KF.woff2","assets/onest-cyrillic-wght-normal-B1unPqxC.woff2","assets/onest-latin-ext-wght-normal-CsKv2t6p.woff2","assets/onest-latin-wght-normal-BQU5jOw5.woff2","assets/onest-math-wght-normal-DO0yjht7.woff2","assets/onest-symbols-wght-normal-Da8XXiU7.woff2","assets/onest-vietnamese-wght-normal-4aAeG_9F.woff2","assets/schemas-D7jRuHfK.js","engine/stockfish-19-lite-single.js","engine/stockfish-19-lite-single.wasm","icon.svg","index.html","licenses/third-party.txt","manifest.webmanifest","rokada-180.png","rokada-192.png","rokada-512.png"]
// The generated header provides CACHE, PREFIX and FILES. Only cache this application.
const base=self.registration.scope
const assets=new Set(FILES.map(path=>new URL(path,base).href))
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE)
    try{
      await cache.addAll([...assets].map(url=>new Request(url,{cache:'reload'})))
    }catch(error){
      await caches.delete(CACHE)
      throw error
    }
  })())
})
self.addEventListener('message',event=>{
  if(event.data==='use-new-version')event.waitUntil(self.skipWaiting())
})
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys()
    await Promise.all(keys.filter(key=>key.startsWith(PREFIX)&&key!==CACHE).map(key=>caches.delete(key)))
    await self.clients.claim()
  })())
})
self.addEventListener('fetch',event=>{
  const request=event.request
  if(request.method!=='GET'||!request.url.startsWith(base))return
  const url=new URL(request.url)
  url.search=''
  url.hash=''
  const key=url.href===base ? base+'index.html':url.href
  if(!assets.has(key))return
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE)
    const offline=await cache.match(key)
    if(offline)return offline
    const live=await fetch(key)
    if(live.ok)await cache.put(key,live.clone()).catch(()=>{})
    return live
  })())
})
