import { useEffect, useMemo, useState } from 'react'
import { Chess } from 'chess.js'
import { ArrowRight, BookMarked, Brain, Calendar, Check, Clock3, Crosshair, Filter, History, Lightbulb, ListRestart, Search, Star, Trophy } from 'lucide-react'
import { colorName, formatDate } from '../core/chess'
import { ReviewLink } from './Course'
import { freshScreen, pop, replace, type Screen } from './nav'
import { bands, byId, counts, dailyPuzzle, groups, matches, motifs, pickProblem, prepare, puzzleKey, puzzles, type Filter as Selection } from './puzzles'
import { Badge, ListRow, StudyHeader, Save } from './Shared'
import { due, favorite, progress, study, totalPassed } from './progress'
import { lineFor } from './books'
import { Trainer } from './Trainer'
import { lessonIndex, lessons } from './curriculum'
import type { LineTask } from './lesson'

export const number=(n:number)=>n.toLocaleString('ru-RU')
export function Practice(){
  const s=study.use()
  const day=dailyPuzzle()
  const today=s.marks[puzzleKey(day)]
  const last=byId.get(s.recentPuzzle)
  const filtered=()=>freshScreen({kind:'filter'})
  return <div className="home-body">
    <div className="course-top daily">
      <small><Calendar size={15}/> Задача дня</small>
      <h2>{today?.passed?'Решено сегодня':'Найдите ход'}</h2>
      <p>{today?.passed?'Вернитесь завтра за новой задачей.':'Сложность '+day.rating+' · '+(day.start.split(' ')[1]==='w'?'ход чёрных':'ход белых')}</p>
      <button className="primary" onClick={()=>freshScreen({kind:'puzzle',id:day.id,daily:true})}>{today?.passed?'Повторить':'Решить'}<ArrowRight/></button>
      <Badge at={15} size={86}/>
    </div>
    {last && !s.marks[puzzleKey(last)]?.passed && last.id!==day.id &&
      <ListRow title="Продолжить задачу" note={'№ '+last.id+' · '+last.rating} art={<History className="lav"/>} action={()=>freshScreen({kind:'puzzle',id:last.id})}/>}
    <ReviewLink always/>
    <div className="section-title"><h3>Тренировки</h3><span><Trophy size={15}/>{s.skill}</span></div>
    <div className="study-list practice-links">
      <ListRow title="Задачи по темам" note={number(puzzles.length)+' задач · '+Object.keys(motifs).length+' тем'} art={<Badge at={6} size={43}/>} action={filtered}/>
      <ListRow title="Расчёт в уме" note="Рассчитайте мат в два без перемещения фигур" art={<Badge at={10} size={43}/>} action={()=>freshScreen({kind:'speed',mode:'vision'})}/>
      <ListRow title="Спринт" note="Сколько матов за минуту?" art={<Badge at={13} size={43}/>} action={()=>freshScreen({kind:'speed',mode:'sprint'})}/>
      <ListRow title="Координаты" note="Найдите поля за 30 секунд" art={<Badge at={12} size={43}/>} action={()=>freshScreen({kind:'speed',mode:'coords'})}/>
    </div>
    <div className="section-title"><h3>За доской</h3></div>
    <div className="study-list">
      <ListRow title="Практика с ботом" note="Мат и окончания из готовых позиций" art={<Badge at={9} size={43}/>} action={()=>freshScreen({kind:'arena'})}/>
      <ListRow title="Анализ позиции" note="Свободная доска, импорт FEN и PGN" art={<Badge at={0} size={43}/>} action={()=>freshScreen({kind:'lab',seed:{start:new Chess().fen()}})}/>
      <ListRow title="Ваш прогресс" note={number(totalPassed(s,'p:'))+' из '+number(puzzles.length)+' задач'} art={<Badge at={11} size={43}/>} action={()=>freshScreen({kind:'progress'})}/>
    </div>
  </div>
}
export function FilterView({tag:initialTag=''}:{tag?:string}) {
  const [band,setBand]=useState(0)
  const [tag,setTag]=useState(initialTag)
  const [text,setText]=useState('')
  const s=study.use()
  const all=Object.keys(motifs)
  const pool=useMemo(()=>puzzles.filter(p=>matches(p,{tag,band})),[tag,band])
  const available=useMemo(()=> {
    const n:Record<string,number>={'':0}
    for(const p of puzzles)if(matches(p,{tag:'',band})){
      n['']++
      for(const field of p.tags)n[field]=(n[field]||0)+1
    }
    return n
  },[band])
  const clean=text.toLowerCase().trim().replaceAll('ё','е')
  const themeKeys=all.filter(t=>motifs[t][0].toLowerCase().replaceAll('ё','е').includes(clean)||t.toLowerCase().includes(clean))
  function begin(){
    const sample=pickProblem(pool,s,!band)
    if(sample)freshScreen({kind:'puzzle',id:sample.id,filter:{tag,band}})
  }
  function option(t:string){
    const active=t===tag
    return <button key={t} aria-pressed={active} disabled={!available[t]} onClick={()=>setTag(t)}>
      {active&&<Check size={14}/>}{t?motifs[t][0]:'Все темы'}<small>{number(available[t]||0)}</small>
    </button>
  }
  return <section className="school-page filter-view">
    <StudyHeader title="Задачи по темам" end={<Filter size={21} className="lav"/>}/>
    <div className="section-title"><h3>Сложность</h3><span>Ваш уровень · {s.skill}</span></div>
    <div className="choices rating-choices">{bands.map((b,i)=><button key={i} aria-pressed={band===i} onClick={()=>setBand(i)}>{b.title}</button>)}</div>
    <p className="study-note">{band===0?'Уровень подстроится под первые попытки. Начните с мата в один, если вы новичок.':'Задачи из выбранного диапазона. Первыми идут те, которые вы ещё не решали.'}</p>
    <label className="find-box"><Search size={18}/><input aria-label="Найти тему" placeholder="Например, вилка" value={text} onChange={e=>setText(e.target.value)}/></label>
    {!clean&&<div className="chips">{option('')}</div>}
    {!themeKeys.length&&<p className="study-note">Тема не найдена. Измените запрос.</p>}
    {groups.map(([group,from,to])=>{
      const list=all.slice(from,to).filter(t=>themeKeys.includes(t))
      if(!list.length)return null
      return <div key={group}><h3 className="section-title">{group}</h3>
        <div className="chips">{list.map(option)}</div></div>
    })}
    <div className="filter-cta">
      <div><small>{tag?motifs[tag][0]:'Все темы'} · {bands[band].title}</small>
        <b>{pool.length?'Доступно '+number(pool.length):'Смените сложность или тему'}</b></div>
      <button className="primary" disabled={!pool.length} onClick={begin}>Начать<ArrowRight/></button>
    </div>
  </section>
}

