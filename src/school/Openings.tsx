import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Chess, type Color, type PieceSymbol } from 'chess.js'
import { ArrowRight, BookOpen, Check, ChevronDown, ChevronRight, Dices, GitFork, Library, Lightbulb, ListTree, Pause, Play, RefreshCcw, ScanSearch, Search, ShieldCheck, Star, Swords, X } from 'lucide-react'
import { Board } from '../ui/Board'
import { IconButton } from '../ui/Common'
import { Piece } from '../ui/Piece'
import { ReplayButtons } from '../pages/Game'
import { initial, moveTitle, position, sanList, toMove } from '../core/chess'
import { explainMove } from '../core/coach'
import { tap } from '../core/audio'
import { Badge, DrillFrame, ListRow, Meter, Save, StudyHeader } from './Shared'
import { Trainer } from './Trainer'
import { Active, freshScreen, openLab, pop, replace, stack, studying } from './nav'
import { favorite, study, visit } from './progress'
import { branchKey, catalog, gambitCount, guideMap, guides, lineFor, lookup, optionsFor, practiceKey, prettyLine, rehearsal, type BookLine } from './books'
import { lineFrom } from './lesson'
import { normalize } from './names'
import type { Guide } from './guides'

function Find({query,change,placeholder}:{query:string,change:(s:string)=>void,placeholder:string}) {
  return <label className="find-box"><Search size={18}/><input aria-label="Поиск дебютов" type="text" value={query} onChange={e=>change(e.target.value)} placeholder={placeholder}/>
    {query&&<button aria-label="Очистить поиск" onClick={()=>change('')}><X size={17}/></button>}</label>
}
const book=(id:string)=>freshScreen({kind:'line',id})
const explore=(moves:string[]=[])=>freshScreen({kind:'explore',moves})
export function Openings(){
  const s=study.use()
  const [type,mode]=useState(0)
  const [color,setColor]=useState('all')
  const [query,change]=useState('')
  const saved=s.books
  const lines=type===2?saved:s.recent
  const filtered=guides.filter(g=>!!g.system===(type===1) && (color==='all'||color===g.color)
    && normalize(query).split(' ').every(q=>normalize(g.name+' '+g.base+' '+g.plan+' '+g.defense).includes(q)))
  return <div className="home-body">
    <div className="book-jumps">
      <button onClick={()=>freshScreen({kind:'catalog'})}><Library/><b>Справочник</b><small>{catalog.length.toLocaleString('ru-RU')} вариантов</small></button>
      <button onClick={()=>explore()}><GitFork/><b>Дерево ходов</b><small>Любой ответ</small></button>
    </div>
    <div className="section-title"><h3>Разборы дебютов</h3><span>{guides.length} тем</span></div>
    <div className="book-switch">{['Гамбиты','Системы','Избранное','Недавние'].map((t,i)=><button key={i} aria-pressed={i===type} onClick={()=>{mode(i);change('');setColor('all')}}>{t}</button>)}</div>
    {type<=1?<><Find query={query} change={change} placeholder={type?'Название или ход':'Например, гамбит Эванса'}/>
      <div className="chips side-filter">{['Все','За белых','За чёрных'].map((name,i)=>{
        const id=['all','w','b'][i]
        return <button key={id} aria-pressed={id===color} onClick={()=>setColor(id)}>{name}</button>
      })}</div>
      {!filtered.length?<div className="study-empty">
        <p>В разборах совпадений нет. Поищите по всей дебютной базе.</p>
        <button className="soft-btn" onClick={()=>freshScreen({kind:'catalog',query})}>В справочник<ArrowRight/></button>
      </div>:<div className="study-list guide-list">{filtered.map((g,i)=>{
        const n=g.branches.filter((_,k)=>{const id=branchKey(g,k);return s.marks[practiceKey(id,'w')]?.passed||s.marks[practiceKey(id,'b')]?.passed}).length
        return <ListRow key={g.id} art={<span className={'book-icon tone-'+i%5}><Piece color={g.color} type={['p','q','n','r','b','k'][i%6] as PieceSymbol}/></span>}
          title={g.name} note={g.base}
          action={()=>freshScreen({kind:'guide',id:g.id})}
          end={<span className="book-counter">{n? n+' / ':''}{g.branches.length}<ChevronRight size={16}/></span>}/>
      })}</div>}
      <button className="soft-btn full" onClick={()=>freshScreen({kind:'catalog',query:type?'':'гамбит'})}><BookOpen/>{type?'Справочник дебютов':'Все варианты гамбитов'}</button>
    </>:lines.length?<div className="study-list">{lines.map(id=>{
      const l=lineFor(id)
      return l&&<ListRow key={id} title={l.title} note={l.variant||prettyLine(l.moves)} action={()=>book(l.id)}
        art={type===2?<Star size={20} className="gold"/>:<BookOpen size={20} className="lav"/>}/>
    })}</div>:<div className="study-empty"><Badge at={14} size={65}/><h3>{type===2?'Соберите репертуар':'История пока пуста'}</h3>
      <p>{type===2?'Нажмите звезду при просмотре варианта, чтобы возвращаться к нему и тренировать за оба цвета.':'Откройте любой вариант, чтобы сохранить его в истории.'}</p>
    </div>}
  </div>
}

