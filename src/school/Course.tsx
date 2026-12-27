import { Scene } from '../ui/Scene'
import { useState } from 'react'
import { ArrowRight, BookOpen, Check, ChevronRight, CircleCheck, Clock3, Crosshair, Flame, GraduationCap, ListRestart, Play, RotateCw, Target, Trophy } from 'lucide-react'
import { duration, localDate } from '../core/chess'
import { IconButton, Sheet } from '../ui/Common'
import { chapterOf, chapters, lessons, lessonIndex } from './curriculum'
import { Badge, ListRow, Meter, StudyHeader } from './Shared'
import { freshScreen, showHome, useBack, type Collection } from './nav'
import { dayRun, due, progress, study, successRate, totalPassed } from './progress'
import { summary, weakThemes } from './exams'
import { motifs, puzzles } from './puzzles'

const sections = { course:'Курс', openings:'Дебюты', practice:'Практика' } as const
export function Banner({section}:{section:Collection}) {
  const s=study.use()
  const [goal,setGoal]=useState(false)
  useBack(goal?()=>setGoal(false):undefined)
  const today=Math.floor((s.daily[localDate()]||0)/60000)
  const streak=dayRun(s)
  return <>
    <div className="school-hero">
      <Scene/>
      <div className="academy-name"><GraduationCap size={29}/><h1>Школа</h1></div>
      <button className="goal" onClick={()=>setGoal(true)} aria-label="Цель на день">
        <span><Flame size={16} fill={today>=s.minutes?'currentColor':'none'}/>{today} / {s.minutes} мин<ChevronRight size={14}/></span>
        <Meter value={today} max={s.minutes}/>
      </button>
      <IconButton label="Прогресс школы" onClick={()=>freshScreen({kind:'progress'})}><Trophy size={20}/></IconButton>
    </div>
    <div className="school-tabs segments">{(Object.keys(sections) as Collection[]).map(k=><button key={k}
      aria-pressed={k===section} onClick={()=>{if(k!==section)showHome(k)}}>{sections[k]}</button>)}</div>
    {goal&&<Sheet title="Цель на день" close={()=>setGoal(false)}>
      <p>Сегодня в школе {duration(s.daily[localDate()]||0)}. Для серии достаточно заниматься хотя бы минуту в день. Дней подряд — {streak}.</p>
      <div className="choices times">{[5,10,15,30].map(n=><button key={n} aria-pressed={s.minutes===n} onClick={()=>progress({minutes:n})}>{n} мин</button>)}</div>
      <p className="study-note">Время не идёт на паузе, в фоне и после 90 секунд без действий.</p>
      <button className="primary full" onClick={()=>setGoal(false)}><Check/>Готово</button>
    </Sheet>}
  </>
}
export function ReviewLink({always=false}:{always?:boolean}) {
  const s=study.use()
  const n=due(s).length
  return n || always ? <button className="due-link" onClick={()=>freshScreen({kind:'review'})}>
    <ListRestart size={22}/><div className="grow"><b>{n?'Пора повторить':'Повторение'}</b>
    <small>{n?'Ошибки и задания на сегодня':'Ошибки, избранное и история'}</small></div>
    {n>0&&<strong>{n}</strong>}<ChevronRight size={18}/>
  </button> : null
}
export function Course() {
  const s=study.use()
  const num=lessonIndex.get(s.resume)
  const fresh=lessons.findIndex(t=>!s.marks[t.id]?.passed)
  const next=num!==undefined && !s.marks[s.resume]?.passed ? num : Math.max(0,fresh)
  const done=totalPassed(s,'l:')
  const exam=summary(s)
  const target=lessons[next]
  const chapter=chapters[chapterOf(next)]
  return <div className="home-body">
    <div className="course-top">
      <small><BookOpen size={15}/> {fresh===-1?'Весь курс пройден':'Урок '+(next+1)+' из '+lessons.length}</small>
      <h2>{fresh===-1?'Закрепите знания':target.title}</h2>
      <p>{fresh===-1?'Повторите задания или проверьте себя на новых позициях.':chapter.title}</p>
      <button className="primary" onClick={()=>freshScreen(fresh===-1 ? {kind:'review'} : {kind:'lesson',num:next})}>
        {fresh===-1?'Повторить':done||s.resume?'Продолжить':'Начать курс'} <ArrowRight/>
      </button>
      <Badge at={fresh===-1?11:chapter.badge} size={86}/>
    </div>
    <button className="exam-link" onClick={()=>freshScreen({kind:'tests'})}>
      <Target size={23}/><div className="grow"><b>Проверка знаний</b>
      <small>{exam.played ? 'Пройдено '+exam.played+' из 4 · Без ошибок '+exam.perfect : '4 теста · Что стоит повторить'}</small></div><ChevronRight size={19}/>
    </button>
    <ReviewLink/>
    <div className="section-title"><h3>Программа курса</h3><span>{done} / {lessons.length}</span></div>
    <div className="chapter-list">{chapters.map((c,i)=>{
      const completed=c.steps.filter(t=>s.marks[t.id]?.passed).length
      return <button key={c.title} className="chapter-tile" onClick={()=>freshScreen({kind:'chapter',num:i})}>
        <Badge at={c.badge} size={51}/><div className="grow">
          <small>{String(i+1).padStart(2,'0')} · {c.level}</small><b>{c.title}</b>
          <div className="mini-meter"><Meter value={completed} max={c.steps.length}/><span>{completed}/{c.steps.length}</span></div>
        </div>{completed===c.steps.length?<CircleCheck size={21} className="ok"/>:<ChevronRight size={18} className="muted"/>}
      </button>
    })}</div>
    <ReviewLink always/>
  </div>
}
export function Chapter({num}:{num:number}) {
  const c=chapters[num],s=study.use()
  const done=c.steps.filter(t=>s.marks[t.id]?.passed).length
  const next=c.steps.find(t=>!s.marks[t.id]?.passed) || c.steps[0]
  const open=(id:string)=>freshScreen({kind:'lesson',num:lessonIndex.get(id)!})
  return <section className="school-page">
    <StudyHeader title={'Глава '+(num+1)} note={c.level} end={<span className="mini-tag">{done} / {c.steps.length}</span>}/>
    <div className="unit-overview">
      <div className="with-badge"><Badge at={c.badge} size={67}/><div><h2>{c.title}</h2><p>{c.subtitle}</p></div></div>
      <Meter value={done} max={c.steps.length}/>
      <button className="primary full" onClick={()=>open(next.id)}><Play size={18} fill="currentColor"/>{done===c.steps.length?'Повторить главу':done?'Продолжить главу':'Начать главу'}</button>
    </div>
    <div className="section-title">Уроки <span>В любом порядке</span></div>
    <div className="study-list">{c.steps.map((t,i)=>{
      const mark=s.marks[t.id]
      return <ListRow key={t.id} title={t.title} art={<i className={'lesson-num'+(mark?.passed?' done':'')}>{i+1}</i>}
        note={mark && !mark.stage?'Повторить':t.mode==='move'?'Сделайте ход':t.mode==='pick'?'Выбор ответа':'Найдите поле'}
        action={()=>open(t.id)} done={!!mark?.passed}/>
    })}</div>
    {c.theme && <ListRow art={<Crosshair className="gold"/>} title={'Практика · '+motifs[c.theme][0]} action={()=>freshScreen({kind:'filter',tag:c.theme})}/>}
    {num<chapters.length-1 && <button className="soft-btn full" onClick={()=>freshScreen({kind:'chapter',num:num+1})}>Следующая глава<ArrowRight/></button>}
  </section>
}
export function StudyProgress() {
  const s=study.use()
  const days=Array.from({length:7},(_,i)=>{
    const date=new Date()
    date.setDate(date.getDate()-6+i)
    return {day:['Вс','Пн','Вт','Ср','Чт','Пт','Сб'][date.getDay()],ms:s.daily[localDate(date)]||0}
  })
  const weak=weakThemes(s)
  const best=Math.max(s.minutes*60000,...days.map(d=>d.ms))
  return <section className="school-page">
    <StudyHeader title="Ваш прогресс"/>
    <section className="panel">
      <div className="heading"><span><Clock3 size={19} className="gold"/>В школе</span><strong>{duration(s.total)}</strong></div>
      <div className="bars-week">{days.map((d,i)=><div key={i}>
        <small>{d.ms>0?duration(d.ms):''}</small>
        <i style={{height:Math.max(5,d.ms/best*66)}} className={d.ms>0?'filled':''}/><b>{d.day}</b>
      </div>)}</div>
      <div className="heading"><span><Flame size={18} className="gold"/>Дней подряд</span><strong>{dayRun(s)}</strong></div>
    </section>
    <div className="study-list highlights">
      <ListRow art={<Badge at={14} size={41}/>} title="Уроки курса" note={totalPassed(s,'l:')+' из '+lessons.length} action={()=>showHome('course')}/>
      <ListRow art={<Badge at={8} size={41}/>} title="Дебюты за каждый цвет" note={'Вариантов пройдено · '+totalPassed(s,'o:')} action={()=>showHome('openings')}/>
      <ListRow art={<Badge at={6} size={41}/>} title="Уникальные задачи" note={totalPassed(s,'p:')+' из '+puzzles.length} action={()=>showHome('practice')}/>
    </div>
    <div className="study-list"><ListRow art={<Target className="gold"/>} title="Проверка знаний" note="Результаты и рекомендации" action={()=>freshScreen({kind:'tests'})}/></div>
    {!!weak.length&&<>
      <h3 className="section-title">Что потренировать</h3>
      <p className="study-note">Темы с самой низкой долей самостоятельных решений среди тех, где было хотя бы три попытки.</p>
      <div className="study-list">{weak.map(([tag,x])=><ListRow key={tag}
        title={motifs[tag][0]} note={x.clean+' из '+x.seen+' без помощи'} end={<b className="gold">{Math.round(100*x.clean/x.seen)}%</b>}
        action={()=>freshScreen({kind:'filter',tag})}/>)}</div>
    </>}
    <h3 className="section-title"><span><Target size={18}/>Личные результаты</span></h3>
    <section className="panel numbers">
      {Object.entries({'Уровень задач':s.skill,'Решено без помощи':successRate(s,'p:'),'Лучшая серия новых задач':s.best,
        'Спринт за 60 секунд':s.records.sprint,'Координаты за 30 секунд':s.records.coords,'Расчёт · лучший результат':s.records.vision,
        'Тренировочных раундов':Object.values(s.rounds).reduce((a,b)=>a+b,0)}).map(([k,v])=>
        <div key={k}><small>{k}</small><b>{v}</b></div>)}
      <p>Уровень подбирает сложность практики. Он меняется при первой попытке новой задачи и не связан с рейтингом ФИДЕ.</p>
    </section>
    <ReviewLink always/>
    <button className="soft-btn full" onClick={()=>showHome('practice')}><RotateCw/>К тренировкам</button>
  </section>
}
