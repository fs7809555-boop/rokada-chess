import { Chess, type Color, type Move, type PieceSymbol } from 'chess.js'
import { colorName, material, moveTitle, names, other, price, resultFor, sanList, toMove } from './chess'
import { schoolAdvice } from '../school/coachTopics'
import { search, type Analysis } from './engine'

export type Note = { title: string, text: string, example?: string, lan?: string, source?: string, study?: [string,string] }
export type ThreadItem = { question: string, response: string, fen: string, key: number }

const pieces: Record<PieceSymbol, string> = {
  p:'Пешка идёт вперёд на одно поле, а с начальной позиции может сразу на два, если путь свободен. Бьёт по диагонали на одно поле вперёд. На последней горизонтали превращается в ферзя, ладью, слона или коня.',
  r:'Ладья ходит на любое число свободных полей по вертикали или горизонтали. На открытой линии она особенно сильна. Ориентировочная ценность — пять пешек.',
  b:'Слон ходит по диагонали на любое расстояние до препятствия. Он всю партию остаётся на полях одного цвета. Попробуйте открыть диагональ ходом центральной пешки.',
  n:'Конь идёт буквой Г. Сначала два поля по прямой, затем одно в сторону. Он перепрыгивает через фигуры и всегда меняет цвет поля. С середины доски у него до восьми ходов.',
  k:'Король ходит на одно поле в любую сторону. Нельзя становиться под удар или вплотную к чужому королю. При шахе нужно уйти, перекрыть линию удара или взять атакующую фигуру.',
  q:'Ферзь совмещает ходы ладьи и слона. Двигается по прямой и по диагонали до первого препятствия. Не спешите атаковать им в одиночку, соперник может развить фигуры с темпом.',
}
const topics: [RegExp, Note][] = [
  [/рокиров|0-0|o-o/, { title:'Как сделать рокировку', study:['lesson:short','Выполнить рокировку'], text:'Передвиньте короля на две клетки к ладье. Ладья сама встанет рядом с ним с другой стороны. Король и эта ладья ещё не ходили, а между ними пусто. Король не под шахом, не пересекает битое поле и не попадает под удар.', example:'Белые  e1 → g1  или  e1 → c1' }],
  [/(?:на )?проходе|en passant/, { title:'Взятие на проходе', study:['lesson:ep','Попробовать на доске'], text:'Когда пешка делает первый ход сразу на два поля и оказывается рядом с вашей, вы можете взять её так, словно она прошла одно поле. Это право действует только следующим ходом.', example:'Белая пешка e5, чёрные d7–d5. Ответ e5 × d6.' }],
  [/ферзев.*гамбит|гамбит.*ферз/, { title:'Ферзевый гамбит', text:'Пешкой c4 белые подрывают центр. Если чёрные взяли на c4, займите центр и подготовьте возврат пешки. При защите e6 развивайте коня на c3 и не спешите с разменами.', example:'1. d4 d5  2. c4 dxc4  3. e3' }],
  [/гамбит|жертв/, { title:'Зачем жертвовать пешку', study:['catalog','Выбрать гамбит'], text:'В гамбите вы отдаёте материал ради другого преимущества, например быстрого развития или открытой линии. Перед жертвой найдите конкретное продолжение на принятие и на отказ. В королевском гамбите ход f4 ослабляет вашего короля.', example:'1. e4 e5  2. f4 exf4  3. Nf3' }],
  [/пешк|пешек|превращ/, { title:'Пешка', study:['lesson:pawn','Сделать ход пешкой'], text:pieces.p }],
  [/ладья|ладь[еёиую]|ладей/, { title:'Ладья', study:['lesson:rook','Походить ладьёй'], text:pieces.r }],
  [/слон/, { title:'Слон', study:['lesson:bishop','Походить слоном'], text:pieces.b }],
  [/кон[ьяеюи]|лошад/, { title:'Конь', study:['lesson:knight','Походить конём'], text:pieces.n }],
  [/ферз|королев/, { title:'Ферзь', study:['lesson:qmove','Походить ферзём'], text:pieces.q }],
  [/корол|шах(?:$|[ауе]|\s)/, { title:'Король и шах', study:['lesson:check','Защитить короля'], text:pieces.k }],
  [/пат|ничь|ниче[йе]/, { title:'Когда получается ничья', study:['lesson:stalemate','Разобрать пат'], text:'При пате нет ни одного законного хода, а король не под шахом. В Рокаде ничья также фиксируется при недостатке материала для мата, третьем повторении позиции или после 50 ходов каждой стороны без взятий и ходов пешками.' }],
  [/мат[а-я]*\s|мат$|цель|правил|как играть|с нуля/, { title:'Цель партии', study:['lesson:mate','Разобрать мат'], text:'Поставьте мат. Это шах, от которого нет защиты. Попробуйте сначала отнять у короля поля отступления. Шах не обязателен на каждом ходу. Если под шахом ваш король, защититесь, прежде чем продолжать атаку.' }],
  [/вилк|двойн/, { title:'Вилка', text:'Одна фигура бьёт сразу по двум целям. Особенно сильна вилка с шахом. Проверьте поля возле короля, откуда конь попутно нападает на ладью или ферзя. Убедитесь, что коня нельзя просто съесть.' }],
  [/связк/, { title:'Связка', text:'Посмотрите вдоль линии ладьи, слона или ферзя. Если за неприятельской фигурой стоит король, она не может открыть его шаху. Давите на связанную фигуру ещё раз или используйте поле, которое она лишь формально защищает.' }],
  [/дебют|начать парти|начале|начало|открыти/, { title:'Начало партии', study:['chapter:4','Пройти главу о дебюте'], text:'Займите центр пешкой, выведите коней и слонов, сделайте рокировку. Проверяйте угрозы соперника после каждого ответа. В примере белые развивают слона с атакой на f7.', example:'1. e4 e5  2. Nf3 Nc6  3. Bc4' }],
  [/эндшпил|окончан/, { title:'Когда фигур осталось мало', study:['chapter:10','Изучить эндшпиль'], text:'Сделайте короля активным, если ему не грозит мат. В пешечном окончании проведите короля перед своей пешкой и боритесь за ключевые поля. В ладейном ищите активность и ставьте ладью позади проходной.' }],
  [/время|скорост|быстр/, { title:'Темп и точность', study:['sprint','Начать спринт'], text:'Для обучения начните с 15 + 10. Пока соперник думает, найдите два его возможных ответа. Перед ходом проверьте, не отдаёте ли фигуру с шахом. Когда этот порядок войдёт в привычку, переходите к 5 минутам.' }],
  [/запис|букв|нотаци|pgn/, { title:'Как читать ходы', study:['lesson:san','Читать нотацию'], text:'В записи партии K — король, Q — ферзь, R — ладья, B — слон, N — конь. Ход пешки пишут без заглавной буквы. Знак × или x означает взятие, + означает шах, # означает мат.', example:'Nf3 — конь идёт на f3. O-O — короткая рокировка.' }],
]

