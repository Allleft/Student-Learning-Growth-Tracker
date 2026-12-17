import fs from 'node:fs'
import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
const dir = '.local/rc/verification/'
fs.mkdirSync(dir, { recursive: true })
const env = process.argv[2]
assert.ok(['portable', 'dev'].includes(env))
const url = 'http://127.0.0.1:' + (env === 'portable' ? 8159 : 8157)
const vite = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  optimizeDeps: { noDiscovery: true, include: [] },
})
const { validSnapshot, freshSnapshot, STORAGE_KEY } = await vite.ssrLoadModule(
  '/src/repositories/localStorage.ts',
)
const { extended } = await vite.ssrLoadModule('/src/fixtures/extended.ts')
await vite.close()
const browser = await chromium.launch()
const results = []
function stats(v) {
  const a = v.slice().sort((x, y) => x - y)
  return {
    n: a.length,
    mean: a.reduce((x, y) => x + y, 0) / a.length,
    p50: a[Math.ceil(a.length / 2) - 1],
    p95: a[Math.ceil(a.length * 0.95) - 1],
    max: a.at(-1),
  }
}
try {
  for (const n of [30, 100, 0]) {
    const d = n ? freshSnapshot() : extended(freshSnapshot())
    if (n) {
      const a = d.records['student-1:5a-lesson-1:inClass']
      d.students = Array.from({ length: n }, (_, i) => ({
        ...d.students[0],
        id: 'student-' + (i + 1),
        name: 'Demo ' + (i + 1),
        firstName: 'Demo',
        lastName: String(i + 1),
      }))
      d.lessons = Array.from({ length: n === 30 ? 20 : 40 }, (_, i) => ({
        ...d.lessons[0],
        id: '5a-lesson-' + (i + 1),
        number: i + 1,
        date: new Date(Date.UTC(2026, 1, 3 + i * 4)).toISOString().slice(0, 10),
        topic: 'Topic ' + (i + 1),
      }))
      d.records = {}
      for (const s of d.students)
        for (const l of d.lessons)
          for (const phase of ['inClass', 'afterClass'])
            d.records[s.id + ':' + l.id + ':' + phase] = {
              ...a,
              teacherNotes: 'Practice 中文 · ' + s.id,
              updatedAt: '2026-12-17T00:00:00.000Z',
            }
    }
    const key = (n ? '' : 'sample.') + STORAGE_KEY,
      workspace = (n ? '' : 'sample.') + 'stacker.workspace.v1'
    const samples = { validate: [] }
    for (let i = 0; i < 20; i++) {
      const start = performance.now()
      assert.ok(validSnapshot(d))
      samples.validate.push(performance.now() - start)
    }
    delete d.selection
    const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    p.setDefaultTimeout(12000)
    const cdp = await p.context().newCDPSession(p)
    await cdp.send('Network.enable')
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
    await p.goto(url + (n ? '' : '/?dataset=sample'), { waitUntil: 'networkidle' })
    Object.assign(
      samples,
      await p.evaluate(
        ({ key, d }) => {
          const serialize = [],
            write = [],
            read = []
          for (let i = 0; i < 20; i++) {
            let t = performance.now()
            const raw = JSON.stringify(d)
            serialize.push(performance.now() - t)
            t = performance.now()
            localStorage.setItem(key, raw + ' '.repeat(i % 2))
            write.push(performance.now() - t)
            t = performance.now()
            localStorage.getItem(key)
            read.push(performance.now() - t)
          }
          return { serialize, write, read }
        },
        { key, d },
      ),
    )
    const click = (name) => p.getByRole('button', { name, exact: true }).click()
    const chart = () => p.locator('.trend-chart svg path[transform^=matrix]').first().waitFor()
    const dist = () => p.locator('.distribution').waitFor()
    async function measure(k, fn) {
      const start = performance.now()
      await fn()
      await p.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))),
          ),
      )
      ;(samples[k] ??= []).push(performance.now() - start)
    }
    const heaps = []
    async function memory() {
      await cdp.send('HeapProfiler.collectGarbage')
      heaps.push({
        heap: (await cdp.send('Runtime.getHeapUsage')).usedSize,
        dom: await cdp.send('Memory.getDOMCounters'),
      })
    }
    async function reload(lessons) {
      await p.evaluate(
        ({ workspace, lessons }) => sessionStorage.setItem(workspace, JSON.stringify({ lessons })),
        { workspace, lessons },
      )
      await measure(lessons ? 'lessons' : 'students', async () => {
        await p.reload()
        await p
          .locator(lessons ? 'tbody tr' : '.assessment-panel')
          .first()
          .waitFor()
      })
    }
    for (let i = 0; i < 6; i++) {
      await reload(false)
      await measure('progressCold', async () => {
        await click('Progress')
        await chart()
      })
      await reload(true)
      await measure('analyticsCold', async () => {
        await click('Analytics')
        await dist()
      })
    }
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: false })
    await click('Lessons')
    if (!n) await click('After Class')
    await measure('quickOpen', () => click('Quick Entry'))
    for (let i = 0; i < 20; i++) {
      if (!n && (await p.locator('.entry-focus').count()) === 0) throw Error('No entry focus')
      const sid = 'student-' + (i + 1)
      await measure('stack', () => p.keyboard.press(String(((i + 1) % 5) + 1)))
      if (!n && !d.records[sid + ':5a-lesson-3:afterClass'].complexity)
        await p.getByTestId('stack-complexity').locator('[data-level="2"]').click()
      await measure('next', () => p.keyboard.press('Enter'))
      assert.match(
        await p.locator('.queue-count b').innerText(),
        new RegExp('Student ' + (i + 2) + ' of'),
      )
    }
    await click('Back to class overview')
    for (let i = 0; i < 19; i++) {
      await measure('quickOpen', () => click('Quick Entry'))
      await click('Back to class overview')
    }
    await click('Students')
    for (let i = 0; i < 20; i++)
      await measure('classSwitch', () => p.locator('#classroom').selectOption(i % 2 ? '5a' : '5b'))
    await click('Progress')
    await chart()
    for (let i = 0; i < 20; i++) {
      await measure('term', async () => {
        await p.getByLabel('Term', { exact: true }).selectOption(i % 2 ? '1' : '2')
        if (i % 2 || !n) await chart()
        else await p.locator('.empty-panel').waitFor()
      })
    }
    await p.getByLabel('Time range').selectOption('custom')
    for (let i = 0; i < 20; i++) {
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
    await dist()
    await memory()
    for (let i = 0; i < 20; i++) {
      await click('Students')
      await measure('progressWarm', async () => {
        await click('Progress')
        await chart()
      })
      await measure('analyticsWarm', async () => {
        await click('Analytics')
        await dist()
      })
      if (i % 10 === 9) await memory()
    }
    assert.deepEqual(errors, [])
    const metrics = Object.fromEntries(Object.entries(samples).map(([k, v]) => [k, stats(v)]))
    results.push({
      env,
      students: d.students.length,
      lessons: d.lessons.length,
      records: Object.keys(d.records).length,
      metrics,
      heaps,
      errors,
      samples,
    })
    fs.writeFileSync(dir + 'perf-' + env + '.json', JSON.stringify(results, null, 2))
    console.log(env, n, metrics.progressCold, metrics.stack, metrics.next)
    await p.close()
  }
} finally {
  await browser.close()
}
