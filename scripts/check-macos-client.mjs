// Replay each extracted production client in its own clean, offline browser context.
// Every request is served from that folder, even when a teacher already owns port 8159.
import { chromium, expect } from '@playwright/test'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const origin = 'http://127.0.0.1:8159'
const browser = await chromium.launch()
const digest = (raw) => createHash('sha256').update(raw).digest('hex')
async function replay(root) {
  const p = await browser.newPage({ serviceWorkers: 'block' })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  const files = JSON.parse(readFileSync(join(root, 'checksums/MANIFEST.json'))).files
  const allowed = new Map(
    files.filter((f) => f.path.startsWith('app/')).map((f) => [f.path.slice(3), f]),
  )
  await p.route('**/*', (route) => {
    const url = new URL(route.request().url())
    const f = allowed.get(url.pathname === '/' ? '/index.html' : url.pathname)
    if (!f || url.origin !== origin) {
      errors.push(url.href)
      return route.abort()
    }
    const path = join(root, f.path)
    assert.equal(digest(readFileSync(path)), f.sha256)
    return route.fulfill({ path })
  })
  await p.goto(origin)
  const btn = (name) => p.getByRole('button', { name, exact: true })
  const raw = (key) => p.evaluate((k) => localStorage.getItem(k), key)
  const normal = 'stacker.data.v4',
    year = 'sample.2026.v1.' + normal
  await expect(btn('Reset demo data')).toBeEnabled()
  const before = await raw(normal)
  await btn('Explore sample data').click()
  await btn('Load full-year sample data').click()
  await expect(p.locator('.sample-strip')).toContainText('Full-year')
  const snapshot = await raw(year)
  const data = JSON.parse(snapshot)
  const counts = {
    students: data.students.length,
    classes: data.classrooms.length,
    lessons: data.lessons.length,
    assessments: Object.keys(data.records).length,
    absent: Object.keys(data.attendance).length,
  }
  assert.deepEqual(counts, {
    students: 85,
    classes: 3,
    lessons: 96,
    assessments: 4814,
    absent: 152,
  })
  assert.equal(digest(snapshot), '5797b2cc146c34abbf7e43b4d96070345e760215fbf2897e8d18daa7bc2863b1')
  await p.fill('#teacherNotes', 'Offline replay 例')
  await p.locator('#teacherNotes').blur()
  await p.reload()
  await expect(p.locator('#teacherNotes')).toHaveValue('Offline replay 例')
  await btn('Analytics').click()
  await expect(p.locator('.bar-row')).toHaveCount(32)
  await btn('Lessons').click()
  await btn('Quick Entry').click()
  await expect(p.locator('.identity h1')).toHaveText('Emily Chen')
  assert.equal(await raw(normal), before)
  assert.deepEqual(errors, [])
  await p.close()
  return {
    counts,
    sha256: digest(snapshot),
    isolated: true,
    saveReload: true,
    analytics: true,
    quickEntry: true,
    errors,
  }
}

try {
  const [windows, mac] = process.argv.slice(2).map((p) => resolve(p))
  const assets = (root) =>
    JSON.parse(readFileSync(join(root, 'checksums/MANIFEST.json')))
      .files.filter((f) => f.path.startsWith('app/'))
      .map((f) => {
        const hash = digest(readFileSync(join(root, f.path)))
        assert.equal(hash, f.sha256)
        return f.path + ' ' + hash
      })
      .sort()
  assert.deepEqual(assets(mac), assets(windows), 'Expected the accepted RC.2 client')
  const first = await replay(windows)
  const second = await replay(mac)
  assert.deepEqual(second, first)
  const guides = []
  for (const lang of ['EN', 'ZH']) {
    const page = await browser.newPage()
    await page.route(/^https?:/, (r) => r.abort())
    await page.goto(pathToFileURL(join(mac, 'TEACHER_GUIDE_' + lang + '.html')).href)
    const widths = await page
      .locator('img')
      .evaluateAll((nodes) => nodes.map((n) => n.naturalWidth))
    assert.equal(widths.length, 5)
    assert.ok(widths.every((w) => w > 0))
    for (const text of [
      'Start Stacker.command',
      'Stop Stacker.command',
      'Load full-year sample data',
      'Return to my records',
      '8159',
      'Retry',
    ])
      await expect(page.locator('body')).toContainText(text)
    assert.doesNotMatch(await page.locator('body').innerText(), /Windows|\.cmd/)
    guides.push({ lang, widths })
    await page.close()
  }
  console.log(
    JSON.stringify(
      {
        browser: browser.version(),
        method: 'offline intercepted requests',
        windows: first,
        mac: second,
        guides,
      },
      null,
      2,
    ),
  )
} finally {
  await browser.close()
}
