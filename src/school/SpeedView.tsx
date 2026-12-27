import { useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { ArrowRight, Check, CircleCheck, CircleX, Clock3, Eye, Pause, Play, RotateCcw, Target, Trophy, Undo2 } from 'lucide-react'
import { Board } from '../ui/Board'
import { IconButton, Sheet, Toggle } from '../ui/Common'
import { initial, colorName, minutes, position, sanList, toMove } from '../core/chess'
import { tap } from '../core/audio'
import { attempt, begin, logRound, study } from './progress'
import { prepare, puzzleKey, type Problem } from './puzzles'
import { clockLeft, exerciseDeck, forcedMate, randomSquare } from './speed'
import { freshScreen, pop, type PlayMode, useBack, usePausedStudyTime } from './nav'
import { Badge, DrillFrame, Meter, StudyHeader } from './Shared'

const intro={
  coords:{title:'Координаты',badge:12,seconds:30,about:'Коснитесь названного поля. За каждый правильный ответ — одно очко. Ошибка отнимает секунду.'},
  sprint:{title:'Спринт',badge:13,seconds:60,about:'Мат в один ход. После ответа появится новая позиция. За любой правильный мат — одно очко. Ошибка отнимает три секунды.'},
  vision:{title:'Расчёт в уме',badge:10,seconds:0,about:'Пять позиций без часов. Найдите мат в два хода с единственным ответом. Для каждого хода нажмите начальное и конечное поля. Доска останется неподвижной до проверки.'},
}
type Result={score:number,total:number,missed:Problem[]}
type Phase='ready'|'playing'|'result'
export function Speed({mode}:{mode:PlayMode}) {
  const s=study.use()
  const [phase,setPhase]=useState<Phase>('ready')
  const [result,setResult]=useState<Result>({score:0,total:0,missed:[]})
  const [flip,setFlip]=useState(false)
  const [labels,setLabels]=useState(true)
  const [deck,setDeck]=useState<Problem[]>([])
  const [record,setRecord]=useState(false)
  const {title,badge,about,seconds}=intro[mode]
  function start(){
    setDeck(mode==='coords'?[]:exerciseDeck(mode==='vision',s.skill))
    setPhase('playing')
  }
  function finish(r:Result){
    setRecord(s.records[mode]<r.score)
    logRound(mode,r.score)
    setResult(r)
    setPhase('result')
  }
  if(phase==='playing')return <Running mode={mode} deck={deck} labels={labels} flip={flip} finish={finish}/>
  return <section className="school-page">
    <StudyHeader title={title}/>
    <div className="mode-box">
      <Badge at={phase==='result'&&record?11:badge} size={86}/>
      <h2>{phase==='ready'?title:record?'Новый рекорд!':'Раунд завершён'}</h2>
      {phase==='result'?<>
        <div className="score-big">{result.score} <small>из {result.total} {mode==='vision'?'позиций':'попыток'}</small></div>
        {!!result.missed.length&&<p>Позиции с ошибками можно решить ещё раз без часов.</p>}
      </>:<p>{about}</p>}
      <div className="mode-kpis">
        <span><Trophy size={18}/>{'Рекорд '+s.records[mode]}</span>
        <span>{seconds?<><Clock3 size={18}/>{seconds} с</>:<><Target size={18}/>5 задач</>}</span>
      </div>
    </div>
    {mode==='coords'&& <div className="panel coord-settings">
      <div className="segments"><button aria-pressed={!flip} onClick={()=>setFlip(false)}>За белых</button>
        <button aria-pressed={flip} onClick={()=>setFlip(true)}>За чёрных</button></div>
      <Toggle label="Подписи полей" value={labels} change={()=>setLabels(!labels)}/>
    </div>}
    <button className="primary full" onClick={start}><Play size={19} fill="currentColor"/>{phase==='ready'?'Начать':'Ещё раз'}</button>
    {phase==='result'&&<>
      {result.missed.length>0&&<div className="round-issues">
        <h3 className="section-title">Позиции с ошибкой</h3>
        <div className="chips">{result.missed.map(p=><button key={p.id} onClick={()=>freshScreen({kind:'puzzle',id:p.id,review:true})}>№ {p.id}</button>)}</div>
      </div>}
      <button className="soft-btn full home-link" onClick={pop}>К практике</button>
    </>}
  </section>
}

function Running({mode,labels,flip,finish,deck}:{mode:PlayMode,labels:boolean,flip:boolean,deck:Problem[],finish:(r:Result)=>void}){
  const {title,seconds}=intro[mode]
  const [paused,setPaused]=useState(false)
  const [left,setLeft]=useState(seconds*1000)
  const [target,setTarget]=useState(()=>randomSquare(''))
  const [ix,change]=useState(0)
  const [report,setReport]=useState<Result>({score:0,total:0,missed:[]})
  const [feedback,show]=useState<{ok:boolean,message:string}>()
  const [trail,remember]=useState<string[]>([])
  const [look,preview]=useState(0)
  const remaining=useRef(seconds*1000)
  const since=useRef(performance.now())
  const closed=useRef(false)
  const task=deck[ix]
  const puzzle=useMemo(()=>task&&prepare(task),[task])
  const vision=mode==='vision'
  const sprint=mode==='sprint'
  const clock=!vision
  const side=puzzle&&puzzle.fen.split(' ')[1]==='b'?'b':'w'
  const attemptLine=trail.filter((_,i)=>i%2===0).map((src,i)=>src+(trail[2*i+1]||''))
  const solution=puzzle&&(feedback?.ok&&vision?attemptLine:puzzle.moves)
  function end(){
    if(closed.current)return
    closed.current=true
    finish(report)
  }
  function refresh(penalty=0){
    if(!clock)return true
    const now=performance.now()
    const value=clockLeft(remaining.current,since.current,now)-penalty
    remaining.current=Math.max(0,value)
    since.current=now
    setLeft(remaining.current)
    if(value<=0&&!penalty)end()
    return value>0
  }
  function pause(){
    if(paused||closed.current)return
    if(refresh())setPaused(true)
  }
  function resume(){
    since.current=performance.now()
    setPaused(false)
  }
  function advance(){
    if(ix+1>=deck.length)return end()
    remember([]);preview(0);show(undefined);change(ix+1)
  }
  usePausedStudyTime(paused)
  useBack(paused?resume:pause)
  const handlers=useRef({pause,refresh})
  useEffect(()=>{handlers.current={pause,refresh}})
  useEffect(()=>{
    if(paused)return
    const background=()=>handlers.current.pause()
    const id=clock?setInterval(()=>handlers.current.refresh(),120):undefined
    window.addEventListener('rokada-suspend',background)
    return ()=>{clearInterval(id);window.removeEventListener('rokada-suspend',background)}
  },[paused,clock])
  useEffect(()=>{
    if(!feedback||paused||vision)return
    const timer=setTimeout(()=>{if(sprint)advance();else show(undefined)},sprint?feedback.ok?260:950:440)
    return ()=>clearTimeout(timer)
  },[feedback,paused])
  function mark(ok:boolean,message:string) {
    if(paused||closed.current||!refresh())return
    const missed=!ok&&task?[...report.missed,task]:report.missed
    const result={total:report.total+1,score:report.score+Number(ok),missed}
    if(ok) tap(false,vision)
    else if(task) {
      begin(puzzleKey(task))
      attempt(puzzleKey(task),'wrong')
    }
    setReport(result)
    show({ok,message})
    if(!ok&&clock&&!refresh(sprint?3000:1000)){
      closed.current=true
      finish(result)
    }
  }
  function coord(sq:string){
    if(paused||closed.current)return
    const ok=target===sq
    mark(ok,ok?'Точно!':'Это '+sq+' · −1 с')
    if(ok)setTarget(randomSquare(target))
  }
  function solve(lan:string){
    if(feedback||!puzzle)return
    const p=new Chess(puzzle.fen)
    const m=p.move(toMove(lan))
    const ok=p.isCheckmate()
    if(ok){remember([lan.slice(0,2),lan.slice(2)]);preview(1)}
    mark(ok,ok?m.san+' · Мат!':'−3 с · '+sanList(puzzle.fen,puzzle.moves)[0])
  }
  function enter(sq:string) {
    if(trail.length>=6||feedback)return
    if(trail.length%2 && trail[trail.length-1]===sq)remember(trail.slice(0,-1))
    else remember([...trail,sq])
  }
  function verify(){
    if(!vision||feedback||trail.length!==6)return
    const ok=forcedMate(puzzle.fen,attemptLine)
    mark(ok,ok?'Мат найден!':'Разберите эталонный вариант')
    preview(ok?3:0)
  }
  const header=<>
    <StudyHeader title={title} back={pause} note={vision?'Задача '+(ix+1)+' из 5':'Верно '+report.score+' · Ошибок '+(report.total-report.score)}
      end={<div className="round-time">{clock&&<b className={left<=10000?'low':''}>{minutes(Math.ceil(left/1000))}</b>}
        <IconButton label="Пауза" onClick={pause}><Pause size={18} fill="currentColor"/></IconButton></div>}/>
    <Meter value={vision?ix+Number(!!feedback):left} max={vision?5:seconds*1000}/>
  </>
  const prompt=vision?colorName(side)+' · Мат в два':sprint?colorName(side)+' · Мат в один':'Найдите поле'
  const rawMoves=vision?solution:feedback?.ok?[trail.join('')]:puzzle?.moves
  const shown=look&&puzzle?position(rawMoves.slice(0,look),puzzle.fen).fen():puzzle?.fen||initial
  const reveal=feedback&&!feedback.ok&&puzzle&&solution[look]
  return <DrillFrame header={header} lead={
    <div className={'task-line speed-lead '+(feedback?feedback.ok?'right':'missed':'')}>
      {feedback?(feedback.ok?<CircleCheck size={21}/>:<CircleX size={21}/>):<Target size={21}/>}
      <b>{feedback?.message||prompt}</b>
      {mode==='coords'&&<strong>{target}</strong>}
    </div>
  }
    board={<div className={'speed-board'+(paused?' hide':'')}>
      <Board key={ix} fen={shown} flipped={task?side==='b':flip} blank={!task}
        coordinates={task?true:labels} hints={false} disabled={paused||!!feedback&&!!task}
        arrow={reveal||undefined} last={look?rawMoves[look-1]:puzzle?.last}
        focusSquares={vision&&!feedback&&trail.length%2?[trail[trail.length-1]]:undefined}
        onSquare={vision?enter:sprint?undefined:coord} onMove={sprint?solve:undefined}/>
    </div>}
    explanation={paused&&<Sheet title="Пауза" close={resume}>
      <p>Ваш результат сохранится после завершения раунда.</p>
      <div className="button-pair"><button className="soft-btn" onClick={pop}>Выйти</button>
        <button className="primary" onClick={resume}><Play/>Продолжить</button></div>
    </Sheet>}>
    {vision?<div className="vision-panel">
      <div className="vision-track">{['Ваш ход','Ответ','Мат'].map((label,i)=><div key={i} className={Math.floor(trail.length/2)===i?'now':''}>
        <small>{label}</small><b>{trail[2*i]||'··'} → {trail[2*i+1]||'··'}</b>
      </div>)}</div>
      {!feedback?<><div className="training-buttons">
        <IconButton label="Сбросить" disabled={!trail.length} onClick={()=>remember([])}><RotateCcw size={19}/></IconButton>
        <IconButton label="Стереть поле" disabled={!trail.length} onClick={()=>remember(trail.slice(0,-1))}><Undo2 size={20}/></IconButton>
        <button className="primary grow" disabled={trail.length!==6} onClick={verify}>Проверить<Check/></button>
      </div>
      <div className="mini-info"><Eye size={18}/>Касайтесь полей «откуда» и «куда». Фигуры останутся на месте. Представьте и ответ соперника.</div></>:
        <><div className="solve-record">
          <button aria-pressed={look===0} onClick={()=>preview(0)}>Старт</button>
          {sanList(puzzle.fen,solution).map((m,i)=><button key={i} aria-pressed={look===i+1} onClick={()=>preview(i+1)}>{m}</button>)}
        </div><button className="primary full" onClick={advance}>{ix===4?'Результат':'Дальше'}<ArrowRight/></button></>}
    </div>:<div className="score-run"><span><Check size={21}/>{report.score} верно</span><span><CircleX size={19}/>{report.total-report.score} ошибок</span></div>}
  </DrillFrame>
}
