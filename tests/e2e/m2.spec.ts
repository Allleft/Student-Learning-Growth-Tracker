import { test, expect, type Page } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
const dir = '.local/m2'
const key = 'stacker.data.v4'
const emily = 'student-1:5a-lesson-3:inClass'
const btn = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
const click = (p: Page, name: string) => btn(p, name).click()
const dialog = (p: Page) => p.getByRole('dialog')
const field = (p: Page, name: string) => dialog(p).getByLabel(name, { exact: true })
const stored = (p: Page) => p.evaluate((k) => JSON.parse(localStorage.getItem(k)!), key)
const level = (p: Page, d: string, n: number) =>
  p
    .getByTestId('stack-' + d)
    .locator('[data-level="' + n + '"]')
    .click()
const pick = (p: Page, n: number) =>
  p
    .locator('.lesson-card')
    .nth(n - 1)
    .click()
const pupil = (p: Page, n: number) => p.locator('[data-student-id="student-' + n + '"]').click()
const shot = async (p: Page, name: string, fullPage = false) => {
  await p.evaluate(() => document.fonts.ready.then(() => true))
  await p.screenshot({
    path: dir + '/screenshots/' + name + '.png',
    fullPage,
    animations: 'disabled',
  })
}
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
test('M2 integration preserves all fields and IDs through edit, reload, archive and restore', async ({
  page: p,
}) => {
  test.setTimeout(45000)
  await click(p, 'Add student')
  await shot(p, '11_Add_Student')
  await field(p, 'First name').fill('  Mira  ')
  await field(p, 'Last name').fill('Test-Lin')
  await dialog(p).getByRole('button', { name: 'Add student' }).click()
  await expect(p.locator('h1')).toHaveText('Mira Test-Lin')
  await expect(p.locator('[aria-checked=true]')).toHaveCount(0)
  await click(p, 'Add lesson')
  await field(p, 'Topic').fill('A day at the zoo')
  await field(p, 'Date').fill('2026-04-15')
  await shot(p, '15_Add_Lesson')
  await dialog(p).getByRole('button', { name: 'Add lesson' }).click()
  const sid = await p.locator('.student-item.active').getAttribute('data-student-id')
  const lid = await p.locator('.lesson-card.active').getAttribute('data-lesson-id')
  const prefix = sid + ':' + lid + ':'
  await level(p, 'independence', 2)
  await level(p, 'number', 2)
  await level(p, 'complexity', 3)
  await p.locator('#actual').fill('8')
  await click(p, 'Apply count')
  await p.locator('#nextStep').fill('I will practise.\n明天练习。')
  await p.locator('#sentenceExample').fill('猫が好きです。')
  await p.locator('#teacherNotes').fill('In lesson · A')
  await click(p, 'After Class')
  await level(p, 'independence', 4)
  await level(p, 'number', 2)
  await level(p, 'complexity', 2)
  await p.locator('#growth').fill('I can name animals.')
  await p.locator('#newNextStep').fill('Ask a question.')
  await p.locator('#teacherNotes').fill('After lesson · B')
  await click(p, 'Compare')
  const changes = await p.locator('tbody td:last-child').allTextContents()
  expect(changes).toEqual(['↑ 2 levels', 'No change', '↓ 1 level'])
  await expect(p.locator('.comparison')).toContainText('Actual number · 8')
  await shot(p, '08_Compare_Decrease')
  const before = await stored(p)
  await click(p, 'More actions for Mira Test-Lin')
  await click(p, 'Edit student')
  await field(p, 'First name').fill('Mina')
  await shot(p, '12_Edit_Student')
  await click(p, 'Save changes')
  await click(p, 'More lesson actions')
  await click(p, 'Edit lesson')
  await field(p, 'Topic').fill('Zoo visit')
  await dialog(p).getByRole('combobox', { name: 'Term', exact: true }).selectOption('2')
  await field(p, 'Date').fill('2026-06-01')
  await shot(p, '16_Edit_Lesson')
  await click(p, 'Save changes')
  await p.reload()
  await expect(p.locator('h1')).toHaveText('Mina Test-Lin')
  await expect(p.locator('#assessment-heading')).toHaveText('Zoo visit')
  await expect(p.locator('.lesson-date')).toHaveText(/^01 Jun(e)? 2026$/)
  await expect(p.locator('.lesson-card.active time')).toHaveAttribute('datetime', '2026-06-01')
  await expect(p.locator('.comparison')).toContainText('猫が好きです。')
  await click(p, 'More actions for Mina Test-Lin')
  await click(p, 'Archive student')
  await shot(p, '13_Archive_Student')
  await click(p, 'Archive student')
  await expect(p.locator('h1')).not.toHaveText('Mina Test-Lin')
  await click(p, 'Archived students')
  await shot(p, '14_Restore_Student')
  await click(p, 'Restore')
  await click(p, 'More lesson actions')
  await click(p, 'Archive lesson')
  await shot(p, '17_Archive_Lesson')
  await click(p, 'Archive lesson')
  await expect(p.getByText('No lessons yet.')).toBeVisible()
  await shot(p, '20_Empty_Lessons')
  await click(p, 'Archived lessons')
  await click(p, 'Restore')
  await expect(p.locator('.student-item.active')).toHaveAttribute('data-student-id', sid!)
  await expect(p.locator('.lesson-card.active')).toHaveAttribute('data-lesson-id', lid!)
  await expect(p.locator('.comparison')).toContainText('After lesson · B')
  const after = await stored(p)
  expect(after.records).toEqual(before.records)
  expect(Object.keys(after.records).filter((k) => k.startsWith(prefix))).toHaveLength(2)
  expect(after.records[prefix + 'inClass']).toMatchObject({
    actualNumber: 8,
    nextStep: 'I will practise.\n明天练习。',
    sentenceExample: '猫が好きです。',
    teacherNotes: 'In lesson · A',
  })
  expect(after.records[prefix + 'afterClass']).toMatchObject({
    growth: 'I can name animals.',
    newNextStep: 'Ask a question.',
    teacherNotes: 'After lesson · B',
  })
  evidence('integration_results', {
    sid,
    lid,
    changes,
    verifiedRecords: [after.records[prefix + 'inClass'], after.records[prefix + 'afterClass']],
    allRecordsUnchanged: true,
    result: 'PASS',
  })
})
test('read-only compare handles missing sides, context, safe display and return actions', async ({
  page: p,
}) => {
  await shot(p, '01_M2_Desktop_Overview')
  await p.locator('#nextStep').scrollIntoViewIfNeeded()
  await shot(p, '02_InClass_Reflection')
  await click(p, 'After Class')
  await p.locator('#newNextStep').scrollIntoViewIfNeeded()
  await shot(p, '03_AfterClass_Reflection')
  const start = await stored(p)
  await click(p, 'Compare')
  await p.locator('main').evaluate((e) => (e.scrollTop = 0))
  await expect(p.locator('tbody td:last-child')).toHaveText(['↑ 1 level', '↑ 1 level', 'No change'])
  await expect(p.locator('.comparison .stack-level')).toHaveCount(30)
  await expect(p.locator('.comparison .stack-level:enabled')).toHaveCount(0)
  await expect(p.locator('.comparison .stack-caption')).toHaveCount(0)
  await shot(p, '04_Compare_Desktop')
  await p.setViewportSize({ width: 1440, height: 1900 })
  await p.locator('main').evaluate((e) => (e.scrollTop = 0))
  await shot(p, '05_Compare_Full_Page')
  await p.setViewportSize({ width: 1440, height: 900 })
  await pupil(p, 2)
  await pick(p, 6)
  await expect(p.locator('.comparison')).toBeVisible()
  await expect(p.locator('tbody td:last-child')).toHaveText(['—', '—', '—'])
  await shot(p, '07_Compare_No_Data')
  expect(await stored(p)).toEqual(start)
  await click(p, 'Edit In Class')
  await level(p, 'number', 1)
  await p.locator('#teacherNotes').fill('<img src=x onerror=alert(1)>\n日本語')
  await click(p, 'After Class')
  await level(p, 'number', 5)
  await level(p, 'complexity', 2)
  await click(p, 'Compare')
  await expect(p.locator('tbody td:last-child')).toHaveText(['—', '↑ 4 levels', '—'])
  await expect(p.locator('.comparison img')).toHaveCount(0)
  await expect(p.locator('.comparison')).toContainText('<img src=x')
  await shot(p, '06_Compare_Partial')
  const data = await stored(p)
  expect(Object.keys(data.records).filter((k) => k.endsWith(':compare'))).toHaveLength(0)
  evidence('comparison_results', {
    partial: await p.locator('tbody').innerText(),
    noThirdPhase: true,
    readOnly: true,
    result: 'PASS',
  })
  await click(p, 'Edit After Class')
  await expect(p.locator('[data-phase=afterClass]')).toBeVisible()
})
test('count requires explicit commit, reconciles both directions and clears safely', async ({
  page: p,
}) => {
  await pick(p, 6)
  const input = p.locator('#actual')
  for (const invalid of ['0', '-5', '2.3', 'abc', '9007199254740992']) {
    await input.fill(invalid)
    await input.press('Enter')
    await expect(p.locator('.invalid')).toBeVisible()
  }
  await input.fill('8')
  await expect(p.locator('[aria-checked=true]')).toHaveCount(0)
  await input.press('Enter')
  await expect(p.getByTestId('stack-number').locator('[aria-checked=true]')).toHaveAttribute(
    'data-level',
    '2',
  )
  await shot(p, '09_Actual_Number')
  await input.fill('100')
  await input.press('Enter')
  await shot(p, '10_Actual_Number_Conflict')
  await click(p, 'Cancel')
  await expect(input).toHaveValue('8')
  await level(p, 'number', 3)
  await click(p, 'Cancel')
  await expect(input).toHaveValue('8')
  await level(p, 'number', 3)
  await click(p, 'Change level and clear actual number')
  await expect(input).toHaveValue('')
  await input.fill('8')
  await input.press('Enter')
  await click(p, 'Update Number level to 4-10')
  await input.fill('')
  await input.press('Enter')
  const record = 'student-1:5a-lesson-6:inClass'
  expect((await stored(p)).records[record]).toMatchObject({ number: 2, actualNumber: null })
  await input.fill('8')
  await input.press('Enter')
  await click(p, 'Clear Number')
  await click(p, 'Clear both')
  expect((await stored(p)).records[record]).toMatchObject({ number: null, actualNumber: null })
})
test('namesakes, empty class, archived numbering, term switching and shared history', async ({
  page: p,
}) => {
  await createStudent(p, 'Emily', 'Chen')
  await click(p, 'Keep both')
  await expect(p.locator('.student-item.active')).not.toHaveAttribute(
    'data-student-id',
    'student-1',
  )
  await expect(p.locator('[aria-checked=true]')).toHaveCount(0)
  await createLesson(p, 'Autumn', 3)
  await shot(p, '18_Term_Selection')
  await pupil(p, 2)
  await expect(p.locator('#assessment-heading')).toHaveText('Autumn')
  await click(p, 'More lesson actions')
  await click(p, 'Archive lesson')
  await click(p, 'Archive lesson')
  await btn(p, 'Add lesson').first().click()
  await field(p, 'Lesson number').fill('1')
  await field(p, 'Topic').fill('Duplicate')
  await dialog(p).getByRole('button', { name: 'Add lesson' }).click()
  await expect(dialog(p)).toContainText('already used')
  await click(p, 'Cancel')
  await p.getByLabel('Term', { exact: true }).selectOption('1')
  await expect(p.locator('.lesson-card')).toHaveCount(6)
  await p.getByLabel('Class', { exact: true }).selectOption('5b')
  await p.evaluate((k) => {
    const data = JSON.parse(localStorage.getItem(k)!)
    for (const s of data.students)
      if (s.classroomId === '5b' && s.id !== 'student-31') s.archivedAt = new Date().toISOString()
    localStorage.setItem(k, JSON.stringify(data))
  }, key)
  await p.reload()
  await click(p, 'More actions for Amelia White')
  await click(p, 'Archive student')
  await click(p, 'Archive student')
  await expect(p.getByText('No students yet.')).toBeVisible()
  await shot(p, '19_Empty_Class')
  await createStudent(p, '小明', '王')
  await p.reload()
  await expect(p.locator('h1')).toHaveText('小明 王')
  await p.getByLabel('Class', { exact: true }).selectOption('5a')
  await expect(p.locator('.student-list')).not.toContainText('小明 王')
})

