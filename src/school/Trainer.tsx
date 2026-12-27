import { useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Chess } from 'chess.js'
import { ArrowRight, Brain, Check, ChevronRight, CircleCheck, Info, Lightbulb, LoaderCircle, RotateCcw, ScanSearch } from 'lucide-react'
import { Board } from '../ui/Board'
import { IconButton } from '../ui/Common'
import { Piece } from '../ui/Piece'
import { explainMove } from '../core/coach'
import { tap } from '../core/audio'
import { colorName, moveTitle, names, position, sanList, toMove } from '../core/chess'
import { Active, openLab, pop, replace, showHome, studying } from './nav'
import { attempt, begin, progress, study } from './progress'
import { accepts, type Lesson } from './lesson'
import { chapterOf, chapters, lessons } from './curriculum'
import { DrillFrame, Meter, StudyHeader } from './Shared'

type Props={
  task:Lesson
  note:string
  count?:[number,number]
  title?:string
  end?:ReactNode
  next:()=>void
  nextLabel:string
  after?:(clean:boolean)=>void
  rating?:number
  accessory?:ReactNode
  assessment?:boolean
  practice?:boolean
  opening?:boolean
}
function ThoughtProcess({opening,checked,last,current,total}:{opening:boolean,checked:boolean,last?:string,current:number,total:number}){
  const [step,select]=useState(0)
  const tips=opening?[
    ['Угроза','Что изменил последний ход? Есть ли у соперника шах, вилка или нападение на пешку в центре?'],
    ['Идея','Какую фигуру пора развить? Вспомните, ради какой линии, диагонали или поля затевался этот вариант.'],
    ['Проверка','Мысленно сыграйте выбранный ход. Чем соперник ответит и почему вы готовы к этому ответу?'],
  ]:checked?[
    ['Шах','Найдите все источники шаха. При двойном шахе ищите безопасное поле только для короля.'],
    ['Защита','Можно ли взять атакующего, перекрыть линию или уйти королём? Проверьте каждый доступный способ.'],
    ['Ответ','Сравните позиции после защиты. Найдите вариант, в котором следующий ход соперника наименее опасен.'],
  ]:[
    ['Шахи','Проверьте каждый шах. Сколько полей останется у короля? Можно ли взять атакующую фигуру или закрыться?'],
    ['Взятия','Кто остался без защиты? Представьте цепочку разменов до последнего взятия.'],
    ['Угрозы','Что грозит вам? Найдите два хода-кандидата и на каждый придумайте самый сильный ответ соперника.'],
  ]
  return <section className="thoughts" aria-label="Как рассуждать">
    <div><Brain size={18}/>Как рассуждать<small>{opening?'Ход '+current+' из '+total:last&&'Было '+last.slice(0,2)+'–'+last.slice(2,4)}</small></div>
    <div className="steps">{tips.map(([title],i)=><button key={i} aria-pressed={i===step} onClick={()=>select(i)}>{title}</button>)}</div>
    <p>{tips[step][1]}</p>
  </section>
}

function moveComment(fen:string,taken:string[],idx:number,tip:string){
  if(idx===0)return tip
  const b=position(taken.slice(0,idx-1),fen)
  const m=new Chess(b.fen()).move(toMove(taken[idx-1]))
  return moveTitle(m)+'. '+explainMove(m,b)
}

