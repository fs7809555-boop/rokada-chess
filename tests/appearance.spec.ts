import { test, expect, type Page } from '@playwright/test'

const button=(page:Page,name:string)=>page.getByRole('button',{name,exact:true})
const tap=(page:Page,name:string)=>button(page,name).tap()

test('Appearance follows system mode, keeps a manual chessboard and restores previous settings',async({page})=>{
  await page.goto('/')
  await page.evaluate(()=>localStorage.setItem('rokada.options',JSON.stringify({name:'Денис',theme:1,sound:false})))
  await page.reload()
  const board=page.locator('.board-wrap')
  await expect(board).toHaveClass(/theme-1/)
  await expect(button(page,'Включить звук')).toBeVisible()
  await tap(page,'Настройки')
  await tap(page,'Оформление')
  await tap(page,'Классика')
  await tap(page,'Орех')
  await tap(page,'Турнир')
  await expect(board).toHaveClass(/theme-1/)
  await page.getByRole('switch',{name:/Как на телефоне/}).tap()
  await page.emulateMedia({colorScheme:'dark'})
  await expect(page.locator('.app')).toHaveAttribute('data-skin','5')
  await page.emulateMedia({colorScheme:'light'})
  await expect(page.locator('.app')).toHaveAttribute('data-skin','4')
  await page.keyboard.press('Escape')
  await tap(page,'В тон теме')
  await tap(page,'Закрыть')
  await page.reload()
  await expect(board).toHaveClass(/theme-4/)
  await expect(board.locator('.piece.set-1')).toHaveCount(32)
  await expect(page.getByText('Денис')).toBeVisible()
  await tap(page,'Школа')
  await tap(page,'Начать курс')
  await expect(page.locator('.board-wrap:visible')).toHaveClass(/theme-4/)
})

test('All twelve themes fit on narrow screens and allow reset without changing the user or sound',async({page})=>{
  await page.setViewportSize({width:320,height:568})
  await page.goto('/')
  await tap(page,'Отключить звук')
  await tap(page,'Настройки')
  await tap(page,'Оформление')
  const sleeves=page.locator('.preview-choice')
  let index=0
  for(const name of ['Пейзажи','Классика','Минимализм']){
    await tap(page,name)
    await expect(sleeves).toHaveCount(4)
    for(let i=0;i<4;i++){
      await sleeves.nth(i).tap()
      await expect(page.locator('.app')).toHaveAttribute('data-skin',String(index++))
      expect(await page.locator('.appearance').evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThan(3)
    }
  }
  await tap(page,'Сбросить вид')
  await tap(page,'Готово')
  await tap(page,'Закрыть')
  await expect(page.locator('.app')).toHaveAttribute('data-skin','0')
  await expect(button(page,'Включить звук')).toBeVisible()
})
