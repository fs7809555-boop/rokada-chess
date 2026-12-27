import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { ArrowRight, BookPlus, ChartLine, Check, ChevronLeft, ChevronRight, Eye, EyeOff, Pause, Play, RotateCcw, ScanSearch } from 'lucide-react'
import { colorName, moveTitle, sanList, toMove } from '../core/chess'
import { explainMove } from '../core/coach'
import { Board } from '../ui/Board'
import { IconButton } from '../ui/Common'
import { scoreLabel, ratio } from './analysis'
import { cached, grades, rank, scanGame, snapshots, storeReport, type AuditSeed, type Point } from './audit'
import { pretty } from './books'
import { Active, freshScreen, openLab, pop, studying } from './nav'
import { DrillFrame, Meter, StudyHeader } from './Shared'
import { progress, study } from './progress'
import { Trainer } from './Trainer'
import type { LineTask } from './lesson'

export function CorrectionView({id}:{id:string}){
  const c=study.get().corrections[id]
  if(!c)return <section className="school-page"><StudyHeader title="Позиция не найдена"/></section>
  const move=new Chess(c.fen).move(toMove(c.best))
  const task:LineTask={id,mode:'move',title:'Переиграйте момент',fen:c.fen,
    text:'В партии был ход '+c.played+'. Попробуйте найти первый выбор экспресс-анализа Stockfish 19.',
    prompt:colorName(move.color)+' · Найдите улучшение',hint:explainMove(move,new Chess(c.fen)),
    why:moveTitle(move)+'. '+explainMove(move,new Chess(c.fen)),
    moves:[c.best],mate:move.san.includes('#'),also:[]}
  return <Trainer task={task} note={c.caption} next={pop} nextLabel="Готово"
    accessory={<button onClick={()=>openLab({start:c.fen,moves:c.continuation,index:0,title:c.caption,side:move.color})}>Вариант движка<ArrowRight size={17}/></button>}/>
}
function Chart({data,max,index,choose}:{data:Point[],max:number,index:number,choose:(n:number)=>void}){
  const x=(i:number)=>Math.round(i/max*1000)
  const y=(n:number)=>100-ratio(n)
  const center=50
  const path=data.map((p,i)=>(i?'L':'M')+x(i)+' '+y(p.cp).toFixed(2)).join(' ')
  return <button className="swing" aria-label="График оценки" onClick={e=>{
    const rect=e.currentTarget.getBoundingClientRect()
    choose(Math.max(0,Math.min(max-1,Math.round((e.clientX-rect.x)/rect.width*max)-1)))
  }}>
    <svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden>
      {data.length>0&&<path d={path+'L'+x(data.length-1)+' 100H0Z'} fill="#ffefdb" opacity=".84"/>}
      <path d={'M0 '+center+'H1000'} stroke="#8884ae" strokeWidth="2" strokeDasharray="9 7"/>
      <path d={path} fill="none" stroke="#f8cc81" strokeWidth="3"/>
      <path d={'M'+x(index+1)+' 0V100'} stroke="#ef848b" strokeWidth="5"/>
    </svg>
  </button>
}
export function Audit({game}:{game:AuditSeed}) {
  const page=useRef<HTMLDivElement>(null)
  const active=useContext(Active)
  const visible=studying.use()
  const records=useMemo(()=>snapshots(game),[game])
  const [scores,update]=useState<Point[]>(()=>cached(game))
  const [running,run]=useState(true)
  const [error,warn]=useState(false)
  const [at,select]=useState(0)
  const [answer,show]=useState(false)
  const [mine,own]=useState(!!game.side)
  const s=study.use()
  const complete=scores.length===records.length
  const processing=running&&!complete&&visible&&active
  const stash=useRef(scores)
  useEffect(()=>{
    if(!processing)return
    let points=stash.current.slice()
    const stop=scanGame(game,records,points.length,p=>{
      points=[...points,p]
      stash.current=points;update(points)
      if(points.length===records.length)storeReport(game,points)
    },()=>{run(false);warn(true)})
    return ()=>{stop();storeReport(game,stash.current)}
  },[processing,game,records])
  function choose(n:number){
    select(n);show(false)
    page.current?.closest('.school-layer')?.scrollTo({top:0,behavior:'smooth'})
  }
  const state=records[at],a=scores[at],b=scores[at+1]
  const grade=a&&b&&rank(state.side,a,b,game.moves[at])
  const candidate=a?.best&&new Chess(state.fen).move(toMove(a.best))
  const first=candidate&&candidate.san
  const numberOf=(i:number)=>records[i].number+(records[i].side==='w'?'. ':'… ')
  const selected=game.moves.map((lan,i)=>({lan,i,grade:scores[i+1]?rank(records[i].side,scores[i],scores[i+1],lan):null}))
    .filter(x=>!mine||records[x.i].side===game.side)
  const errors=selected.filter(x=>x.grade&&(x.grade==='blunder'||x.grade==='mistake'||x.grade==='inaccurate'))
  const taskId='m:'+game.id+'-'+at
  const caption=game.title+' · '+numberOf(at)+state.san
  const canRetry=game.id&&first&&a.best!==game.moves[at]
  function retrieve(){
    if(!s.corrections[taskId]){
      const corrections={...s.corrections,[taskId]:{caption,fen:state.fen,best:a.best,played:state.san,continuation:a.variation}}
      const marks={...s.marks,[taskId]:{seen:0,passed:0,clean:0,stage:0,due:Date.now(),at:Date.now(),pending:false}}
      progress({corrections,marks})
    }
    freshScreen({kind:'correction',id:taskId})
  }
  return <DrillFrame header={<StudyHeader title="Разбор партии" note={game.title} end={
    !complete?<IconButton label={processing?'Остановить анализ':'Продолжить анализ'} onClick={()=>{warn(false);run(!running)}}>
      {processing?<Pause size={18}/>:<Play size={18}/>}</IconButton>:<Check className="ok"/>}/>}
    lead={<div className="audit-top" ref={page}>
      <div><span><ChartLine size={17}/> Stockfish 19</span><small>{complete?'Готово':error?'Ошибка расчёта':processing?'Считаю…':'Пауза'} · {Math.max(0,scores.length-1)} / {game.moves.length}</small></div>
      {complete||scores.length>1 ? <Chart data={scores} max={game.moves.length} index={at} choose={choose}/> :
        <Meter value={scores.length} max={records.length}/>}
    </div>}
    board={<Board fen={answer?state.fen:records[at+1].fen} last={game.moves[answer?at-1:at]} flipped={game.side==='b'}
      arrow={answer?a?.best:undefined} disabled/>}>
    <div className="audit-controls">
      <IconButton label="Предыдущий ход" disabled={at===0} onClick={()=>choose(at-1)}><ChevronLeft/></IconButton>
      <b className="grow">{numberOf(at)+state.san}
        <small className={grade||''}>{grade?grades[grade]:'Ждём оценку'}</small>
      </b>
      <IconButton label="Следующий ход" disabled={at===game.moves.length-1} onClick={()=>choose(at+1)}><ChevronRight/></IconButton>
    </div>
    {error&&<div className="notice-box wrong">Не удалось запустить Stockfish. Нажмите ▶ для новой попытки.</div>}
    {a&&b&&<div className="notice-box audit-box">
      <span>Оценка белых <b>{scoreLabel(a.cp)} → {scoreLabel(b.cp)}</b></span>
      {candidate&&<button onClick={()=>show(!answer)}>{answer?<EyeOff size={17}/>:<Eye size={17}/>}{answer?'К ходу партии':'Показать выбор движка'}</button>}
      {answer&&candidate&&<div><b>{moveTitle(candidate)}</b>{explainMove(candidate,new Chess(state.fen))}
        <small>{pretty(sanList(state.fen,a.variation),at)}</small></div>}
    </div>}
    <div className="training-buttons">
      {!!canRetry&&<button className="primary grow" onClick={retrieve}>
        {s.corrections[taskId]?<RotateCcw/>:<BookPlus/>}Переиграть
      </button>}
      <button className="soft-btn grow" onClick={()=>openLab({start:game.start,moves:game.moves,index:at,side:game.side,title:caption})}><ScanSearch/>Анализ</button>
    </div>
    <div className="audit-timeline">
      {game.side&&<div className="segments"><button aria-pressed={mine} onClick={()=>own(true)}>Мои ходы</button>
        <button aria-pressed={!mine} onClick={()=>own(false)}>Обе стороны</button></div>}
      <div className="section-title"><h3>Стоит проверить</h3><span>{errors.length}</span></div>
      {errors.map(({i,grade:code})=><button key={i} className="mistake-link" onClick={()=>choose(i)}>
        <b>{numberOf(i)+records[i].san}</b><span className={code!}>{grades[code!]}</span>
        <small>{scoreLabel(scores[i].cp)} → {scoreLabel(scores[i+1].cp)}</small><ChevronRight size={16}/>
      </button>)}
      {!errors.length&&<p className="study-note">{complete?'Серьёзных перепадов оценки не найдено.':'Здесь появятся поворотные моменты.'}</p>}
      <div className="section-title">Все ходы</div>
      <div className="solve-record">{selected.map(({i,grade:code})=><button key={i} className={code||''} aria-pressed={at===i} onClick={()=>choose(i)}>{numberOf(i)+records[i].san}</button>)}</div>
      <p className="study-note">Экспресс-анализ оценивает перепады шансов по короткому расчёту. Спорные решения проверяйте глубже. «Переиграть» сохраняет позицию в повторении.</p>
    </div>
  </DrillFrame>
}