export function Catalog({query:base=''}:{query?:string}){
  const [query,setQuery]=useState(base)
  const [only,onlySet]=useState(false)
  const [letter,setLetter]=useState('')
  const [rows,more]=useState(36)
  const results=useMemo(()=>lookup(query,only,letter),[query,only,letter])
  useEffect(()=>more(36),[query,only,letter])
  return <section className="school-page">
    <StudyHeader title="Справочник" note={catalog.length.toLocaleString('ru-RU')+' дебютных вариантов'}/>
    <Find query={query} change={setQuery} placeholder="Дебют, ход, ECO или название"/>
    <div className="chips catalog-filter">
      <button aria-pressed={only} onClick={()=>onlySet(!only)}>{only&&<Check size={14}/>}Гамбиты · {gambitCount}</button>
      {'ABCDE'.split('').map(v=><button key={v} onClick={()=>setLetter(letter===v?'':v)} aria-pressed={letter===v}>{v}</button>)}
    </div>
    <p className="study-note">Ищите по названию или ходу, например «Найдорф», «B90» или «e4 c5». Для редких вариантов сохранены международные названия.</p>
    <div className="section-title"><h3>Найдено</h3><span>{results.length.toLocaleString('ru-RU')}</span></div>
    {!results.length&&<p>Проверьте название или уберите фильтр.</p>}
    <div className="library-list">{results.slice(0,rows).map(t=>
      <button key={t.id} className="entry-card" onClick={()=>book(t.id)}>
        <div><i>{t.code}</i><b>{t.title}</b><ChevronRight size={17}/></div>
        {t.variant&&<small>{t.variant}</small>}<p>{t.pgn}</p>
      </button>)}</div>
    {results.length>rows&&<button className="soft-btn full" onClick={()=>more(rows+48)}>Показать ещё<ChevronDown/></button>}
    <p className="study-note">Источник — Lichess Chess Openings, CC0. Код ECO объединяет родственные дебюты.</p>
  </section>
}

function GuidePlan({g}:{g:Guide}) {
  return <div className="guide-plan">
    <div><b><Lightbulb size={17}/>Замысел · {g.color==='w'?'белые':'чёрные'}</b><p>{g.plan}</p></div>
    <div><b><ShieldCheck size={17}/>Что делать сопернику</b><p>{g.defense}</p></div>
  </div>
}
export function GuideView({id}:{id:string}){
  const g=guideMap.get(id)!
  const s=study.use()
  const b=useMemo(()=>lineFrom(g.base),[g])
  const [flip,setFlip]=useState(g.color==='b')
  const [side,playAs]=useState<Color>(g.color)
  const lines=useMemo(()=>g.branches.map((_,n)=>lineFor(branchKey(g,n))!),[g])
  const unknown=lines.filter(l=>!s.marks[practiceKey(l.id,side)]?.passed)
  const selected=unknown.length?unknown:lines
  return <section className="school-page guide-view">
    <StudyHeader title={g.name} note={g.system?'Система':'Гамбит'} end={
      <IconButton label="Повернуть доску" onClick={()=>setFlip(!flip)}><RefreshCcw size={19}/></IconButton>}/>
    <div className="guide-intro">
      <div className="guide-diagram">
        <Board fen={b.fen} last={b.last} flipped={flip} onMove={lan=>explore([...b.moves,lan])}/>
        <small>{prettyLine(b.moves)}</small>
        <button className="soft-btn full" onClick={()=>explore(b.moves)}><ListTree/>Все продолжения</button>
      </div>
      <GuidePlan g={g}/>
    </div>
    <div className="section-title"><h3>Варианты</h3><span>{lines.length}</span></div>
    <div className="study-list">{lines.map((l,i)=><ListRow key={l.id} title={l.variant} note={g.branches[i][1].split(' ').slice(0,6).join(' ')+(l.moves.length-b.moves.length>6?' …':'')}
      art={<i className="lesson-num">{i+1}</i>} action={()=>book(l.id)}
      done={!!s.marks[practiceKey(l.id,side)]?.passed}/>)}</div>
    <div className="section-title">Проверить память</div>
    <div className="panel challenge-panel">
      <div className="segments"><button aria-pressed={side==='w'} onClick={()=>playAs('w')}>За белых</button>
        <button aria-pressed={side==='b'} onClick={()=>playAs('b')}>За чёрных</button></div>
      <p className="study-note">Вспомните одну из линий без записи. Сначала попадутся те, которые вы ещё не проходили за этот цвет.</p>
      <button className="primary full" onClick={()=>freshScreen({kind:'line',id:selected[Math.floor(Math.random()*selected.length)].id,side})}>
        <Dices/>Случайный вариант
      </button>
    </div>
  </section>
}