export function explainMove(m:Move, chess:Chess) {
  const after = new Chess(m.after)
  if (after.isCheckmate()) return 'Мат. У короля нет ни безопасного поля, ни способа заблокировать шах или взять атакующую фигуру.'
  if (after.isStalemate()) return 'Пат. У соперника нет допустимых ходов, а его король не под шахом.'
  if (m.isKingsideCastle() || m.isQueensideCastle()) return 'Рокировка уводит короля с центральной вертикали и выводит ладью ближе к центру.'
  if (m.promotion) return 'Пешка дошла до последней горизонтали. Превращение даёт новую фигуру.'
  const pieces = after.board().flat().filter(p => p && p.color !== m.color && p.type !== 'p' &&
    after.attackers(p.square,m.color).includes(m.to))
  const ideas: string[] = []
  if (chess.isCheck()) ideas.push('Этот ход защищает от шаха.')
  if (m.captured) ideas.push(m.isEnPassant() ? 'Здесь возможно взятие на проходе.' : 'Берём фигуру на ' + m.to + ' и проверяем ответное взятие.')
  if (after.isCheck()) ideas.push('Шах вынуждает соперника защитить короля.')
  if (pieces.length > 1) ideas.push('Двойной удар по полям ' + pieces.map(p=>p!.square).join(' и ') + '.')
  else if (pieces.length && !after.isCheck()) ideas.push('Появляется нападение на ' + pieces[0]!.square + '.')
  if (!ideas.length && chess.isAttacked(m.from,other(m.color)) && !after.isAttacked(m.to, other(m.color))) ideas.push('Фигура выходит из-под удара и занимает безопасное поле.')
  if (!ideas.length && m.piece === 'p' && /[de][45]/.test(m.to)) ideas.push('Пешка занимает центр. Посмотрите, какие диагонали и линии теперь открылись.')
  if (!ideas.length && 'bn'.includes(m.piece) && /[18]/.test(m.from)) ideas.push('Развиваем лёгкую фигуру с исходной линии, чтобы она влияла на игру.')
  if (!ideas.length && m.piece === 'k') ideas.push('Король меняет позицию. Проверьте пути к проходным пешкам обеих сторон.')
  return ideas.join(' ') || 'Сравните, какие поля фигура контролировала до и после хода. Теперь найдите сильнейший ответ соперника.'
}
function attacked(chess:Chess, c:Color):Note {
  const targets = chess.board().flat().filter(p=>p?.color === c && chess.isAttacked(p.square,other(c)))
    .sort((a,b)=>price[b!.type]-price[a!.type])
  const text = targets.map(p => names[p!.type] + ' ' + p!.square + (chess.isAttacked(p!.square,c) ? ' (есть защита)' : ' (нет защиты)')).join(', ')
  return { title:'Под ударом · '+ colorName(c), text: text ? text + '. Проверьте, выгодно ли сопернику взятие. Связанные фигуры тоже могут отмечаться как защита.' : 'Сейчас прямых нападений на ваши фигуры нет. Поищите у соперника шахи и двойные удары следующим ходом.' }
}

