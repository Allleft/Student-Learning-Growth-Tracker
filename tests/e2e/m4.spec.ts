import { test, expect, type Page } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { individual, classroom } from '../fixtures/m4'
import { extended } from '../../src/fixtures/extended'
import { freshSnapshot, type Snapshot } from '../../src/repositories/localStorage'
const dir = '.local/m4'
const names = [
  '',
  'Students_Overview',
  'Individual_Progress',
  'Latest_Levels',
  'Learning_Trends_InClass',
  'Learning_Trends_AfterClass',
  'Independence_Comparison',
  'Number_Comparison',
  'Complexity_Comparison',
  'Chart_Tooltip',
  'Chart_Missing_Data',
  'Progress_Table',
  'Growth_Analysis',
  'Growth_Drilldown',
  'Learning_Timeline',
  'Timeline_Expanded',
  'Class_Analytics',
  'Class_Distribution',
  'Level_Student_List',
  'Class_Growth_Comparison',
  'Class_Trend',
  'Class_Absent',
  'Class_AfterClass_Makeup',
  'Custom_Date_Range',
  'Empty_Analytics',
  'All_Absent',
  'Demo_Data_Mode',
  'iPad_Progress',
  'iPad_Analytics',
  'Mobile_Progress',
  'Mobile_Analytics',
  'Quick_Entry_Regression',
  'Compare_Regression',
]
const key = 'stacker.data.v4'
const sampleKey = 'sample.' + key
const raw = (p: Page, k = key) => p.evaluate((id) => localStorage.getItem(id), k)
const shot = async (p: Page, n: number, selector?: string) => {
  await p.evaluate(() => document.fonts.ready.then(() => true))
  if (selector)
    await p
      .locator(selector)
      .first()
      .evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await p.screenshot({
    path: dir + '/screenshots/' + String(n).padStart(2, '0') + '_' + names[n] + '.png',
    animations: 'disabled',
  })
}
const btn = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
const click = (p: Page, name: string) => btn(p, name).click()
const dialog = (p: Page) => p.getByRole('dialog')
const field = (p: Page, name: string) => dialog(p).getByLabel(name, { exact: true })

function evidence(name: string, data: unknown) {
  mkdirSync(dir + '/verification', { recursive: true })
  writeFileSync(dir + '/verification/' + name + '.json', JSON.stringify(data, null, 2))
}
const issues = new WeakMap<Page, string[]>()
test.beforeEach(async ({ page, context }) => {
  const errors: string[] = []
  issues.set(page, errors)
  function observe(p: Page) {
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
  }
  observe(page)
  context.on('page', observe)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await expect(page.getByRole('radio').first()).toBeEnabled()
})
test.afterEach(async ({ page }) => {
  expect(issues.get(page)).toEqual([])
})
async function createStudent(p: Page, first: string, last: string) {
  await btn(p, 'Add student').first().click()
  await field(p, 'First name').fill(first)
  await field(p, 'Last name').fill(last)
  await dialog(p).getByRole('button', { name: 'Add student' }).click()
}
async function createLesson(p: Page, topic: string, term = 1) {
  await btn(p, 'Add lesson').first().click()
  await dialog(p).getByRole('combobox', { name: 'Term', exact: true }).selectOption(String(term))
  await field(p, 'Topic').fill(topic)
  await field(p, 'Date').fill('2026-06-09')
  await dialog(p).getByRole('button', { name: 'Add lesson' }).click()
}

async function seed(p: Page, d: Snapshot) {
  await p.evaluate(({ key, d }) => localStorage.setItem(key, JSON.stringify(d)), { key, d })
  await p.reload()
  await expect(btn(p, 'Reset demo data')).toBeEnabled()
}
const points = (p: Page, color = '#18675b') =>
  p.locator('.trend-chart svg path[fill="' + color + '"][transform^=matrix]')
const tier = (p: Page, name: string, n: number) =>
  p.locator('[data-distribution="' + name + '"] [data-tier="' + n + '"]')
async function chart(p: Page) {
  await p.locator('.trend-chart svg').waitFor()
}
async function selectRange(p: Page, mode: string) {
  await p.getByLabel('Time range').selectOption(mode)
}

