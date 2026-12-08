const { _electron } = require('playwright')
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
;(async () => {
  assert.equal(process.platform, 'darwin')
  const home = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'sd-ui-'))
  fs.mkdirSync('mac-ui', {recursive:true})
  const instance = await _electron.launch({args:['.'], env:{...process.env, STUDYDESK_HOME:home, STUDYDESK_SYNC_CONFIG:home+'-config', AULA_NO_LOGIN_ITEM:'1', AULA_NO_UPDATES:'1'}})
  try {
    const page = await instance.firstWindow()
    page.setDefaultTimeout(25000)
    await page.waitForFunction(()=>!!window.__aula)
    await page.evaluate(()=>window.aula.invoke('settings.update',{onboarded:true,general:{language:'zh'}}))
    await page.reload()
    await page.waitForFunction(()=>window.__aula && document.documentElement.lang==='zh')
    await page.locator('html.vibrant nav[aria-label="StudyDesk"]').first().waitFor()
    for (const theme of ['light','dark']) {
      await instance.evaluate(({BrowserWindow,nativeTheme},theme)=>{
        nativeTheme.themeSource=theme
        BrowserWindow.getAllWindows().find(w=>w.isVisible()).setSize(...(theme==='dark'?[960,640]:[1200,780]))
      },theme)
      await page.emulateMedia({colorScheme:theme,reducedMotion:'reduce'})
      await page.waitForTimeout(800)
      await page.screenshot({path:'mac-ui/'+theme+'.png'})
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    }
    const trigger = accelerator => instance.evaluate(({Menu}, key) => {
      const find = items => {
        for (const item of items) {
          if (item.accelerator === key) return item
          const match = item.submenu && find(item.submenu.items)
          if (match) return match
        }
      }
      const item = find(Menu.getApplicationMenu().items)
      if (!item?.enabled) throw Error('Missing native command: ' + key)
      item.click()
    }, accelerator)
    await page.keyboard.press('Meta+k')
    await page.waitForFunction(() => document.activeElement?.hasAttribute('cmdk-input'))
    const results = page.locator('[cmdk-list]')
    await results.getByText(/欢迎使用 StudyDesk/).first().waitFor()
    assert(!(await results.innerText()).includes('Welcome to Aula'))
    await page.screenshot({path:'mac-ui/search.png'})
    await page.keyboard.press('Escape')
    await page.locator('[cmdk-input]').waitFor({state:'hidden'})
    await trigger('CmdOrCtrl+,')
    await page.locator('[data-settings-section]').first().waitFor({state:'attached'})
    await trigger('CmdOrCtrl+K')
    await page.waitForFunction(() => document.activeElement?.hasAttribute('cmdk-input'))
    await page.keyboard.press('Escape')
    await page.locator('[cmdk-input]').waitFor({state:'hidden'})
    await page.evaluate(()=>window.__aula.navigate({name:'settings',section:'about'}))
    const panel=page.locator('[data-release-panel]')
    await panel.waitFor()
    await panel.scrollIntoViewIfNeeded()
    assert.equal(await panel.locator('input[name=study-update-mode]').count(),0)
    await page.screenshot({path:'mac-ui/settings.png'})
  } finally { await instance.close() }
})().catch(err=>{console.error(err);process.exitCode=1})
