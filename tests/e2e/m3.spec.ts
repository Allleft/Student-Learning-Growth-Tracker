import { test, expect, type Page } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dimensions, labels, completeFields, type Level } from '../../src/domain/assessment'
import { freshSnapshot, type Snapshot } from '../../src/repositories/localStorage'

const root = '.local/m3'
const shots = [
  '',
  'Students_Workspace',
  'Lessons_Workspace',
  'Class_Overview_Desktop',
  'Class_Overview_AfterClass',
  'Completion_Summary',
  'Filter_Incomplete',
  'Filter_Absent',
  'Student_Search',
  'Quick_Entry_Start',
  'Quick_Entry_Keyboard',
  'Quick_Entry_Completed',
  'Quick_Entry_Details',
  'Quick_Entry_Previous',
  'Quick_Entry_End',
  'Review_Incomplete',
  'Mark_Absent',
  'Absent_With_Existing_Record',
  'AfterClass_Makeup',
  'Remove_Absence',
  'Save_Failure',
  'Actual_Number_Conflict',
  'Stale_Entry_Protection',
  'Empty_Class',
  'All_Absent',
  'iPad_Class_Overview',
  'iPad_Quick_Entry',
  'Mobile_Class_Overview',
  'Mobile_Quick_Entry',
  'Desktop_1366x768',
]
function evidence(name: string, data: unknown) {
  mkdirSync(root + '/verification', { recursive: true })
  writeFileSync(root + '/verification/' + name + '.json', JSON.stringify(data, null, 2))
}
async function shot(p: Page, i: number) {
  await p.screenshot({
    path: root + '/screenshots/' + String(i).padStart(2, '0') + '_' + shots[i] + '.png',
    animations: 'disabled',
  })
}
const btn = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
const click = (p: Page, name: string) => btn(p, name).click()
const read = (p: Page) =>
  p.evaluate(() => JSON.parse(localStorage.getItem('stacker.data.v4')!) as Snapshot)
const key = (i: number, phase = 'inClass', lesson = 3) =>
  'student-' + i + ':5a-lesson-' + lesson + ':' + phase