test('immediate dirty state, IME, debounced save, navigation, reload, long text and destructive races', async ({
  page: p,
}) => {
  await pick(p, 6)
  const note = p.locator('#teacherNotes')
  const target = 'student-1:5a-lesson-6:inClass'
  await note.evaluate((el) => {
    const input = el as HTMLTextAreaElement
    input.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }))
    input.value = 'にほ'
    input.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true }))
  })
  await expect(p.locator('.save-status')).toHaveText('Saving...')
  await p.waitForTimeout(500)
  expect((await stored(p)).records[target]).toBeUndefined()
  await note.evaluate((el) => {
    ;(el as HTMLTextAreaElement).value = '日本語 · 中文\nEnglish'
    el.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }))
  })
  await expect(p.locator('.save-status')).toHaveText('Saved on this device')
  expect((await stored(p)).records[target].teacherNotes).toBe('日本語 · 中文\nEnglish')
  await expect(p.locator('.phase-bar')).toContainText('Not recorded')
  await note.fill('first')
  await note.fill('second')
  await pupil(p, 2)
  await note.fill('Jack only')
  await pick(p, 5)
  await note.fill('lesson five')
  await click(p, 'Compare')
  await expect(p.locator('.comparison')).toContainText('lesson five')
  await click(p, 'Edit In Class')
  await note.fill('immediate reload')
  await p.reload()
  await expect(note).toHaveValue('immediate reload')
  const records = (await stored(p)).records
  expect(records[target].teacherNotes).toBe('second')
  expect(records['student-2:5a-lesson-6:inClass'].teacherNotes).toBe('Jack only')
  await note.fill('x'.repeat(4001))
  await expect(p.locator('.writing .invalid')).toBeVisible()
  await expect(p.locator('.save-status')).toHaveText('Not saved')
  await expect(note).toHaveValue('x'.repeat(4001))
  await note.fill('preserve me')
  await level(p, 'number', 3)
  await click(p, 'Clear stack selections')
  await dialog(p).getByRole('button', { name: 'Clear stack selections' }).click()
  await expect(note).toHaveValue('preserve me')
  await note.fill('clear me')
  await click(p, 'Clear entire assessment')
  await dialog(p).getByRole('button', { name: 'Clear entire assessment' }).click()
  await p.waitForTimeout(500)
  await expect(note).toHaveValue('')
  await note.fill('reset me')
  await click(p, 'Reset demo data')
  await click(p, 'Reset demo')
  await p.waitForTimeout(500)
  expect(JSON.stringify(await stored(p))).not.toContain('reset me')
})
test('text-only write failure, retry and conflict with a second editor', async ({
  page: p,
  context,
}) => {
  await p.evaluate((k) => {
    const set = Storage.prototype.setItem
    Object.defineProperty(window, 'toggleWrites', {
      value: (enabled: boolean) => {
        Storage.prototype.setItem = enabled
          ? set
          : function (this: Storage, name: string, data: string) {
              if (name === k) throw new Error('Full')
              set.call(this, name, data)
            }
      },
    })
    Reflect.get(window, 'toggleWrites')(false)
  }, key)
  await p.locator('#teacherNotes').fill('Retry exact note')
  await expect(p.locator('.save-status')).toHaveText('Not saved')
  await p.locator('main').evaluate((e) => (e.scrollTop = 0))
  await shot(p, '25_Save_Error')
  await p.evaluate(() => Reflect.get(window, 'toggleWrites')(true))
  await click(p, 'Retry save')
  expect((await stored(p)).records[emily].teacherNotes).toBe('Retry exact note')
  await p.evaluate(() => Reflect.get(window, 'toggleWrites')(false))
  await p.locator('#teacherNotes').fill('Local text only')
  await expect(p.locator('.save-status')).toHaveText('Not saved')
  await p.evaluate(() =>
    window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })),
  )
  const q = await context.newPage()
  await q.goto('/')
  await expect(q.locator('#teacherNotes')).toBeEnabled()
  await q.locator('#teacherNotes').fill('Other editor')
  await q.locator('#teacherNotes').blur()
  await expect(p.getByRole('alert')).toContainText('Saving is blocked')
  await q.close()
  await p.evaluate(() => {
    Reflect.get(window, 'toggleWrites')(true)
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))
  })
  await click(p, 'Retry save')
  await expect(p.locator('#teacherNotes')).toHaveValue('Local text only')
  expect((await stored(p)).records[emily].teacherNotes).toBe('Other editor')
  await expect(p.locator('#teacherNotes')).toBeDisabled()
  await shot(p, '26_Text_Conflict')
  evidence('text_recovery_results', {
    retry: 'PASS',
    conflict: 'blocked',
    pending: await p.locator('#teacherNotes').inputValue(),
    stored: (await stored(p)).records[emily].teacherNotes,
  })
})
test('V2 upgrade occurs under the editing lock and invalid navigation recovers', async ({
  page: p,
  context,
}) => {
  const raw = JSON.stringify({
    version: 2,
    records: { [emily]: { independence: 2, number: null, complexity: 4 } },
  })
  await p.evaluate(
    ({ key, raw }) => {
      localStorage.removeItem(key)
      localStorage.setItem('stacker.demo.v1', raw)
      sessionStorage.setItem('stacker.navigation.v1', 'bad')
    },
    { key, raw },
  )
  const q = await context.newPage()
  await q.goto('/')
  await expect(q.locator('.save-status')).toHaveText('Read-only tab')
  expect(await stored(q)).toBeNull()
  await p.reload()
  await expect(p.locator('#teacherNotes')).toBeEnabled()
  expect((await stored(p)).records[emily]).toMatchObject({
    number: null,
    nextStep: '',
    teacherNotes: '',
    complexity: 4,
  })
  expect(await p.evaluate(() => localStorage.getItem('stacker.backup.pre-v4'))).toBe(raw)
  await expect(q.locator('#teacherNotes')).toHaveValue('')
  await q.close()
  await click(p, 'Reset demo data')
  await click(p, 'Reset demo')
  expect(
    await p.evaluate(() => [
      localStorage.getItem('stacker.backup.pre-v4'),
      localStorage.getItem('stacker.demo.v1'),
    ]),
  ).toEqual([null, null])
})
test('over twenty active lessons remain navigable, including the newly created one', async ({
  page: p,
}) => {
  await p.evaluate((k) => {
    const data = JSON.parse(localStorage.getItem(k)!)
    for (let n = 7; n <= 21; n++)
      data.lessons.push({ ...data.lessons[0], id: 'extra-' + n, number: n, topic: 'Extra ' + n })
    localStorage.setItem(k, JSON.stringify(data))
  }, key)
  await p.reload()
  await createLesson(p, 'Twenty-two')
  await expect(p.locator('.lesson-card')).toHaveCount(22)
  await expect(p.locator('.lesson-card.active')).toBeInViewport({ ratio: 0.95 })
  await expect(p.locator('#assessment-heading')).toHaveText('Twenty-two')
})
for (const [width, height] of [
  [1920, 1080],
  [1440, 900],
  [1366, 768],
  [1280, 800],
  [1180, 820],
  [1024, 768],
  [390, 844],
] as const) {
  test('Compare and management viewport ' + width, async ({ page: p }) => {
    await p.setViewportSize({ width, height })
    await p.reload()
    await expect(p.getByRole('radio').first()).toBeEnabled()
    if (width === 1024 || width === 390)
      await shot(p, width === 1024 ? '21_iPad_Assessment' : '23_Mobile_Assessment')
    await click(p, 'Compare')
    await expect(p.locator('.comparison')).toBeVisible()
    if (width === 1024 || width === 390)
      await shot(p, width === 1024 ? '22_iPad_Compare' : '24_Mobile_Compare')
    const metrics = await p.evaluate(() => {
      const all = Array.from(document.querySelectorAll<HTMLElement>('.comparison .stack-level'))
      const clipped = all.some(
        (el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1,
      )
      const overlap = all.some((el) => {
        const label = el.querySelector('.tier-label')!.getBoundingClientRect(),
          icon = el.querySelector('.tier-check')?.getBoundingClientRect()
        return (
          !!icon && label.right > icon.left && label.top < icon.bottom && label.bottom > icon.top
        )
      })
      const main = document.querySelector('main')!
      return {
        width: innerWidth,
        height: innerHeight,
        tiers: all.length,
        clipped,
        overlap,
        overflow:
          main.scrollWidth > main.clientWidth + 1 ||
          document.documentElement.scrollWidth > innerWidth,
      }
    })
    expect(metrics).toMatchObject({ tiers: 30, clipped: false, overlap: false, overflow: false })
    await click(p, 'Add lesson')
    const box = await dialog(p).boundingBox()
    expect(box && box.width <= width && box.height <= height).toBeTruthy()
    await p.keyboard.press('Escape')
    await expect(dialog(p)).toHaveCount(0)
    evidence('compare_viewport_' + width, { ...metrics, modal: box })
  })
}
