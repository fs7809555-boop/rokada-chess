import { asset } from './assets'

const engine='engine/stockfish-19-lite-single'
let cached: Promise<string> | undefined

// WKWebView allows the game to use its private bundled URL scheme, but a worker
// cannot always open that scheme. Resolve the two immutable local files once.
// Stockfish.js accepts the URL of its WASM module in the worker's URL fragment.
async function bundle(){
  const [js,wasm]=await Promise.all(['js','wasm'].map(async ext=>{
    const result=await fetch(asset(engine+'.'+ext))
    if(!result.ok)throw Error('Не удалось прочитать движок')
    return new Blob([await result.arrayBuffer()],{type:ext==='wasm'?'application/wasm':'text/javascript'})
  }))
  return URL.createObjectURL(js)+'#'+encodeURIComponent(URL.createObjectURL(wasm))
}

export function startEngine(start:(worker:Worker)=>void,failed:()=>void,stopped:()=>boolean){
  const launch=(url:string)=>{
    if(stopped())return
    try{start(new Worker(url))}
    catch{failed()}
  }
  if(location.protocol!=='rokada:'&&import.meta.env?.MODE!=='windows')return launch(asset(engine+'.js'))
  cached??=bundle()
  void cached.then(launch,()=>{cached=undefined;if(!stopped())failed()})
}
