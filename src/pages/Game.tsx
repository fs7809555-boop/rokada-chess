import { Scene } from '../ui/Scene'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Chess, type Color, type PieceSymbol } from 'chess.js'
import { ArrowLeftRight, ChevronDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Clock3, Flag, History, Lightbulb, LoaderCircle, Pause, Play, RefreshCcw, Settings2, Swords, Timer, Trophy, Undo2, Volume2, VolumeX, X } from 'lucide-react'
import { bots, colorName, controls, duration, material, minutes, moveTitle, other, position, scoreText, toMove } from '../core/chess'
import { canUndo, engineTurn, session, type Match } from '../core/match'
import { chooseBotMove, search } from '../core/engine'
import { configure, options } from '../core/storage'
import { windows } from '../desktop/win'
import { tap } from '../core/audio'
import { Board } from '../ui/Board'
import { Avatar, IconButton } from '../ui/Common'
import { Mark, Piece } from '../ui/Piece'
import { Notice, PauseOverlay } from './Setup'

type Actions = { setup: () => void, settings: () => void, stats: () => void, review: () => void, coachArrow?: string, clearArrow: () => void, hasDialog: boolean }
function Clock({ match, color, active }: { match: Match, color: Color, active: boolean }) {
  const [, tick] = useState(0)
  useEffect(() => {
    if (!active || !session.running || !match.clock) return
    const id = setInterval(() => tick(n => n + 1), 200)
    return () => clearInterval(id)
  }, [match.paused, active, match.clock, match.turns, match.result])
  const sec = Math.ceil(session.clocks()[color] / 1000)
  const timed = controls[match.clock].min !== 0
  return <div className={'time' + (active ? ' active' : '') + (timed && sec < 30 ? ' low' : '')}>
    {timed ? <><Clock3 size={17} strokeWidth={2.25}/>{minutes(sec)}</> : <span aria-label="Без часов" className="infinity">∞</span>}
  </div>
}

function Seat({ color, match, opponent, taken, balance, setup, settings }: {
  color: Color, match: Match, opponent: boolean, taken: PieceSymbol[], balance:number,
  setup: () => void, settings: () => void
}) {
  const prefs = options.use()
  const computer = match.mode === 'bot' && opponent
  const bot = bots[match.level]
  const active = color === session.board.turn() && !match.result
  const name = computer ? bot.name : match.mode === 'local' ? colorName(color) : prefs.name
  const status = match.result ? !match.result.winner ? 'Ничья' : match.result.winner === color ? 'Победа' : 'Поражение' :
    match.paused ? 'Пауза' :
    active && session.board.isCheck() ? 'Шах!' :
    computer ? active ? 'Думает' : bot.level :
    active ? match.mode === 'local' ? 'Ходите' : 'Ваш ход' : colorName(color)
  return <div className={'seat' + (active && !match.paused ? ' active' : '')}>
    <button className="seat-profile" onClick={computer || match.mode === 'local' ? setup : settings}>
      <span className="portrait" data-initial={name.slice(0,1).toLocaleUpperCase('ru-RU')}><Avatar id={computer ? match.level : match.mode === 'local' ? color === 'w' ? 6 : 4 : prefs.portrait} size={46}/>
        <i className={'color-pin ' + color}/></span>
      <span className="seat-caption">
        <b>{name}{computer && <ChevronDown size={16} strokeWidth={2.5}/>}</b>
        <small aria-live="polite">{!computer && active && !match.paused && <i className="live-dot"/>}{status}
          {computer && active && !match.paused && <span className="thinking-beads" aria-hidden><i/><i/><i/></span>}</small>
      </span>
    </button>
    <div className="captured">{taken.map((type,i) => <Piece key={i} type={type} color={other(color)}/>)}
      {balance > 0 && <span>+{balance}</span>}</div>
    <Clock match={match} color={color} active={active && !match.paused}/>
  </div>
}

