// Test the actual bundled EXE, including Win32 resizing, suspend and disk storage.
// The debugging port is set in the test child environment only.
import {chromium} from '@playwright/test'
import {spawn,execFileSync} from 'node:child_process'
import {mkdir,readdir,stat,readFile} from 'node:fs/promises'
import {once} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

const directory=resolve('build/windows')
const file=(await readdir(directory)).find(f=>f.endsWith('.exe'))
const exe=resolve(directory,file)
const evidence=resolve('build/windows-check')
await mkdir(evidence,{recursive:true})
const port=18700+Math.floor(Math.random()*2000)
let endpoint='http://127.0.0.1:'+port
const profile=resolve(process.env.RUNNER_TEMP || 'build','rokada-test-user')
function describe(){
  try{
    console.log(execFileSync('python',['-X','utf8','windows/window-test.py',String(instance.pid),'describe'],{timeout:5000,encoding:'utf8'}))
    console.log(execFileSync('powershell.exe',['-NoProfile','-Command',
      'Get-Process -Name msedgewebview2 -ErrorAction SilentlyContinue | Select-Object ProcessName,Id,Responding | Format-Table'],{timeout:8000,encoding:'utf8'}))
  }catch(e){console.error('Host diagnostics',e.message)}
}
let instance,browser,page
const faults=[]
function native(command,...args){
  execFileSync('python',['windows/window-test.py',String(instance.pid),command,...args.map(String)],{timeout:15000})
}
async function launch(){
  const start=Date.now()
  instance=spawn(exe,[],{cwd:directory,env:{...process.env,
    WEBVIEW2_USER_DATA_FOLDER:profile,
    WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:'--remote-debugging-port='+port+' --force-renderer-accessibility'}})
  instance.stderr.on('data',bytes=>console.log('Native:',bytes.toString().slice(-500)))
  instance.stdout.on('data',bytes=>console.log('Native:',bytes.toString().slice(-500)))
  instance.on('error',err=>console.error(err))
  console.log('Launching real Windows executable',file,(await stat(exe)).size,'bytes, pid',instance.pid)
  let info,debugPort
  while(Date.now()-start<12500){
    if(!debugPort){
      const value=await readFile(resolve(profile,'EBWebView','DevToolsActivePort'),'utf8').catch(()=>undefined)
      if(value){
        debugPort=Number.parseInt(value,10)
        if(debugPort)endpoint='http://127.0.0.1:'+debugPort
        console.log('Runtime opened DevTools endpoint',debugPort)
      }
    }
    assert.equal(instance.exitCode,null,'App terminated before launch')
    const response=await fetch(endpoint+'/json/list').catch(()=>undefined)
    if(response?.ok){
      info=await response.json()
      if(info.some(item=>item.url?.startsWith('https://rokada.invalid/')))break
    }
    await delay(200)
  }
  console.log('WebView2 target',info?.map(item=>item.url))
  if(!info?.length) {
    describe()
    try {
      console.log(execFileSync('powershell.exe',['-NoProfile','-File','windows/window-probe.ps1',String(instance.pid),evidence],{timeout:32000,encoding:'utf8'}))
      const jpg=await readFile(resolve(evidence,'release.jpg'))
      for (const row of jpg.toString('base64').match(/.{1,4096}/g))console.log('WINDOW_release '+row)
    } catch (e){console.log('View probe',e.message)}
    console.log('App UDF',await readdir(profile).catch(()=>[]))
    console.log('Runtime UDF',await readdir(resolve(profile,'EBWebView')).catch(()=>[]))
  }
  browser=await chromium.connectOverCDP(endpoint,{timeout:10000})
  page=browser.contexts().flatMap(c=>c.pages()).find(p=>p.url().startsWith('https://rokada.invalid/'))
  assert(page,'Local app document was not loaded')
  page.setDefaultTimeout(16000)
  page.on('pageerror',e=>{faults.push(e.message);console.error('Script error:',e.message)})
  page.on('console',m=>{if(['warning','error'].includes(m.type()))console.log('WebView2',m.text().slice(0,480))})
  page.on('requestfailed',r=>console.log('Request failed',r.url(),r.failure()?.errorText))
  await page.waitForSelector('.game-screen .board .sq[data-sq=e2]')
  assert.equal(await page.locator('.sq').count(),64)
  assert.equal(await page.locator('.desktop-bar button').count(),3)
  assert(await page.evaluate(()=>!!window.chrome?.webview && !!window.RokadaFiles))
  console.log('Windows board rendered in',Date.now()-start,'ms,',await page.evaluate(()=>navigator.userAgent))
}
async function stop(){
  const exited=once(instance,'exit')
  native('close')
  const result=await Promise.race([exited,delay(8500,null,{ref:false})])
  assert.equal(result?.[0],0,'Window did not close normally')
  await browser.close().catch(()=>{})
  await delay(1100)
}
const button=name=>page.getByRole('button',{name,exact:true})
const tap=name=>button(name).click()
const shot=async name=>{
  await page.screenshot({path:resolve(evidence,name+'.png'),animations:'disabled'})
  if (process.env.ROKADA_PROOFS==='1' && /^(01-|02-|03-|06-|08-|failure)/.test(name)){
    const bytes=await page.screenshot({type:'jpeg',quality:68,scale:'css',animations:'disabled'})
    const rows=bytes.toString('base64').match(/.{1,4096}/g)
    for (const row of rows) console.log('WINDOW_'+name+' '+row)
  }
}
async function layout(name,shape,selected,withScreenshot=true){
  await page.waitForSelector('.app[data-desktop='+shape+']')
  await page.waitForSelector('.desktop-bar button[aria-pressed=true][aria-label="'+selected+'"]')
  await delay(420)
  const g=await page.evaluate(()=>{
    function rect(sel){
      const {x,y,right,bottom,width,height}=document.querySelector(sel).getBoundingClientRect()
      return [x,y,right,bottom,width,height].map(n=>Math.round(n))
    }
    return {window:[innerWidth,innerHeight],board:rect('.board'),actions:rect('.game-actions'),
      tools:rect('.tools'),nav:rect('nav'),bar:rect('.desktop-bar'),header:rect('.sky'),lane:rect('.game-lane')}
  })
  console.log(name,JSON.stringify(g))
  const {window:[w,h],board:b,tools:t,nav:n,bar:r,lane:l,actions:a}=g
  assert(b[4]>=218 && Math.abs(b[4]-b[5])<=1,'Board must be a usable square')
  assert(l[0]>=-1 && l[2]<=w+1 && l[1]>=r[3]-1 && l[3]<=n[1]+1,'Clipped seat or board')
  assert(t[0]>=-1 && t[2]<=w+1 && t[1]>=r[3]-1 && t[3]<=n[1]+1 && n[3]<=h+1,'Clipped controls')
  if(shape==='wide')assert(a[0]>=b[2]+6,'Wide panel must be beside the board')
  else assert(a[1]>=l[3]-1,'Tall controls must be under the seats')
  if(withScreenshot)await shot(name)
  return g
}
async function run(){
  await launch()
  assert.equal(await page.locator('.board .man').count(),32)
  await tap('Горизонтально')
  const wide=await layout('01-horizontal','wide','Горизонтально')
  await tap('Вертикально')
  const tall=await layout('02-vertical','tall','Вертикально')
  assert(wide.window[0]>tall.window[0],'Native window did not change shape')
  await page.keyboard.press('Control+1')
  native('resize',390,595)
  await layout('03-auto-narrow','tall','Авто')
  native('resize',966,651)
  await layout('04-auto-wide','wide','Авто')
  await page.keyboard.press('Control+2')
  await layout('05-key-wide','wide','Горизонтально',false)
  const sq=name=>page.locator('[data-sq='+name+']')
  await sq('e2').click()
  await page.waitForSelector('[data-sq=e4] .dot')
  const start=Date.now()
  await sq('e4').click()
  await page.locator('.movelist button').nth(1).waitFor({timeout:40000})
  const elapsed=Date.now()-start
  console.log('Bot reply in',elapsed,'ms',await page.locator('.movelist').innerText())
  assert(elapsed>=780,'Bot replied instantly')
  await layout('06-game','wide','Горизонтально')
  native('minimize')
  await delay(750)
  native('restore')
  await button('Продолжить').waitFor()
  console.log('Game paused after minimizing native window')
  await tap('Продолжить')
  await tap('Тренер')
  await page.getByLabel('Сообщение тренеру').fill('Какой ход лучше?')
  await tap('Отправить')
  const result=page.locator('.exchange:not([aria-busy]) [data-openui=coach]')
  await result.locator('.variation').waitFor({timeout:60000})
  const reply=await result.innerText()
  console.log('Rendered OpenUI reply:',reply)
  assert(reply.includes('Stockfish 19') && (await result.locator('.variation').innerText()).trim())
  await shot('07-coach')
  await tap('Показать на доске')
  await page.waitForSelector('.move-arrow')
  await tap('Школа')
  await tap('Начать курс')
  await sq('e4').click()
  await page.getByText('Верно!',{exact:false}).first().waitFor()
  await shot('08-school')
  await tap('Назад')
  await tap('Игра')
  await page.keyboard.press('Control+3')
  await layout('09-key-tall','tall','Вертикально')
  await tap('Настройки')
  await tap('Резервная копия')
  await page.getByText('Сжимать файл',{exact:true}).waitFor()
  assert(await button('Сохранить в файл').isEnabled())
  await shot('10-backup')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await button('Продолжить').waitFor()
  await tap('Продолжить')
  await stop()
  await launch()
  await layout('11-restarted','tall','Вертикально')
  const restored=await page.evaluate(()=>{
    const read=key=>JSON.parse(localStorage.getItem('rokada.'+key)||'null')
    return {moves:read('play')?.match.turns.length,paused:read('play')?.match.paused,
      lessons:read('school')?.marks['l:e4']?.clean,question:read('coach')?.[0]?.question}
  })
  console.log('After Windows app restart:',restored)
  assert.deepEqual(restored,{moves:2,paused:true,lessons:1,question:'Какой ход лучше?'})
  assert.deepEqual(faults,[])
  await stop()
  console.log('Windows checks passed')
}
try {await run()} catch (e) {
  console.error(e)
  if(page && !page.isClosed()){
    console.error((await page.locator('body').innerText({timeout:3000}).catch(()=>'' )).slice(-2000))
    await shot('failure').catch(()=>{})
  }
  process.exitCode=1
} finally {
  if(browser?.isConnected())await browser.close().catch(()=>{})
  if(instance && instance.exitCode===null)instance.kill()
}