test('hand-calculated progress chart gaps, tooltip, pair list, original and compare links', async ({
  page: p,
}) => {
  const d = individual()
  await seed(p, d)
  const before = await raw(p)
  await click(p, 'Progress')
  await chart(p)
  await expect(p.locator('[data-latest=independence]')).toContainText('Lesson 8')
  await expect(p.locator('[data-latest=number]')).toContainText('Not recorded')
  await expect(points(p)).toHaveCount(6)
  await shot(p, 10, '.learn')
  await click(p, 'After Class')
  await expect(points(p)).toHaveCount(7)
  await click(p, 'Phase comparison')
  await expect(points(p, '#2669b4')).toHaveCount(7)
  await expect(points(p)).toHaveCount(6)
  const line = await p
    .locator('.trend-chart svg path[stroke="#18675b"]')
    .evaluateAll((els) => els.map((e) => e.getAttribute('d')))
  expect(line.some((path) => (path?.match(/M/g) ?? []).length >= 3)).toBeTruthy()
  await p.locator('.learn').evaluate((el) => el.scrollIntoView({ block: 'center' }))
  // ECharts raises a hovered symbol in SVG paint order. Click the same screen point.
  const point = (await points(p, '#2669b4').nth(5).boundingBox())!
  const x = point.x + point.width / 2,
    y = point.y + point.height / 2
  await p.mouse.move(x, y)
  await expect(p.locator('.chart-tip')).toContainText('Lesson 7')
  await expect(p.locator('.chart-tip')).toContainText('Absent in class')
  await shot(p, 9)
  await p.mouse.click(x, y)
  await expect(p.locator('.assessment-panel')).toHaveAttribute('data-lesson-id', '5a-lesson-7')
  await expect(p.locator('.assessment-panel')).toHaveAttribute('data-phase', 'afterClass')
  await click(p, '← Back to Progress')
  await chart(p)
  await expect(btn(p, 'Phase comparison')).toHaveAttribute('aria-pressed', 'true')
  await click(p, 'Table')
  await expect(p.locator('.trend-table tbody tr')).toHaveCount(16)
  await expect(p.locator('[data-observation="5a-lesson-7:inClass"]')).toContainText('Excluded')
  await expect(p.locator('[data-observation="5a-lesson-7:afterClass"]')).toContainText('L5')
  await shot(p, 11, '.trend-table')
  const change = p.locator('[data-change=independence]')
  await expect(change.locator('.pair')).toHaveText([/3.*60.0%/, /1.*20.0%/, /1.*20.0%/])
  await shot(p, 12, '.change-panel')
  await change.locator('.Higher').click()
  await expect(p.locator('.matches .match')).toHaveCount(3)
  await shot(p, 13, '.matches')
  const contributors = await p.locator('.matches .match').allTextContents()
  await btn(p, 'Open Compare').first().click()
  await expect(p.locator('.comparison')).toBeVisible()
  await click(p, '← Back to Progress')
  await expect(p.locator('.matches .match')).toHaveCount(3)
  await p.locator('[data-history="5a-lesson-7"] button').first().click()
  await expect(p.locator('.history-detail')).toContainText('Existing assessment retained')
  await expect(p.locator('.history-detail')).toContainText('L4')
  expect(await raw(p)).toBe(before)
  evidence('individual_progress_results', {
    gapPaths: line,
    contributors,
    table: await p.locator('.trend-table tbody').innerText(),
  })
})
test('extended progress ranges, real lesson labels, timeline, legend and read-only navigation', async ({
  page: p,
}) => {
  test.setTimeout(60000)
  await seed(p, extended(freshSnapshot()))
  await p.evaluate(() => {
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = function (k, v) {
      if (k === 'stacker.data.v4') throw Error('Unexpected write')
      original.call(this, k, v)
    }
  })
  const before = await raw(p)
  await shot(p, 1)
  await click(p, 'Progress')
  await chart(p)
  await expect(p.locator('.latest button b')).toHaveText([
    'Level 2 · memorise',
    'Level 3 · 11-20',
    'Level 4 · simple conversation',
  ])
  await shot(p, 2)
  await shot(p, 3, '.latest')
  await shot(p, 4, '.learn')
  await p
    .locator('.trend-chart svg text')
    .filter({ hasText: /^Independence$/ })
    .click({ force: true })
  await expect(points(p)).toHaveCount(0)
  await click(p, 'After Class')
  await shot(p, 5, '.learn')
  await click(p, 'Phase comparison')
  for (const [i, name] of ['independence', 'number', 'complexity'].entries()) {
    await p.getByLabel('Compare dimension').selectOption(name)
    await shot(p, 6 + i, '.learn')
  }
  await p.getByLabel('Term', { exact: true }).selectOption('2')
  await expect(p.locator('[data-latest=number]')).toContainText('Lesson 16')
  await selectRange(p, 'all')
  await expect(p.locator('.timeline-row')).toHaveCount(16)
  await selectRange(p, 'custom')
  await p.getByLabel('From', { exact: true }).fill('2026-02-10')
  await p.getByLabel('To', { exact: true }).fill('2026-02-24')
  await expect(p.locator('.timeline-row')).toHaveCount(4)
  await shot(p, 23, '.report-title')
  await p.locator('[data-latest=number]').click()
  await expect(p.locator('.assessment-panel')).toHaveAttribute('data-phase', 'afterClass')
  await click(p, '← Back to Progress')
  await chart(p)
  await expect(p.getByLabel('Compare dimension')).toHaveValue('complexity')
  await expect(p.getByLabel('Time range')).toHaveValue('custom')
  await p.getByLabel('Timeline order').selectOption({ label: 'Oldest first' })
  await expect(p.locator('.timeline-row').first()).toContainText('Lesson 2')
  await shot(p, 14, '.timeline')
  await p.locator('.timeline-row').first().click()
  await expect(p.locator('.history-text').first()).toBeVisible()
  const notes = await p.locator('.history-detail').innerText()
  expect(notes).toContain('主动举例。\n自分の言葉で話しました。')
  await shot(p, 15, '.history-detail')
  evidence('timeline_results', {
    notes,
    timeline: await p.locator('.timeline-row').allTextContents(),
  })
  await p.locator('[data-student-id=student-30]').click()
  await expect(p.locator('h1')).toHaveText('Oliver Evans')
  await expect(points(p)).toHaveCount(0)
  await expect(p.locator('.history-detail')).toHaveCount(0)
  await click(p, 'Analytics')
  await tier(p, 'independence', 3).click()
  await p.locator('.level-list .match .text-button').first().click()
  await click(p, '← Back to Analytics')
  await expect(p.locator('.level-list')).toBeVisible()
  expect(await raw(p)).toBe(before)
  evidence('analytics_readonly_results', {
    bytes: before!.length,
    identical: true,
    writesBlockedDuringRead: true,
  })
})
test('distribution, independent denominators, names and makeup drill-down', async ({ page: p }) => {
  await seed(p, classroom())
  await click(p, 'Lessons')
  const overview = await p.locator('.rate').innerText()
  await click(p, 'Analytics')
  await expect(p.locator('.class-metrics strong')).toHaveText(['30', '22', '4', '2', '2', '78.57%'])
  expect(overview).toContain('78.57%')
  await expect(p.locator('.distribution-grid small')).toHaveText([
    /26 valid records/,
    /24 valid records/,
    /22 valid records/,
  ])
  await expect(tier(p, 'independence', 3)).toContainText('38.46%')
  await shot(p, 16)
  await shot(p, 17, '.distribution')
  await tier(p, 'independence', 3).click()
  const ids = await p
    .locator('[data-member]')
    .evaluateAll((els) => els.map((el) => el.getAttribute('data-member')))
  expect(ids).toEqual(Array.from({ length: 10 }, (_, i) => 'student-' + (8 + i)))
  await shot(p, 18, '.level-list')
  await btn(p, 'Open assessment').first().click()
  await expect(p.locator('h1')).toHaveText('Daniel Lee')
  await click(p, '← Back to Analytics')
  await expect(p.locator('[data-member]')).toHaveCount(10)
  await btn(p, 'View progress').first().click()
  await expect(p.locator('.latest')).toBeVisible()
  await click(p, '← Back to Analytics')
  await expect(p.locator('[data-member]')).toHaveCount(10)
  await click(p, 'Close list')
  await p.locator('[data-change=independence] .Lower').click()
  await expect(p.locator('.change-panel .match')).toHaveCount(8)
  await shot(p, 19, '.change-panel')
  await p.getByLabel('Trend dimension').selectOption('number')
  await expect(p.locator('.bar-row').nth(2)).toContainText('24 valid')
  await shot(p, 21, '.bar-row')
  await click(p, 'After Class')
  await expect(p.locator('.distribution-grid small').first()).toContainText('27 valid records')
  await tier(p, 'independence', 3).click()
  await expect(p.locator('[data-member=student-29]')).toContainText('Absent in class')
  await shot(p, 22, '[data-member=student-29]')
  evidence('drilldown_results', {
    ids,
    makeup: await p.locator('[data-member=student-29]').innerText(),
  })
  evidence('class_analytics_results', {
    overview,
    metrics: await p.locator('.class-metrics').innerText(),
    afterClass: await p.locator('.distribution-grid small').allTextContents(),
  })
  await p.locator('#classroom').selectOption('5b')
  await expect(p.locator('.class-metrics strong').first()).toHaveText('0')
  await expect(p.locator('[data-member]')).toHaveCount(0)
  await p.getByLabel('Term', { exact: true }).selectOption('3')
  await expect(p.locator('.empty-panel')).toContainText('No lessons')
})
test('create and edit through Quick Entry, compare, absence and restore across views', async ({
  page: p,
}) => {
  test.setTimeout(50000)
  await createStudent(p, 'Ari', 'Case')
  await createLesson(p, 'New fieldwork')
  const data: Snapshot = await read(p)
  const student = data.students.at(-1)!,
    lesson = data.lessons.at(-1)!
  const id = student.id + ':' + lesson.id
  await click(p, 'Lessons')
  for (const [phase, keys] of [
    ['In Class', '232'],
    ['After Class', '342'],
  ] as const) {
    await click(p, phase)
    await click(p, 'Start here · Ari Case')
    await expect(btn(p, 'Analytics')).toBeDisabled()
    await p.keyboard.type(keys)
    if (phase === 'In Class') await shot(p, 31)
    await p.keyboard.press('Enter')
    await click(p, 'Return to class overview')
  }
  await p.locator('[data-row="' + student.id + '"] .person').click()
  await click(p, 'Compare')
  await expect(p.locator('.comparison tbody tr').first()).toContainText('↑ 1 level')
  await shot(p, 32)
  await click(p, 'Progress')
  await expect(p.locator('[data-change=independence] .Higher')).toContainText('100.0%')
  await click(p, 'Analytics')
  await expect(tier(p, 'independence', 3)).toContainText('100.00%')
  await tier(p, 'independence', 3).click()
  await click(p, 'Open assessment')
  await p.getByTestId('stack-independence').locator('[data-level="5"]').click()
  await click(p, '← Back to Analytics')
  await expect(tier(p, 'independence', 5)).toContainText('100.00%')
  await click(p, 'Lessons')
  await click(p, 'In Class')
  await click(p, 'Mark absent · Ari Case')
  await click(p, 'Mark absent')
  await click(p, 'Analytics')
  await expect(p.locator('.distribution-grid small').first()).toContainText('No recorded levels')
  await expect(p.locator('[data-change=independence]')).toContainText('N/A')
  const absent = await read(p)
  await click(p, 'After Class')
  await expect(tier(p, 'independence', 5)).toContainText('100.00%')
  await click(p, 'Lessons')
  await click(p, 'Remove absence · Ari Case')
  await click(p, 'Remove absence')
  await click(p, 'Analytics')
  await expect(tier(p, 'independence', 2)).toContainText('100.00%')
  await click(p, 'Students')
  await click(p, 'More lesson actions')
  await click(p, 'Archive lesson')
  await click(p, 'Archive lesson')
  await click(p, 'Progress')
  await expect(p.locator('[data-history="' + lesson.id + '"]')).toHaveCount(0)
  await click(p, 'Assessments')
  await click(p, 'Archived lessons')
  await click(p, 'Restore')
  await p.reload()
  await click(p, 'Progress')
  await expect(p.locator('[data-history="' + lesson.id + '"]')).toHaveCount(1)
  const saved = await read(p)
  expect(saved.records[id + ':inClass']).toMatchObject({
    independence: 2,
    number: 3,
    complexity: 2,
  })
  expect(saved.records[id + ':afterClass']).toMatchObject({
    independence: 5,
    number: 4,
    complexity: 2,
  })
  expect(saved.attendance[id]).toBeUndefined()
  expect(absent.attendance[id]?.status).toBe('absent')
  evidence('cross_workspace_results', {
    student,
    lesson,
    before: absent.attendance[id],
    inClass: saved.records[id + ':inClass'],
    afterClass: saved.records[id + ':afterClass'],
    restored: true,
  })
})
const read = async (p: Page) => JSON.parse((await raw(p))!) as Snapshot
async function failWrites(page: Page, fail: boolean) {
  await page.evaluate((value) => {
    const probe = window as typeof window & {
      recoveryFailure?: boolean
      recoveryOriginal?: typeof Storage.prototype.setItem
    }
    probe.recoveryFailure = value
    if (!probe.recoveryOriginal) {
      probe.recoveryOriginal = Storage.prototype.setItem
      Storage.prototype.setItem = function (key, data) {
        if (key === 'stacker.data.v4' && probe.recoveryFailure)
          throw new Error('Simulated quota failure')
        return probe.recoveryOriginal!.call(this, key, data)
      }
    }
  }, fail)
}
async function hide(page: Page) {
  await page.evaluate(() =>
    window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })),
  )
  await expect
    .poll(async () => page.evaluate(async () => (await navigator.locks.query()).held?.length))
    .toBe(0)
}
async function show(page: Page) {
  await page.evaluate(() =>
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })),
  )
  await expect(page.getByRole('button', { name: 'Reset demo data' })).toBeEnabled()
}

