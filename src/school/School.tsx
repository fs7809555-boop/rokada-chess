import { Banner, Chapter, Course, StudyProgress } from './Course'
import { lessonIndex } from './curriculum'
import { LessonView } from './Trainer'
import { Active, stack, useSchoolTime, type Screen } from './nav'
import { FilterView, Practice, ProblemView, Revision } from './Practice'
import { Speed } from './SpeedView'
import { Catalog, Explore, GuideView, LineView, Openings } from './Openings'
import { Exam, ExamResult, Tests } from './Tests'
import { Arena, Lab } from './Lab'
import { Audit, CorrectionView } from './AuditView'
import './school.css'

function View({screen:t}:{screen:Screen}) {
  switch(t.kind){
    case 'home': return <div className="school-main">
      <Banner section={t.section}/>
      {t.section==='course' && <Course/>}
      {t.section==='openings' && <Openings/>}
      {t.section==='practice' && <Practice/>}
    </div>
    case 'guide':return <GuideView id={t.id}/>
    case 'explore':return <Explore moves={t.moves}/>
    case 'line':return <LineView {...t}/>
    case 'catalog':return <Catalog query={t.query}/>
    case 'audit':return <Audit game={t.game}/>
    case 'correction':return <CorrectionView id={t.id}/>
    case 'arena':return <Arena/>
    case 'lab':return <Lab seed={t.seed}/>
    case 'tests':return <Tests/>
    case 'exam':return <Exam {...t}/>
    case 'examResult':return <ExamResult num={t.num}/>
    case 'progress':return <StudyProgress/>
    case 'chapter':return <Chapter num={t.num}/>
    case 'speed':return <Speed mode={t.mode}/>
    case 'filter':return <FilterView tag={t.tag}/>
    case 'puzzle':return <ProblemView {...t}/>
    case 'review':return <Revision/>
    case 'topic':return <LessonView num={lessonIndex.get(t.id)??0}/>
    case 'lesson':return <LessonView {...t}/>
  }
}
export default function School() {
  const layers=stack.use()
  const top=layers[layers.length-1].screen
  const full=['lesson','topic','puzzle','explore','line','lab','speed','audit','correction','exam'].includes(top.kind)
  useSchoolTime()
  return <main className={'school'+(full?' immersive':'')}>
    {layers.map(({id,screen},i)=><Active.Provider key={id} value={i===layers.length-1}>
      <div className="school-layer" hidden={i!==layers.length-1}><View screen={screen}/></div>
    </Active.Provider>)}
  </main>
}
