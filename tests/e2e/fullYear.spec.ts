import { test, expect, type Page } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import type { Snapshot } from '../../src/repositories/localStorage'

const portable = process.env.STACKER_PORTABLE === '1'
if (portable) test.use({ baseURL: 'http://127.0.0.1:8159' })
const base = '.local/rc2/'
for (const d of ['verification', 'guide-images', 'screenshots'])
  mkdirSync(base + d, { recursive: true })
const key = 'stacker.data.v4',
  old = 'sample.' + key,
  year = 'sample.2026.v1.' + key
const raw = (p: Page, k = year) => p.evaluate((id) => localStorage.getItem(id)!, k)
const read = async (p: Page): Promise<Snapshot> => JSON.parse(await raw(p))
const btn = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
const click = (p: Page, name: string) => btn(p, name).click()
const edit = async (p: Page, note: string) => {
  await p.fill('#teacherNotes', note)
  await p.locator('#teacherNotes').blur()
}
const evidence = (name: string, value: object) =>
  writeFileSync(base + 'verification/' + name + '.json', JSON.stringify(value, null, 2))
const names = [
  '',
  'Emily_Full_Year_Progress',
  'Jack_Advanced_Progress',
  'Olivia_Quantity_Profile',
  'Lucas_Slow_Progress',
  'Sophie_Late_Breakthrough',
  'Ethan_Variable_Progress',
  'Chloe_Complexity_Profile',
  'Daniel_Support_Profile',
  'Emily_Phase_Comparison',
  'Student_Growth_Analysis',
  'Student_Learning_Timeline',
  'Japanese_Sentence_Examples',
  'Class_5A_Distribution',
  'Class_5B_Distribution',
  'Class_5C_Distribution',
  'Term_1_Analytics',
  'Term_2_Analytics',
  'Term_3_Analytics',
  'Term_4_Analytics',
  'Full_Year_Class_Trend',
  'Absent_And_Makeup',
  'Incomplete_Queue',
  'Quick_Entry_Demo',
  'Student_Reflection',
  'Teacher_Notes',
  'Windows_Portable_Demo',
]
async function shot(p: Page, n: number | string, selector?: string) {
  if (selector)
    await p
      .locator(selector)
      .first()
      .evaluate((e) => e.scrollIntoView({ block: 'center' }))
  await p.evaluate(() => document.fonts.ready.then(() => true))
  const file =
    typeof n === 'string'
      ? 'guide-images/' + n
      : 'screenshots/' + String(n).padStart(2, '0') + '_' + names[n]
  await p.screenshot({ path: base + file + '.png', animations: 'disabled' })
}
const issues = new WeakMap<Page, string[]>()
test.beforeEach(async ({ page: p, baseURL }) => {
  test.setTimeout(110000)
  const errors: string[] = []
  issues.set(p, errors)
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  p.on('pageerror', (e) => errors.push(e.message))
  if (portable)
    await p.route('**/*', (route) => {
      if (new URL(route.request().url()).origin === baseURL) return route.continue()
      errors.push('External request')
      return route.abort()
    })
  await p.setViewportSize({ width: 1600, height: 1000 })
  await p.goto('/')
  await expect(btn(p, 'Reset demo data')).toBeEnabled()
})
test.afterEach(({ page }) => {
  expect(issues.get(page)).toEqual([])
})
async function loadYear(p: Page) {
  await click(p, 'Explore sample data')
  await click(p, 'Load full-year sample data')
  await expect(p.locator('.sample-strip')).toContainText('Full-year sample')
  await expect(btn(p, 'Reset demo data')).toBeEnabled()
}
test('RC2 preserves normal records, edited old sample and backups on reload, annual edits and confirmed reset', async ({
  page: p,
}) => {
  await edit(p, 'Normal only')
  const original = await raw(p, key)
  await p.evaluate((v) => localStorage.setItem('stacker.backup.pre-v4', v), original)
  await click(p, 'Explore sample data')
  await edit(p, 'Earlier sample only')
  const earlier = await raw(p, old)
  await click(p, 'Load full-year sample data')
  await expect(p.locator('.sample-strip')).toContainText('Full-year')
  const seed = await raw(p)
  expect(JSON.parse(seed).students).toHaveLength(85)
  expect(JSON.parse(seed).lessons).toHaveLength(96)
  expect(seed).not.toContain('Earlier sample only')
  await edit(p, 'Year-specific edit')
  await p.reload()
  await expect(p.locator('#teacherNotes')).toHaveValue('Year-specific edit')
  await click(p, 'Reset demo data')
  await expect(p.locator('dialog')).toContainText('2026 full-year')
  await click(p, 'Cancel')
  await expect(p.locator('#teacherNotes')).toHaveValue('Year-specific edit')
  await click(p, 'Reset demo data')
  await click(p, 'Reset demo')
  expect(await raw(p)).toBe(seed)
  await click(p, 'Return to my records')
  await expect(p.locator('#teacherNotes')).toHaveValue('Normal only')
  expect(await raw(p, key)).toBe(original)
  expect(await raw(p, 'stacker.backup.pre-v4')).toBe(original)
  await click(p, 'Explore sample data')
  await expect(p.locator('#teacherNotes')).toHaveValue('Earlier sample only')
  expect(await raw(p, old)).toBe(earlier)
  evidence('isolation', {
    portable,
    identicalNormal: true,
    identicalBackup: true,
    identicalOldSample: true,
    annualReset: true,
    resetDigest: createHash('sha256').update(seed).digest('hex'),
  })
})
test('RC2 capacity, verified writes, readback and quota retry with coexisting storage', async ({
  page: p,
}) => {
  const original = await raw(p, key)
  await p.evaluate((v) => localStorage.setItem('stacker.backup.pre-v4', v), original)
  await loadYear(p)
  const measured = await p.evaluate(
    ({ key, old, year }) => {
      const measure = (s: string) => ({ utf8: new TextEncoder().encode(s).length, utf16: s.length })
      const sizes = Object.fromEntries(
        [key, old, year, 'stacker.backup.pre-v4'].map((k) => [
          k,
          measure(localStorage.getItem(k)!),
        ]),
      )
      const raw = localStorage.getItem(year)!
      let valid = 0
      for (let i = 0; i < 20; i++) {
        const next = raw + ' '.repeat((i + 1) % 2)
        localStorage.setItem(year, next)
        if (localStorage.getItem(year) === next) valid++
      }
      let low = 0,
        high = 8388608
      while (high - low > 1) {
        const n = Math.floor((low + high) / 2)
        try {
          localStorage.setItem('rc2-probe', 'x'.repeat(n))
          low = n
        } catch (e) {
          if (!(e instanceof DOMException) || e.name !== 'QuotaExceededError') throw e
          high = n
        }
      }
      return {
        sizes,
        attempts: 20,
        valid,
        remainingAscii: low,
        firstFailed: high,
        unchanged: raw === localStorage.getItem(year),
      }
    },
    { key, old, year },
  )
  expect(measured.valid).toBe(20)
  expect(measured.unchanged).toBe(true)
  await edit(p, 'Long pending text '.repeat(100))
  await expect(p.locator('.save-status')).toContainText('Not saved')
  expect(await raw(p)).not.toContain('Long pending text')
  await p.evaluate(() => localStorage.removeItem('rc2-probe'))
  await click(p, 'Retry save')
  await expect(p.locator('.save-status')).toContainText('Saved on this device')
  expect(await raw(p)).toContain('Long pending text')
  expect(await raw(p, key)).toBe(original)
  evidence('capacity', { portable, ...measured, quotaFailureAndRetry: true })
})
test('RC2 32-lesson chart, comparison, multilingual timeline and actual makeup', async ({
  page: p,
}) => {
  await loadYear(p)
  const saved = await raw(p),
    data = await read(p)
  if (portable) await shot(p, 26)
  await shot(p, '05_InClass_Assessment', '.stack-grid')
  await click(p, 'Compare')
  await shot(p, '07_Compare', '.comparison')
  await click(p, 'Edit In Class')
  await click(p, 'Progress')
  await p.getByLabel('Time range').selectOption('all')
  await expect(p.locator('.timeline-row')).toHaveCount(32)
  const series = p.locator('.trend-chart svg path[fill="#18675b"][transform^=matrix]')
  for (let i = 0; i < 8; i++) {
    const s = data.students[i]!
    await p.locator('[data-student-id="' + s.id + '"]').click()
    await expect(p.locator('.report-title h1')).toHaveText(s.name)
    const count = data.lessons.filter(
      (l) => l.classroomId === '5a' && data.records[s.id + ':' + l.id + ':inClass']?.independence,
    ).length
    await expect(series).toHaveCount(count)
    await shot(p, i + 1, '.learn')
  }
  await p.locator('[data-student-id=student-1]').click()
  await shot(p, '14_Learning_Trends', '.learn')
  // Two series can share the final point. Hover its screen location regardless of paint order.
  const point = await series.evaluateAll(
    (els) => els.map((e) => e.getBoundingClientRect().toJSON()).sort((a, b) => b.x - a.x)[0],
  )
  await p.mouse.move(point.x + point.width / 2, point.y + point.height / 2)
  await expect(p.locator('.chart-tip')).toContainText('Final Presentation')
  const tooltip = (await p.locator('.chart-tip').boundingBox())!
  expect(tooltip.x + tooltip.width).toBeLessThanOrEqual(1600)
  await p.screenshot({ path: base + 'screenshots/Tooltip.png' })
  await p.mouse.move(0, 0)
  await click(p, 'Phase comparison')
  await shot(p, 9, '.learn')
  await shot(p, 10, '.change-panel')
  await shot(p, 11, '.timeline-row')
  await p.locator('[data-history="5a-lesson-12"] .timeline-row').click()
  await expect(p.locator('.history-detail')).toContainText(/[ぁ-んァ-ン一-龯]/)
  await shot(p, 12, '.history-detail')
  await click(p, 'Open assessment · After Class')
  await expect(p.locator('#growth')).not.toHaveValue('')
  await shot(p, 24, '#growth')
  await click(p, 'In Class')
  await expect(p.locator('#teacherNotes')).not.toHaveValue('')
  await shot(p, 25, '#teacherNotes')
  await click(p, '← Back to Progress')
  await expect(p.locator('.timeline-row')).toHaveCount(32)
  await p.locator('[data-student-id=student-9]').click()
  await p.locator('[data-history="5a-lesson-4"] .timeline-row').click()
  await expect(p.locator('.history-detail')).toContainText('Absent in class')
  await shot(p, 21, '.history-detail')
  expect(await raw(p)).toBe(saved)
  evidence('charts', {
    portable,
    tooltip,
    lessons: 32,
    students: 8,
    japanese: true,
    unchanged: true,
  })
})
test('RC2 class distribution counts and year trend across all classes and terms', async ({
  page: p,
}) => {
  await loadYear(p)
  const data = await read(p)
  await click(p, 'Analytics')
  for (const [i, c] of data.classrooms.entries()) {
    await p.locator('#classroom').selectOption(c.id)
    const total = data.students.filter((s) => s.classroomId === c.id).length
    await expect(p.locator('.class-metrics strong').first()).toHaveText(String(total))
    await expect(p.locator('.bar-row')).toHaveCount(32)
    const id = await p.getByLabel('Lesson', { exact: true }).inputValue()
    const members = data.students.filter(
      (s) =>
        s.classroomId === c.id && data.records[s.id + ':' + id + ':inClass']?.independence === 3,
    )
    const tier = p.locator('[data-distribution=independence] [data-tier="3"]')
    await expect(tier).toContainText(members.length + ' student')
    await shot(p, 13 + i, '.distribution')
    if (members.length) {
      await tier.click()
      expect(
        await p
          .locator('[data-member]')
          .evaluateAll((all) => all.map((e) => e.getAttribute('data-member'))),
      ).toEqual(members.map((s) => s.id))
      await click(p, 'Close list')
    }
  }
  await p.locator('#classroom').selectOption('5a')
  for (let t = 1; t <= 4; t++) {
    await p.getByLabel('Term', { exact: true }).selectOption(String(t))
    await p.getByLabel('Lesson', { exact: true }).selectOption('5a-lesson-' + (t * 8 - 5))
    await p.locator('main').evaluate((el) => (el.scrollTop = 0))
    await shot(p, 15 + t)
  }
  await shot(p, '18_Distribution', '.distribution')
  const trend = p.locator('.class-trend')
  await expect(trend).toContainText('Final Presentation')
  await p.setViewportSize({
    width: 1600,
    height: Math.ceil(await trend.evaluate((el) => el.scrollHeight)) + 380,
  })
  await trend.screenshot({ path: base + 'screenshots/20_' + names[20] + '.png' })
})
test('RC2 mixed last lesson supports filtered, continue and review incomplete queues', async ({
  page: p,
}) => {
  await loadYear(p)
  await click(p, 'Lessons')
  await p.getByLabel('Term', { exact: true }).selectOption('4')
  await p.getByText('Final Presentation', { exact: true }).first().click()
  await p.getByLabel('Filter students').selectOption('Incomplete')
  const count = await p.locator('[data-row]').count()
  expect(count).toBe(12)
  await shot(p, 22)
  await click(p, 'Quick Entry (' + count + ')')
  await expect(p.locator('.queue-count')).toContainText('of 12')
  await shot(p, 23)
  await shot(p, '10_Quick_Entry')
  await click(p, 'Back to class overview')
  await click(p, 'Continue incomplete')
  await click(p, 'Skip')
  await click(p, 'Back to class overview')
  await click(p, 'Start here · Oliver Evans')
  await click(p, 'Skip')
  await click(p, 'Review incomplete')
  await expect(p.locator('.queue-count')).toContainText('of 12')
  const before = await read(p)
  await p.keyboard.type('232')
  if (await p.locator('dialog[open]').count()) throw Error('Unexpected exact count conflict')
  await p.keyboard.press('Enter')
  await expect(p.locator('.queue-count')).toContainText('Student 2')
  const after = await read(p)
  expect(after.records['student-18:5a-lesson-32:inClass']).toMatchObject({
    independence: 2,
    number: 3,
    complexity: 2,
  })
  expect(before.attendance).toEqual(after.attendance)
  evidence('queue', { portable, count, review: true, attendancePreserved: true })
})