test('reports show saved data through failed writes, count draft, retry and another tab', async ({
  page: p,
  context,
}) => {
  await p.locator('#actual').fill('15')
  await click(p, 'Progress')
  await expect(p.locator('#actual')).toHaveValue('15')
  await p.locator('#actual').press('Escape')
  await failWrites(p, true)
  await p.getByTestId('stack-independence').locator('[data-level="5"]').click()
  await click(p, 'Explore sample data')
  await expect(p).not.toHaveURL(/dataset=sample/)
  await click(p, 'Progress')
  await expect(p.locator('.pending-note')).toBeVisible()
  const latest = p.locator('[data-latest=independence]')
  await expect(latest).toContainText('Level 2')
  await click(p, 'Analytics')
  await expect(tier(p, 'independence', 5)).toContainText('0 students')
  await failWrites(p, false)
  await click(p, 'Retry save')
  await expect(tier(p, 'independence', 5)).toContainText('1 student')
  await click(p, 'Students')
  await click(p, 'Progress')
  await expect(latest).toContainText('Level 5')
  const b = await context.newPage()
  await b.goto('/')
  await expect(b.locator('.save-status')).toHaveText('Read-only tab')
  await click(b, 'Explore sample data')
  await expect(b).not.toHaveURL(/dataset=sample/)
  await click(b, 'Progress')
  await hide(p)
  await click(b, 'Enable editing')
  await click(b, 'Assessments')
  await b.getByTestId('stack-independence').locator('[data-level="4"]').click()
  await expect(latest).toContainText('Level 4')
  await b.close()
  await show(p)
  await expect(latest).toContainText('Level 4')
  evidence('saved_source_results', { pending: 2, retry: 5, crossTab: 4 })
})
test('sample edit, reset, reload and quota failure keep the original V4 bytes separate', async ({
  page: p,
}) => {
  test.setTimeout(50000)
  await p.locator('#teacherNotes').fill('Fictional normal-only note')
  await p.locator('#teacherNotes').blur()
  const original = await raw(p)
  for (let i = 0; i < 2; i++) {
    await click(p, 'Explore sample data')
    await expect(p.locator('.sample-strip')).toBeVisible()
    await expect(btn(p, 'Reset demo data')).toBeEnabled()
    await shot(p, 26)
    const seed = await raw(p, sampleKey)
    expect(seed).not.toContain('normal-only')
    expect(JSON.parse(seed!).lessons).toHaveLength(32)
    await p.locator('#teacherNotes').fill('Sample-only change')
    await p.locator('#teacherNotes').blur()
    await p.reload()
    await expect(p.locator('#teacherNotes')).toHaveValue('Sample-only change')
    await click(p, 'Reset demo data')
    await click(p, 'Reset demo')
    expect(await raw(p, sampleKey)).toBe(seed)
    expect(await raw(p)).toBe(original)
    await click(p, 'Return to my records')
    await expect(p.locator('#teacherNotes')).toHaveValue('Fictional normal-only note')
    await p.reload()
    await expect(btn(p, 'Reset demo data')).toBeEnabled()
    expect(await raw(p)).toBe(original)
  }
  await p.evaluate((k) => localStorage.removeItem(k), sampleKey)
  await p.addInitScript((k) => {
    const set = Storage.prototype.setItem
    Storage.prototype.setItem = function (id, v) {
      if (id === k) throw new DOMException('quota', 'QuotaExceededError')
      set.call(this, id, v)
    }
  }, sampleKey)
  await click(p, 'Explore sample data')
  await expect(btn(p, 'Retry loading')).toBeVisible()
  expect(await raw(p)).toBe(original)
  await click(p, 'Return to my records')
  await expect(p.locator('#teacherNotes')).toHaveValue('Fictional normal-only note')
  evidence('demo_isolation_results', {
    cycles: 2,
    businessBytesEqual: true,
    sampleLessons: 32,
    quota: 'protected',
    reset: 'sample only',
  })
})
test('zero values, no history and all absent keep distinct states', async ({ page: p }) => {
  const data = classroom()
  data.records = {}
  await seed(p, data)
  await click(p, 'Analytics')
  await expect(p.locator('.distribution-grid small').first()).toContainText('No recorded levels')
  await shot(p, 24)
  for (const s of data.students)
    data.attendance[s.id + ':5a-lesson-3'] = {
      studentId: s.id,
      lessonId: '5a-lesson-3',
      updatedAt: '2026-01-01',
      status: 'absent',
    }
  await seed(p, data)
  await click(p, 'Analytics')
  await expect(p.locator('.class-metrics')).toContainText('N/A')
  await shot(p, 25)
  evidence('attendance_results', {
    allAbsent: await p.locator('.class-metrics').innerText(),
    counts: await p.locator('.distribution-grid small').allTextContents(),
    makeupInclusion: 'see distribution_results.json',
  })
})
test('seven simulated viewports, lazy chart, safe labels, keyboard links and resized sidebar', async ({
  page: p,
}) => {
  test.setTimeout(100000)
  const data = extended(freshSnapshot())
  data.lessons[7]!.topic =
    '旅行 · Long lesson for language practice ' + '作例'.repeat(20) + '<img src=x onerror=alert(1)>'
  data.students[1]!.name = 'Emily Chen'
  await seed(p, data)
  expect(
    await p.evaluate(() =>
      performance.getEntriesByType('resource').some((e) => e.name.includes('echarts')),
    ),
  ).toBe(false)
  await click(p, 'Progress')
  await chart(p)
  await expect(p.locator('.report-title')).toContainText('student-1')
  await p.locator('.learn').evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await points(p, '#8551a4').last().hover()
  await expect(p.locator('.chart-tip')).toContainText('<img')
  await expect(p.locator('.chart-tip img')).toHaveCount(0)
  await p.mouse.move(0, 0)
  const width = await p.locator('.trend-chart svg').evaluate((el) => el.clientWidth)
  await click(p, 'Toggle student list')
  await expect
    .poll(() => p.locator('.trend-chart svg').evaluate((el) => el.clientWidth))
    .toBeGreaterThan(width)
  await click(p, 'Table')
  await p.locator('.trend-table button').first().focus()
  await p.keyboard.press('Enter')
  await expect(p.locator('.assessment-panel')).toBeVisible()
  await click(p, '← Back to Progress')
  await click(p, 'Chart')
  await click(p, 'Analytics')
  await shot(p, 20, '.class-trend')
  const measurements = []
  for (const [width, height] of [
    [1920, 1080],
    [1440, 900],
    [1366, 768],
    [1280, 800],
    [1180, 820],
    [1024, 768],
    [390, 844],
  ] as const) {
    await p.setViewportSize({ width, height })
    for (const view of ['Progress', 'Analytics']) {
      if (view === 'Progress') await click(p, 'Students')
      await click(p, view)
      if (view === 'Progress') await chart(p)
      else await p.locator('.distribution').waitFor()
      await p.locator('main').evaluate((el) => (el.scrollTop = 0))
      const metrics = await p.evaluate(() => ({
        document: document.documentElement.scrollWidth,
        workspace: document.querySelector('main')!.scrollWidth,
        client: document.querySelector('main')!.clientWidth,
        svg: document.querySelector('.trend-chart svg')?.clientWidth,
      }))
      measurements.push({ width, height, view, ...metrics })
      await p.screenshot({ path: dir + '/screenshots/' + view + '-' + width + '.png' })
      if (width === 1024)
        await shot(
          p,
          view === 'Progress' ? 27 : 28,
          view === 'Progress' ? '.learn' : '.distribution',
        )
      if (width === 390)
        await shot(
          p,
          view === 'Progress' ? 29 : 30,
          view === 'Progress' ? '.learn' : '[data-distribution=independence]',
        )
      expect(metrics.document).toBeLessThanOrEqual(width)
      expect(metrics.workspace).toBeLessThanOrEqual(metrics.client + 1)
    }
  }
  evidence('viewport_measurements', measurements)
})