export function advice(question: string, fen: string, side?:Color): Note | undefined {
  const q = question.toLowerCase().trim().replace(/[?.!]+$/,'')
  const board = new Chess(fen)
  const lesson = schoolAdvice(q)
  if (lesson) return lesson
  if (/под боем|под удар|угро[зж]|атакован|защитить мои|защищен|защищён|в опасност/.test(q)) return attacked(board,side ?? board.turn())
  if (/материал|сильнее|вед[ёе]т|(?:^|\s)сч[ёе]т/.test(q)) {
    const w=material(board,'w'), b=material(board,'b')
    return { title:'Баланс материала', text:'Белые набрали ' + w + ' очк., чёрные ' + b + ' очк. ' + (w === b ? 'Материал равен.' : colorName(w>b?'w':'b') + ' впереди на ' + Math.abs(w-b) + '.') + ' Учтите ещё безопасность королей и активность фигур.', example:'Пешка 1 · Конь и слон 3 · Ладья 5 · Ферзь 9' }
  }
  if (/план|думат|размышл|проверить/.test(q)) {
    const phase = board.isCheck() ? 'Королю шах. Ищите защиту.' : Math.max(material(board,'w'), material(board,'b')) < 16 ?
      'Проверьте возможность провести пешку и активизировать короля.' : board.moveNumber() < 10 ?
        'Оцените центр, развитие лёгких фигур и возможность рокировки.' : 'Найдите свою наименее активную фигуру и наметьте для неё поле.'
    return { title:'План на ход', study:['chapter:11','Научиться считать варианты'], text:phase + ' Какие у соперника шахи, взятия и угрозы? Наметьте два хода-кандидата. На каждый найдите его лучший ответ. В конце проверьте свой выбор на зевок.' }
  }
  if (/лучши[йе]|посовет|вариант|подсказ|как.*поход|какой.*ход|куда.*ход|как.*сход|анализ|ходить|ход$|помог|как.*выиграть/.test(q) && !/как ходит (кон|пеш|слон|корол|ферз|лад)/.test(q)) return undefined
  const topic = topics.find(([pattern]) => pattern.test(q))
  if (topic) return topic[1]
  return {title:'Чем я могу помочь', text:'Я локальный шахматный тренер. Могу оценить позицию, предложить ход, найти атакованные фигуры и объяснить основные правила. Попробуйте спросить «Что под боем?» или «Как сделать рокировку?».'}
}
export function engineNote(fen:string, analysis:Analysis):Note {
  const board = new Chess(fen)
  const move = new Chess(fen).move(toMove(analysis.best))
  const pv = analysis.lines.find(l=>l.moves[0] === analysis.best)
  const moves = pv ? sanList(fen, pv.moves.slice(0,5)) : [move.san]
  return { title:moveTitle(move), text:explainMove(move,board), example:moves.join('   '), lan:move.lan,
    source: analysis.engine === 'Stockfish' ? 'Stockfish 19 · ' + colorName(board.turn()) : 'Быстрый локальный расчёт' }
}

export async function answer(question:string, fen:string, signal:AbortSignal, side?:Color) {
  const note = advice(question,fen,side)
  if (note) return program(note)
  const end = resultFor(new Chess(fen))
  if (end) return program({ title:end.why, text:'В этой позиции партия окончена. Начните новую игру, чтобы разобрать следующий ход.' })
  const analysis = await search({ fen, signal, time:980, depth:16 })
  return program(engineNote(fen, analysis))
}

// Only the app's structured notes become OpenUI Lang. No untrusted text is evaluated.
export function program(note:Note) {
  const str = (v:string) => JSON.stringify(v)
  const nodes = ['heading = CoachHeading(' + str(note.title) + ')', 'body = CoachText(' + str(note.text) + ')']
  if (note.example) nodes.push('line = MoveLine(' + str(note.example) + ')')
  if (note.study) nodes.push('studyLink = OpenLesson(' + str(note.study[0]) + ', ' + str(note.study[1]) + ')')
  if (note.lan) nodes.push('actionLink = ShowMove(' + str(note.lan) + ', ' + str(note.source || '') + ')')
  return 'root = CoachReply([' + nodes.map(n => n.split(' ')[0]).join(', ') + '])\n' + nodes.join('\n')
}