function Moves({ match, select, index, stop }: {match: Match, select: (i:number) => void, index: number | null, stop: () => void}) {
  const bar = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const strip = bar.current
    if (!strip) return
    function follow(){
      if (!strip)return
      if (index === null) {
        strip.scrollLeft = strip.scrollWidth
        if(windows)strip.scrollTop = strip.scrollHeight
      } else {
        const current = strip.querySelector<HTMLElement>('.now')
        strip.scrollLeft = current ? current.offsetLeft - strip.clientWidth/2 : 0
        if(windows)strip.scrollTop = current ? current.offsetTop - strip.clientHeight/2 : 0
      }
    }
    follow()
    if (!windows) return
    const observer = new ResizeObserver(follow)
    observer.observe(strip)
    return ()=>observer.disconnect()
  }, [match.turns, index])
  return <div className="notation">
    <button aria-label={index !== null ? 'Завершить просмотр' : 'Просмотреть ходы'} onClick={() => index !== null ? stop() : select(0)}
      disabled={!match.turns.length}>{index !== null ? <X size={18}/> : <History size={17}/>}</button>
    <div className="movelist" ref={bar}>
      {match.turns.length === 0 ? <span className="before-move">Нажмите на фигуру, чтобы сделать ход</span> :
        match.turns.map((m,i) => <button key={i} className={(index ?? match.turns.length) === i + 1 ? 'now' : ''} onClick={() => select(i+1)}>
          {i % 2 === 0 && <em>{i/2 + 1}.</em>}{m.san}</button>)}
    </div>
    {match.result && <b className="result-score">{scoreText(match.result)}</b>}
  </div>
}

export function ReplayButtons({ index, max, go, end }: { index:number, max:number, go:(i:number) => void, end?:()=>void }) {
  return <div className="replay-controls">
    <IconButton label="К началу" disabled={!index} onClick={() => go(0)}><ChevronsLeft/></IconButton>
    <IconButton label="Предыдущий ход" disabled={!index} onClick={() => go(index - 1)}><ChevronLeft/></IconButton>
    {end ? <button className="primary" onClick={end}>К игре</button> : <b>{index} / {max}</b>}
    <IconButton label="Следующий ход" disabled={index >= max} onClick={() => go(index+1)}><ChevronRight/></IconButton>
    <IconButton label="В конец" disabled={index >= max} onClick={() => go(max)}><ChevronsRight/></IconButton>
  </div>
}

function Result({ match, again, study, hide }: {match: Match, again: () => void, study: () => void, hide: () => void}) {
  const r = match.result!
  const victory = !!r.winner && (match.mode === 'local' || r.winner === match.side)
  const verdict = !r.winner ? 'Ничья' : match.mode === 'local' ? (colorName(r.winner) + ' победили') : victory ? 'Победа!' : 'Поражение'
  return <div className="board-overlay result">
    <IconButton label="Посмотреть позицию" className="corner" onClick={hide}><X size={20}/></IconButton>
    {victory ? <Trophy size={40} className="gold"/> : r.winner ? <Flag size={33}/> : <ArrowLeftRight size={35}/>}
    <h2>{verdict}</h2><b>{r.why} · {scoreText(r)}</b>
    <p>{Math.ceil(match.turns.length/2)} ход. · {duration(match.played, true)}</p>
    <div className="button-pair"><button className="soft-btn" onClick={study}>Разбор</button>
      <button className="primary" onClick={again}>Ещё раз</button></div>
  </div>
}

