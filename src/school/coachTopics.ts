import type { Note } from '../core/coach'
import { counter, gambitPractice, gambits, systems } from './guides'
import { motifs } from './motifs'
import type { Screen } from './nav'

const references=[...gambits,...counter,...gambitPractice,...systems]
const openings:Record<string,RegExp>={
  king:/королевск.*гамбит|гамбит.*королевск|king.?s gambit/,
  queen:/ферзев.*гамбит|гамбит.*ферзев|queen.?s gambit/,
  evans:/эванс|evans/,danish:/северн.*гамбит|датск.*гамбит|danish/,
  vienna:/венск.*гамбит|vienna/,scotch:/шотландск.*гамбит|scotch/,
  morra:/морр|morra/,benko:/волжск|бенко|benko/,budapest:/будапешт|budapest/,
  albin:/альбин|albin/,stafford:/стафф?орд|stafford/,latvian:/латышск|latvian/,
  from:/гамбит.*фром|from.?s gambit/,blackmar:/бл[еэ]кмар|димер|blackmar/,
  englund:/энглунд|englund/,blumenfeld:/блюменфельд|blumenfeld/,
  wing:/флангов.*гамбит|wing gambit/,halloween:/х[еэ]л+оуин|halloween/,
  marshall:/маршалл|marshall/,elephant:/гамбит слона|слоновый гамбит|elephant gambit/,
  italian:/итальянск|итальянк|gi(u|o)oco|italian/,spanish:/испанск|испанк|ру[йи] лопес|ruy lopez|spanish/,
  sicilian:/сицилиан|сицил[ий]|sicilian|найдорф/,
  french:/французск|французк|french/,caro:/каро.{0,5}кан|caro.{0,4}kan/,
  london:/лондон|london/,indian:/староиндийск|king.?s indian/,nimzo:/нимцович|nimzo/,
  slav:/славянск|славянк|slav defense/,english:/английск.*начал|english opening/,
  pirc:/пирц|уфимцев|pirc/,petrov:/русск.*парти|петров|petro[vf]/,
}
const themes:[RegExp,string][]=[
  [/мат (?:за |в )?(?:1|один)|одноходов/,'mateIn1'],[/мат (?:за |в )?(?:2|два)|двухходов/,'mateIn2'],
  [/мат (?:за |в )?(?:3|три)|трехходов/,'mateIn3'],[/мат (?:за |в )?(?:4|четыре)/,'mateIn4'],
  [/сперт.*мат/,'smotheredMate'],[/арабск.*мат/,'arabianMate'],[/мат.*анастаси/,'anastasiaMate'],
  [/мат.*боден/,'bodenMate'],[/мат.*двумя слонами/,'doubleBishopMate'],[/мат.*крюч/,'hookMate'],
  [/ласточкин/,'dovetailMate'],[/мат.*последн|слабость последн/,'backRankMate'],
  [/вилк|двойн.*удар/,'fork'],[/связк|связать/,'pin'],[/сквозн|шампур/,'skewer'],
  [/вскрыт.*(?:напад|атак|шах)/,'discoveredAttack'],[/двойн.*шах/,'doubleCheck'],
  [/ловл.*фигур|поймать фигур/,'trappedPiece'],[/устранени.*защитник/,'capturingDefender'],
  [/завлеч|заман/,'attraction'],[/отвлеч/,'deflection'],[/освобождени.*(?:пол|лини)/,'clearance'],
  [/перекрыти/,'interference'],[/рентген/,'xRayAttack'],[/промежуточн/,'intermezzo'],
  [/тих.*ход/,'quietMove'],[/цугцванг/,'zugzwang'],[/жертв/,'sacrifice'],
  [/атак.*(?:коротк.*рокир|королевск.*фланг)/,'kingsideAttack'],[/атак.*(?:длинн.*рокир|ферзев.*фланг)/,'queensideAttack'],
  [/открыт.*корол/,'exposedKing'],[/проходн.*пеш|пешк.*проходн/,'advancedPawn'],
  [/слаб.*превращ|превращ.*коня/,'underPromotion'],[/пешечн.*(?:оконч|эндш)/,'pawnEndgame'],
  [/конев.*(?:оконч|эндш)/,'knightEndgame'],[/слонов.*(?:оконч|эндш)/,'bishopEndgame'],
  [/ладейн.*(?:оконч|эндш)/,'rookEndgame'],[/ферзев.*(?:оконч|эндш)/,'queenEndgame'],
]
export function schoolAdvice(q:string):Note|undefined {
  const clean=q.replaceAll('ё','е')
  const book=references.find(g=>openings[g.id].test(clean))
  if(book) {
    const defend=/против|ответить|отказ|защити|бороться/.test(clean)
    const line=book.base.split(' ').map((s,i)=>i%2?s:(1+i/2)+'. '+s).join(' ')
    return {title:book.name,text:defend?book.defense:book.plan,example:line,study:['guide:'+book.id,'Разобрать варианты']}
  }
  const tag=themes.find(([re])=>re.test(clean))?.[1]
  if(tag)return {title:motifs[tag][0],text:motifs[tag][1],study:['filter:'+tag,'Решать задачи по теме']}
  if(/обман|ловуш|фейк|блеф/.test(clean))return {title:'Как подготовить ловушку',text:'Заранее найдите сильнейший ответ. Если после него у вас хорошая позиция, можно оставить сопернику шанс ошибиться. Рассчитывайте не только заманчивое взятие, но и спокойный отказ.',study:['chapter:7','Изучить ловушки']}
  if(/мысл|считать вариант|расчет|просчитыва|видеть вперед/.test(clean))return {title:'Как считать варианты',text:'Выберите два хода-кандидата. Представьте первый ход, найдите самый неприятный ответ и свою реакцию. Заново представьте исходную позицию и так же проверьте второй вариант. Сравните результаты.',study:['vision','Рассчитать в уме']}
  if(/оппозиц/.test(clean))return {title:'Оппозиция',text:'Если короли стоят друг против друга через одно поле, тот, кто должен ходить, часто уступает дорогу. Проверьте запасные ходы пешкой, прежде чем отступать.',study:['lesson:opposition','Потренироваться на доске']}
  if(/люсен|луцен|лусен/.test(clean))return {title:'Позиция Лусены',text:'Король стоит перед своей пешкой в шаге от превращения. Подготовьте ладью на четвёртой горизонтали, чтобы закрыться ею от боковых шахов, когда король выйдет из укрытия.',study:['lesson:lucena','Построить мост']}
  if(/филидор/.test(clean))return {title:'Защита Филидора',text:'В ладейном окончании держите короля перед пешкой. Не пускайте чужого короля на шестую горизонталь. Когда туда пойдёт пешка, начинайте давать шахи с тыла.',study:['lesson:philidor-wait','Отработать защиту']}
  if(/морфи|оперн.*парти/.test(clean))return {title:'Партия в опере',text:'Пол Морфи быстро развил фигуры, вскрыл центр и подключил обе ладьи. Пройдите партию от первого удара по центру до жертвы ферзя.',study:['chapter:12','Сыграть за Морфи']}
  if(/мат.*(?:ладь|ферз|слон|конем)|техник.*мат/.test(clean))return {title:'Оттесните короля к краю',text:'Начните с ограничения пространства. Приблизьте своего короля и отнимите у соперника поля отхода. Перед каждым ходом проверяйте, не получился ли пат. В практике можно менять цвет и силу бота.',study:['arena','Поставить мат боту']}
  if(/начать.*уч|с нуля|научи меня|нович|первый урок|основы/.test(clean))return {title:'Первое занятие',text:'Начнём с названий полей. Затем вы расставите фигуры, освоите их ходы и научитесь защищать короля. Каждый шаг можно повторить на доске.',study:['lesson:e4','Начать с нуля']}
}

export function linkTarget(key:string):Screen|undefined {
  const [kind,value]=key.split(':')
  if(kind==='guide'&&references.some(g=>g.id===value)) return {kind,id:value}
  if(kind==='lesson'&&/^[a-z0-9-]+$/.test(value))return {kind:'topic',id:'l:'+value}
  if(kind==='chapter'&&/^(?:[0-9]|1[0-3])$/.test(value))return {kind,num:Number(value)}
  if(kind==='filter'&&Object.prototype.hasOwnProperty.call(motifs,value))return {kind,tag:value}
  if(kind==='vision'||kind==='sprint')return {kind:'speed',mode:kind}
  if(kind==='arena')return {kind}
  if(kind==='catalog')return {kind,query:'гамбит'}
}
