import type { CSSProperties } from 'react'
import { createContext } from 'react'

export const families=['Пейзажи','Классика','Минимализм']
export const pieceNames=['Рокада','Турнир','Линии']
export const Skin = createContext(0)

function palette(name:string,pair:number,light:boolean,board:number,colors:string){
  const [bg,surface,lift,text,muted,accent,secondary,success]=colors.split(' ').map(value=>'#'+value)
  return {name,pair,light,board,bg,surface,lift,text,muted,accent,secondary,success}
}
export const palettes=[
  palette('Полночь',3,false,0,'111126 1d1d39 292946 faf9ff aaa9c4 ffd08a bfb1ff 68dab1'),
  palette('Север',2,false,1,'091e29 112f3a 1b414b effcf9 a4c1c7 74edd6 9ecbfd 87eab1'),
  palette('Сакура',1,true,7,'fcf4f4 fffbfa f4e7e9 38242e 765363 972d56 704076 1d6855'),
  palette('Маяк',0,true,3,'f3f6f7 fffffd e6eef2 182e41 4e6475 9c400f 155581 19694c'),
  palette('Орех',5,true,4,'f5eddd fff9ed ece0cb 302318 715a43 803a19 6a4724 266444'),
  palette('Сукно',4,false,1,'102823 19362e 264539 f4edde b8c9bc e9c687 b4d5ba 8fe6bd'),
  palette('Бордо',7,false,0,'27131b 381f27 4a2d37 fff4de d4b8b8 f0c486 f2c1ca 98e4c4'),
  palette('Фарфор',6,true,3,'f2f4f6 ffffff e4eaf3 1c293f 53627b 234c80 4b4d83 125e50'),
  palette('Снег',9,true,5,'f7f7f5 ffffff eaeae6 161815 5b5e5a 17221f 37463c 236149'),
  palette('Графит',8,false,5,'101011 1b1b1c 29292b f4f4f4 b2b2b6 f0f0ef cbcbd0 91e4bf'),
  palette('Шалфей',11,true,6,'eff4ee fbfcfa e0eadf 1b2b22 506353 215f49 4b5934 165c41'),
  palette('Кобальт',10,false,3,'0b1528 12213b 1c3052 f1f5ff a9bad5 91baff c2c9ff 7be6d6'),
]

export function effectiveSkin(choice:number,system:boolean,night:boolean){
  if(!palettes[choice])choice=0
  return system&&palettes[choice].light===night?palettes[choice].pair:choice
}
export function mix(a:string,b:string,share:number){
  const result=[1,3,5].map(i=>{
    const x=parseInt(a.slice(i,i+2),16),y=parseInt(b.slice(i,i+2),16)
    return Math.round(x*(1-share)+y*share).toString(16).padStart(2,'0')
  })
  return '#'+result.join('')
}
export function colors(index:number):CSSProperties{
  const p=palettes[index] || palettes[0]
  const {bg,surface,lift,text,muted,accent,secondary,success,light}=p
  return {
    '--bg':bg,'--surface':surface,'--lift':lift,'--text':text,
    '--gold':accent,'--muted':muted,'--mint':success,'--lav':secondary,
    '--line':index===0?'#ffffff13':mix(surface,text,light?.13:.105),
    '--label':mix(text,bg,.13),'--on-accent':light?'#ffffff':bg,
    '--inset':mix(bg,surface,.34),'--tint':mix(surface,accent,light?.105:.16),
    '--stroke-accent':mix(surface,accent,.5),'--tint2':mix(surface,secondary,.14),
    '--positive':mix(surface,success,.12),'--dim':mix(surface,text,.26),
    '--danger':light?'#a22234':'#ffb1b6','--caution':light?'#954108':'#ffbb86',
    '--negative':mix(surface,light?'#c22635':'#ff7191',.115),
    '--accent-soft':mix(surface,accent,.085),
    '--accent-dark':mix(accent,'#000000',.16),
    '--bar':light?surface:mix(bg,surface,.65),
    '--header-art':light?'#ffffff':text,
    colorScheme:light?'light':'dark',
    color:text,
  } as CSSProperties
}
