import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BotMessageSquare, ChartNoAxesColumn, ChessKnight, LoaderCircle } from 'lucide-react'
import { lazy, Suspense } from 'react'
import { Game } from './pages/Game'
import { Setup, Preferences } from './pages/Setup'
import { Stats } from './pages/Stats'
import { unlock } from './core/audio'
import { session, type Completed } from './core/match'
import { useStorageWarning } from './core/storage'
import './style.css'

const Coach = lazy(() => import('./pages/Coach').then(m => ({ default:m.Coach })))
const tabs = [
  { id:'game', title:'Игра', icon:ChessKnight },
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
  useEffect(() => {
    const timer = setInterval(() => session.tick(), 200)
    function suspend() {
      resumeOnClose.current = false
      if (session.game.turns.length || session.game.side === 'b') session.pause()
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
      if (dialog) close()
      else if (detail) setDetail(null)
      else if (clearChat) setClearChat(false)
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
  return <div className="app">
    {warn && <div role="alert" className="warning">Мало места. Прогресс может не сохраниться.</div>}
    {tab === 'game' && <Game setup={() => open('new')} settings={() => open('settings')} hasDialog={!!dialog} stats={() => switchTo('stats')}
      coachArrow={arrow} clearArrow={() => setArrow('')}/>}
    {tab === 'coach' && <Suspense fallback={<div className="loading"><LoaderCircle className="spin"/></div>}>
      <Coach clear={clearChat} setClear={setClearChat} showMove={s => {
        session.set({ hints:session.game.hints+1 }); session.resume(); setArrow(s); setTab('game')
      }}/>
    </Suspense>}
    {tab === 'stats' && <Stats detail={detail} open={setDetail}/>}
    <nav aria-label="Разделы"><div>{tabs.map(({id,title,icon:Icon}) =>
      <button key={id} onClick={() => switchTo(id)} aria-current={tab === id ? 'page' : undefined}>
        <span><Icon size={24} strokeWidth={tab === id ? 2.4:2}/></span>{title}
      </button>)}</div></nav>
    {dialog === 'settings' && <Preferences close={close}/>}
    {dialog === 'new' && <Setup match={session.game} start={game => { setDialog(null); setArrow(''); session.start(game) }} close={close}/>}
  </div>
}
createRoot(document.getElementById('root')!).render(<App/>)
