import { createContext, useContext } from 'react'
import { createLibrary, defineComponent } from '@openuidev/react-lang'
import { ArrowUpRight, GraduationCap } from 'lucide-react'
import { z } from 'zod/v4'

export const ShowContext = createContext<((lan:string) => void) | null>(null)
const CoachHeading = defineComponent({
  name:'CoachHeading', description:'Заголовок ответа тренера',
  props:z.object({ title:z.string() }),
  component:({props}) => <h3>{props.title}</h3>,
})
const CoachText = defineComponent({
  name:'CoachText', description:'Объяснение на русском языке',
  props:z.object({ text:z.string() }),
  component:({props}) => <p>{props.text}</p>,
})
const MoveLine = defineComponent({
  name:'MoveLine', description:'Вариант или пример ходов',
  props:z.object({ text:z.string() }),
  component:({props}) => <div className="variation">{props.text}</div>,
})
const ShowMove = defineComponent({
  name:'ShowMove', description:'Подсветить рекомендуемый ход в текущей позиции',
  props:z.object({ lan:z.string(), source:z.string() }),
  component:function Show({props}) {
    const show = useContext(ShowContext)
    return <><small>{props.source}</small><button className="soft-btn" disabled={!show} onClick={() => show?.(props.lan)}>
      {show ? <>Показать на доске<ArrowUpRight size={18}/></> : 'Позиция изменилась'}</button></>
  },
})
export const LearnContext = createContext<((key:string)=>void)|null>(null)
const OpenLesson = defineComponent({
  name:'OpenLesson', description:'Перейти из ответа в упражнение школы, разбор дебюта или тренировку',
  props:z.object({ target:z.string(), label:z.string() }),
  component:function Learn({props}){
    const learn=useContext(LearnContext)
    return <button className="soft-btn" disabled={!learn} onClick={()=>learn?.(props.target)}>
      <GraduationCap size={19} className="gold"/>{props.label}<ArrowUpRight size={17}/>
    </button>
  },
})
const CoachReply = defineComponent({
  name:'CoachReply', description:'Ответ локального шахматного тренера',
  props:z.object({ items:z.array(z.union([CoachHeading.ref,CoachText.ref,MoveLine.ref,ShowMove.ref,OpenLesson.ref])) }),
  component:({props,renderNode}) => <article data-openui="coach" className="reply">{renderNode(props.items)}</article>,
})
export const library = createLibrary({
  id:'rokada-coach', root:'CoachReply', components:[CoachReply, CoachHeading, CoachText, MoveLine, ShowMove, OpenLesson],
})
