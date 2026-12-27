import { useMemo, useState } from 'react'
import { Award, ChartLine, GraduationCap, ScanSearch, CalendarDays, Check, Clock3, Copy, Flame, History, RefreshCcw, Share2, Swords, Trophy } from 'lucide-react'
import { bots, initial, colorName, controls, duration, formatDate, localDate, position, scoreText } from '../core/chess'
import { pgn, session, sums, type Completed } from '../core/match'
import { Avatar, IconButton, PageHeader, Row, Sheet } from '../ui/Common'
import { Board } from '../ui/Board'
import { ReplayButtons } from './Game'
import { study, totalPassed } from '../school/progress'
import type { Screen } from '../school/nav'
import './stats.css'
type Learn = (screen:Screen)=>void

function verdict(g:Completed) {
  return !g.result.winner ? 'Ничья' : g.mode === 'local' ? colorName(g.result.winner) + ' победили' : g.result.winner === g.side ? 'Победа' : 'Поражение'
}
function Replay({ game, close, learn }: { game: Completed, close: () => void, learn:Learn }) {
  const [i, go] = useState(game.moves.length)
  const [flip, setFlip] = useState(game.side === 'b')
  const [copied, setCopied] = useState(false)
  const [manual, setManual] = useState(false)
  const fen = useMemo(() => position(game.moves.slice(0,i)).fen(), [game,i])
  const sans = useMemo(() => position(game.moves).history(), [game])
  function share() {
    const text = pgn(game)
    if (window.RokadaNative) { window.RokadaNative.share(text); return }
    if (!navigator.clipboard) { setManual(true); return }
    void navigator.clipboard.writeText(text).then(() => setCopied(true)).catch(() => setManual(true))
  }
  return <Sheet title="Разбор партии" close={close} className="replay">
    <div className="replay-head"><div className="grow">
      <b>{verdict(game)} · {scoreText(game.result)}</b>
      <small>{game.result.why} · {game.mode === 'local' ? 'Вдвоём' : bots[game.level].name} · {controls[game.clock].label}</small>
    </div><IconButton label="Повернуть доску" onClick={() => setFlip(!flip)}><RefreshCcw size={19}/></IconButton></div>
    <Board fen={fen} last={game.moves[i-1]} flipped={flip}/>
    <ReplayButtons index={i} max={game.moves.length} go={go}/>
    <div className="button-pair replay-extra">
      <button className="soft-btn" onClick={()=>learn({kind:'lab',seed:{start:initial,moves:game.moves,index:i,side:game.side,title:'Позиция из партии'}})}><ScanSearch size={19}/>Позиция</button>
      <button className="primary" disabled={!game.moves.length} onClick={()=>learn({kind:'audit',game:{
        id:game.id,title:game.mode==='bot'?bots[game.level].name:'Игра вдвоём',start:initial,moves:game.moves,side:game.mode==='bot'?game.side:undefined
      }})}><ChartLine size={19}/>Вся партия</button>
    </div>
    <div className="pgn-list">{sans.map((san,idx) => <button key={idx} className={idx+1 === i ? 'now':''} onClick={() => go(idx+1)}>
      {idx%2 === 0 && <em>{idx/2+1}.</em>}{san}</button>)}</div>
    <small>{duration(game.played,true)} · Подсказок {game.hints} · Отмен {game.undos}</small>
    <button className="soft-btn full" onClick={share}>{window.RokadaNative ? <><Share2/>Поделиться PGN</> :
      copied ? <><Check/>PGN скопирован</> : <><Copy/>Скопировать PGN</>}</button>
    {manual && <textarea aria-label="Запись PGN" readOnly value={pgn(game)} onFocus={e => e.target.select()}/>}
  </Sheet>
}
export function Stats({ detail, open, learn }: { detail: Completed | null, open: (item:Completed | null) => void, learn:Learn }) {
  const school=study.use()
  const { career } = session.state.use()
  const { wins, draws, losses } = sums(career)
  const finished = wins + draws + losses
  const days = Array.from({length:7},(_,i) => {
    const date = new Date()
    date.setDate(date.getDate() - 6 + i)
    return { day:['Вс','Пн','Вт','Ср','Чт','Пт','Сб'][date.getDay()], time:career.daily[localDate(date)] || 0 }
  })
  const max = Math.max(1000, ...days.map(d => d.time))
  const [all, setAll] = useState(false)
  const any = career.levels.some(s => s.wins + s.losses + s.draws > 0)
  return <main className="page stats">
    <PageHeader title="Статистика" end={<span className="header-chip"><Swords size={16}/>{finished+career.local}</span>}/>
    <section className="panel results-panel">
      <div className="heading"><span><Trophy size={20} className="gold"/>Против ботов</span><small>{finished} игр.</small></div>
      <div className="result-chart">
        <div className={'donut' + (!finished ? ' empty' : '')} style={{ backgroundImage: finished ?
          'conic-gradient(var(--mint) 0 ' + (wins/finished*100) + '%, #a697df 0 ' + ((wins+draws)/finished*100) + '%, #f18289 0)' : undefined }}>
          <div>{finished ? Math.round(wins/finished*100) + '%' : '—'}<small>побед</small></div>
        </div>
        <div className="legend">{['Победы','Ничьи','Поражения'].map((l,i) =>
          <span key={l}><i/>{l}<b>{[wins,draws,losses][i]}</b></span>)}</div>
      </div>
      <div className="kpis"><div><Clock3/><b>{duration(career.total)}</b><small>За доской</small></div>
        <div><Flame/><b>{career.bestRun}</b><small>Побед подряд</small></div>
        <div><Swords/><b>{career.local}</b><small>Игр вдвоём</small></div>
      </div>
    </section>
    <section className="panel activity">
      <div className="heading"><span><CalendarDays className="lav" size={20}/>Последние 7 дней</span><small>{duration(days.reduce((n,d)=>n+d.time,0))}</small></div>
      <div className="bars-week">{days.map((d,i) => <div key={i}>
        <small>{d.time > 0 ? duration(d.time) : ''}</small>
        <i style={{ height: Math.max(5, d.time/max*62) }} className={d.time > 0 ? 'filled' : ''}/><b>{d.day}</b>
      </div>)}</div>
    </section>
    <button className="school-stat panel" onClick={()=>learn({kind:'progress'})}>
      <span className="heading"><span><GraduationCap size={21} className="gold"/>Школа шахмат</span><small>{duration(school.total)}</small></span>
      <div className="kpis"><div><b>{totalPassed(school,'l:')}</b><small>Уроки</small></div>
        <div><b>{totalPassed(school,'p:')}</b><small>Задачи</small></div>
        <div><b>{school.skill}</b><small>Уровень задач</small></div>
      </div>
    </button>
    {any && <section className="panel">
      <div className="heading"><span><Award size={20} className="gold"/>Соперники</span><small>Победы · Ничьи · Потери</small></div>
      {career.levels.map((s,i) => s.wins + s.draws + s.losses > 0 && <div className="rival" key={i}>
        <Avatar id={i} size={36}/><div className="grow"><b>{bots[i].name}</b><small>{bots[i].level}</small></div>
        <span>{s.wins} · {s.draws} · {s.losses}</span></div>)}
    </section>}
    <section className="panel game-history">
      <div className="heading"><span><History size={20} className="lav"/>История партий</span></div>
      {!career.history.length ? <p>Здесь появятся завершённые партии. Можно будет посмотреть каждый ход и сохранить запись PGN.</p> :
        career.history.slice(0,all?100:5).map(g => <Row key={g.id} onClick={() => open(g)}
          icon={<Avatar id={g.mode === 'bot' ? g.level:6} size={40}/>}
          title={(g.mode === 'bot' ? bots[g.level].name+' · ' : '') + verdict(g)} note={formatDate(g.end) + ' · ' + g.result.why}/>)}
      {!all && career.history.length>5 && <button className="soft-btn full" onClick={() => setAll(true)}>Показать все</button>}
    </section>
    {detail && <Replay game={detail} close={() => open(null)} learn={learn}/>}
  </main>
}
