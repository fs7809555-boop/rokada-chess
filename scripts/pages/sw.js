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
