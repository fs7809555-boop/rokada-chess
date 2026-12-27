import { Scene } from '../ui/Scene'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowUp, LoaderCircle, Trash2 } from 'lucide-react'
import { Renderer } from '@openuidev/react-lang'
import { Avatar, IconButton, PageHeader, Sheet } from '../ui/Common'
import type { Screen } from '../school/nav'
import { linkTarget } from '../school/coachTopics'
import { LearnContext, ShowContext, library } from '../ui/coachLibrary'
import { answer, type ThreadItem } from '../core/coach'
import { session } from '../core/match'
import { read, write } from '../core/storage'
import './coach.css'

const starters = ['Какой ход лучше?', 'Что под боем?', 'Какой план?', 'Как сделать рокировку?', 'Как ходит конь?', 'Как играть королевский гамбит?', 'Как считать варианты?', 'Что такое вилка?']
type Draft = { question:string, program:string }
export function Coach({ showMove, learn, clear, setClear }: { learn:(s:Screen)=>void, showMove:(s:string)=>void, clear:boolean, setClear:(a:boolean)=>void }) {
  const [thread, setThread] = useState<ThreadItem[]>(() => read('coach', []))
  const [pending, setPending] = useState<Draft | null>(null)
  const [text, setText] = useState('')
  const [error,setError] = useState(false)
  const pane = useRef<HTMLDivElement>(null)
  const task = useRef<AbortController | null>(null)
  const fen = session.board.fen()
  useEffect(() => () => task.current?.abort(), [])
  useEffect(() => { if (pane.current) pane.current.scrollTop = pane.current.scrollHeight }, [pending,thread])
  async function send(input:string) {
    const question = input.trim().slice(0,200)
    if (!question || pending || task.current) return
    const job = new AbortController()
    task.current = job
    setError(false); setText(''); setPending({question, program:''})
    try {
      const match = session.game
      const response = await answer(question, fen, job.signal, match.mode === 'bot' ? match.side : session.board.turn())
      if (job.signal.aborted) return
      const lines = response.split('\n')
      for (let i=2; i<=lines.length; i++) {
        if (job.signal.aborted) return
        setPending({question, program:lines.slice(0,i).join('\n')})
        await new Promise(resolve => setTimeout(resolve,85))
      }
      if (job.signal.aborted) return
      const next = [...thread, {question,response,fen,key:Date.now()}].slice(-30)
      write('coach', next)
      setThread(next)
    } catch (reason) {
      if (!job.signal.aborted) { console.error(reason); setError(true) }
    } finally {
      if (!job.signal.aborted) setPending(null)
      task.current = null
    }
  }
  function submit(e: FormEvent) { e.preventDefault(); void send(text) }
  function openLesson(key:string) {
    const target=linkTarget(key)
    if(target)learn(target)
  }
  return <main className="coach">
    <PageHeader title="Тренер" end={!!thread.length && <IconButton label="Очистить диалог" disabled={!!pending} onClick={() => setClear(true)}><Trash2 size={19}/></IconButton>}/>
    <div className="chat-pane" ref={pane}>
      <div className="coach-intro">
      <Scene/>
        <Avatar id={7} size={62}/><div><h2>Мастер Лев</h2><small><i className="live-dot"/>Локальный тренер</small></div>
      </div>
      <p className="chat-hint">Разберём вашу позицию? Могу проверить угрозы, подсказать ход или подобрать урок по вашему вопросу.</p>
      {!thread.length && !pending && <div className="starters">
        {starters.map(s=><button key={s} onClick={() => void send(s)}>{s}</button>)}
      </div>}
      <LearnContext.Provider value={pending?null:openLesson}>
      {thread.map(t => <div key={t.key} className="exchange">
        <p className="question">{t.question}</p>
        <ShowContext.Provider value={t.fen === fen && !session.game.result ? showMove : null}>
          <Renderer library={library} response={t.response} publishObservability={false}
            onError={errors => { if (errors.length) console.warn('OpenUI',errors) }}/>
        </ShowContext.Provider>
      </div>)}
      </LearnContext.Provider>
      {pending && <div className="exchange" aria-busy>
        <p className="question">{pending.question}</p>
        {pending.program ? <ShowContext.Provider value={showMove}>
          <Renderer isStreaming library={library} response={pending.program} publishObservability={false}/>
        </ShowContext.Provider> : <span className="analyzing"><LoaderCircle className="spin" size={18}/>Смотрю позицию…</span>}
      </div>}
      {error && <p role="alert">Расчёт прерван. Попробуйте ещё раз.</p>}
    </div>
    {!!thread.length && !pending && <div className="quick-prompts">{starters.map(s =>
      <button key={s} onClick={() => void send(s)}>{s}</button>)}</div>}
    <form className="composer" onSubmit={submit}>
      <input type="text" maxLength={200} aria-label="Сообщение тренеру" placeholder="Спросите о шахматах…" value={text} onChange={e => setText(e.target.value)}/>
      <button className="primary" type="submit" disabled={!text.trim() || !!pending} aria-label="Отправить"><ArrowUp size={23}/></button>
    </form>
    {clear && <Sheet title="Очистить диалог?" close={() => setClear(false)}>
      <p>Вопросы и ответы удалятся с устройства. Партии и статистика сохранятся.</p>
      <div className="button-pair"><button className="soft-btn" onClick={()=>setClear(false)}>Отмена</button>
        <button className="primary" onClick={() => {write('coach',[]);setThread([]);setClear(false)}}>Очистить</button></div>
    </Sheet>}
  </main>
}
