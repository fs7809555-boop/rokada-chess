import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Chess, type Color } from 'chess.js'
import { ArrowRight, Book, Bot, Check, ChevronRight, CircleCheck, ClipboardPaste, Copy, Ellipsis, Eye, EyeOff, Flag, Lightbulb, LoaderCircle, Pause, Play, RefreshCcw, RotateCcw, ScanSearch, Share2, Swords, Undo2 } from 'lucide-react'
import { bots, colorName, initial, moveTitle, position, resultFor, sanList, toMove } from '../core/chess'
import { chooseBotMove, search, type Analysis } from '../core/engine'
import { explainMove } from '../core/coach'
import { tap } from '../core/audio'
import { options, read, write } from '../core/storage'
import { Board } from '../ui/Board'
import { Avatar, Bars, IconButton, Sheet } from '../ui/Common'
import { ReplayButtons } from '../pages/Game'
import { asPGN, imported, matchScore, ratio, scoreLabel, whiteScore } from './analysis'
import { pretty } from './books'
import { Active, freshScreen, openLab, pop, replace, studying, useBack, usePausedStudyTime, type LabSeed } from './nav'
import { Badge, DrillFrame, ListRow, StudyHeader } from './Shared'
import { RecordStrip } from './Openings'
import { progress, study } from './progress'
import { scenarios } from './scenarios'

function lastGame(){
  const raw=read<LabSeed|null>('spar',null)
  try {
    if(!raw?.moves || !raw.resumed || !bots[raw.resumed.level]||raw.resumed.base>raw.moves.length)return null
    if(position(raw.moves,raw.start).isGameOver())return null
    return raw
  }catch{return null}
}
export function Arena(){
  const s=study.use()
  const resume=lastGame()
  return <section className="school-page">
    <StudyHeader title="Практика с ботом" end={<span className="mini-tag">{Object.keys(s.drills).length} / {scenarios.length}</span>}/>
    {resume&& <button className="resume-card" onClick={()=>openLab(resume)}><Avatar id={resume.resumed!.level}/><div className="grow">
      <small>Продолжить тренировку</small><b>{resume.title||'Позиция с ботом'}</b></div><ChevronRight size={20}/></button>}
    <div className="mini-info"><Bot size={21}/>Разыграйте позицию до конца без часов. Можно выбрать любого бота. В учебной партии доступна отмена хода.</div>
    {[0,4,9,13].map((start,i)=><div key={i}>
      <div className="section-title"><h3>{['Базовые маты','Пешечные окончания','Техника защиты','Мастерская'][i]}</h3></div>
      <div className="study-list">{scenarios.slice(start,[4,9,13,scenarios.length][i]).map((t,j)=>{
        const id=start+j
        return <ListRow key={t.title} title={t.title} note={colorName(t.side)+' · '+(t.draw?'Удержать ничью':'Выиграть')}
          art={<Badge at={[3,1,2,11][i]} size={39}/>} done={!!s.drills[id]} action={()=>openLab({start:t.fen,title:t.title,scenario:id,spar:true,side:t.side})}/>
      })}</div>
    </div>)}
  </section>
}

type Duel={base:number,level:number,side:Color,challenge?:number}
type Modal='setup'|'files'|'pause'|'exit'|null