export function RecordStrip({moves,index,go,start=initial}:{moves:string[],index:number,go:(i:number)=>void,start?:string}){
  const sans=useMemo(()=>sanList(start,moves),[start,moves])
  const first=new Chess(start)
  const offset=(first.moveNumber()-1)*2+Number(first.turn()==='b')
  const bar=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    const row=bar.current
    const active=row?.querySelector<HTMLElement>('[aria-pressed=true]')
    if(row)row.scrollLeft=active?active.offsetLeft-row.clientWidth/2+active.offsetWidth/2:0
  },[index,moves])
  return <div ref={bar} className="book-strip" aria-label="Запись ходов">
    {sans.map((san,n)=><button key={n} aria-pressed={index===n+1} className={index<n+1?'ahead':''} onClick={()=>go(n+1)}>
      {(n+offset)%2===0&&<em>{(n+offset)/2+1}.</em>}
      {!n&&offset%2===1&&<em>{(offset+1)/2}…</em>}{san}
    </button>)}
    {moves.length===0&&<small>Начните с любого хода</small>}
  </div>
}
function Watch({line}:{line:BookLine}){
  const [index,show]=useState(line.base)
  const [flip,setFlip]=useState(line.guide?.color==='b')
  const [playing,auto]=useState(false)
  const active=useContext(Active)
  const visible=studying.use()
  const s=study.use()
  const b=useMemo(()=>position(line.moves.slice(0,index)),[index,line])
  const fen=b.fen(),len=line.moves.length
  const next=line.moves[index]
  const move=next?new Chess(fen).move(toMove(next)):undefined
  const done=index===len
  function go(i:number){auto(false);show(i)}
  useEffect(()=>{
    if(!active||!visible||done){auto(false);return}
    if(!playing)return
    const t=setTimeout(()=>{show(index+1);tap(!!move?.captured)},1200)
    return ()=>clearTimeout(t)
  },[playing,index,active,visible,done])
  const title=(line.variant?line.variant:line.title)
  const pre=line.moves.slice(0,index)
  return <DrillFrame header={<StudyHeader title={title} note={(line.variant?line.title+' · ':'')+line.code}
    end={<Save on={s.books.includes(line.id)} toggle={()=>favorite('books',line.id)}/>}/>}
    lead={<><RecordStrip moves={line.moves} index={index} go={go}/></>}
    board={<Board fen={fen} last={line.moves[index-1]} flipped={flip} arrow={next} onMove={lan=>{
      if(lan===next){go(index+1);tap(!!move?.captured)}else explore([...pre,lan])
    }}/>}>
    <div className="watch-controls">
      <IconButton label={playing?'Остановить показ':'Воспроизвести'} onClick={()=>{if(done)show(0);auto(!playing)}}>
        {playing?<Pause size={17}/>:<Play size={17} fill="currentColor"/>}
      </IconButton>
      <ReplayButtons index={index} max={len} go={go}/>
      <IconButton label="Повернуть доску" onClick={()=>setFlip(!flip)}><RefreshCcw size={18}/></IconButton>
    </div>
    <div className="notice-box book-note">{move?<><b>{moveTitle(move)}</b>
      {line.guide && index===line.base ? (line.guide.color===b.turn()?line.guide.plan:line.guide.defense) : explainMove(move,b)}
    </>:<><b className="ok"><Check size={16}/>Вариант пройден</b>{line.summary}</>}</div>
    <div className="practice-pair">
      {(['w','b'] as const).map(side=><button key={side} disabled={side==='b'&&len<2} className="soft-btn" onClick={()=>freshScreen({kind:'line',id:line.id,side})}>
        <Piece type="p" color={side}/>{side==='w'?'За белых':'За чёрных'}{s.marks[practiceKey(line.id,side)]?.passed?<Check size={15}/>:null}
      </button>)}
    </div>
    <button className="primary full" onClick={()=>openLab({start:initial,moves:pre,title:line.title,spar:true,side:b.turn()})}
      disabled={b.isGameOver()}><Swords/>Доиграть с ботом</button>
    <div className="training-buttons">
      <button className="soft-btn grow" onClick={()=>explore(pre)}><GitFork/>Другие ответы</button>
      <IconButton label="Открыть анализ" onClick={()=>openLab({start:initial,moves:line.moves,index,title:line.title})}><ScanSearch/></IconButton>
    </div>
    {!done&&<details className="plan-more"><summary>Идея варианта</summary><p>{line.summary}</p></details>}
  </DrillFrame>
}
export function LineView({id,side,review}:{id:string,side?:Color,review?:boolean}) {
  const line=lineFor(id)
  useEffect(()=>{ if(line)visit(id) },[id,line])
  if(!line)return <section className="school-page"><StudyHeader title="Вариант не найден"/></section>
  if(!side)return <Watch line={line}/>
  const task=rehearsal(line,side)
  const parent=stack.get()[stack.get().length-2]?.screen
  const returning=parent?.kind==='line'&&parent.id===id&&!parent.side
  return <Trainer task={task} opening title={line.title} note={line.variant||line.code}
    nextLabel={review?'К повторению':'К разбору'} next={()=>review||returning?pop():replace({kind:'line',id})}
    accessory={!position(line.moves).isGameOver()&&<button onClick={()=>openLab({start:initial,moves:line.moves,spar:true,side,title:line.title})}>Доиграть с ботом<ArrowRight size={16}/></button>}/>
}

