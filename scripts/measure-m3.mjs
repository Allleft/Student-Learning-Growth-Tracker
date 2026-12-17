import { chromium } from '@playwright/test'
import fs from 'node:fs'
import assert from 'node:assert/strict'

const dir = '.local/m3/verification'
fs.mkdirSync(dir, { recursive: true })
const results = []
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
        sessionStorage.setItem('stacker.workspace.v1', JSON.stringify({ lessons: true }))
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
    for (let i = 0; i < 6; i++)
      await measure('dashboard', async () => {
        await p.reload()
        await p.locator('tbody tr').first().waitFor()
        await p.getByRole('button', { name: 'Quick Entry', exact: true }).isEnabled()
      })
    for (let i = 0; i < 12; i++) {
      await measure('lesson', () =>
        p
          .locator('.lesson-picker nav button')
          .nth(i % 2)
          .click(),
      )
      await measure('search', () => p.getByLabel('Search students').fill(i % 2 ? '' : 'Demo 1'))
      await measure('classRoundTrip', async () => {
        await p.locator('#classroom').selectOption('5b')
        await p.locator('.empty-panel').waitFor()
        await p.locator('#classroom').selectOption('5a')
        await p.locator('tbody tr').first().waitFor()
      })
    }
    await p.getByRole('button', { name: 'Quick Entry', exact: true }).click()
    for (let i = 0; i < 20; i++) {
      await measure('stack', () => p.keyboard.press(String(1 + (i % 5))))
      await measure('next', () => p.keyboard.press('Enter'))
      assert.equal(await p.locator('.identity h1').innerText(), 'Demo ' + (i + 2))
    }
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
