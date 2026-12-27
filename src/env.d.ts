declare const __VERSION__: string
interface Window {
  RokadaNative?: {
    share(data: string): void
    restart(): void
    bars(color:string,light:boolean):void
    keepAwake(active:boolean):void
    night():boolean
    pulse(): void
    close(): void
  }
  RokadaProfile?: {
    info():string
    clear():void
    append(chunk:string):boolean
    connect():void
    update():void
    disconnect():void
  }
  rokadaProfileResult?:(status:'cancel'|'saved'|'changed'|'error')=>void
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