function illegalMessage(fen:string,from:string,to:string){
  const pos=new Chess(fen)
  const {type}=pos.get(toMove(from).from)!
  if(pos.inCheck())return 'Королю шах. После хода он должен быть в безопасности.'
  if(type==='k')return 'Короля нельзя ставить под удар. Обычный ход короля — одно поле.'
  if(type==='p')return 'Пешка идёт вперёд и берёт по диагонали. Проверьте путь и безопасность короля.'
  const label=names[type]
  return label+' не может пойти на '+to+'. Проверьте путь и возможный шах своему королю.'
}
export function Trainer({task,note,count,title,end,next,nextLabel,after,rating,accessory,practice,opening,assessment}:Props) {
  const [reset,rerun]=useState(0)
  const [taken,setTaken]=useState<string[]>([])
  const [done,setDone]=useState(false)
  const [error,setError]=useState('')
  const [attempted,setAttempted]=useState('')
  const [help,setHelp]=useState(0)
  const [miss,setMiss]=useState(false)
  const [hit,setHit]=useState('')
  const [answer,setAnswer]=useState(-1)
  const [review,setReview]=useState<number>()
  const foot=useRef<HTMLDivElement>(null)
  const active=useContext(Active)
  const visible=studying.use()
  const check=task.mode==='move'?task:undefined
  const side=task.fen.split(' ')[1]==='b'?'b':'w'
  const idx=review??taken.length
  const board=useMemo(()=>position(taken.slice(0,idx),task.fen),[taken,idx,task.fen])
  const fen=board.fen()
  const expected=check?.moves[taken.length]||''
  const remaining=check?check.moves.length-taken.length:0
  const auto=!done && !!expected && board.turn()!==side
  const tipMove=help>=2 && expected ? new Chess(fen).move(toMove(expected)) : undefined
  const focused=task.mode==='square' ? (hit?[hit]:help>=2?task.squares:undefined) :
    help===1&&expected?[expected.slice(0,2)]:task.highlight
  const sans=useMemo(()=>sanList(task.fen,taken),[task.fen,taken])
  useEffect(()=>{if(!assessment)begin(task.id)},[task.id,reset,assessment])
  useEffect(()=>{
    if (!active||!visible||!auto)return
    const id=setTimeout(()=>execute(expected,true),420)
    return ()=>clearTimeout(id)
  },[active,visible,auto,expected,fen])
  useEffect(()=>{
    if(!active||!(done||error||help)) return
    const frame=requestAnimationFrame(()=>{
      if(foot.current && foot.current.getBoundingClientRect().bottom>window.innerHeight-9)
        foot.current.scrollIntoView({block:'end',behavior:'smooth'})
    })
    return ()=>cancelAnimationFrame(frame)
  },[active,done,error,help])
  function incorrect(message:string,lan=''){
    if(done||auto)return
    setMiss(true)
    setAttempted(lan)
    setError(message)
    if(!assessment)attempt(task.id,'wrong',rating)
  }
  function finish(){
    if(done)return
    setDone(true)
    setError('')
    setHelp(0)
    setAttempted('')
    if(!assessment)attempt(task.id,'passed',rating)
    after?.(!miss)
  }
  function execute(lan:string,reply=false) {
    if(!check || done || (reply!==auto))return
    const move=new Chess(fen).move(toMove(lan))
    const afterPos=new Chess(move.after)
    let correct=reply || accepts(check,taken.length,lan,fen)
    // An immediate mate always solves a tactics puzzle. A captured promotion can
    // also transpose to precisely the same position, irrespective of the piece.
    if(!correct && practice){
      if(afterPos.isCheckmate())correct=true
      else if(move.promotion && remaining>1 && lan.slice(0,4)===expected.slice(0,4)) {
        const response=check.moves[taken.length+1]
        try {
          correct=position([lan,response],fen).fen()===position([expected,response],fen).fen()
        }catch{ /* Different available responses. */ }
      }
    }
    if(!correct) {
      const wrong=opening?'В этом варианте другой ход. Верните в памяти идею линии.':
        practice?'В решении другой ход. Проверьте, как ответит соперник.':'Этот ход возможен. Для цели урока нужен другой.'
      return incorrect(move.san+' · '+wrong,lan)
    }
    tap(!!move.captured,afterPos.isCheck())
    setError('')
    setAttempted('')
    setHelp(0)
    setTaken([...taken,lan])
    if(remaining===1 || afterPos.isCheckmate()) finish()
  }
  function show(){
    setHelp(n=>Math.min(2,n+1))
    setError('')
    setAttempted('')
    setMiss(true)
    if(!assessment)attempt(task.id,'help',rating)
  }
  function repeat(){
    setTaken([]);setError('');setDone(false);setHelp(0);setMiss(false)
    setAttempted('');setHit('');setAnswer(-1);setReview(undefined)
    rerun(n=>n+1)
    foot.current?.closest('.school-layer')?.scrollTo(0,0)
  }
  function square(sq:string) {
    if(task.mode!=='square'||done)return
    if(task.squares.includes(sq)){setHit(sq);tap();finish()}
    else incorrect('Это поле '+sq+'. Ещё раз сверьтесь с заданием.')
  }
  const continued=check&&taken.length>0&&remaining>0&&!auto&&!done
  const caption=auto?'Ответ соперника…':continued ? (opening?'Вспомните следующий ход':remaining===1?'Найдите завершающий ход':'Продолжите комбинацию') : task.prompt
  const last=idx?taken[idx-1]:task.last
  const explanation=done && !opening && !practice && !miss ? 'Верно!' : done&&miss ? 'Разобрано вместе' : opening?'Линия пройдена':'Задача решена'
  return <DrillFrame header={<>
    <StudyHeader title={title||task.title} note={note} end={end||count&&<span className="mini-tag">{count.join(' / ')}</span>}/>
    {count&&<Meter value={count[0]-(done?0:1)} max={count[1]}/>}
  </>}
    lead={<>
      {!done&&task.text&&<p className="lesson-text">{task.text}</p>}
      <div className={'task-line'+(done?' solved':'')} role="status">
        {done?<CircleCheck size={22}/>:auto?<LoaderCircle className="spin" size={20}/>:check?
          <span className="turn-piece" aria-label={colorName(side)}><Piece type="p" color={side}/></span>:<Info size={20}/>}
        <b>{done?explanation:caption}</b>
      </div>
    </>}
    board={<Board key={task.id+reset} fen={fen} last={last} flipped={task.flip??side==='b'} coordinates={practice||opening?undefined:true}
      focusSquares={focused} hints={assessment?false:undefined} arrow={tipMove?.lan} disabled={done||auto||task.mode==='pick'}
      onMove={lan=>execute(lan)} onSquare={task.mode==='square'?square:undefined}
      onInvalid={(from,to)=>incorrect(illegalMessage(fen,from,to))}/>}
  >
    <div ref={foot} className="task-controls">
      {!done&&task.mode==='pick'&&<div className="answer-options">{task.answers.map((text,i)=>
        <button key={i} className={i===answer?'no':help===2&&i===task.answer?'yes':''} onClick={()=>{
          setAnswer(i)
          if(i===task.answer){tap();finish()}else incorrect('Проверьте ещё раз. Можно воспользоваться подсказкой.')
        }}><i>{'АБВГ'[i]}</i>{text}</button>)}</div>}
      {error&&<div className="notice-box wrong" role="alert">
        {error}
        {attempted&&<button onClick={()=>openLab({start:fen,moves:[attempted],title:'Проверка хода',side})}>Проверить в анализе <ChevronRight size={15}/></button>}
      </div>}
      {!!help&&!done&&<div className="notice-box tip">
        <b><Lightbulb size={17}/>{tipMove?moveTitle(tipMove):'Подсказка'}</b>
        {task.hint}
      </div>}
      {done ? <>
        <div className="notice-box success" role="status">
          {task.mode==='pick'&&<b><Check size={17}/>{task.answers[task.answer]}</b>}
          {practice || (check && review!==undefined && idx>0) ? moveComment(task.fen,taken,idx,task.why) : task.why}
          {accessory}
        </div>
        <div className="training-buttons">
          {!assessment&&<IconButton label="Повторить задание" onClick={repeat}><RotateCcw size={20}/></IconButton>}
          {check&&<IconButton label="Открыть анализ" onClick={()=>openLab({start:task.fen,moves:taken,index:idx,side,title:task.title})}><ScanSearch size={20}/></IconButton>}
          <button className="primary grow" onClick={next}>{nextLabel}<ArrowRight/></button>
        </div>
      </> : !auto&&<div className="training-buttons">
        <button className="soft-btn grow" onClick={show} disabled={help===2}>
          <Lightbulb className="gold"/>{!help?(assessment&&!miss?'Подсказка без балла':'Подсказка'):help===1&&check?'Показать ход':help===2?'Подсказка на доске':'Показать ответ'}
        </button>
        {!assessment&&check&&taken.length>0&&<IconButton label="Начать заново" onClick={repeat}><RotateCcw size={20}/></IconButton>}
      </div>}
      {check&&taken.length>0&&<div className="solve-record">
        {done&&<button onClick={()=>setReview(0)} aria-pressed={idx===0}>Старт</button>}
        {sans.map((san,i)=><button key={i} aria-pressed={i===idx-1} disabled={!done} onClick={()=>setReview(i+1)}>{san}</button>)}
      </div>}
      {check && !done && !auto && (practice||opening) && !error && !help &&
        <ThoughtProcess key={idx} opening={!!opening} checked={board.inCheck()} last={last}
          current={Math.floor(taken.length/2)+1} total={Math.ceil(check.moves.length/2)}/>}
    </div>
  </DrillFrame>
}

export function LessonView({num,review}:{num:number,review?:boolean}) {
  const task=lessons[num],ci=chapterOf(num),c=chapters[ci]
  const at=c.steps.indexOf(task)
  const next=lessons[num+1]
  const nextChapter=at===c.steps.length-1
  useEffect(()=>{ if(!review)progress({resume:task.id}) },[task.id,review])
  function onward(){
    if(review)return pop()
    if(!next)return showHome('practice')
    replace(nextChapter ? {kind:'chapter',num:ci+1}:{kind:'lesson',num:num+1})
  }
  return <Trainer task={task} note={review?'Повторение':c.title} count={[at+1,c.steps.length]}
    after={()=>{ if(!review && study.get().resume===task.id)progress({resume:next?.id||''}) }}
    nextLabel={review?'К повторению':!next?'К практике':nextChapter?'Новая глава':'Дальше'} next={onward}/>
}