export function Game({ setup, settings, stats, review, coachArrow, clearArrow, hasDialog }: Actions) {
  const prefs = options.use()
  const { match: m } = session.state.use()
  const [hint, setHint] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [index, setIndex] = useState<number | null>(null)
  const [hideResult, setHideResult] = useState(false)
  const previous = useRef(false)
  const hintJob = useRef<AbortController | null>(null)
  const pos = session.board
  const fen = pos.fen()
  const botTurn = engineTurn(m, pos.turn())
  const bottom: Color = m.flipped ? 'b' : 'w'
  const top = other(bottom)
  const history = useMemo(() => m.turns.map(t => t.lan), [m.turns])
  const taken = useMemo(() => session.piecesTaken(index ?? history.length), [history,index])
  const historic = useMemo(() => index === null ? null : position(history.slice(0,index)), [history,index])
  const balance = material(historic ?? pos, 'w') - material(historic ?? pos, 'b')
  function move(lan: string, computer = false) {
    const play = session.play(lan, computer, options.get().rotate)
    if (play) {
      tap(!!play.captured, session.board.isCheck())
      setHint(''); setMessage(''); clearArrow()
    }
  }
  useEffect(() => {
    if (!botTurn || m.paused || hasDialog || m.result) return
    const abort = new AbortController()
    const clock = { minutes:controls[m.clock].min, left:session.clocks()[pos.turn()], spent:m.thinking, pace:prefs.pace }
    void chooseBotMove(fen,history,m.level,abort.signal,clock)
      .then(best => {
        if (!abort.signal.aborted && session.game.id === m.id && session.board.fen() === fen && best) move(best, true)
      }).catch(() => { if (!abort.signal.aborted) setMessage('Не получилось рассчитать ход. Поставьте партию на паузу и продолжите.') })
    return () => abort.abort()
  }, [m.id, m.level, m.paused, m.result, fen, history, botTurn, hasDialog, prefs.pace])
  useEffect(() => {
    setHint(''); setLoading(false); setMessage('')
    return () => hintJob.current?.abort()
  }, [fen, m.id, m.paused, m.result])
  useEffect(() => {
    if (!message) return
    const id = setTimeout(() => setMessage(''), 4300)
    return () => clearTimeout(id)
  }, [message])
  useEffect(() => {
    setIndex(null)
    setHideResult(false)
  }, [m.id, m.result])
  async function ask() {
    if (hint || coachArrow) { setHint(''); clearArrow(); setMessage(''); return }
    const job = new AbortController()
    hintJob.current = job
    setLoading(true)
    try {
      const analysis = await search({ fen, history, signal:job.signal })
      if (job.signal.aborted || session.board.fen() !== fen || m.id !== session.game.id || !analysis.best) return
      setHint(analysis.best)
      setMessage(moveTitle(new Chess(fen).move(toMove(analysis.best))))
      session.set({ hints: session.game.hints + 1 })
    } catch { if (!job.signal.aborted) setMessage('Не удалось получить подсказку') }
    finally { if (!job.signal.aborted) setLoading(false) }
  }
  function select(i:number) {
    if (index === null) previous.current = !session.game.paused
    if (!m.result) session.pause()
    setIndex(i)
  }
  function stop() {
    setIndex(null)
    if (previous.current && !m.result) session.resume()
  }
  const seat = (c:Color) => <Seat color={c} match={m} opponent={c !== m.side} taken={taken[c]}
    balance={c === 'w' ? balance : -balance} setup={setup} settings={settings}/>
  const paused = m.paused && index === null && !m.result
  const current = (index ?? history.length) - 1
  const showEnd = index === null && m.result && !hideResult && !hasDialog
  return <main className="game-screen">
    <header className="sky">
      <Scene/>
      <div className="brand"><Mark/>Рокада</div>
      <div className="sky-actions">
        <IconButton label={prefs.sound ? 'Отключить звук' : 'Включить звук'} onClick={() => configure({ sound:!prefs.sound })}>
          {prefs.sound ? <Volume2/> : <VolumeX/>}</IconButton>
        <IconButton label="Настройки" onClick={settings}><Settings2/></IconButton>
      </div>
    </header>
    <section className="game-lane">
      {seat(top)}
      <div className="game-stage">
        <Board fen={historic?.fen() ?? fen} last={history[current]} flipped={m.flipped} onMove={lan => move(lan)}
          arrow={!historic && !paused && !m.result ? hint || coachArrow : undefined} disabled={!!historic || botTurn || !!m.result || m.paused}/>
        {paused && !hasDialog && <PauseOverlay onResume={() => session.resume()} onEnd={draw => session.finish(draw)}
          newGame={setup} isLocal={m.mode === 'local'} started={!!m.turns.length}/>}
        {showEnd && <Result match={m} again={() => session.start(m)} hide={() => setHideResult(true)} study={review}/>}
        {message && !paused && !hasDialog && <Notice text={message} close={() => setMessage('')}/>}
      </div>
      {seat(bottom)}
    </section>
    <section className="game-actions">
      <div className="match-meta"><h2>{m.mode === 'bot' ? 'Игра с ботом' : 'Игра вдвоём'}</h2>
        <small><Timer size={16}/> {controls[m.clock].label} · {m.mode === 'bot' ? bots[m.level].level : 'Одна доска'}</small></div>
      <Moves match={m} index={index} select={select} stop={stop}/>
      {index !== null ? <ReplayButtons index={index} max={history.length} go={select} end={stop}/> :
        <div className="tools">
          <IconButton label="Отменить ход" disabled={!canUndo(m) || m.paused} onClick={() => {session.undo(prefs.rotate); clearArrow()}}><Undo2/></IconButton>
          <IconButton label="Подсказка" className={hint || coachArrow ? 'lit' : ''} disabled={loading || !!m.result || botTurn || m.paused} onClick={ask}>
            {loading ? <LoaderCircle className="spin"/> : <Lightbulb/>}</IconButton>
          <IconButton label="Перевернуть доску" onClick={() => session.set({flipped:!m.flipped})}><RefreshCcw/></IconButton>
          {m.result ? <IconButton label="История партий" onClick={stats}><History/></IconButton> :
            <IconButton label={paused?'Продолжить игру':'Пауза'} onClick={() => paused ? session.resume() : session.pause()}>
              {paused ? <Play fill="currentColor"/> : <Pause fill="currentColor" size={21}/>}</IconButton>}
          <button className="primary" onClick={setup}><Swords/>Новая игра</button>
        </div>}
    </section>
  </main>
}
