import { useState } from 'react'
import { ArrowRight, Check, ChevronRight, CircleCheck, RotateCcw, Target, Trophy } from 'lucide-react'
import { chapters } from './curriculum'
import { checkpoints, summary } from './exams'
import { freshScreen, pop, replace } from './nav'
import { progress, study } from './progress'
import { Trainer } from './Trainer'
import { Badge, ListRow, Meter, StudyHeader } from './Shared'

export function Tests(){
  const s=study.use()
  const {topics,played}=summary(s)
  return <section className="school-page">
    <StudyHeader title="Проверка знаний" end={<span className="mini-tag">{played} / 4</span>}/>
    <div className="unit-overview">
      <div className="with-badge"><Badge at={11} size={64}/><div>
        <h2>Проверьте себя</h2><p>В каждом тесте восемь заданий. Начните с любой темы.</p></div></div>
      <p className="exam-info">Балл даётся за решение с первой попытки без подсказок. Ошибку можно исправить на доске. Результат сохранится, когда вы завершите тест.</p>
    </div>
    <div className="section-title">Тесты<span>Лучший результат</span></div>
    <div className="chapter-list">{checkpoints.map((group,num)=>{
      const result=s.exams[num]
      return <button key={num} className="chapter-tile" onClick={()=>freshScreen({kind:result?'examResult':'exam',num})}>
        <Badge at={group.badge} size={45}/><div className="grow">
          <b>{group.name}</b><small>{group.about}</small>
          {result&&<div className="mini-meter"><Meter value={result.best} max={group.questions.length}/><span>{result.best}/{group.questions.length}</span></div>}
        </div>{result?.best===8?<CircleCheck size={21} className="ok"/>:<ChevronRight size={18}/>}
      </button>
    })}</div>
    {topics.length>0&&<>
      <h3 className="section-title">Что повторить</h3>
      <p className="study-note">Главы с ошибками и подсказками в последних попытках. Сначала идут темы, с которыми было труднее всего.</p>
      <div className="study-list">{topics.map(([num,misses])=><ListRow key={num} title={chapters[num].title}
        note={'Глава '+(num+1)+' · Разобрать заданий — '+misses} art={<Badge at={chapters[num].badge} size={40}/>}
        action={()=>freshScreen({kind:'chapter',num})}/>)}</div>
    </>}
  </section>
}

export function Exam({num,question}:{num:number,question?:number}){
  const group=checkpoints[num]
  const [scores,save]=useState<boolean[]>([])
  const [at,select]=useState(question??0)
  const single=question!==undefined
  const task=group.questions[at][1]
  const length=group.questions.length
  const last=at===length-1
  function next(){
    if(single)return pop()
    if(!last){select(at+1);return}
    const exams=study.get().exams
    const prev=exams[num]
    const score=scores.filter(Boolean).length
    progress({exams:{...exams,[num]:{
      at:Date.now(),rounds:(prev?.rounds||0)+1,best:Math.max(prev?.best||0,score),last:scores,
    }}})
    replace({kind:'examResult',num})
  }
  return <Trainer key={at} assessment task={task} note={single?'Работа над ошибками':group.name}
    count={[at+1,length]} next={next} nextLabel={single?'К результатам':last?'Итоги':'Дальше'}
    after={ok=>save(old=>[...old.slice(0,at),ok])}/>
}

export function ExamResult({num}:{num:number}){
  const s=study.use()
  const group=checkpoints[num]
  const record=s.exams[num]
  const {last,best}=record
  const total=last.filter(Boolean).length
  const miss=group.questions.map(([chapter,t],i)=>({chapter,task:t,num:i})).filter(t=>!last[t.num])
  const topics=[...new Set(miss.map(q=>q.chapter))]
  return <section className="school-page">
    <StudyHeader title="Результат теста" note={group.name}/>
    <div className="mode-box exam-done">
      <Badge at={total===8?11:group.badge} size={75}/>
      <h2>{total===8?'Без ошибок!':'С первой попытки'}</h2>
      <div className="score-big">{total} <small>из {last.length}</small></div>
      <div className="mode-kpis">
        <span><Trophy size={18}/>Лучший · {best}</span><span><Target size={18}/>Попыток · {record.rounds}</span>
      </div>
    </div>
    <button className="primary full" onClick={()=>replace({kind:'exam',num})}><RotateCcw size={19}/>Пройти заново</button>
    {miss.length?<><h3 className="section-title">Разобрать ошибки</h3>
      <div className="study-list">{miss.map(q=><ListRow key={q.num} title={q.task.title} note={chapters[q.chapter].title}
        art={<i className="lesson-num">{q.num+1}</i>} action={()=>freshScreen({kind:'exam',num,question:q.num})}/>)}</div>
      <h3 className="section-title">Подходящие главы</h3>
      <div className="study-list">{topics.map(n=><ListRow key={n} title={chapters[n].title} note={chapters[n].subtitle}
        art={<Badge at={chapters[n].badge} size={44}/>} action={()=>freshScreen({kind:'chapter',num:n})}/>)}</div></>:
      num+1<checkpoints.length?<button className="soft-btn full home-link" onClick={()=>replace({kind:'exam',num:num+1})}>
        Следующий тест<ArrowRight size={18}/></button>:null}
    <button className="soft-btn full home-link" onClick={pop}><Check/>К тестам</button>
  </section>
}
