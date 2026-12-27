import { useEffect, useRef, useState } from 'react'
import { Check, Download, FileCheck, FileUp, LoaderCircle } from 'lucide-react'
import { exportText, maxBytes, parseBackup, restore, type Backup } from '../core/backup'
import { duration, localDate } from '../core/chess'
import { totalPassed } from '../school/progress'
import { Sheet } from '../ui/Common'

function Summary({data}:{data:Backup}){
  const c=data.play.career
  const games=c.levels.reduce((n,k)=>n+k.draws+k.wins+k.losses,c.local)
  return <div className="backup-summary">
    <strong><FileCheck size={18}/>{data.options.name} · {new Date(data.created).toLocaleDateString('ru-RU')}</strong>
    <div><small>Партии</small><b>{games}</b></div>
    <div><small>Уроки курса</small><b>{totalPassed(data.school,'l:')}</b></div>
    <div><small>Решённые задачи</small><b>{totalPassed(data.school,'p:')}</b></div>
    <div><small>Время игры и учёбы</small><b>{duration(c.total+data.school.total,true)}</b></div>
  </div>
}
const badFile='Не удалось проверить файл. Выберите целую копию в формате JSON из Рокады 2.0.'
export default function BackupView({close}:{close:()=>void}){
  const picker=useRef<HTMLInputElement>(null)
  const [busy,working]=useState(false)
  const [message,notify]=useState('')
  const [data,preview]=useState<Backup>()
  async function check(text:string){
    working(true);notify('')
    try{preview(await parseBackup(text))}
    catch{notify(badFile)}
    finally{working(false)}
  }
  useEffect(()=>{
    const files=window.RokadaFiles
    if(!files)return
    window.rokadaFileResult=status=>{
      working(false)
      if(status==='saved')notify('Копия сохранена.')
      else if(status==='cancel')notify('')
      else if(status==='ready'){
        try{
          let text=''
          while(text.length<=maxBytes){
            const part=files.readChunk(text.length)
            if(!part)break
            text+=part
          }
          void check(text)
        }catch{notify(badFile)}
        finally{files.clear()}
      }else notify('Ошибка чтения или записи. Проверьте свободное место и размер файла.')
    }
    return ()=>{delete window.rokadaFileResult;files.clear()}
  },[])
  function save(){
    notify('')
    const text=exportText()
    const blob=new Blob([text],{type:'application/json'})
    if(blob.size>maxBytes){notify('Копия больше 6 МБ.');return}
    const files=window.RokadaFiles
    if(files){
      working(true)
      try{
        files.clear()
        for(let i=0;i<text.length;){
          let end=Math.min(text.length,i+32768)
          if(end<text.length && (text.codePointAt(end-1)||0)>65535)end--
          if(!files.addChunk(text.slice(i,end)))throw Error()
          i=end
        }
        files.save()
      }catch{files.clear();working(false);notify('Не удалось создать файл.')}
      return
    }
    const a=document.createElement('a')
    a.href=URL.createObjectURL(blob)
    a.download='rokada-'+localDate()+'.json'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  }
  function load(){
    notify('')
    if(window.RokadaFiles){
      working(true)
      window.RokadaFiles.load()
    }else picker.current?.click()
  }
  function confirm(){
    if(!data)return
    try{restore(data)}
    catch{notify('Не удалось записать копию. Проверьте свободное место.');return}
    working(true)
    try{sessionStorage.setItem('rokada.restored','1')}catch{ /* optional confirmation */ }
    if(window.RokadaNative)window.RokadaNative.restart()
    else window.location.reload()
  }
  return <Sheet title={data?'Заменить прогресс?':'Резервная копия'} close={close} className="backup">
    {data?<><Summary data={data}/>
      <p>Профиль, настройки, партии и школа на этом устройстве будут заменены данными из файла. Приложение перезапустится. Чат останется прежним.</p>
      <div className="button-pair"><button className="soft-btn" onClick={()=>{preview(undefined);notify('')}}>Отмена</button>
        <button className="primary" disabled={busy} onClick={confirm}><Check size={19}/>Заменить</button></div></>:
    <>
      <p>Сохраните профиль, настройки, партии, избранное и прогресс школы. На другом устройстве откройте этот файл в настройках Рокады.</p>
      <button className="primary full" disabled={busy} onClick={save}><Download size={19}/>Сохранить в файл</button>
      <button className="soft-btn full" disabled={busy} onClick={load}><FileUp size={19}/>Выбрать копию</button>
      <input type="file" hidden ref={picker} accept=".json,application/json" aria-label="Файл резервной копии" onChange={async e=>{
        const file=e.target.files?.[0]
        if(!file)return
        e.target.value=''
        if(file.size>maxBytes){notify('Максимальный размер файла — 6 МБ.');return}
        try{await check(await file.text())}catch{notify(badFile)}
      }}/>
      <small>Файл JSON содержит ваше имя и историю игр. Храните его в надёжном месте. Чат и временные оценки движка в копию не входят.</small>
    </>}
    {busy&&<div className="backup-status"><LoaderCircle size={20} className="spin"/>Подготовка…</div>}
    {message&&<div className="backup-status" role="status">{message}</div>}
  </Sheet>
}
