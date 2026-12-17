import { chromium, firefox, webkit, expect } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
const root = path.resolve(process.argv[2])
const version = JSON.parse(fs.readFileSync(path.join(root, 'VERSION.json')))
const dir = '.local/rc/'
const browsers = {},
  views = []
const shot = (p, name) =>
  p.screenshot({ path: dir + 'screenshots/' + name + '.png', animations: 'disabled' })
for (const [channel, type] of Object.entries({
  chromium,
  chrome: chromium,
  msedge: chromium,
  firefox,
  webkit,
})) {
  if (type !== chromium && !fs.existsSync(type.executablePath())) {
    browsers[channel] = 'NOT VERIFIED – browser binary missing'
    continue
  }
  let browser
  try {
    browser = await type.launch(
      type === chromium ? { channel, ignoreDefaultArgs: ['--disable-back-forward-cache'] } : {},
    )
    const p = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      hasTouch: true,
      reducedMotion: 'reduce',
    })
    const errors = []
    p.setDefaultTimeout(9000)
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    const click = (name) => p.getByRole('button', { name, exact: true }).click()
    await p.addInitScript(() => {
      window.addEventListener('pageshow', (e) => (window.restored = e.isTrusted && e.persisted))
    })
    await p.goto(version.origin + '/?dataset=sample', { waitUntil: 'networkidle' })
    await p.locator('#teacherNotes:enabled').waitFor()
    assert.equal(await p.evaluate(() => !!navigator.locks), true)
    await p.fill('#teacherNotes', 'Demo 演示 · 日本語')
    await click('After Class')
    await p.reload()
    await p.locator('#growth').waitFor()
    await click('In Class')
    await expect(p.locator('#teacherNotes')).toHaveValue('Demo 演示 · 日本語')
    await click('Reset demo data')
    await click('Cancel')
    await click('Lessons')
    await click('Quick Entry')
    await p.keyboard.type('232')
    await p.keyboard.press('Enter')
    await expect(p.locator('.identity h1')).toHaveText('Jack Wilson')
    await click('Back to class overview')
    await click('Students')
    await click('Progress')
    await p.locator('.trend-chart svg').waitFor()
    await p.locator('.learn').evaluate((el) => el.scrollIntoView({ block: 'center' }))
    const b = await p.locator('.trend-chart svg').boundingBox()
    await p.touchscreen.tap(b.x + b.width * 0.55, b.y + b.height * 0.6)
    await p.locator('.chart-tip').waitFor()
    await p.goto('about:blank')
    await p.goBack({ waitUntil: 'commit', timeout: 4000 }).catch(() => {})
    await p.locator('h1').first().waitFor()
    const bfcache = await p.evaluate(() => window.restored)
    const details = {
      version: browser.version(),
      bfcache: bfcache ? 'verified' : 'NOT VERIFIED',
      errors,
    }
    if (channel === 'chromium') {
      await click('Students')
      for (const [width, height] of [
        [1920, 1080],
        [1440, 900],
        [1366, 768],
        [1280, 800],
        [1180, 820],
        [1024, 768],
        [390, 844],
      ]) {
        await p.setViewportSize({ width, height })
        for (const screen of ['Students', 'Progress', 'Analytics', 'Lessons']) {
          await click(screen)
          if (width <= 1024 && screen === 'Students') {
            const toggle = p.getByRole('button', { name: 'Toggle student list' })
            if ((await toggle.getAttribute('aria-expanded')) === 'true') await toggle.click()
          }
          await p
            .locator(
              {
                Students: '.assessment-panel',
                Progress: '.trend-chart svg',
                Analytics: '.distribution',
                Lessons: '.rate',
              }[screen],
            )
            .first()
            .waitFor()
          const sizes = await p.evaluate(() => [
            document.documentElement.scrollWidth,
            document.querySelector('main').scrollWidth,
            document.querySelector('main').clientWidth,
          ])
          views.push({ width, height, screen, sizes })
          assert.ok(sizes[0] <= width && sizes[1] <= sizes[2] + 1, JSON.stringify(views.at(-1)))
          await shot(
            p,
            screen === 'Lessons' && width === 1024
              ? '23_iPad_Overview'
              : screen === 'Lessons' && width === 390
                ? '24_Mobile_Overview'
                : screen + '-' + width,
          )
        }
      }
      await p.setViewportSize({ width: 1280, height: 890 })
      await p.goto(pathToFileURL(root + path.sep).href)
      await p.getByText('Start Stacker.cmd', { exact: true }).first().waitFor()
      await shot(p, '01_Windows_Package_Folder')
      const logs = JSON.parse(
        fs.readFileSync(dir + 'verification/portable_startup_results.json'),
      ).logs
      const output = dir + 'verification/startup_log.txt'
      fs.writeFileSync(output, logs.map((item) => item.output).join(''))
      await p.goto(pathToFileURL(path.resolve(output)).href)
      await shot(p, '02_Windows_Startup')
      for (const lang of ['EN', 'ZH']) {
        const guide = path.join(root, 'TEACHER_GUIDE_' + lang + '.html')
        if (!fs.existsSync(guide)) continue
        await p.goto(pathToFileURL(guide).href)
        assert.equal(
          await p.evaluate(
            () => Array.from(document.images).filter((i) => i.naturalWidth > 0).length,
          ),
          5,
        )
        await shot(p, lang === 'EN' ? '25_Teacher_Guide_EN' : '26_Teacher_Guide_ZH')
        await p.emulateMedia({ media: 'print' })
        await p.pdf({ path: dir + lang + '-print.pdf', format: 'A4', printBackground: true })
        await p.emulateMedia({ media: 'screen' })
      }
    }
    assert.deepEqual(errors, [])
    browsers[channel] = { ...details, status: 'PASS' }
    console.log(channel, browsers[channel])
  } catch (e) {
    console.log(channel, String(e).slice(0, 450))
    browsers[channel] = { status: 'FAIL', reason: String(e).slice(0, 450) }
    process.exitCode = 1
  } finally {
    await browser?.close()
  }
}
fs.writeFileSync(dir + 'verification/browser_results.json', JSON.stringify(browsers, null, 2))
fs.writeFileSync(dir + 'verification/viewport_results.json', JSON.stringify(views, null, 2))
