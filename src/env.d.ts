declare const __VERSION__: string
interface Window {
  RokadaNative?: {
    share(data: string): void
    restart(): void
    pulse(): void
    close(): void
  }
  RokadaFiles?: {
    save():void
    load():void
    addChunk(s:string):boolean
    readChunk(offset:number):string
    clear():void
  }
  rokadaFileResult?:(status:'cancel'|'saved'|'ready'|'error')=>void
  rokadaBack?: () => void
  rokadaSuspend?: () => void
}
