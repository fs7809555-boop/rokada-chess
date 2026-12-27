(() => {
  const post = (stage, detail = '') => window.webkit.messageHandlers.check.postMessage({stage,detail:String(detail)})
  const sleep = ms => new Promise(resolve=>setTimeout(resolve,ms))
  const frame = () => new Promise(resolve=>requestAnimationFrame(resolve))
  const start = performance.now()
  const $ = sel => document.querySelector(sel)
  const button = name => Array.from(document.querySelectorAll('button')).find(b=>
    (b.getAttribute('aria-label')||b.innerText).trim()===name && b.getBoundingClientRect().width>0)
  async function wait(fn,label,ms=45000){
    const until=Date.now()+ms
    while(Date.now()<until){if(fn())return;await sleep(80)}
    throw Error(label+' '+document.body.innerText.slice(-650)+' '+($('.exchange')?.outerHTML||'').slice(0,850))
  }
  async function tap(name){
    await wait(()=>button(name)&&!button(name).disabled,'нет кнопки '+name,15000)
    button(name).click()
    await frame()
  }
  async function step(name,text=''){
    await sleep(350)
    post(name,text)
    await sleep(1200)
  }
  const sq = id => $('[data-sq='+id+']')
  const data = key => JSON.parse(localStorage.getItem('rokada.'+key)||'null')
  const assert = (ok,msg) => {if(!ok)throw Error(msg)}
  addEventListener('error',e=>post('js-error',e.message||e.target?.src||e.target?.href||'unknown'),true)
  addEventListener('unhandledrejection',e=>post('promise-error',String(e.reason)))
  const original=console.error
  console.error=(...args)=>{ post('console-error',args.map(String).join(', ')); original.apply(console,args) }
  async function run(){
    await wait(()=>sq('e2'),'Игра не загрузилась')
    const startup=performance.now()-start
    const box=$('.board').getBoundingClientRect()
    assert(box.width>250 && Math.abs(box.height-box.width)<1,'размер доски')
    assert(box.left>=0 && box.right<=innerWidth+1 && box.bottom<$('nav').getBoundingClientRect().top,'границы доски')
    assert(window.RokadaNative && window.RokadaFiles && window.RokadaProfile,'нет native bridge')
    if(window.rokadaCheckResume){
      assert(data('school')?.marks['l:e4']?.clean===1,'урок не сохранился')
      assert(data('play')?.match.paused && data('play').match.turns.length===2,'партия не сохранилась')
      assert(data('options')?.skin===4,'тема не сохранилась')
      await step('restored','Pause, theme, game and lesson after process restart')
      post('success','Verified restart')
      return
    }
    await step('game',JSON.stringify({startup,viewport:[innerWidth,innerHeight],board:box.width}))
    sq('e2').click()
    await wait(()=>sq('e4').querySelector('.dot'),'метка хода')
    const begin=performance.now()
    sq('e4').click()
    await frame()
    const frameMs=performance.now()-begin
    await wait(()=>document.querySelectorAll('.movelist button').length===2,'ответ бота')
    const elapsed=performance.now()-begin
    assert(elapsed>780,'бот сходил мгновенно')
    post('background',JSON.stringify({frameMs,bot:elapsed}))
    await wait(()=>data('play')?.match.paused && !document.hidden,'пауза при сворачивании',190000)
    await step('paused','Game paused on background')
    await tap('Продолжить')
    await tap('Тренер')
    await tap('Какой ход лучше?')
    await wait(()=>$('.exchange:not([aria-busy]) [data-openui=coach] .variation')?.innerText.trim()
      && button('Показать на доске'),'вариант Stockfish',60000)
    const reply=$('[data-openui=coach]').innerText
    assert(reply.includes('Stockfish 19'),'Stockfish не ответил')
    await step('coach',reply)
    await tap('Показать на доске')
    await wait(()=>$('.move-arrow'),'нет стрелки')
    await tap('Школа')
    await wait(()=>button('Начать курс'),'школа')
    await step('school')
    await tap('Начать курс')
    await wait(()=>sq('e4'),'первый урок')
    sq('e4').click()
    await wait(()=>document.body.innerText.includes('Верно!'),'урок')
    await step('lesson')
    await tap('Назад')
    await tap('Игра')
    await tap('Настройки')
    await tap('Оформление')
    await tap('Классика')
    await tap('Орех')
    await tap('Турнир')
    await step('appearance')
    await tap('Готово')
    await tap('Резервная копия')
    await wait(()=>button('Включить автокопию') && !button('Сохранить в файл')?.disabled,'автокопия')
    await step('backup')
    post('restart','Ready for a cold process restart')
  }
  run().catch(error=>post('fail',error.message+' '+String(error.stack)))
})()