export function Explore({moves:start}:{moves:string[]}){
  const [line,change]=useState(start)
  const [index,show]=useState(start.length)
  const [flip,setFlip]=useState(false)
  const [all,seeAll]=useState(false)
  const prefix=useMemo(()=>line.slice(0,index),[line,index])
  const pos=useMemo(()=>position(prefix),[prefix])
  const fen=pos.fen()
  const db=useMemo(()=>optionsFor(fen),[fen])
  const other=useMemo(()=>pos.moves({verbose:true}).filter(m=>!db.some(t=>t.lan===m.lan)),[pos,db])
  const total=db.reduce((n,t)=>n+t.count,0)
  const match=useMemo(()=>catalog.find(t=>t.sequence===prefix.join(' ')),[prefix])
  const page=useRef<HTMLDivElement>(null)
  function go(i:number){
    seeAll(false)
    show(i)
    page.current?.closest('.school-layer')?.scrollTo({top:0,behavior:'smooth'})
  }
  function play(lan:string){
    const move=new Chess(fen).move(toMove(lan))
    tap(!!move.captured,/[+#]/.test(move.san))
    if(line[index]!==lan)change([...prefix,lan])
    go(index+1)
  }
  return <DrillFrame header={<StudyHeader title="Дерево ходов" note={pos.turn()==='w'?'Ход белых':'Ход чёрных'}
    end={<IconButton label="Повернуть доску" onClick={()=>setFlip(!flip)}><RefreshCcw size={19}/></IconButton>}/>}
    lead={<div ref={page}><RecordStrip index={index} moves={line} go={go}/></div>}
    board={<Board fen={fen} flipped={flip} onMove={play} last={line[index-1]} disabled={pos.isGameOver()}/>}>
    <ReplayButtons index={index} max={line.length} go={go}/>
    {match&&<button className="current-book" onClick={()=>book(match.id)}>
      <BookOpen size={18}/><span className="grow">{match.title}{match.variant&&<small>{match.variant}</small>}</span><b>{match.code}</b><ChevronRight size={17}/></button>}
    <div className="button-pair explorer-pair">
      <button className={db.length?'soft-btn':'primary'} onClick={()=>openLab({start:initial,moves:prefix,title:match?.title})}><ScanSearch/>Анализ</button>
      <button className="soft-btn" onClick={()=>openLab({start:initial,moves:prefix,spar:true,side:pos.turn(),title:match?.title})} disabled={pos.isGameOver()}><Swords/>С ботом</button>
    </div>
    {db.length>0?<div className="edge-list">
      <div className="section-title"><h3>Продолжения</h3><span>{db.length} из {db.length+other.length} ходов</span></div>
      <small>Числа показывают, в скольких вариантах базы встречается ход из этой позиции.</small>
      {db.map(({lan,san,count,entry})=><button key={lan} onClick={()=>play(lan)}>
        <b>{san}</b><div className="grow"><small>{entry.title}</small><Meter value={count} max={total}/></div>
        <span>{count}</span><ChevronRight size={16}/>
      </button>)}
    </div>:<div className="notice-box">{pos.isGameOver()?'Игра завершена. Вернитесь на один ход, чтобы попробовать другую идею.':'Дальше готовых линий нет. Продолжайте за любой цвет или нажмите «Анализ», чтобы сравнить ответы со Stockfish.'}</div>}
    {other.length>0&&!pos.isGameOver()&&<>
      <button className="soft-btn full" onClick={()=>seeAll(!all)} aria-expanded={all}>
        Ещё {other.length} вне базы<ChevronDown/>
      </button>
      {all&&<div className="chips">{other.map(m=><button key={m.lan} onClick={()=>play(m.lan)}>{m.san}</button>)}</div>}
    </>}
  </DrillFrame>
}
