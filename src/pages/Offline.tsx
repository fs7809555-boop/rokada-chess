import { CloudOff, CloudCheck, LoaderCircle, RefreshCw, Share } from 'lucide-react'
import { cacheGame, offline, updateGame } from '../core/offline'

export function Offline(){
  const status=offline.use()
  const standalone=window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator&{standalone?:boolean}).standalone
  return <section className="offline-info">
    <strong role="status">{status==='ready'?<><CloudCheck size={18}/>Готово для игры без интернета</>:
      status==='waiting'?<><LoaderCircle size={18} className="spin"/>Сохраняем игру на устройстве…</>:
      status==='failed'?<><CloudOff size={18}/>Офлайн-копия недоступна</>:
      <><RefreshCw size={18}/>Доступно обновление</>}</strong>
    {!standalone&&<small>На iPhone откройте ссылку в Safari и нажмите <Share size={15}/> «Поделиться» → «На экран Домой». Первый запуск с иконки сделайте с интернетом.</small>}
    <small>Перед удалением или сменой браузера сохраните прогресс в файл. В Safari и с экрана «Домой» хранилища могут различаться.</small>
    {status==='upgrade'&&<button className="soft-btn full" onClick={updateGame}>Обновить и перезапустить</button>}
    {status==='failed'&&<button className="soft-btn full" onClick={()=>{offline.set('waiting');void cacheGame()}}>Попробовать ещё раз</button>}
  </section>
}