function DuelSetup({prefill,start,close,goal}:{prefill:Duel,start:(duel:Duel)=>void,close:()=>void,goal?:string}){
  const [side,choose]=useState(prefill.side)
  const [bot,select]=useState(prefill.level)
  return <Sheet title="Игра из позиции" close={close}>
    {goal&&<p>{goal}</p>}
    <div className="section-title"><h3>Соперник</h3><span><Bars level={bot}/>{bot+1} / 6</span></div>
    <div className="avatars">{bots.map((b,i)=>
      <button key={i} aria-pressed={i===bot} onClick={()=>select(i)} aria-label={b.name+', '+b.level}><Avatar id={i}/></button>)}</div>
    <div className="bot-bio"><b>{bots[bot].name} <span>· {bots[bot].level}</span></b><small>{bots[bot].bio}</small></div>
    <div className="section-title"><h3>Ваш цвет</h3></div>
    <div className="segments"><button aria-pressed={side==='w'} onClick={()=>choose('w')}>Белые</button>
      <button aria-pressed={side==='b'} onClick={()=>choose('b')}>Чёрные</button></div>
    <p className="study-note">{side!==prefill.side && prefill.challenge!==undefined?'За другой цвет игра будет тренировочной, без зачёта задания.':'Тренировка сохранится отдельно. Основная партия останется на паузе.'}</p>
    <button className="primary full" onClick={()=>start({...prefill,level:bot,side,challenge:prefill.side===side?prefill.challenge:undefined})}><Swords/>Начать тренировку</button>
  </Sheet>
}
function TextExchange({fen,start,moves,close}:{fen:string,start:string,moves:string[],close:()=>void}){
  const [text,change]=useState('')
  const [file,setFile]=useState<'PGN'|'FEN'>('FEN')
  const [done,copied]=useState(false)
  const [problem,setProblem]=useState('')
  const output=file==='FEN'?fen:asPGN(start,moves)
  function load(){
    try{replace({kind:'lab',seed:imported(text)})}
    catch(e){setProblem(e instanceof Error && /[а-я]/i.test(e.message)?e.message:'Проверьте расстановку FEN или запись PGN с международными обозначениями фигур.')}
  }
  async function share(){
    if(window.RokadaNative){window.RokadaNative.share(output);return}
    try{await navigator.clipboard.writeText(output);copied(true)}
    catch{setProblem('Выделите запись в поле выше и скопируйте вручную.')}
  }
  return <Sheet title="Позиция и партия" close={close}>
    <div className="segments"><button aria-pressed={file==='FEN'} onClick={()=>{setFile('FEN');copied(false)}}>Позиция FEN</button>
      <button aria-pressed={file==='PGN'} onClick={()=>{setFile('PGN');copied(false)}}>Партия PGN</button></div>
    <textarea className="exchange-text" aria-label="Текущая запись" readOnly value={output} onFocus={e=>e.target.select()}/>
    <button className="soft-btn full" onClick={()=>void share()}>{window.RokadaNative?<><Share2/>Поделиться</>:done?<><Check/>Скопировано</>:<><Copy/>Скопировать</>}</button>
    <div className="section-title">Открыть в анализе</div>
    <textarea className="exchange-text" aria-label="Импорт FEN или PGN" value={text} placeholder="Вставьте FEN или PGN партии" maxLength={80000} onChange={e=>{change(e.target.value);setProblem('')}}/>
    {problem&&<div className="notice-box wrong" role="alert">{problem}</div>}
    <p className="study-note">Откроется основная линия новой записи. Несохранённые варианты на этой доске будут заменены.</p>
    <button className="primary full" onClick={load} disabled={!text.trim()}><ClipboardPaste/>Загрузить</button>
  </Sheet>
}
export function EvalBar({cp}:{cp?:number}){
  return <div className="evalbar">
    <span>Белые</span><div><i style={{width:(cp===undefined?50:ratio(cp))+'%'}}/></div>
    <b>{cp===undefined?'…':scoreLabel(cp)}</b><span>Чёрные</span>
  </div>
}
type Scan = {fen:string,analysis:Analysis}
export function Lab({seed}:{seed:LabSeed}){
  const root=seed.start
  const prefs=options.use()
  const live=useContext(Active)
  const visible=studying.use()
  const [moves,update]=useState<string[]>(seed.moves||[])
  const [ix,setIx]=useState(seed.index??moves.length)
  const [flip,setFlip]=useState(seed.side==='b')
  const [unfold,setUnfold]=useState(true)
  const [deep,deeper]=useState(false)
  const [note,notify]=useState('')
  const [scan,setScan]=useState<Scan>()
  const [hint,suggest]=useState(false)
  const [duel,dueling]=useState<Duel|undefined>(seed.resumed?{...seed.resumed,side:seed.side!,challenge:seed.scenario}:undefined)
  const [modal,open]=useState<Modal>(seed.resumed?'pause':seed.spar?'setup':null)
  const [alternate,alternateLine]=useState(false)
  const [chosen,lineSelect]=useState(0)
  const [resultSeen,seen]=useState(false)
  const [warn,setWarn]=useState('')
  const history=useMemo(()=>moves.slice(0,ix),[moves,ix])
  const pos=useMemo(()=>position(history,root),[history,root])
  const fen=pos.fen(),side=pos.turn()
  const goal=seed.scenario!==undefined?scenarios[seed.scenario]:undefined
  const result=resultFor(pos)
  const over=!!result
  const bot=duel && !over && side!==duel.side
  const enabled=live && visible && !modal
  const analyze=!!(enabled&&!over&&(duel ? !bot&&hint : unfold))
  const engine=analyze&&scan?.fen===fen?scan.analysis:undefined
  const line=engine?.lines[chosen]||engine?.lines[0]
  const cp=result?matchScore(pos):line?whiteScore(line,side):undefined
  const best=line?.moves[0]||engine?.best
  const move=best?new Chess(fen).move(toMove(best)):undefined
  const atRoot=ix===(seed.index??seed.moves?.length??0)&&!alternate
  const playable=duel && ix>duel.base && (bot||ix-duel.base>1||position(moves.slice(0,duel.base),root).turn()===duel.side)
  const old=useRef(false)

  function setIndex(n:number) {
    setIx(n);lineSelect(0);setScan(undefined);deeper(false);suggest(false);setWarn('');notify('')
  }
  function close(){
    if(modal){open(null);return}
    if(duel&&!over){open('exit');return}
    pop()
  }
  usePausedStudyTime(modal==='pause'||modal==='exit')
  useBack(close)
  function play(lan:string){
    const m=new Chess(fen).move(toMove(lan))
    tap(!!m.captured,/[+#]/.test(m.san))
    if(moves[ix]!==lan){
      if(ix<moves.length)alternateLine(true)
      update([...history,lan])
    }
    setIndex(ix+1)
  }
  function begin(info:Duel){
    dueling(info);setFlip(info.side==='b');suggest(false)
    open(null);seen(false);setScan(undefined)
    if(ix<moves.length)alternateLine(true)
    update(history)
  }
  function leave(){
    dueling(undefined);suggest(false);open(null);setScan(undefined);setUnfold(true)
  }
  function restart(){
    if(!duel)return
    update(moves.slice(0,duel.base));setIndex(duel.base);open(null);seen(false)
  }
  function undo(){
    if(!duel)return
    const n=Math.max(duel.base,ix-(bot?1:2))
    update(moves.slice(0,n)); setIndex(n);seen(false)
  }
  useEffect(()=>{
    if(!duel||over)return
    const pause=()=>open('pause')
    window.addEventListener('rokada-suspend',pause)
    const saved:LabSeed={start:root,title:seed.title,side:duel.side,scenario:duel.challenge,moves,resumed:{base:duel.base,level:duel.level}}
    write('spar',saved)
    return ()=>window.removeEventListener('rokada-suspend',pause)
  },[duel,moves,over])
  useEffect(()=>{
    if(!duel||!result||resultSeen)return
    seen(true);write('spar',null)
    const {sessions,drills}=study.get()
    const won=result.winner===duel.side||(!result.winner && !!goal?.draw)
    progress({sessions:sessions+1,drills:won&&duel.challenge!==undefined?
      {...drills,[duel.challenge]:Math.max(drills[duel.challenge]||0,duel.level+1)}:drills})
  },[over,duel,resultSeen])
  useEffect(()=>{
    if(!enabled||!duel||!bot)return
    const run=new AbortController()
    void chooseBotMove(fen,root===initial?history:[],duel.level,run.signal,{minutes:0,left:0,pace:prefs.pace}).then(lan=>{
      if(!run.signal.aborted&&lan)play(lan)
    }).catch(()=>{if(!run.signal.aborted){open('pause');setWarn('Не удалось рассчитать ответ. Возобновите тренировку.')}})
    return ()=>run.abort()
  },[enabled,duel,bot,fen,history,prefs.pace])
  useEffect(()=>{
    if(!analyze)return
    const run=new AbortController()
    const timer=setTimeout(()=>{
      void search({fen,history:root===initial?history:undefined,signal:run.signal,variations:duel?1:3,
        depth:deep?23:16,time:deep?3800:850}).then(analysis=>{
        if(!run.signal.aborted)setScan({fen,analysis})
      }).catch(()=>{if(!run.signal.aborted)notify('Расчёт прерван. Запустите анализ ещё раз.')})
    },160)
    return ()=>{clearTimeout(timer);run.abort()}
  },[fen,history,deep,analyze,duel])
  useEffect(()=>{
    if(!live||!visible){old.current=true;return}
    if(old.current){old.current=false;if(duel&&!over)open('pause')}
  },[live,visible])
  const prefill:Duel={base:ix,level:goal?.level??2,side:atRoot&&seed.side?seed.side:pos.turn(),challenge:atRoot?seed.scenario:undefined}
  const heading=duel?bots[duel.level].name+' · '+(bot?'Думает…':over?'Финиш':'Ваш ход'):'Анализ позиции'
  const solved=duel&&result&&(result.winner===duel.side||goal?.draw&&!result.winner)
  let resultTitle=result?(result.winner?colorName(result.winner)+' победили':'Ничья')+' · '+result.why:''
  if(solved&&duel?.challenge!==undefined)resultTitle='Задание выполнено · '+result!.why
  return <DrillFrame header={<StudyHeader title={heading} back={close} note={seed.title||colorName(side)+' ходят'}
    end={duel?<Avatar id={duel.level} size={44}/>:<IconButton label="Позиция и партия" onClick={()=>open('files')}><Ellipsis size={21}/></IconButton>}/>}
    lead={duel? <div className="task-line"><Swords size={19}/><b>{over?resultTitle:pos.inCheck()?'Шах · '+colorName(side):colorName(side)+' ходят'}</b></div> :
      <><RecordStrip start={root} index={ix} moves={moves} go={setIndex}/>{unfold&&<EvalBar cp={cp}/>}</>}
    board={<Board fen={fen} flipped={flip} onMove={play} last={history[ix-1]} disabled={!!bot||!!modal||over||!enabled} arrow={best}/>}
    explanation={<>
      {modal==='setup'&&<DuelSetup prefill={prefill} goal={atRoot?goal?.goal:undefined} start={begin} close={()=>open(null)}/>}
      {modal==='files'&&<TextExchange fen={fen} start={root} moves={moves} close={()=>open(null)}/>}
      {modal==='pause'&&<Sheet title="Пауза" close={()=>open(null)}>
        <p>{warn||'Тренировка сохраняется отдельно от основной партии.'}</p>
        <button className="primary full" onClick={()=>{open(null);setWarn('')}}><Play/>Продолжить</button>
        <div className="button-pair home-link"><button className="soft-btn" onClick={restart}>Заново</button>
          <button className="soft-btn" onClick={pop}>Сохранить и выйти</button></div>
      </Sheet>}
      {modal==='exit'&&<Sheet title="Выйти из тренировки?" close={()=>open(null)}>
        <p>Позиция сохранена. Продолжить можно в разделе «Практика с ботом».</p>
        <div className="button-pair"><button className="soft-btn" onClick={()=>open(null)}>Остаться</button>
          <button className="primary" onClick={pop}>Выйти</button></div>
      </Sheet>}
    </>}>
    {!duel&&<ReplayButtons index={ix} max={moves.length} go={setIndex}/>}
    {duel?<div className="training-buttons duel-buttons">
      <IconButton label="Отменить ход" disabled={!playable||over} onClick={undo}><Undo2 size={19}/></IconButton>
      <IconButton label="Подсказка" className={hint?'lit':''} disabled={bot||over} onClick={()=>suggest(!hint)}><Lightbulb size={19}/></IconButton>
      <IconButton label="Повернуть доску" onClick={()=>setFlip(!flip)}><RefreshCcw size={19}/></IconButton>
      <button className="soft-btn grow" onClick={over?restart:()=>open('pause')}>{over?<><RotateCcw/>Заново</>:<><Pause/>Пауза</>}</button>
    </div>:<div className="training-buttons">
      <IconButton label="Повернуть доску" onClick={()=>setFlip(!flip)}><RefreshCcw size={19}/></IconButton>
      <IconButton label={unfold?'Скрыть оценку':'Включить анализ'} className={unfold?'lit':''} onClick={()=>setUnfold(!unfold)}>{unfold?<Eye size={21}/>:<EyeOff size={21}/>}</IconButton>
      <button className="primary grow" disabled={over} onClick={()=>open('setup')}><Swords/>Играть с ботом</button>
    </div>}
    {over&&!duel&&<div className="notice-box"><b><Flag size={17}/>{resultTitle}</b>Вернитесь на один ход, чтобы проверить другой вариант.</div>}
    {note&&<p>{note}</p>}
    {analyze&&!engine&&!note&&<div className="mini-info"><LoaderCircle className="spin" size={18}/>{deep?'Углубляю анализ…':'Считаю варианты…'}</div>}
    {engine&&move&&<div className="engine-view">
      <div className="engine-top"><b>{engine.engine==='Stockfish'?'Stockfish 19':'Быстрая подсказка'}</b>
        {line&&<small>Глубина {line.depth}</small>}
        {!deep&&!duel&&<button onClick={()=>{deeper(true);setScan(undefined)}}>Глубже</button>}
      </div>
      {!duel&&engine.lines.map((l,i)=><button key={i} className="pv-line" aria-pressed={chosen===i} onClick={()=>lineSelect(i)}>
        <b>{scoreLabel(whiteScore(l,side))}</b><span>{pretty(sanList(fen,l.moves.slice(0,6)),(pos.moveNumber()-1)*2+Number(side==='b'))}</span>
      </button>)}
      <div className="notice-box"><b>{moveTitle(move)}</b>{explainMove(move,pos)}
        {!duel&&<button onClick={()=>play(move.lan)}>Сыграть {move.san}<ArrowRight size={17}/></button>}
      </div>
      {!duel&&line&&<small>Оценка в пешках со стороны белых. «+» указывает на их перевес, M — мат. Нажмите на вариант, чтобы увидеть первый ход.</small>}
    </div>}
    {!unfold&&!duel&&!over&&<p className="study-note">Анализ скрыт. Проверьте свои варианты за оба цвета. Нажмите на глаз, чтобы сравнить с движком.</p>}
    {duel&&<>
      {solved&&<div className="notice-box success"><b><CircleCheck size={18}/>{resultTitle}</b>Сохраните в памяти момент, который решил исход.</div>}
      {goal&&duel.challenge!==undefined&&!over&&<div className="notice-box"><b><Book size={17}/>Цель</b>{goal.goal}</div>}
      <button className="soft-btn full" onClick={leave}><ScanSearch/>Перейти к анализу</button>
    </>}
    {!duel&&moves.length>1&&<button className="soft-btn full" onClick={()=>freshScreen({kind:'audit',game:{start:root,title:seed.title||'Проверка вариантов',moves}})}><ScanSearch/>Разобрать все ходы</button>}
    {alternate&&!duel&&<button className="soft-btn full" onClick={()=>{update(seed.moves||[]);setIndex(seed.index??seed.moves?.length??0);alternateLine(false)}}><RotateCcw/>Вернуть исходную линию</button>}
  </DrillFrame>
}
