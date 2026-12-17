import { chromium, expect } from '@playwright/test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const portable = process.argv[2] === 'portable'
const url = 'http://127.0.0.1:' + (portable ? 8159 : 8157) + '/?dataset=sample&year=2026'
const browser = await chromium.launch()
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  p.setDefaultTimeout(10000)
  const btn = (name) => p.getByRole('button', { name, exact: true })
  const click = (name) => btn(name).click()
  const ready = async () => {
    await p.locator('#teacherNotes:enabled').waitFor()
    await expect(p.locator('.sample-strip')).toContainText('Full-year')
  }
  const chart = () => p.locator('.trend-chart svg path[transform^=matrix]').first().waitFor()
  const samples = {}
  async function measure(name, fn) {
    const start = performance.now()
    await fn()
    await p.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))),
        ),
    )
    ;(samples[name] ??= []).push(performance.now() - start)
  }
  await measure('firstSeed', async () => {
    await p.goto(url)
    await ready()
  })
  const key = 'sample.2026.v1.stacker.data.v4'
  const raw = () => p.evaluate((k) => localStorage.getItem(k), key)
  const seed = await raw()
  assert.equal(JSON.parse(seed).students.length, 85)
  for (let i = 0; i < 10; i++) {
    await measure('reload', async () => {
      await p.reload()
      await ready()
    })
    await measure('progress', async () => {
      await click('Progress')
      await chart()
    })
    await measure('allTerms', async () => {
      await p.getByLabel('Time range').selectOption('all')
      await expect(p.locator('.timeline-row')).toHaveCount(32)
      await chart()
    })
    await measure('analytics', async () => {
      await click('Analytics')
      await expect(p.locator('.bar-row')).toHaveCount(32)
    })
    await measure('classSwitch', async () => {
      await p.locator('#classroom').selectOption(i % 2 ? '5c' : '5b')
      await expect(p.locator('.class-metrics strong').first()).toHaveText(i % 2 ? '27' : '28')
    })
    await measure('students', async () => {
      await click('Students')
      await ready()
    })
    await p.locator('#classroom').selectOption('5a')
    await click('Lessons')
    await click('Quick Entry')
    await expect(p.locator('.identity h1')).toHaveText('Emily Chen')
    await measure('stack', () => p.keyboard.press(String(i % 2 ? 3 : 4)))
    await measure('saveAndNext', async () => {
      await p.keyboard.press('Enter')
      await expect(p.locator('.identity h1')).toHaveText('Jack Wilson')
    })
    await click('Back to class overview')
    await click('Students')
    await click('Reset demo data')
    await measure('reset', async () => {
      await click('Reset demo')
      await ready()
      await expect(p.locator('h1')).toHaveText('Emily Chen')
    })
    assert.equal(await raw(), seed)
  }
  assert.deepEqual(errors, [])
  const metrics = Object.fromEntries(
    Object.entries(samples).map(([k, v]) => {
      const a = v.slice().sort((a, b) => a - b)
      return [
        k,
        {
          n: v.length,
          mean: v.reduce((s, n) => s + n) / v.length,
          p50: a[Math.ceil(a.length * 0.5) - 1],
          p95: a[Math.ceil(a.length * 0.95) - 1],
          max: a.at(-1),
        },
      ]
    }),
  )
  for (const [k, v] of Object.entries(metrics))
    console.log(k, ...Object.values(v).map((n) => n.toFixed(1)))
  fs.mkdirSync('.local/rc2/verification', { recursive: true })
  fs.writeFileSync(
    '.local/rc2/verification/performance_' + (portable ? 'portable' : 'dev') + '.json',
    JSON.stringify({ url, browser: browser.version(), metrics, samples, errors }, null, 2),
  )
} finally {
  await browser.close()
}