async function fixture(p: Page, data: Snapshot) {
  await p.evaluate((d) => localStorage.setItem('stacker.data.v4', JSON.stringify(d)), data)
  await p.reload()
  await expect(btn(p, 'Reset demo data')).toBeEnabled()
}
const errors = new WeakMap<Page, string[]>()
test.beforeEach(async ({ page: p }) => {
  const list: string[] = []
  errors.set(p, list)
  p.on('pageerror', (e) => list.push(e.message))
  p.on('console', (e) => {
    if (e.type() === 'error') list.push(e.text())
  })
  await p.goto('/')
  await expect(btn(p, 'Reset demo data')).toBeEnabled()
})
test.afterEach(({ page }) => {
  expect(errors.get(page)).toEqual([])
})
async function digits(p: Page, values: number[]) {
  for (const n of values) await p.keyboard.press(String(n))
}
test('60 unique assessments through real keyboard and pointer input, cross-workspace reload', async ({
  page: p,
}) => {
  test.setTimeout(180000)
  await p.locator('#actual').fill('12')
  await click(p, 'Apply count')
  const before = await read(p)
  const results = []
  await click(p, 'Lessons')
  for (const phase of ['inClass', 'afterClass']) {
    if (phase === 'afterClass') await click(p, 'After Class')
    await click(p, 'Quick Entry')
    for (let i = 0; i < 30; i++) {
      const n = i + (phase === 'inClass' ? 10 : 40)
      const values = [(n % 5) + 1, (Math.floor(n / 5) % 5) + 1, Math.floor(n / 25) + 1] as Level[]
      const expected = { independence: values[0], number: values[1], complexity: values[2] }
      const id = key(i + 1, phase)
      await expect(p.locator('.identity h1')).toHaveText(before.students[i]!.name)
      await expect(p.locator('.queue-count b')).toHaveText('Student ' + (i + 1) + ' of 30')
      if (phase === 'inClass') {
        await digits(p, values)
        await p.keyboard.press('Enter')
      } else {
        for (const [j, d] of dimensions.entries())
          await p
            .getByTestId('stack-' + d)
            .locator('[data-level="' + values[j] + '"]')
            .click()
        await click(p, 'Save & Next')
      }
      const actual = (await read(p)).records[id]!
      expect(actual).toMatchObject({
        ...before.records[id],
        ...expected,
        updatedAt: expect.any(String),
      })
      results.push({ id, expected, actual })
    }
    await expect(p.locator('.end-card')).toContainText('Quick Entry summary')
    await click(p, 'Return to class overview')
    await expect(p.locator('.rate')).toContainText('30 of 30')
  }
  await p.reload()
  const persisted = await read(p)
  expect(new Set(results.map((r) => r.id)).size).toBe(60)
  expect(new Set(results.map((r) => JSON.stringify(r.expected))).size).toBe(60)
  for (const r of results) expect(persisted.records[r.id]).toEqual(r.actual)
  expect(persisted.records[key(1)]!.actualNumber).toBe(12)
  for (const phase of ['After Class', 'In Class']) {
    await click(p, phase)
    const chips = await p
      .locator('tbody tr')
      .evaluateAll((rows) =>
        rows.map((r) => Array.from(r.querySelectorAll('.level-chip'), (c) => c.textContent)),
      )
    expect(chips).toEqual(
      results
        .slice(phase === 'In Class' ? 0 : 30, phase === 'In Class' ? 30 : 60)
        .map((r) => dimensions.map((d) => labels[d][r.actual[d]!])),
    )
  }
  await p.locator('[data-row="student-1"] .person').click()
  for (let i = 0; i < 30; i++) {
    await p.locator('[data-student-id="student-' + (i + 1) + '"]').click()
    await expect(p.locator('h1')).toHaveText(before.students[i]!.name)
    if (i === 0) await click(p, 'Compare')
    const cells = await p
      .locator('.comparison tbody tr')
      .evaluateAll((rows) =>
        rows.map((r) => Array.from(r.querySelectorAll('td'), (c) => c.textContent)),
      )
    for (const [j, d] of dimensions.entries()) {
      expect(cells[j]![0]).toContain(labels[d][results[i]!.actual[d]!])
      expect(cells[j]![1]).toContain(labels[d][results[i + 30]!.actual[d]!])
    }
  }
  evidence('quick_entry_60_records', {
    students: 30,
    selections: 180,
    records: results,
    reloaded: true,
    compareRows: 90,
  })
})
function mixed() {
  const data = freshSnapshot()
  for (let i = 1; i <= 30; i++) {
    for (const phase of ['inClass', 'afterClass']) {
      const full = phase === 'inClass' ? 22 : 25
      const partial = phase === 'inClass' ? 3 : 2
      const n = phase === 'inClass' ? i : i === 29 ? 1 : i === 1 ? 29 : i
      const id = key(i, phase)
      if (n > full + partial) delete data.records[id]
      else
        data.records[id] = completeFields({
          independence: 2,
          number: n <= full ? 3 : null,
          complexity: n <= full ? 2 : null,
          teacherNotes: 'Notes ' + i,
        })
    }
  }
  return data
}
async function attendance(p: Page, name: string, remove = false, screenshot?: number) {
  const action = remove ? 'Remove absence' : 'Mark absent'
  await click(p, action + ' · ' + name)
  if (screenshot) await shot(p, screenshot)
  await click(p, action)
}
test('mixed classroom, independent denominators, stable filtered queue and makeup', async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 1440, height: 900 })
  await fixture(p, mixed())
  await shot(p, 1)
  await click(p, 'Lessons')
  await shot(p, 2)
  await attendance(p, 'Alice Turner', false, 17)
  await attendance(p, 'Oliver Evans', false, 16)
  await p.locator('.roster-scroll').evaluate((el) => (el.scrollTop = 0))
  const totals = async () => ({
    counts: await p.locator('.metrics strong').allTextContents(),
    rate: await p.locator('.rate').innerText(),
  })
  const inClass = await totals()
  expect(inClass.counts).toEqual(['30', '22', '3', '3', '2'])
  expect(inClass.rate).toContain('78.57%')
  await shot(p, 3)
  await shot(p, 5)
  const filter = p.getByLabel('Filter students')
  await filter.selectOption('Absent')
  await shot(p, 7)
  await click(p, 'After Class')
  await expect(p.locator('[data-row="student-29"]')).toContainText('Completed')
  await expect(p.locator('[data-row="student-29"]')).toContainText('Absent in class')
  await shot(p, 18)
  const afterClass = await totals()
  expect(afterClass.counts).toEqual(['30', '25', '2', '3', '2'])
  expect(afterClass.rate).toContain('83.33%')
  await click(p, 'Clear filters')
  await shot(p, 4)
  await click(p, 'In Class')
  await filter.selectOption('Incomplete')
  await shot(p, 6)
  await p.getByLabel('Search students').fill('ELLa')
  await expect(p.locator('tbody tr')).toHaveCount(1)
  await shot(p, 8)
  await p.getByLabel('Search students').fill('')
  await click(p, 'Quick Entry (6)')
  await digits(p, [2, 3, 2])
  await p.keyboard.press('Enter')
  await expect(p.locator('.identity h1')).toHaveText('Charlie Hill')
  await click(p, 'Skip')
  await expect(p.locator('.identity h1')).toHaveText('Freya Nelson')
  await click(p, 'Previous')
  await shot(p, 13)
  await expect(p.locator('.identity h1')).toHaveText('Charlie Hill')
  await click(p, 'Mark absent')
  await p.locator('dialog .primary-button').click()
  await expect(p.locator('.identity h1')).toHaveText('Freya Nelson')
  await click(p, 'Previous')
  await click(p, 'Remove absence')
  await shot(p, 19)
  await p.locator('dialog .primary-button').click()
  await click(p, 'Back to class overview')
  await expect(p.locator('tbody tr')).toHaveCount(5)
  await p.locator('[data-row="student-24"] .person').click()
  await click(p, 'Compare')
  await p.reload()
  await expect(p.locator('.comparison')).toBeVisible()
  await click(p, 'Lessons')
  await expect(p.locator('tbody tr')).toHaveCount(5)
  evidence('attendance_mixed_scenario', {
    inClass,
    afterClass,
    makeup: (await read(p)).records[key(29, 'afterClass')],
    filteredAfter: 5,
  })
})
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
test('keyboard controls, mixed pointer, modal, IME, count drafts and single advance', async ({
  page: p,
}) => {
  await click(p, 'Lessons')
  for (let i = 0; i < 3; i++) {
    await click(p, 'Quick Entry')
    await p.keyboard.press('Escape')
  }
  await click(p, 'Quick Entry')
  await shot(p, 9)
  await p.keyboard.press('Numpad2')
  await shot(p, 10)
  await p.keyboard.press('3')
  await p.keyboard.press('Backspace')
  await expect(p.getByTestId('stack-number')).toHaveClass(/entry-focus/)
  await p.keyboard.press('3')
  await p.keyboard.press('2')
  await shot(p, 11)
  await p.keyboard.press('Enter')
  await p.keyboard.press('Enter')
  await expect(p.locator('.identity h1')).toHaveText('Jack Wilson')
  expect((await read(p)).records[key(1)]).toMatchObject({
    independence: 2,
    number: 3,
    complexity: 2,
  })
  await p.keyboard.press('Enter')
  await expect(p.locator('.entry-warning')).toContainText('Independence')
  await p.keyboard.press('Tab')
  await expect(btn(p, 'Back to class overview')).toBeFocused()
  await p.keyboard.press('Tab')
  await expect(p.getByRole('radio').first()).toBeFocused()
  await p.keyboard.press('ArrowDown')
  await expect(p.getByRole('radio').nth(1)).toHaveAttribute('aria-checked', 'true')
  await p.locator('.extra summary').click()
  await p.locator('#actual').fill('12')
  await click(p, 'Apply count')
  const notes = p.locator('#teacherNotes')
  await notes.fill('English 中文 日本語')
  await notes.press('3')
  await notes.dispatchEvent('compositionstart')
  await p.evaluate(() =>
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '5', isComposing: true })),
  )
  await notes.dispatchEvent('compositionend')
  await notes.blur()
  await shot(p, 12)
  await p.locator('.extra summary').click()
  await p.locator('.quick').focus()
  await p.getByTestId('stack-independence').locator('[data-level="2"]').click()
  await p.keyboard.press('5')
  await shot(p, 21)
  await p.keyboard.press('1')
  await click(p, 'Cancel')
  expect((await read(p)).records[key(2)]).toMatchObject({
    actualNumber: 12,
    teacherNotes: 'English 中文 日本語3',
    complexity: null,
  })
  await p.locator('.quick').focus()
  await p.evaluate(() =>
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', repeat: true })),
  )
  await expect(p.locator('.identity h1')).toHaveText('Jack Wilson')
  await p.keyboard.press('s')
  await expect(p.locator('.identity h1')).toHaveText('Olivia Brown')
  evidence('keyboard_results', {
    first: (await read(p)).records[key(1)],
    second: (await read(p)).records[key(2)],
    next: await p.locator('.identity h1').textContent(),
    repeatedMounts: 3,
  })
})
test('partial Skip, last student, review, reload, Previous and next incomplete', async ({
  page: p,
}) => {
  await click(p, 'Lessons')
  await click(p, 'Continue incomplete')
  await expect(p.locator('.identity h1')).toHaveText('Jack Wilson')
  await p.keyboard.press('Escape')
  await click(p, 'Start here · Oliver Evans')
  await p.keyboard.press('2')
  await click(p, 'Skip')
  await shot(p, 14)
  await expect(p.locator('.end-card')).toContainText('Skipped during session · 1')
  await click(p, 'Review incomplete')
  await shot(p, 15)
  const queue = await p.locator('.queue-count').innerText()
  await p.reload()
  await expect(p.locator('.queue-count')).toHaveText(queue, { useInnerText: true })
  await expect(btn(p, 'Previous')).toBeDisabled()
  await click(p, 'Next incomplete')
  await expect(p.locator('.identity h1')).toHaveText('Olivia Brown')
  await click(p, 'Previous')
  await expect(p.locator('.identity h1')).toHaveText('Jack Wilson')
  evidence('queue_results', {
    queue,
    afterPrevious: await p.locator('.identity h1').textContent(),
    last: (await read(p)).records[key(30)],
  })
})
test('student 15 quota failure blocks Enter until Retry, count, over-limit and composition guards', async ({
  page: p,
}) => {
  await click(p, 'Lessons')
  await click(p, 'Start here · Grace Hall')
  await failWrites(p, true)
  await p.keyboard.press('5')
  await p.keyboard.press('Enter')
  await p.keyboard.press('Enter')
  await click(p, 'Save & Next')
  await expect(p.locator('.identity h1')).toHaveText('Grace Hall')
  await expect(p.locator('.entry-state')).toHaveText('Not saved')
  await shot(p, 20)
  await failWrites(p, false)
  await click(p, 'Retry save')
  expect((await read(p)).records[key(15)]?.independence).toBe(5)
  await p.locator('.extra summary').click()
  await p.locator('#actual').fill('8')
  await click(p, 'Skip')
  await expect(p.locator('.identity h1')).toHaveText('Grace Hall')
  await p.locator('#actual').press('Escape')
  await p.locator('#teacherNotes').fill('字'.repeat(4001))
  await click(p, 'Skip')
  await expect(p.locator('.identity h1')).toHaveText('Grace Hall')
  await p.locator('#teacherNotes').fill('Recovered')
  await p.locator('#teacherNotes').dispatchEvent('compositionstart')
  await click(p, 'Skip')
  await expect(p.locator('.identity h1')).toHaveText('Grace Hall')
  await p.locator('#teacherNotes').dispatchEvent('compositionend')
  await click(p, 'Skip')
  await expect(p.locator('.identity h1')).toHaveText('Henry Young')
  evidence('persistence_results', {
    afterRetry: (await read(p)).records[key(15)],
    advancedTo: await p.locator('.identity h1').textContent(),
  })
})
test('attendance failure, retry, both phases preserved and removal', async ({ page: p }) => {
  const data = await read(p)
  await click(p, 'Lessons')
  await click(p, 'Quick Entry')
  await failWrites(p, true)
  await click(p, 'Mark absent')
  await p.locator('dialog .primary-button').click()
  expect((await read(p)).attendance).toEqual({})
  await expect(p.locator('.identity h1')).toHaveText('Emily Chen')
  await failWrites(p, false)
  await click(p, 'Retry save')
  expect((await read(p)).attendance['student-1:5a-lesson-3']?.status).toBe('absent')
  await click(p, 'Remove absence')
  await p.locator('dialog .primary-button').click()
  expect((await read(p)).attendance).toEqual({})
  expect((await read(p)).records).toEqual(data.records)
})
for (const scenario of ['save', 'mark', 'remove', 'student', 'lesson', 'attendance-conflict']) {
  test('protects recovered entry ' + scenario, async ({ page: p, context }) => {
    await click(p, 'Lessons')
    if (scenario === 'remove') await attendance(p, 'Emily Chen')
    await click(p, 'Quick Entry')
    if (scenario === 'attendance-conflict') await failWrites(p, true)
    if (['mark', 'attendance-conflict', 'remove'].includes(scenario))
      await click(p, scenario === 'remove' ? 'Remove absence' : 'Mark absent')
    if (scenario === 'attendance-conflict') await p.locator('dialog .primary-button').click()
    const old = await p
      .locator(
        scenario === 'mark' || scenario === 'remove'
          ? 'dialog .primary-button'
          : '.quick-actions .primary-button',
      )
      .elementHandle()
    await hide(p)
    const b = await context.newPage()
    await b.goto('/')
    await expect(btn(b, 'Reset demo data')).toBeEnabled()
    if (scenario === 'student' || scenario === 'lesson') {
      await click(b, scenario === 'student' ? 'More actions for Emily Chen' : 'More lesson actions')
      await click(b, 'Archive ' + scenario)
      await b.locator('dialog .primary-button').click()
    } else {
      await b.locator('#teacherNotes').fill('Other tab')
      await b.locator('#teacherNotes').blur()
      if (scenario === 'attendance-conflict') {
        await click(b, 'Lessons')
        await attendance(b, 'Emily Chen')
      }
    }
    const saved = await read(b)
    await b.close()
    await failWrites(p, false)
    await show(p)
    await old.evaluate((el) => (el as HTMLButtonElement).click())
    if (scenario === 'student' || scenario === 'lesson')
      await expect(p.locator('.overview')).toBeVisible()
    else {
      await expect(p.locator('.identity h1')).toHaveText('Emily Chen')
      await expect(btn(p, 'Resume entry')).toBeVisible()
      if (scenario === 'attendance-conflict') await click(p, 'Retry save')
    }
    expect(await read(p)).toEqual(saved)
    evidence('stale_' + scenario, {
      transition: 'injected pagehide and pageshow, separate Chromium tabs',
      unchanged: true,
      notice: await p.locator('.save-error').allTextContents(),
    })
    if (scenario === 'save') await shot(p, 22)
  })
}
test('empty roster, no lessons, all absent, after-class makeup and read-only shortcuts', async ({
  page: p,
  context,
}) => {
  const data = freshSnapshot()
  for (const s of data.students) if (s.classroomId === '5a') s.archivedAt = new Date().toISOString()
  await fixture(p, data)
  await click(p, 'Lessons')
  await expect(p.locator('.rate')).toContainText('N/A')
  await shot(p, 23)
  await p.getByLabel('Term', { exact: true }).selectOption('4')
  await expect(p.locator('.empty-panel')).toContainText('No lessons')
  await p.getByLabel('Term', { exact: true }).selectOption('1')
  for (const s of data.students)
    if (s.classroomId === '5a') {
      s.archivedAt = null
      data.attendance[s.id + ':5a-lesson-1'] = {
        studentId: s.id,
        lessonId: '5a-lesson-1',
        status: 'absent',
        updatedAt: new Date().toISOString(),
      }
    }
  await fixture(p, data)
  await expect(p.locator('.rate')).toContainText('N/A')
  await shot(p, 24)
  await expect(btn(p, 'Continue incomplete')).toBeDisabled()
  await click(p, 'After Class')
  await click(p, 'Quick Entry')
  await digits(p, [1, 5, 4])
  await p.keyboard.press('Enter')
  const output = await read(p)
  expect(output.records[key(1, 'afterClass', 1)]).toMatchObject({
    independence: 1,
    number: 5,
    complexity: 4,
  })
  expect(Object.keys(output.attendance)).toHaveLength(30)
  const b = await context.newPage()
  await b.goto('/')
  await click(b, 'Lessons')
  await expect(btn(b, 'Quick Entry')).toBeDisabled()
  await digits(b, [2, 3, 2])
  expect(await read(b)).toEqual(output)
})
test('responsive overview and quick entry at seven viewports', async ({ page: p }) => {
  test.setTimeout(90000)
  const results = []
  await click(p, 'Lessons')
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
    for (const stage of ['overview', 'quick']) {
      if (stage === 'quick') await click(p, 'Quick Entry')
      await p.evaluate(() => document.fonts.ready)
      await p.screenshot({
        path: root + '/screenshots/' + stage + '-' + width + '.png',
        animations: 'disabled',
      })
      const metrics = await p.evaluate(() => ({
        pageWidth: document.documentElement.scrollWidth,
        viewport: innerWidth,
        workspace: document.querySelector('main')!.scrollWidth,
        client: document.querySelector('main')!.clientWidth,
        button: document.querySelector('.quick-actions .primary-button')?.getBoundingClientRect()
          .bottom,
        tiers: [...document.querySelectorAll('.stack-level')].map(
          (e) => e.getBoundingClientRect().bottom,
        ),
      }))
      expect(metrics.pageWidth).toBeLessThanOrEqual(width)
      expect(metrics.workspace).toBeLessThanOrEqual(metrics.client + 1)
      results.push({ width, height, stage, ...metrics })
      if (width === 1024) await shot(p, stage === 'overview' ? 25 : 26)
      if (width === 390) await shot(p, stage === 'overview' ? 27 : 28)
      if (width === 1366 && stage === 'quick') await shot(p, 29)
      if (stage === 'overview') {
        const last = p.locator('[data-row="student-30"] .person')
        await last.scrollIntoViewIfNeeded()
        await expect(last).toBeInViewport()
        await p.locator('.roster-scroll').evaluate((el) => (el.scrollTop = 0))
      } else await click(p, 'Back to class overview')
    }
  }
  evidence('viewport_measurements', results)
})
test('two completed students, repeated Enter and rapid button clicks advance only once', async ({
  page: p,
}) => {
  await fixture(p, mixed())
  await click(p, 'Lessons')
  await click(p, 'Quick Entry')
  await p.keyboard.press('Enter')
  await p.keyboard.press('Enter')
  await expect(p.locator('.identity h1')).toHaveText('Jack Wilson')
  await p.keyboard.press('2')
  await btn(p, 'Save & Next').dblclick()
  await expect(p.locator('.identity h1')).toHaveText('Olivia Brown')
})
test('workspace preserves class, term, lesson, phase and the last editing phase from Compare', async ({
  page: p,
}) => {
  await p.locator('#classroom').selectOption('5b')
  await p.locator('[data-lesson-id="5b-lesson-4"].lesson-card').click()
  await click(p, 'After Class')
  await click(p, 'Compare')
  await click(p, 'Lessons')
  await expect(p.locator('.rate')).toContainText('0 of 10')
  await expect(btn(p, 'After Class')).toHaveAttribute('aria-pressed', 'true')
  await expect(p.locator('h1')).toContainText('Lesson 4')
  await click(p, 'Quick Entry')
  await expect(p.locator('.quick-top')).toContainText('Class 5B')
  await expect(p.locator('.queue-count')).toContainText('1 of 10')
  await p.keyboard.press('Escape')
  await p.locator('.lesson-picker nav button').nth(2).click()
  await expect(p.locator('h1')).toContainText('Lesson 3')
})
