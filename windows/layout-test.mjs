// Supplement physical Windows UI Automation with sizes larger than the runner's display.
import {chromium} from '@playwright/test'
import {resolve,sep} from 'node:path'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const web=resolve('build/windows-web'), proof=resolve('build/windows-check')
await mkdir(proof,{recursive:true})
const browser=await chromium.launch({channel:'msedge',headless:true})
const context=await browser.newContext({deviceScaleFactor:1.5,locale:'ru-RU'})
const page=await context.newPage()
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.setDefaultTimeout(11000)
await page.route('**/*',async route=>{
  const url=new URL(route.request().url())
  const path=resolve(web,'.'+url.pathname)
  if(url.origin!=='https://rokada.invalid'||!path.startsWith(web+sep))return route.abort()
  return route.fulfill({path})
})
const tap=name=>page.getByRole('button',{name,exact:true}).click()
const snap=async name=>page.screenshot({path:resolve(proof,name+'.jpg'),quality:80,scale:'css',animations:'disabled'})
try{
  await page.goto('https://rokada.invalid/index.html')
  await page.waitForSelector('.sq')
  const rows=[
    [370,569,'tall'],[390,595,'auto'],[462,842,'tall'],[720,1280,'auto'],
    [720,575,'auto'],[756,520,'wide'],[870,625,'wide'],[1024,680,'auto'],
    [1280,720,'tall'],[1366,731,'wide'],[1920,1080,'auto'],[2560,1440,'wide'],
    [370,510,'tall'],[760,450,'wide'],[820,420,'auto'],
  ]
  for (const [index,[width,height,mode]] of rows.entries()){
    const skin=index%12
    const expected=mode==='auto'?(width>=720&&10*width>=11*height?'wide':'tall'):mode
    await page.setViewportSize({width,height})
    await page.evaluate(({skin,mode})=>{
      localStorage.setItem('rokada.desktop.layout',mode)
      localStorage.setItem('rokada.options',JSON.stringify({skin,pieces:skin%3,largePrint:skin%2===1,quiet:true}))
    },{skin,mode})
    await page.reload()
    await page.waitForSelector('.app[data-desktop='+expected+'][data-skin="'+skin+'"] .sq',{state:'attached'})
    await page.evaluate(()=>document.fonts.ready)
    const result=await page.evaluate(()=>{
      const rect=sel=>{
        const {top,right,bottom,left,width,height}=document.querySelector(sel).getBoundingClientRect()
        return [left,top,right,bottom,width,height].map(n=>Math.round(n))
      }
      const clipped=[...document.querySelectorAll('.tools button, .sky button, .desktop-bar button, nav button')].filter(el=>{
        const r=el.getBoundingClientRect()
        return r.left<-.5||r.top<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5||el.scrollWidth>el.clientWidth+3
      }).map(el=>el.getAttribute('aria-label')||el.innerText)
      return {board:rect('.board'),actions:rect('.game-actions'),lane:rect('.game-lane'),
        tools:rect('.tools'),nav:rect('nav'),bar:rect('.desktop-bar'),header:rect('.sky'),clipped}
    })
    const {board:b,tools:t,nav:n,bar:r,lane:l,actions:a,header:h,clipped}=result
    console.log('Edge at 150%',width+'x'+height,mode,'->',expected,'skin',skin,'board',b[4],JSON.stringify(result))
    if([0,5,8,9].includes(skin))await snap('skin-'+skin)
    assert.equal(await page.locator('.sq').count(),64)
    assert.equal(await page.locator('.board .man').count(),32)
    assert(b[4]>=218 && Math.abs(b[4]-b[5])<=1,'Board must be a usable square')
    assert(l[0]>=-1 && l[2]<=width+1 && l[1]>=r[3]-1 && l[3]<=n[1]+1,'Clipped seat or board')
    assert(t[0]>=-1 && t[2]<=width+1 && t[1]>=r[3]-1 && t[3]<=n[1]+1 && n[3]<=height+1,'Clipped controls')
    assert(h[1]>=r[3]-1 && h[3]<=n[1]+1,'Header overlaps navigation')
    assert.deepEqual(clipped,[])
    if(expected==='wide')assert(a[0]>=b[2]+6,'Wide panel must be beside the board')
    else assert(a[1]>=l[3]-1,'Tall controls must be under the seats')
  }
  await page.setViewportSize({width:1100,height:770})
  const focus=()=>page.evaluate(()=>document.activeElement?.getAttribute('data-sq'))
  await page.locator('.sq[data-sq=e2]').focus()
  assert.equal(await page.locator('.sq[tabindex="0"]').count(),1)
  await page.keyboard.press('Enter')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  assert.equal(await focus(),'e4')
  await page.keyboard.press('Space')
  await page.locator('.movelist button').nth(1).waitFor({timeout:30000})
  await tap('Перевернуть доску')
  await page.locator('.sq[data-sq=h1]').focus()
  await page.keyboard.press('ArrowRight')
  assert.equal(await focus(),'g1')
  await page.keyboard.press('End')
  assert.equal(await focus(),'a1')
  await page.keyboard.press('Home')
  assert.equal(await focus(),'h1')
  await tap('Перевернуть доску')
  await tap('Школа')
  await tap('Начать курс')
  await page.waitForSelector('.drill-board .board')
  for(const [key,mode] of [['Control+3','tall'],['Control+2','wide'],['Control+1','wide']]){
    await page.keyboard.press(key)
    await page.waitForSelector('.app[data-desktop='+mode+'] .drill')
    const lead=await page.locator('.drill-lead').boundingBox()
    const board=await page.locator('.drill-board .board').boundingBox()
    assert(mode==='wide'?lead.x>=board.x+board.width:board.y>=lead.y+lead.height-1,'Lesson view did not follow the switch')
  }
  await page.locator('[data-sq=e4]').click()
  await page.getByText('Верно!',{exact:true}).waitFor()
  await tap('Назад')
  await tap('Тренер')
  await page.getByLabel('Сообщение тренеру').fill('Какой ход лучше?')
  await tap('Отправить')
  const answer=page.locator('.exchange:not([aria-busy]) [data-openui=coach]')
  await answer.locator('.variation').waitFor({timeout:45000})
  const reply=await answer.innerText()
  console.log('Rendered OpenUI reply:',reply)
  assert(reply.includes('Stockfish 19') && (await answer.locator('.variation').innerText()).trim())
  await tap('Показать на доске')
  await page.waitForSelector('.move-arrow')
  assert.deepEqual(errors,[])
  console.log('All 12 themes, logical window sizes, shortcuts, lesson layouts and coach passed.')
}catch(e){
  await snap('layout-failure').catch(()=>{})
  console.error(errors)
  throw e
}finally{await browser.close()}
