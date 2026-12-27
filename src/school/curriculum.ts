import { chapters } from './chapters'
export { chapters }

export const lessons=chapters.flatMap(c=>c.steps)
export const lessonIndex=new Map(lessons.map((t,i)=>[t.id,i]))
export const chapterOf=(index:number)=>chapters.findIndex(c=>c.steps.some(t=>lessonIndex.get(t.id)===index))
