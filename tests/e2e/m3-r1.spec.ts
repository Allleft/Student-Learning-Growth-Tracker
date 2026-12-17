import { test, expect, type Page } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { completeFields, numberLevel } from '../../src/domain/assessment'
import { freshSnapshot, type Snapshot } from '../../src/repositories/localStorage'

const root = '.local/m3-r1'
function evidence(name: string, data: unknown) {
  mkdirSync(root + '/verification', { recursive: true })
  writeFileSync(root + '/verification/' + name + '.json', JSON.stringify(data, null, 2))
}

async function shot(p: Page, name: string) {
  await p.screenshot({ path: root + '/screenshots/' + name + '.png', animations: 'disabled' })
}
const btn = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
const click = (p: Page, name: string) => btn(p, name).click()
const read = (p: Page) =>
  p.evaluate(() => JSON.parse(localStorage.getItem('stacker.data.v4')!) as Snapshot)
const key = (i: number, phase = 'inClass', lesson = 3) =>
  'student-' + i + ':5a-lesson-' + lesson + ':' + phase

const errors = new WeakMap<Page, string[]>()
test.beforeEach(async ({ page: p }) => {
  const list: string[] = []
  errors.set(p, list)
  p.on('pageerror', (e) => list.push(e.message))
  p.on('console', (e) => {
    if (e.type() === 'error') list.push(e.text())
  })
  await p.setViewportSize({ width: 1440, height: 900 })
  await p.goto('/')
  await expect(btn(p, 'Reset demo data')).toBeEnabled()
})
test.afterEach(({ page }) => {
  expect(errors.get(page)).toEqual([])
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

const confirm = (p: Page) => p.locator('dialog .primary-button')
const owner = (p: Page) => p.locator('.identity h1')
const record = async (p: Page) => (await read(p)).records[key(1)]!
const selected = (p: Page) =>
  p
    .locator('.stack-grid [aria-checked=true]')
    .evaluateAll((nodes) => nodes.map((n) => Number(n.getAttribute('data-level'))))
const focus = async (p: Page, d: string) =>
  expect(p.locator('.entry-focus')).toHaveAttribute('data-testid', 'stack-' + d)
async function start(p: Page) {
  await p.locator('#actual').fill('12')
  await click(p, 'Apply count')
  await click(p, 'Lessons')
  await click(p, 'Quick Entry')
  await focus(p, 'independence')
}
async function conflict(p: Page) {
  await start(p)
  await p.keyboard.press('2')
  await focus(p, 'number')
  await p.keyboard.press('2')
  await expect(confirm(p)).toBeVisible()
  await focus(p, 'number')
}
async function next(p: Page) {
  await p.keyboard.press('Enter')
  await expect(owner(p)).toHaveText('Jack Wilson')
  await focus(p, 'independence')
}
const expected = { independence: 2, number: 2, complexity: 5, actualNumber: null }

test('01 confirmed range advances to Complexity and persists across all views', async ({
  page: p,
}) => {
  await conflict(p)
  const before = await record(p)
  expect(before).toMatchObject({ independence: 2, number: 3, complexity: 2, actualNumber: 12 })
  await shot(p, '01_Number_conflict')
  await confirm(p).click()
  await expect(owner(p)).toHaveText('Emily Chen')
  await focus(p, 'complexity')
  const confirmed = await record(p)
  expect(confirmed).toMatchObject({
    ...before,
    number: 2,
    actualNumber: null,
    updatedAt: expect.any(String),
  })
  await shot(p, '02_Confirmed')
  await p.locator('.stack-grid').screenshot({ path: root + '/screenshots/03_Complexity_focus.png' })
  await p.keyboard.press('5')
  await expect(p.locator('.entry-focus')).toHaveCount(0)
  expect(await selected(p)).toEqual([2, 2, 5])
  await next(p)
  await p.reload()
  await expect(owner(p)).toHaveText('Jack Wilson')
  const saved = await record(p)
  expect(saved).toMatchObject({ ...before, ...expected, updatedAt: expect.any(String) })
  await click(p, 'Back to class overview')
  const row = p.locator('[data-row="student-1"]')
  await expect(row.locator('.level-chip')).toHaveText(['memorise', '4-10', 'complex conversation'])
  await shot(p, '04_Saved_result')
  await row.locator('.person').click()
  expect(await selected(p)).toEqual([2, 2, 5])
  await expect(p.locator('#actual')).toHaveValue('')
  await click(p, 'Compare')
  const cells = await p.locator('.comparison tbody tr td:first-of-type').allTextContents()
  expect(cells.map((s) => s.trim())).toEqual(['memorise', '4-10', 'complex conversation'])
  evidence('confirmation_results', {
    key: key(1),
    before,
    confirmed,
    position: 'complexity',
    saved,
    compare: cells,
  })
})
test('02 cancel preserves the count and resumes on Number', async ({ page: p }) => {
  await conflict(p)
  const original = await record(p)
  await click(p, 'Cancel')
  await focus(p, 'number')
  expect(await record(p)).toEqual(original)
  await shot(p, '05_Cancelled')
  await p.keyboard.press('3')
  await focus(p, 'complexity')
  await p.keyboard.press('4')
  await next(p)
  const saved = await record(p)
  expect(saved).toMatchObject({ independence: 2, number: 3, complexity: 4, actualNumber: 12 })
  evidence('cancellation_results', { original, position: 'number', saved })
})
test('03 Enter on the focused confirmation does not submit the student', async ({ page: p }) => {
  await conflict(p)
  await expect(btn(p, 'Cancel')).toBeFocused()
  await p.keyboard.press('Tab')
  await expect(confirm(p)).toBeFocused()
  await p.keyboard.press('Enter')
  await expect(owner(p)).toHaveText('Emily Chen')
  await focus(p, 'complexity')
  expect(await record(p)).toMatchObject({ number: 2, actualNumber: null })
})
test('04 Escape cancels only the dialog and permits a second decision', async ({ page: p }) => {
  await conflict(p)
  await p.keyboard.press('Escape')
  await expect(p.locator('dialog')).toHaveCount(0)
  await expect(owner(p)).toHaveText('Emily Chen')
  await focus(p, 'number')
  expect(await record(p)).toMatchObject({ number: 3, actualNumber: 12 })
  await p.keyboard.press('1')
  await confirm(p).click()
  await focus(p, 'complexity')
  expect(await record(p)).toMatchObject({ number: 1, actualNumber: null })
})
for (const [n, initial] of [
  [5, null],
  [6, 4],
] as const) {
  test(
    '0' + n + ' immediate digit fills or replaces Complexity ' + initial,
    async ({ page: p }) => {
      if (initial === null) await click(p, 'Clear Complexity')
      else await p.getByTestId('stack-complexity').locator('[data-level="4"]').click()
      await conflict(p)
      expect((await record(p)).complexity).toBe(initial)
      await confirm(p).click()
      await p.keyboard.press('5')
      await next(p)
      expect(await record(p)).toMatchObject(expected)
    },
  )
}
test('07 pointer and keyboard both route the next digit to Complexity', async ({ page: p }) => {
  await start(p)
  await p.getByTestId('stack-independence').locator('[data-level="2"]').click()
  await p.keyboard.press('2')
  await confirm(p).click()
  await p.keyboard.press('5')
  await next(p)
  expect(await record(p)).toMatchObject(expected)
})
test('08 rapid digits do not pass through an open modal or advance a student', async ({
  page: p,
}) => {
  await conflict(p)
  const original = await read(p)
  await confirm(p).focus()
  await p.keyboard.type('12345')
  expect(await read(p)).toEqual(original)
  await p.keyboard.press('Enter')
  await expect(owner(p)).toHaveText('Emily Chen')
  await focus(p, 'complexity')
  expect(await record(p)).toMatchObject({ number: 2, complexity: 2, actualNumber: null })
  await p.keyboard.press('5')
  await next(p)
  evidence('keyboard_sequence_results', {
    keys: '2 2 [12345] Enter 5 Enter',
    persisted: await record(p),
    next: await owner(p).innerText(),
  })
})
test('09 failed confirmation pauses until a verified retry and advances exactly once', async ({
  page: p,
}) => {
  await conflict(p)
  const original = await record(p)
  await failWrites(p, true)
  await confirm(p).click()
  await expect(p.locator('.entry-state')).toHaveText('Not saved')
  await focus(p, 'number')
  await p.keyboard.type('145s')
  await p.keyboard.press('Enter')
  await click(p, 'Save & Next')
  await expect(owner(p)).toHaveText('Emily Chen')
  expect(await record(p)).toEqual(original)
  const draft = await selected(p)
  expect(draft).toEqual([2, 2, 2])
  await p.locator('main').evaluate((el) => (el.scrollTop = 0))
  await shot(p, '06_Save_failure')
  await click(p, 'Retry save')
  await focus(p, 'number')
  await failWrites(p, false)
  await click(p, 'Retry save')
  await expect(p.locator('.entry-state')).toHaveText('Saved')
  await focus(p, 'complexity')
  await expect(owner(p)).toHaveText('Emily Chen')
  const retried = await record(p)
  expect(retried).toMatchObject({ number: 2, complexity: 2, actualNumber: null })
  await expect(p.locator('.entry-warning')).toHaveCount(0)
  await shot(p, '07_Retry')
  await p.keyboard.press('5')
  await next(p)
  await p.reload()
  await expect(owner(p)).toHaveText('Jack Wilson')
  const saved = await record(p)
  expect(saved).toMatchObject(expected)
  evidence('save_failure_results', { original, draft, retried, saved })
})
test('10 lock recovery expires an old Number confirmation across two tabs', async ({
  page: p,
  context,
}) => {
  await conflict(p)
  const old = await confirm(p).elementHandle()
  await hide(p)
  const b = await context.newPage()
  await b.goto('/')
  await expect(btn(b, 'Reset demo data')).toBeEnabled()
  await b.locator('#teacherNotes').fill('Other editor')
  await b.locator('#teacherNotes').blur()
  const latest = await read(b)
  await b.close()
  await show(p)
  await expect(p.locator('dialog')).toHaveCount(0)
  await expect(btn(p, 'Resume entry')).toBeVisible()
  await shot(p, '08_Expired')
  await old.evaluate((el) => (el as HTMLButtonElement).click())
  await click(p, 'Resume entry')
  await focus(p, 'number')
  await expect(owner(p)).toHaveText('Emily Chen')
  expect(await read(p)).toEqual(latest)
  evidence('stale_confirmation_results', {
    lifecycle: 'injected with real Web Locks',
    unchanged: true,
    position: 'number',
    record: latest.records[key(1)],
  })
})
test('11 ten distinct counts with alternating confirmed and matching Number levels', async ({
  page: p,
}) => {
  const data = freshSnapshot()
  const counts = [1, 3, 4, 8, 11, 17, 21, 42, 51, 80]
  counts.forEach((actualNumber, i) => {
    data.records[key(i + 1)] = completeFields({
      independence: 2,
      number: numberLevel(actualNumber),
      complexity: 2,
      actualNumber,
      teacherNotes: 'Student ' + (i + 1),
    })
  })
  await p.evaluate((d) => localStorage.setItem('stacker.data.v4', JSON.stringify(d)), data)
  await p.reload()
  await click(p, 'Lessons')
  await click(p, 'Quick Entry')
  const rows = []
  for (const [i, count] of counts.entries()) {
    const student = data.students[i]!
    const original = numberLevel(count)!
    const change = i % 2 === 0
    const expected = {
      independence: (i % 5) + 1,
      number: change ? (original % 5) + 1 : original,
      complexity: ((i * 3) % 5) + 1,
      actualNumber: change ? null : count,
      teacherNotes: 'Student ' + (i + 1),
    }
    await expect(owner(p)).toHaveText(student.name)
    await focus(p, 'independence')
    await p.keyboard.press(String(expected.independence))
    await p.keyboard.press(String(expected.number))
    if (change) await confirm(p).click()
    await focus(p, 'complexity')
    await p.keyboard.press(String(expected.complexity))
    await p.keyboard.press('Enter')
    const id = key(i + 1)
    const actual = (await read(p)).records[id]
    expect(actual).toMatchObject(expected)
    rows.push({ studentId: student.id, key: id, count, expected, actual })
  }
  await expect(owner(p)).toHaveText(data.students[10]!.name)
  await p.reload()
  const reloaded = await read(p)
  for (const row of rows) expect(reloaded.records[row.key]).toEqual(row.actual)
  evidence('multiple_students_results', rows)
})
test('12 returning to the same student starts a new session with no old results', async ({
  page: p,
}) => {
  await conflict(p)
  const old = await confirm(p).elementHandle()
  await click(p, 'Cancel')
  for (let i = 0; i < 3; i++) {
    await p.keyboard.press('Escape')
    await click(p, 'Quick Entry')
    await focus(p, 'independence')
  }
  await p.keyboard.press('2')
  await p.keyboard.press('2')
  await old.evaluate((el) => (el as HTMLButtonElement).click())
  await expect(confirm(p)).toBeVisible()
  await focus(p, 'number')
  await confirm(p).click()
  await focus(p, 'complexity')
  await p.keyboard.press('5')
  await next(p)
  expect(await record(p)).toMatchObject(expected)
})
test('13 confirmed clear leaves Number ready for replacement', async ({ page: p }) => {
  await start(p)
  await click(p, 'Clear Number')
  await confirm(p).click()
  await focus(p, 'number')
  expect(await record(p)).toMatchObject({ number: null, actualNumber: null, complexity: 2 })
  await p.keyboard.press('2')
  await p.keyboard.press('5')
  await next(p)
  expect(await record(p)).toMatchObject(expected)
})
for (const [action, target] of [
  ['Skip', 'Jack Wilson'],
  ['Previous', 'Olivia Brown'],
  ['Next incomplete', 'Jack Wilson'],
  ['Save & Next', 'Jack Wilson'],
] as const) {
  test('14 double-click ' + action + ' advances only once', async ({ page: p }) => {
    // Make both rows complete so validation cannot hide duplicate saves.
    if (action === 'Save & Next') {
      const d = freshSnapshot()
      d.records[key(2)] = completeFields({ independence: 2, number: 3, complexity: 2 })
      await p.evaluate((data) => localStorage.setItem('stacker.data.v4', JSON.stringify(data)), d)
      await p.reload()
    }
    await click(p, 'Lessons')
    await click(p, action === 'Previous' ? 'Start here · Lucas Martin' : 'Quick Entry')
    await btn(p, action).dblclick()
    await expect(owner(p)).toHaveText(target)
    await focus(p, 'independence')
  })
}
test('15 attendance retry does not advance or mutate the next student', async ({ page: p }) => {
  await start(p)
  const original = await read(p)
  await click(p, 'Mark absent')
  await failWrites(p, true)
  await confirm(p).click()
  await p.keyboard.press('Enter')
  expect(await read(p)).toEqual(original)
  await failWrites(p, false)
  await click(p, 'Retry save')
  await expect(owner(p)).toHaveText('Emily Chen')
  await focus(p, 'independence')
  const saved = await read(p)
  expect(saved.attendance['student-1:5a-lesson-3']?.status).toBe('absent')
  expect(saved.records).toEqual(original.records)
  await click(p, 'Skip')
  await expect(owner(p)).toHaveText('Jack Wilson')
  expect(await read(p)).toEqual(saved)
  await p.keyboard.type('234')
  await p.keyboard.press('Enter')
  await expect(owner(p)).toHaveText('Olivia Brown')
  const done = await read(p)
  expect(done.records[key(1)]).toEqual(original.records[key(1)])
  expect(done.records[key(2)]).toMatchObject({ independence: 2, number: 3, complexity: 4 })
  expect(done.attendance).toEqual(saved.attendance)
})
test('mouse Number confirmation and details count decisions remain independent', async ({
  page: p,
}) => {
  await start(p)
  await p.getByTestId('stack-number').locator('[data-level="2"]').click()
  await confirm(p).click()
  await focus(p, 'complexity')
  await p.locator('.extra summary').click()
  await p.locator('#actual').fill('32')
  await click(p, 'Apply count')
  await confirm(p).click()
  await focus(p, 'complexity')
  expect(await record(p)).toMatchObject({ number: 4, actualNumber: 32 })
  await p.locator('.quick').focus()
  await p.keyboard.press('5')
  await next(p)
  expect(await record(p)).toMatchObject({ number: 4, actualNumber: 32, complexity: 5 })
})
test('an unapplied count prevents exit and a failed write remains recoverable from overview', async ({
  page: p,
}) => {
  await start(p)
  await p.locator('.extra summary').click()
  await p.locator('#actual').fill('18')
  await click(p, 'Back to class overview')
  await expect(p.locator('#actual')).toHaveValue('18')
  await p.locator('.quick').focus()
  await p.keyboard.press('Escape')
  await expect(p.locator('#actual')).toHaveValue('18')
  await p.locator('#actual').press('Escape')
  await p.locator('.quick').focus()
  await failWrites(p, true)
  await p.keyboard.press('5')
  await p.keyboard.press('Escape')
  await expect(owner(p)).toHaveText('Emily Chen')
  await click(p, 'Back to class overview')
  await expect(p.locator('[data-row="student-1"]')).toContainText('Not saved')
  await failWrites(p, false)
  await click(p, 'Retry save')
  expect(await record(p)).toMatchObject({ independence: 5, number: 3, actualNumber: 12 })
})
test('reject a changed business baseline without a page transition', async ({ page: p }) => {
  await conflict(p)
  const latest = await read(p)
  latest.records[key(1)]!.teacherNotes = 'Newer record'
  await p.evaluate((d) => localStorage.setItem('stacker.data.v4', JSON.stringify(d)), latest)
  await confirm(p).click()
  await expect(p.getByRole('alert')).toContainText('expired')
  await focus(p, 'number')
  expect(await read(p)).toEqual(latest)
})
