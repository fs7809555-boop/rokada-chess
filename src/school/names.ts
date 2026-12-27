// The catalog preserves the original Lichess spelling for proper names and searching.
const families:Record<string,string>={
  'Alekhine Defense':'Защита Алехина','Amar Opening':'Дебют Амара','Amazon Attack':'Атака Амазонки',
  'Amsterdam Attack':'Амстердамская атака',"Anderssen's Opening":'Дебют Андерсена',
  'Australian Defense':'Австралийская защита','Barnes Defense':'Защита Барнса','Barnes Opening':'Дебют Барнса',
  'Basque Opening':'Баскский дебют','Benko Gambit':'Волжский гамбит','Benoni Defense':'Защита Бенони',
  'Bird Opening':'Дебют Бёрда',"Bishop's Opening":'Дебют слона','Blackmar-Diemer Gambit':'Гамбит Блэкмара — Димера',
  'Blumenfeld Countergambit':'Контргамбит Блюменфельда','Bogo-Indian Defense':'Защита Боголюбова',
  'Bongcloud Attack':'Атака Бонгклауд','Borg Defense':'Защита Борга','Canard Opening':'Дебют Канара',
  'Caro-Kann Defense':'Защита Каро — Канн','Carr Defense':'Защита Карра','Catalan Opening':'Каталонское начало',
  'Center Game':'Центральный дебют','Clemenz Opening':'Дебют Клеменца','Colle System':'Система Колле',
  'Creepy Crawly Formation':'Система ползучих пешек','Czech Defense':'Чешская защита','Danish Gambit':'Северный гамбит',
  'Dresden Opening':'Дрезденский дебют','Duras Gambit':'Гамбит Дураса','Dutch Defense':'Голландская защита',
  'Döry Defense':'Защита Дёри','East Indian Defense':'Восточноиндийская защита','Elephant Gambit':'Гамбит слона',
  'English Defense':'Английская защита','English Opening':'Английское начало','English Orangutan':'Английский орангутанг',
  'Englund Gambit':'Гамбит Энглунда','Formation':'Расстановка','Four Knights Game':'Дебют четырёх коней',
  'French Defense':'Французская защита','Fried Fox Defense':'Защита Фрида Фокса','Global Opening':'Глобальный дебют',
  'Goldsmith Defense':'Защита Голдсмита','Grob Opening':'Дебют Гроба','Grünfeld Defense':'Защита Грюнфельда',
  'Gunderam Defense':'Защита Гундерама','Hippopotamus Defense':'Защита гиппопотама','Horwitz Defense':'Защита Горвица',
  'Hungarian Opening':'Венгерское начало','Indian Defense':'Индийская защита','Irish Gambit':'Ирландский гамбит',
  'Italian Game':'Итальянская партия','Kangaroo Defense':'Защита кенгуру',"King's Gambit":'Королевский гамбит',
  "King's Indian Attack":'Староиндийское начало',"King's Indian Defense":'Староиндийская защита',
  "King's Knight Opening":'Дебют королевского коня',"King's Pawn Game":'Дебют королевской пешки',
  "King's Pawn Opening":'Дебют королевской пешки','Kádas Opening':'Дебют Кадаша',
  'Lasker Simul Special':'Система Ласкера','Latvian Gambit':'Латышский гамбит','Lemming Defense':'Защита лемминга',
  'Lion Defense':'Защита льва','London System':'Лондонская система','Marienbad System':'Мариенбадская система',
  'Mexican Defense':'Мексиканская защита','Mieses Opening':'Дебют Мизеса','Mikenas Defense':'Защита Микенаса',
  'Modern Defense':'Современная защита','Montevideo Defense':'Защита Монтевидео','Neo-Grünfeld Defense':'Нео-Грюнфельд',
  'Nimzo-Indian Defense':'Защита Нимцовича','Nimzo-Larsen Attack':'Дебют Ларсена','Nimzowitsch Defense':'Дебют Нимцовича',
  'Old Indian Defense':'Древнеиндийская защита','Owen Defense':'Защита Оуэна','Paleface Attack':'Атака бледнолицего',
  "Petrov's Defense":'Русская партия','Philidor Defense':'Защита Филидора','Pirc Defense':'Защита Пирца — Уфимцева',
  'Polish Defense':'Польская защита','Polish Opening':'Дебют Сокольского','Ponziani Opening':'Дебют Понциани',
  'Portuguese Opening':'Португальский дебют',"Pseudo Queen's Indian Defense":'Псевдоновоиндийская защита',
  'Pterodactyl Defense':'Защита птеродактиля',"Queen's Gambit":'Ферзевый гамбит',"Queen's Indian Accelerated":'Ускоренная новоиндийская защита',
  "Queen's Indian Defense":'Новоиндийская защита',"Queen's Pawn Game":'Дебют ферзевой пешки',
  "Queen's Pawn":'Дебют ферзевой пешки','Rapport-Jobava System':'Система Раппорта — Джобавы','Rat Defense':'Защита крысы',
  'Richter-Veresov Attack':'Атака Рихтера — Вересова','Robatsch Defense':'Защита Робача','Rubinstein Opening':'Дебют Рубинштейна',
  'Ruy Lopez':'Испанская партия','Réti Opening':'Дебют Рети','Saragossa Opening':'Сарагосский дебют',
  'Scandinavian Defense':'Скандинавская защита','Scotch Game':'Шотландская партия','Semi-Slav Defense':'Полуславянская защита',
  'Sicilian Defense':'Сицилианская защита','Slav Defense':'Славянская защита','Slav Indian':'Славяно-индийская защита',
  'Sodium Attack':'Атака натрия','St. George Defense':'Защита святого Георгия','Tarrasch Defense':'Защита Тарраша',
  'Three Knights Opening':'Дебют трёх коней','Torre Attack':'Атака Торре','Trompowsky Attack':'Атака Тромповского',
  'Valencia Opening':'Валенсийский дебют','Van Geet Opening':'Дебют ван Гета',"Van't Kruijs Opening":'Дебют ван Круйса',
  'Vienna Gambit':'Венский гамбит','Vienna Game':'Венская партия','Vulture Defense':'Защита грифа','Wade Defense':'Защита Уэйда',
  'Ware Defense':'Защита Уэра','Ware Opening':'Дебют Уэра','Yusupov-Rubinstein System':'Система Юсупова — Рубинштейна',
  'Zaire Defense':'Защита Заира','Zukertort Defense':'Защита Цукерторта','Zukertort Opening':'Дебют Цукерторта',
}
const variants:Record<string,string>={
  'Evans Gambit':'Гамбит Эванса','Smith-Morra Gambit':'Гамбит Морра','Smith-Morra Gambit Accepted':'Принятый гамбит Морра',
  'Albin Countergambit':'Контргамбит Альбина','Vienna Gambit':'Венский гамбит','Scotch Gambit':'Шотландский гамбит',
  'Stafford Gambit':'Гамбит Стаффорда','Budapest Gambit':'Будапештский гамбит','From Gambit':'Гамбит Фрома',
  'Falkbeer Countergambit':'Контргамбит Фалькбеера','Marshall Attack':'Атака Маршалла','Italian Gambit':'Итальянский гамбит',
  'Fried Liver Attack':'Атака Фегателло','Traxler Counterattack':'Контратака Тракслера','Two Knights Defense':'Защита двух коней',
  'Giuoco Piano':'Тихая игра','Giuoco Pianissimo':'Тишайшая игра','Najdorf Variation':'Вариант Найдорфа',
  'Dragon Variation':'Вариант дракона','Accelerated Dragon':'Ускоренный дракон','Alapin Variation':'Вариант Алапина',
  'Scheveningen Variation':'Схевенингенский вариант','Sveshnikov Variation':'Челябинский вариант','Sicilian Dragon':'Дракон',
  'Paulsen Variation':'Вариант Паульсена','Kan Variation':'Вариант Кана','Taimanov Variation':'Вариант Тайманова',
  'Rossolimo Variation':'Вариант Россолимо','Moscow Variation':'Московский вариант','English Attack':'Английская атака',
  'Sämisch Variation':'Система Земиша','Four Pawns Attack':'Атака четырёх пешек','Classical Variation':'Классический вариант',
  'Exchange Variation':'Разменный вариант','Classical Defense':'Классическая защита','Advance Variation':'Вариант продвижения',
  'Winawer Variation':'Вариант Винавера','Tarrasch Variation':'Вариант Тарраша','Rubinstein Variation':'Вариант Рубинштейна',
  'Panov Attack':'Атака Панова','Modern Variation':'Современный вариант','Main Line':'Главная линия',
  'Möller Defense':'Защита Мёллера','Berlin Defense':'Берлинская защита','Morphy Defense':'Защита Морфи',
  'Steinitz Defense':'Защита Стейница','Open':'Открытый вариант','Closed':'Закрытый вариант',
  'Lasker Defense':'Защита Ласкера','Orthodox Defense':'Ортодоксальная защита','Chigorin Defense':'Защита Чигорина',
  'Modern Defense':'Современная защита','Kieseritzky Gambit':'Гамбит Кизерицкого','Muzio Gambit':'Гамбит Муцио',
  "King's Knight Gambit":'Гамбит королевского коня',"Bishop's Gambit":'Гамбит слона',
  'Wing Gambit':'Фланговый гамбит','Elephant Trap':'Ловушка слона','Steinitz Gambit':'Гамбит Стейница',
}
const alias:Record<string,string>={
  'Волжский гамбит':'гамбит бенко','Северный гамбит':'датский гамбит','Русская партия':'защита петрова',
  'Испанская партия':'руй лопес испанка','Дебют Сокольского':'польское начало орангутанг','Дебют Бёрда':'дебют берда',
  'Гамбит Морра':'смит морра','Сицилианская защита':'сицилианка','Защита Пирца — Уфимцева':'защита пирц',
  'Итальянская партия':'итальянка','Староиндийская защита':'староиндийка','Французская защита':'французка',
}
export function localTitle(raw:string) {
  const [base,...other]=raw.split(/[:,] /)
  const name=base.replace(/ (Accepted|Declined)$/,'')
  const ru=families[name]||name
  const part=other.map(x=>variants[x]||x.replace(/^with /,'с ').replace(/ Gambit$/,' · гамбит').replace(/ Variation$/,' · вариант'))
  const status=base.endsWith(' Accepted')?' · принят':base.endsWith(' Declined')?' · отказ':''
  return {title:ru+status,subtitle:part.join(', '),aliases:alias[ru]||''}
}
export const normalize=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zа-я0-9]+/g,' ').trim()
