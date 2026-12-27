import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BotMessageSquare, ChartNoAxesColumn, ChessKnight, GraduationCap, LoaderCircle } from 'lucide-react'
import { lazy, Suspense } from 'react'
import { Game } from './pages/Game'
import { Setup, Preferences } from './pages/Setup'
import { Stats } from './pages/Stats'
import { pages } from './core/assets'
import { cacheGame } from './core/offline'
import { unlock } from './core/audio'
import { session, type Completed } from './core/match'
import { useStorageWarning } from './core/storage'
import { startProfile, flushProfile } from './core/autoProfile'
import { stack, pop, openFromTab } from './school/nav'
import './style.css'
import { Presentation } from './ui/Presentation'

const Coach = lazy(() => import('./pages/Coach').then(m => ({ default:m.Coach })))
const School = lazy(() => import('./school/School'))
const tabs = [
  { id:'game', title:'Игра', icon:ChessKnight },
  { id:'school', title:'Школа', icon:GraduationCap },
  { id:'coach', title:'Тренер', icon:BotMessageSquare },
  { id:'stats', title:'Статистика', icon:ChartNoAxesColumn },
] as const
type Tab = typeof tabs[number]['id']

function App() {
  const [tab, setTab] = useState<Tab>('game')
  const [dialog, setDialog] = useState<'new' | 'settings' | null>(null)
  const [detail, setDetail] = useState<Completed | null>(null)
  const [arrow, setArrow] = useState('')
  const [clearChat, setClearChat] = useState(false)
  const resumeOnClose = useRef(false)
  const warn = useStorageWarning()
  useEffect(startProfile,[])
  const [restored,setRestored] = useState(false)
  useEffect(()=>{
    try{
      if(!sessionStorage.getItem('rokada.restored'))return
      sessionStorage.removeItem('rokada.restored')
    }catch{return}
    setRestored(true)
    const timer=setTimeout(()=>setRestored(false),4500)
    return ()=>clearTimeout(timer)
  },[])
  useEffect(() => {
    const timer = setInterval(() => session.tick(), 200)
    function suspend() {
      window.dispatchEvent(new Event('rokada-suspend'))
      resumeOnClose.current = false
      if (session.game.turns.length || session.game.side === 'b') session.pause()
      flushProfile()
    }
    function invisible() { if (document.hidden) suspend() }
    document.addEventListener('visibilitychange', invisible)
    window.addEventListener('pagehide', suspend)
    window.rokadaSuspend = suspend
    document.addEventListener('pointerdown',unlock, { passive:true })
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange',invisible)
      window.removeEventListener('pagehide', suspend)
      document.removeEventListener('pointerdown',unlock)
    }
  },[])
  function open(which: 'new'|'settings') {
    resumeOnClose.current = !session.game.paused
    session.pause()
    setDialog(which)
  }
  function close() {
    setDialog(null)
    if (resumeOnClose.current) session.resume()
  }
  function switchTo(next:Tab) {
    if (tab === next) return
    if (tab === 'game' && (session.game.turns.length || session.game.side === 'b')) session.pause()
    setArrow('')
    setTab(next)
  }
  useEffect(() => {
    function back() {
      if (dialog) {
        if(dialog==='settings'&&!window.dispatchEvent(new Event('settings-back',{cancelable:true})))return
        close()
      }
      else if (detail && tab === 'stats') setDetail(null)
      else if (clearChat) setClearChat(false)
      else if (tab === 'school') {
        if (!window.dispatchEvent(new Event('school-back',{cancelable:true}))) return
        if (stack.get().length>1) pop()
        else switchTo('game')
      }
      else if (tab !== 'game') switchTo('game')
      else if (!session.game.result && session.game.turns.length && !session.game.paused) session.pause()
      else if (window.RokadaNative) window.RokadaNative.close()
      else session.resume()
    }
    function esc(e:KeyboardEvent) { if (e.key === 'Escape') back() }
    window.rokadaBack = back
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown',esc)
  })
  return <Presentation tab={tab}>
    {restored && <div role="status" className="restore-toast">Данные восстановлены</div>}
    {warn && <div role="alert" className="warning">Мало места. Прогресс может не сохраниться.</div>}
    {tab === 'game' && <Game setup={() => open('new')} settings={() => open('settings')} hasDialog={!!dialog} stats={() => switchTo('stats')} review={()=>{
        const recent=session.state.get().career.history.find(g=>g.id===session.game.id)
        setDetail(recent??null)
        switchTo('stats')
      }}
      coachArrow={arrow} clearArrow={() => setArrow('')}/>}
    {tab === 'school' && <Suspense fallback={<div className="loading"><LoaderCircle className="spin"/></div>}><School/></Suspense>}
    {tab === 'coach' && <Suspense fallback={<div className="loading"><LoaderCircle className="spin"/></div>}>
      <Coach learn={screen=>{openFromTab(screen,()=>setTab('coach')); switchTo('school')}} clear={clearChat} setClear={setClearChat} showMove={s => {
        session.set({ hints:session.game.hints+1 }); session.resume(); setArrow(s); setTab('game')
      }}/>
    </Suspense>}
    {tab === 'stats' && <Stats detail={detail} open={setDetail} learn={screen=>{
      openFromTab(screen,()=>setTab('stats'));switchTo('school')
    }}/>}
    <nav aria-label="Разделы"><div>{tabs.map(({id,title,icon:Icon}) =>
      <button key={id} onClick={() => switchTo(id)} aria-current={tab === id ? 'page' : undefined}>
        <span><Icon size={24} strokeWidth={tab === id ? 2.4:2}/></span>{title}
      </button>)}</div></nav>
    {dialog === 'settings' && <Preferences close={close}/>}
    {dialog === 'new' && <Setup match={session.game} start={game => { setDialog(null); setArrow(''); session.start(game) }} close={close}/>}
  </Presentation>
}
if('virtualKeyboard' in navigator){
  const viewport=document.querySelector<HTMLMetaElement>('meta[name=viewport]')
  if(viewport)viewport.content+=', interactive-widget=resizes-content'
}
createRoot(document.getElementById('root')!).render(<App/>)
if(pages){
  if(document.readyState==='complete')void cacheGame()
  else window.addEventListener('load',()=>{void cacheGame()},{once:true})
}
