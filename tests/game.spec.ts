import {test, expect, type Page} from '@playwright/test'
const btn = (p:Page,name:string) => p.getByRole('button',{name,exact:true})
const sq = (p:Page,square:string) => p.locator('[data-sq='+square+']')
const move = async (p:Page,lan:string) => {
  await sq(p,lan.slice(0,2)).tap()
  await sq(p,lan.slice(2)).tap()
}

test('Tap, bot response, OpenUI reply and live arrow',async({page})=>{
  const errors: string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{ if (['error','warning'].includes(m.type())) errors.push(m.text()) })
  await page.goto('/')
  await sq(page,'e2').tap()
  await expect(sq(page,'e4').locator('.dot')).toBeVisible()
  await sq(page,'e4').tap()
  await expect(page.locator('.movelist button')).toHaveCount(2,{timeout:10000})
  const fen=await page.locator('.board').getAttribute('data-fen')
  await btn(page,'Тренер').tap()
  await page.getByLabel('Сообщение тренеру').fill('Какой ход лучше?')
  await btn(page,'Отправить').tap()
  const card=page.locator('.exchange:not([aria-busy]) [data-openui="coach"]')
  await expect(card).toContainText('Stockfish 19',{timeout:14000})
  await expect(card.locator('.variation')).toBeVisible()
  await btn(page,'Показать на доске').tap()
  await expect(page.locator('.move-arrow')).toBeVisible()
  await expect(page.locator('.board')).toHaveAttribute('data-fen',fen!)
  expect(errors).toEqual([])
})

test('Local mate, stats, replay, game persistence', async({page})=>{
  await page.goto('/')
  await btn(page,'Новая игра').tap()
  await btn(page,'Вдвоём').tap()
  await btn(page,'Начать игру').tap()
  for (const lan of ['f2f3','e7e5','g2g4','d8h4']) await move(page,lan)
  await expect(page.locator('.result')).toContainText('Чёрные победили')
  await btn(page,'Статистика').tap()
  await page.locator('.game-history .row').tap()
  await btn(page,'К началу').tap()
  await expect(sq(page,'d8').locator('svg')).toHaveCount(1)
  await btn(page,'В конец').tap()
  await expect(sq(page,'h4').locator('svg')).toHaveCount(1)
  await page.reload()
  await expect(page.locator('.result')).toContainText('Мат')
})
test('Second player, auto-pause and recovery',async({page})=>{
  await page.goto('/')
  await btn(page,'Новая игра').tap()
  await btn(page,'Вдвоём').tap()
  await page.getByRole('switch').tap()
  await btn(page,'Начать игру').tap()
  await move(page,'e2e4')
  await expect(page.locator('.sq').first()).toHaveAttribute('data-sq','h1')
  await page.evaluate(()=>window.rokadaSuspend?.())
  await expect(btn(page,'Продолжить')).toBeVisible()
  const before=await page.locator('.time').allTextContents()
  await page.reload()
  await expect(btn(page,'Продолжить')).toBeVisible()
  expect(await page.locator('.time').allTextContents()).toEqual(before)
  await btn(page,'Продолжить').tap()
  await move(page,'c7c5')
  await btn(page,'Отменить ход').tap()
  await expect(page.locator('.movelist button')).toHaveCount(1)
})
test('Desktop drag, hints and alternative board theme',async({page})=>{
  await page.setViewportSize({width:1280,height:800})
  await page.goto('/')
  await btn(page,'Настройки').click()
  await btn(page,'Лес').click()
  await btn(page,'Закрыть').click()
  await expect(page.locator('.theme-1')).toBeVisible()
  const a=await sq(page,'g1').boundingBox(), b=await sq(page,'f3').boundingBox()
  await page.mouse.move(a!.x+20,a!.y+20)
  await page.mouse.down()
  await page.mouse.move(b!.x+20,b!.y+20,{steps:10})
  await page.mouse.up()
  await expect(sq(page,'f3').locator('svg')).toHaveCount(1)
  await expect(page.locator('.movelist button')).toHaveCount(2,{timeout:8000})
  await btn(page,'Подсказка').click()
  await expect(page.locator('.move-arrow')).toBeVisible({timeout:8000})
})

test('Drag keeps one lifted piece in hand, cancellation and drop never repeat the move',async({page})=>{
  await page.goto('/')
  await btn(page,'Новая игра').tap()
  await btn(page,'Вдвоём').tap()
  await btn(page,'Начать игру').tap()
  const a=await sq(page,'b1').boundingBox(), b=await sq(page,'c3').boundingBox()
  const center=(v:NonNullable<typeof a>):[number,number]=>[v.x+v.width/2,v.y+v.height/2]
  await page.mouse.move(...center(a!))
  await page.mouse.down()
  await page.mouse.move(...center(b!),{steps:12})
  const lifted=page.locator('.in-hand')
  await expect(lifted).toHaveCount(1)
  await expect(sq(page,'b1').locator('.lifted')).toHaveCount(1)
  const pos=await lifted.boundingBox()
  expect(Math.abs(center(pos!)[0]-center(b!)[0])).toBeLessThan(3)
  await page.locator('.board').dispatchEvent('pointercancel',{isPrimary:true,pointerType:'mouse'})
  await page.mouse.up()
  await expect(lifted).toHaveCount(0)
  await expect(sq(page,'b1').locator('.piece')).toHaveCount(1)
  await expect(page.locator('.movelist button')).toHaveCount(0)
  await page.mouse.move(...center(a!))
  await page.mouse.down()
  await page.mouse.move(...center(b!),{steps:4})
  await page.mouse.up()
  await expect(sq(page,'c3').locator('.piece')).toHaveCount(1)
  await expect(sq(page,'c3').locator('.travel')).toHaveCount(0)
  await expect(page.locator('.movelist button')).toHaveCount(1)
})

test('The board clears the notch, home indicator and navigation on compact and tablet layouts',async({page})=>{
  await page.goto('/')
  await page.locator('.board').waitFor()
  for (const [width,height,top,bottom,side] of [
    [393,852,59,34,0],[852,393,0,21,59],[320,568,20,0,0],[568,320,0,0,0],
    [375,667,20,0,0],[667,375,0,0,0],[430,932,59,34,0],[932,430,0,21,59],
    [768,1024,24,20,0],[1024,768,24,20,0],[375,540,0,0,0],[812,310,0,0,44],
  ]){
    await page.setViewportSize({width,height})
    const result=await page.evaluate(async({top,bottom,side})=>{
      const root=document.documentElement
      for(const [key,value] of Object.entries({top,bottom,left:side,right:side})){
        root.style.setProperty('--'+key,value+'px')
      }
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
      const nav=document.querySelector('nav')!.getBoundingClientRect()
      const board=document.querySelector('.board')!.getBoundingClientRect()
      const visible=Array.from(document.querySelectorAll('.game-screen button, .board, nav')).every(el=>{
        const r=el.getBoundingClientRect()
        const floor=el.tagName==='NAV'?innerHeight-bottom:nav.top
        return !r.width || (r.left>=side-1 && r.right<=innerWidth-side+1 && r.top>=top-1 && r.bottom<=floor+1)
      })
      const target=document.elementFromPoint(board.left+board.width*4.5/8,board.top+board.height*6.5/8)
      return {usable:board.width>=224 && Math.abs(board.width-board.height)<1,visible,
        touched:target?.closest('.sq')?.getAttribute('data-sq')}
    },{top,bottom,side})
    expect(result,width+'×'+height).toEqual({usable:true,visible:true,touched:'e2'})
  }
})
