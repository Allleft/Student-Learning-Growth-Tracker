import { chromium } from '@playwright/test'
import fs from 'node:fs'
import assert from 'node:assert/strict'

const dir = '.local/m4/verification'
fs.mkdirSync(dir, { recursive: true })
const results = []
const lifecycle = []
const browser = await chromium.launch()
function stats(samples) {
  const a = [...samples].sort((x, y) => x - y)
  return {
    n: a.length,
    mean: a.reduce((x, y) => x + y, 0) / a.length,
    p50: a[Math.ceil(a.length * 0.5) - 1],
    p95: a[Math.ceil(a.length * 0.95) - 1],
    max: a.at(-1),
  }
}
try {
  for (const [students, lessons] of [
    [30, 20],
    [100, 40],
  ]) {
    const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    await p.addInitScript(() => {
      const counts = (window.observerCounts = { created: 0, active: 0, late: 0, disposed: 0 })
      const Base = window.ResizeObserver
      window.ResizeObserver = class extends Base {
        constructor(fn) {
          super((...args) => {
            if (this.done) counts.late++
            fn(...args)
          })
          counts.created++
          counts.active++
        }
        disconnect() {
          if (!this.done) {
            counts.disposed++
            counts.active--
            this.done = true
          }
          super.disconnect()
        }
      }
    })
    await p.goto('http://127.0.0.1:8157', { waitUntil: 'networkidle' })
    const info = await p.evaluate(
      async ({ students, lessons }) => {
        const { freshSnapshot, validSnapshot, STORAGE_KEY } =
          await import('/src/repositories/localStorage.ts')
        const d = freshSnapshot()
        d.students = Array.from({ length: students }, (_, i) => ({
          ...d.students[0],
          id: 'student-' + (i + 1),
          name: 'Demo ' + (i + 1),
          firstName: 'Demo',
          lastName: String(i + 1),
        }))
        d.lessons = Array.from({ length: lessons }, (_, i) => ({
          ...d.lessons[0],
          id: '5a-lesson-' + (i + 1),
          number: i + 1,
          topic: 'Topic ' + (i + 1),
          date: new Date(Date.UTC(2026, 1, 3 + i * 4)).toISOString().slice(0, 10),
        }))
        const sample = d.records['student-1:5a-lesson-1:inClass']
        d.records = {}
        for (const s of d.students)
          for (const l of d.lessons)
            for (const phase of ['inClass', 'afterClass'])
              d.records[s.id + ':' + l.id + ':' + phase] = {
                ...sample,
                teacherNotes: 'Practice 中文 · ' + s.id,
                updatedAt: '2026-12-17T00:00:00.000Z',
              }
        const data = { ...d }
        delete data.selection
        const raw = JSON.stringify(data)
        const measures = { read: [], write: [], serialize: [], validate: [] }
        const measure = (name, fn) => {
          const start = performance.now()
          fn()
          measures[name].push(performance.now() - start)
        }
        for (let i = 0; i < 20; i++) {
          measure('serialize', () => JSON.stringify(data))
          measure('validate', () => {
            if (!validSnapshot(d)) throw Error('fixture')
          })
          measure('write', () => localStorage.setItem(STORAGE_KEY, raw + ' '.repeat(i % 2)))
          measure('read', () => localStorage.getItem(STORAGE_KEY))
        }
        localStorage.setItem(STORAGE_KEY, raw)
        let low = 0,
          high = 8388608,
          failure
        while (high - low > 1024) {
          const n = Math.floor((high + low) / 2)
          try {
            localStorage.setItem('synthetic-quota', 'x'.repeat(n))
            low = n
          } catch (e) {
            high = n
            failure = e.name
          }
        }
        localStorage.removeItem('synthetic-quota')
        if (localStorage.getItem(STORAGE_KEY) !== raw) throw Error('corrupt after quota')

        return {
          bytes: new Blob([raw]).size,
          characters: raw.length,
          records: Object.keys(data.records).length,
          measures,
          quota: {
            extraAsciiCharacters: low,
            firstFailedUpperBound: high,
            failure,
            originalIntact: true,
          },
        }
      },
      { students, lessons },
    )
    const samples = info.measures
    const measure = async (name, fn) => {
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

    p.setDefaultTimeout(8000)
    const click = (name) => p.getByRole('button', { name, exact: true }).click()
    const wait = (locator) => p.locator(locator).first().waitFor()
    const chart = () => wait('.trend-chart svg path[transform^=matrix]')
    async function loadScreen(lessons) {
      await p.evaluate(
        (lessons) => sessionStorage.setItem('stacker.workspace.v1', JSON.stringify({ lessons })),
        lessons,
      )
      await measure(lessons ? 'lessonsInitial' : 'studentsInitial', async () => {
        await p.reload()
        await wait(lessons ? 'tbody tr' : '.assessment-panel')
      })
    }
    for (let i = 0; i < 5; i++) {
      await loadScreen(false)
      await measure('progressFirst', async () => {
        await click('Progress')
        await chart()
      })
      await loadScreen(true)
      await measure('analyticsFirst', async () => {
        await click('Analytics')
        await wait('.distribution')
      })
    }
    await click('Lessons')
    await click('Quick Entry')
    for (let i = 0; i < 20; i++) {
      await measure('stack', () => p.keyboard.press(String(1 + (i % 5))))
      await measure('next', () => p.keyboard.press('Enter'))
      assert.equal(await p.locator('.identity h1').innerText(), 'Demo ' + (i + 2))
    }
    await click('Back to class overview')
    await click('Students')
    await click('Progress')
    await chart()
    for (let i = 0; i < 10; i++) {
      await measure('student', () =>
        p.locator('[data-student-id=student-' + (1 + (i % 2)) + ']').click(),
      )
      await measure('term', async () => {
        await p.getByLabel('Term', { exact: true }).selectOption(String(i % 2 ? 1 : 2))
        await wait(i % 2 ? '.trend-chart svg' : '.empty-panel')
      })
    }
    await p.getByLabel('Time range').selectOption('custom')
    for (let i = 0; i < 10; i++) {
      await measure('date', () =>
        p.getByLabel('From', { exact: true }).fill(i % 2 ? '2026-01-01' : '2026-02-06'),
      )
      await click('Table')
      await measure('render', async () => {
        await click('Chart')
        await chart()
      })
    }
    await click('Analytics')
    for (let i = 0; i < 10; i++) {
      await measure('distribution', () =>
        p.getByLabel('Lesson', { exact: true }).selectOption('5a-lesson-' + (1 + (i % 2))),
      )
      await measure('drilldown', async () => {
        await p.locator('[data-distribution=number] button:enabled').first().click()
        await wait('.level-list')
      })
    }
    const cdp = await p.context().newCDPSession(p)
    const snapshots = []
    async function inspect(turn) {
      await cdp.send('HeapProfiler.collectGarbage')
      const dom = await cdp.send('Memory.getDOMCounters')
      const heap = await cdp.send('Runtime.getHeapUsage')
      const observers = await p.evaluate(() => window.observerCounts)
      snapshots.push({ turn, dom, heapBytes: heap.usedSize, observers })
      assert.equal(observers.active, 0)
      assert.equal(observers.late, 0)
    }
    await inspect(0)
    for (let i = 1; i <= 50; i++) {
      await click('Students')
      await measure('progressWarm', async () => {
        await click('Progress')
        await chart()
      })
      assert.equal(await p.locator('.trend-chart svg').count(), 1)
      assert.equal(await p.evaluate(() => window.observerCounts.active), 1)
      await measure('analyticsWarm', async () => {
        await click('Analytics')
        await wait('.distribution')
      })
      assert.equal(await p.locator('.trend-chart svg').count(), 0)
      if (i % 10 === 0) await inspect(i)
    }
    assert.deepEqual(errors, [])
    lifecycle.push({ students, snapshots, errors })
    fs.writeFileSync(dir + '/chart_lifecycle_results.json', JSON.stringify(lifecycle, null, 2))
    const metrics = Object.fromEntries(
      Object.entries(samples).map(([name, values]) => [name, stats(values)]),
    )
    results.push({ students, lessons, ...info, metrics, browser: browser.version() })
    fs.writeFileSync(dir + '/performance_results.json', JSON.stringify(results, null, 2))
    console.log(students, info.bytes, metrics)
    await p.close()
  }
} finally {
  await browser.close()
}
