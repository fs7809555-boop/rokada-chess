import { useEffect, useRef, useState } from 'react'
import { windows } from '../desktop/win'
import { Check, Download, FileCheck, FileUp, LoaderCircle, RefreshCw, ShieldCheck } from 'lucide-react'
import { exportText, maxBytes, parseBackup, restore, type Backup } from '../core/backup'
import { automatic, beforeRestart, connectProfile, disconnectProfile, saveProfile, sendChunks } from '../core/autoProfile'
import { compressCopy, prettySize } from '../core/portable'
import { duration, localDate } from '../core/chess'
import { totalPassed } from '../school/progress'
import { Sheet, Toggle } from '../ui/Common'

function Summary({data}:{data:Backup}){
  const c=data.play.career
  const games=c.levels.reduce((n,k)=>n+k.draws+k.wins+k.losses,c.local)
  return <div className="backup-summary">
    <strong><FileCheck size={18}/>{data.options.name} · {new Date(data.created).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'})}</strong>
    <div><small>Партии</small><b>{games}</b></div>
    <div><small>Уроки курса</small><b>{totalPassed(data.school,'l:')}</b></div>
    <div><small>Решённые задачи</small><b>{totalPassed(data.school,'p:')}</b></div>
    <div><small>Время игры и учёбы</small><b>{duration(c.total+data.school.total,true)}</b></div>
  </div>
}

function LinkedFile({blocked}:{blocked:boolean}){
  const {enabled,at,bytes,name,error,busy}=automatic.use()
  if(!window.RokadaProfile)return null
  return <section className="backup-auto">
    <h3><ShieldCheck size={20}/>{enabled?'Автокопия включена':'Автокопия на телефоне'}</h3>
    {enabled?<><strong>{name}</strong>
      <small>{new Date(at).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'})} · {prettySize(bytes)}</small>
      <small>После отключения файл останется на телефоне. Для переустановки дождитесь обновления даты копии.</small>
      <div className="button-pair">
        <button className="soft-btn" onClick={disconnectProfile} disabled={busy||blocked}>Отключить</button>
        <button className="primary" onClick={saveProfile} disabled={busy||blocked||error==='changed'}>
          <RefreshCw className={busy?'spin':''} size={16}/>Обновить</button>
      </div>
    </>:<>
      <small>Выберите место в «Документах» или «Загрузках». Рокада будет обновлять один сжатый файл при изменениях и при сворачивании.</small>
      <button className="soft-btn full" onClick={connectProfile} disabled={busy||blocked}>
        {busy?<LoaderCircle className="spin"/>:<ShieldCheck/>}Включить автокопию</button>
    </>}
    {error&&<small className="file-alert" role="alert">{error==='changed'?
      'Файл изменён вне Рокады. Он сохранён без изменений. Выберите новый файл для автокопии.':
      'Не удалось сохранить автокопию. Проверьте доступ к файлу и свободное место.'}</small>}
  </section>
}

const badFile='Не удалось проверить файл. Выберите целую копию JSON из Рокады 2.0 или 2.1.'
export default function BackupView({close}:{close:()=>void}){
  const picker=useRef<HTMLInputElement>(null)
  const [busy,working]=useState(false)
  const [message,notify]=useState('')
  const [data,preview]=useState<Backup>()
  const [plain]=useState(exportText)
  const [small,packed]=useState('')
  const [compress,toggle]=useState(true)
  const auto=automatic.use()
  useEffect(()=>{
    let current=true
    compressCopy(plain).then(text=>{if(current)packed(text)}).catch(()=>{if(current)toggle(false)})
    return ()=>{current=false}
  },[plain])
  const text=compress&&small?small:plain
  const size=prettySize(new Blob([text]).size)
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
    const blob=new Blob([text],{type:'application/json'})
    if(blob.size>maxBytes){notify('Копия больше 6 МБ.');return}
    const files=window.RokadaFiles
    if(files){
      working(true)
      try{
        files.clear()
        sendChunks(text,part=>files.addChunk(part))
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
    beforeRestart()
    try{sessionStorage.setItem('rokada.restored','1')}catch{ /* optional confirmation */ }
    if(window.RokadaNative)window.RokadaNative.restart()
    else window.location.reload()
  }
  return <Sheet title={data?'Заменить прогресс?':'Резервная копия'} close={close} className="backup">
    {data?<><Summary data={data}/>
      <p>Профиль, настройки, партии и школа на этом устройстве будут заменены данными из файла. Рокада перезапустится. Чат останется прежним.</p>
      {auto.enabled&&<p>Запись автокопии отключится. Прежний файл останется на телефоне.</p>}
      <div className="button-pair"><button className="soft-btn" onClick={()=>{preview(undefined);notify('')}}>Отмена</button>
        <button className="primary" disabled={busy||auto.busy} onClick={confirm}><Check size={19}/>Заменить</button></div></>:
    <>
      <div className="copy-intro"><span><FileCheck size={20}/>Профиль и прогресс</span><strong>{size}</strong></div>
      <small>Включает настройки, статистику, партии, уроки и избранное. Чат остаётся на устройстве.</small>
      {small&&<Toggle label="Сжимать файл" value={compress} change={()=>toggle(!compress)}/>}
      <button className="primary full" disabled={busy||(!small&&compress)} onClick={save}><Download size={19}/>Сохранить в файл</button>
      <button className="soft-btn full" disabled={busy} onClick={load}><FileUp size={19}/>Выбрать копию</button>
      <input type="file" hidden ref={picker} accept=".json,application/json" aria-label="Файл резервной копии" onChange={async e=>{
        const file=e.target.files?.[0]
        if(!file)return
        e.target.value=''
        if(file.size>maxBytes){notify('Максимальный размер файла — 6 МБ.');return}
        try{await check(await file.text())}catch{notify(badFile)}
      }}/>
    </>}
    {busy&&<div className="backup-status"><LoaderCircle size={20} className="spin"/>Подготовка…</div>}
    {message&&<div className="backup-status" role="status">{message}</div>}
    {!data&&<>
      <LinkedFile blocked={busy}/>
      {windows?<small>Прогресс сохраняется в вашем профиле Windows. При замене EXE он останется на компьютере. Чтобы перенести данные на телефон или другой ПК, сохраните файл и откройте его там через «Выбрать копию».</small>:
      <small>После переустановки нажмите «Выбрать копию», откройте сохранённый файл и подтвердите замену.{window.RokadaProfile?' При необходимости снова включите автокопию.':''}</small>}
      <small>Храните файл в надёжном месте. Сжатие не защищает данные паролем.</small>
    </>}
  </Sheet>
}
