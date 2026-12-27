import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium, webkit } from '@playwright/test'

const url=process.env.ROKADA_PAGES || 'http://127.0.0.1:4210/rokada-chess/'
const browserName=process.env.ROKADA_BROWSER || 'chromium'
const browser=browserName==='webkit'? await webkit.launch() :
  await chromium.launch({executablePath:['/usr/bin/chromium','/usr/bin/google-chrome'].find(existsSync)})
const errors=[]
try{
  const context=await browser.newContext({locale:'ru-RU',isMobile:true,hasTouch:true,viewport:{width:390,height:844},deviceScaleFactor:1})
  const page=await context.newPage()
  page.setDefaultTimeout(20000)
  page.on('pageerror',err=>errors.push(String(err)))
  page.on('response',resp=>{if(resp.status()>=400)errors.push([resp.status(),resp.url()])})
  const tap=async name=>page.getByRole('button',{name,exact:true}).tap()
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000})
  await page.locator('.board').waitFor()
  await page.waitForFunction(()=>navigator.serviceWorker?.controller?.state==='activated',undefined,{timeout:60000})
  const files=await page.evaluate(async()=>{
    const names=(await caches.keys()).filter(name=>name.startsWith('rokada-chess:'))
    return (await (await caches.open(names[0])).keys()).map(file=>file.url)
  })
  assert(files.length>20)
  assert(files.every(name=>name.startsWith(url)))
  assert(files.some(name=>name.endsWith('.wasm')))
  await tap('Настройки')
  await page.getByText('Готово для игры без интернета').waitFor()
  console.log(browserName,'cached',files.length,'resources, switching offline')
  await context.setOffline(true)
  await page.reload({waitUntil:'domcontentloaded'})
  await page.locator('[data-sq=e2]').tap()
  await page.locator('[data-sq=e4]').tap()
  await page.locator('.movelist button').nth(1).waitFor()
  const fen=await page.locator('.board').getAttribute('data-fen')
  await tap('Тренер')
  await page.getByLabel('Сообщение тренеру').fill('Какой ход лучше?')
  await tap('Отправить')
  const reply=page.locator('.exchange:not([aria-busy]) [data-openui="coach"]')
  await reply.locator('.variation').waitFor()
  assert.match(await reply.innerText(),/Stockfish 19/)
  console.log('Offline coach:',(await reply.innerText()).slice(0,160))
  await tap('Показать на доске')
  await page.locator('.move-arrow').waitFor()
  assert.equal(await page.locator('.board').getAttribute('data-fen'),fen)
  await tap('Школа')
  await tap('Начать курс')
  await page.locator('[data-sq=e4]').tap()
  await page.getByText('Верно!',{exact:false}).first().waitFor()
  await page.reload({waitUntil:'domcontentloaded'})
  await page.locator('.board').waitFor()
  assert.equal(await page.locator('.board').getAttribute('data-fen'),fen)
  await tap('Школа')
  await page.getByText('Светлый угол',{exact:false}).first().waitFor()
  console.log('Game, offline reload, school and progress verified')
  assert.deepEqual(errors,[])
} catch(err) {
  console.error(errors)
  const page=browser.contexts()[0]?.pages()[0]
  if(page)console.error((await page.locator('body').innerText()).slice(-900))
  throw err
} finally {
  await browser.close()
}