function asTask(id:string,filter?:Selection):LineTask {
  const item=byId.get(id)!
  const prepared=prepare(item)
  const tag=filter?.tag||item.tags[0]
  const focus=motifs[tag]
  const state=new Chess(prepared.fen)
  const prompt=colorName(state.turn())+' ходят. '+(filter?.tag?focus[0]:'Найдите лучший ход')
  return {
    ...prepared, id:puzzleKey(item),mode:'move',also:[],mate:true,title:'Задача № '+id,
    prompt, text:'',hint:focus[1],
    why:focus[1],
  }
}
export function ProblemView({id,filter,review,daily}:{id:string,filter?:Selection,review?:boolean,daily?:boolean}) {
  const s=study.use()
  const item=byId.get(id)!
  const task=useMemo(()=>asTask(id,filter),[id,filter])
  const [base]=useState(s.skill)
  const [unseen]=useState(!s.marks[task.id])
  useEffect(()=>{progress({recentPuzzle:id})},[id])
  const next=()=>{
    if(review||daily)return pop()
    const pool=filter ? puzzles.filter(p=>matches(p,filter)) : puzzles
    const sample=pickProblem(pool,study.get(),!filter?.band,id)
    if(sample && sample.id!==id)replace({kind:'puzzle',id:sample.id,filter})
    else pop()
  }
  return <Trainer task={task} practice title={daily?'Задача дня':task.title}
    note={(review?'Повторение':daily?'№ '+id:'Тактика')+' · '+item.rating}
    end={<Save on={s.saved.includes(id)} toggle={()=>favorite('saved',id)}/>}
    next={next} nextLabel={review?'К повторению':daily?'К практике':filter?.tag&&counts[filter.tag]===1?'К темам':'Следующая'}
    rating={item.rating}
    accessory={<>
      <div className="themes-found">{item.tags.map(t=><button key={t} onClick={()=>freshScreen({kind:'filter',tag:t})}>{motifs[t][0]}</button>)}</div>
      {unseen&&<small>Уровень задач {s.skill} · {s.skill-base>0?'+':''}{s.skill-base}</small>}
    </>}/>
}
const categories=['Повторить','Избранное','История']
export function Revision(){
  const s=study.use()
  const [tab,go]=useState(0)
  const queue=due(s)
  const tasks=[queue,s.saved.map(id=>'p:'+id),s.history][tab]
  const later=Object.keys(s.marks).filter(id=>s.marks[id].stage>0&&s.marks[id].due>Date.now()).sort((a,b)=>s.marks[a].due-s.marks[b].due)
  function reviewTask(key:string){
    const mark=s.marks[key]
    const date=mark ? formatDate(mark.at) : ''
    const label=mark && tab===0 ? (!mark.stage?'Работа над ошибкой':'Плановое повторение') : date
    const lesson=lessonIndex.get(key)
    let screen:Screen|undefined
    let title='',note='',art=<BookMarked size={22} className="lav"/>
    if(lesson!==undefined){
      title=lessons[lesson].title
      note='Урок · '+label
      screen={kind:'lesson',num:lesson,review:true}
    }else if(key.startsWith('m:')){
      const correction=s.corrections[key]
      if(!correction)return null
      title='Моя партия · '+correction.played
      note=correction.caption
      screen={kind:'correction',id:key}
    }else if(key.startsWith('p:')){
      const p=byId.get(key.slice(2))
      if(!p)return null
      art=<Crosshair size={22} className="gold"/>
      title=motifs[p.tags[0]][0]+' · '+p.rating
      note='№ '+p.id+(label?' · '+label:'')
      screen={kind:'puzzle',id:p.id,review:true}
    }else if(key.startsWith('o:')){
      const [,id,side]=key.split(':')
      art=<Brain size={22} className="lav"/>
      const line=lineFor(id)
      if(!line)return null
      title=line.title+' · '+colorName(side==='w'?'w':'b')
      note=[line.variant,label].filter(Boolean).join(' · ')
      screen={kind:'line',id,side:side==='w'?'w':'b',review:true}
    }
    if(!screen)return null
    return <ListRow key={key} art={art} title={title} note={note} action={()=>freshScreen(screen!)}/>
  }
  return <section className="school-page">
    <StudyHeader title="Повторение"/>
    <div className="segments revision-tabs">{categories.map((name,i)=><button key={i} onClick={()=>go(i)} aria-pressed={tab===i}>{name}</button>)}</div>
    <div className="section-title">
      <h3>{['На сегодня','Отмеченные задачи','Последние занятия'][tab]}</h3>
      <span>{[<ListRestart key="r" size={18}/>,<Star key="s" size={18}/>,<History key="h" size={18}/>][tab]}{tasks.length}</span>
    </div>
    {tasks.length ? <div className="study-list">{tasks.map(reviewTask)}</div>:
      <div className="study-empty"><Badge at={tab===1?15:7} size={70}/>
        <h3>{['Сегодня вы свободны','Пока нет избранных задач','Начните с любого урока'][tab]}</h3>
        <p>{['Здесь появятся задания с ошибками и те, которые пора освежить в памяти.','Нажмите звезду во время решения, чтобы сохранить задачу. Избранные дебюты находятся в «Дебютах».','Покажем 60 последних заданий, включая варианты дебютов.'][tab]}</p>
      </div>}
    {!tab&&<>
      {later.length>0&&<div className="mini-info"><Clock3 size={19}/><span>Следующее повторение · {new Date(s.marks[later[0]].due).toLocaleDateString('ru-RU',{day:'numeric',month:'long'})}</span></div>}
      <div className="mini-info"><Lightbulb size={19}/>После самостоятельного решения задача вернётся через 1, 3, 7, 14, 30 и затем 60 дней. Если понадобится подсказка, повторите её сегодня.</div>
    </>}
  </section>
}
