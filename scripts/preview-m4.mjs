import { chromium, firefox, webkit } from '@playwright/test'
import { existsSync, writeFileSync, readdirSync, readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
const dir = '.local/m4/'
const output = {}
for (const [name, type] of Object.entries({ chromium, firefox, webkit })) {
  if (!existsSync(type.executablePath())) {
    output[name] = { status: 'NOT VERIFIED', reason: 'Playwright browser binary not installed' }
    continue
  }
  const browser = await type.launch()
  try {
    const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    const errors = [],
      assets = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (e) => {
      if (e.type() === 'error') errors.push(e.text())
    })
    p.on('response', (res) => {
      if (res.url().includes('/assets/')) assets.push(res.url().split('/').at(-1))
    })
    const click = (n) => p.getByRole('button', { name: n, exact: true }).click()
    await p.goto('http://127.0.0.1:8158/?dataset=sample', { waitUntil: 'networkidle' })
    await click('Lessons')
    await click('Quick Entry')
    await p.keyboard.type('232')
    await p.keyboard.press('Enter')
    assert.equal(await p.locator('.identity h1').innerText(), 'Jack Wilson')
    await click('Back to class overview')
    const initial = assets.slice()
    assert.ok(!initial.some((n) => /TrendChart|chart-renderer|Reports/.test(n)))
    await click('Analytics')
    await p.locator('.distribution').waitFor()
    const classAssets = assets.slice()
    assert.ok(!classAssets.some((n) => /TrendChart|chart-renderer/.test(n)))
    await click('Students')
    await click('Progress')
    await p.locator('.trend-chart svg path[transform^=matrix]').first().waitFor()
    await p.locator('.learn').evaluate((el) => el.scrollIntoView({ block: 'center' }))
    if (name === 'chromium')
      await p.screenshot({ path: dir + 'screenshots/33_Production_Preview.png' })
    await click('Table')
    assert.equal(await p.locator('.trend-table tbody tr').count(), 8)
    assert.deepEqual(errors, [])
    output[name] = {
      status: 'PASS',
      version: browser.version(),
      initial,
      classAssets,
      progressAssets: assets,
      errors,
    }
  } finally {
    await browser.close()
  }
}
output.bundles = readdirSync('dist/assets').map((file) => {
  const data = readFileSync('dist/assets/' + file)
  return { file, bytes: data.length, gzip: gzipSync(data).length }
})
writeFileSync(dir + 'verification/browser_compatibility.json', JSON.stringify(output, null, 2))
console.log(output)
