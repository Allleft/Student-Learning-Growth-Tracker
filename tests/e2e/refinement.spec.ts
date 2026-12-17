import { test, expect, type Page } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'

const output = '.local/r1'
const stack = (page: Page, dimension: string) => page.getByTestId(`stack-${dimension}`)
const choose = (page: Page, dimension: string, level: number) =>
  stack(page, dimension).locator(`[data-level="${level}"]`).click()
const chosen = (page: Page, dimension: string) =>
  stack(page, dimension).locator('[aria-checked="true"]')
const lesson = (page: Page, number: number) =>
  page.locator(`.lesson-card[data-lesson-id="5a-lesson-${number}"]`)
const student = (page: Page, id: number) => page.locator(`[data-student-id="student-${id}"]`)
const phase = (page: Page, after = false) =>
  page.getByRole('button', { name: after ? 'After Class' : 'In Class', exact: true }).click()
async function shot(page: Page, name: string) {
  await page.screenshot({ path: `${output}/screenshots/after/${name}.png`, fullPage: true })
}
function evidence(name: string, value: unknown) {
  mkdirSync(`${output}/verification`, { recursive: true })
  writeFileSync(`${output}/verification/${name}.json`, JSON.stringify(value, null, 2))
}
async function ready(page: Page) {
  await expect(page.getByRole('heading', { name: 'Emily Chen' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Reset demo data' })).toBeEnabled()
}
const errorsByPage = new WeakMap<Page, string[]>()
test.beforeEach(async ({ page, context }) => {
  const listen = (target: Page) => {
    const errors: string[] = []
    errorsByPage.set(target, errors)
    target.on('pageerror', (error) => errors.push(error.message))
    target.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
  }
  context.on('page', listen)
  listen(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await ready(page)
})
test.afterEach(async ({ context }) => {
  for (const page of context.pages()) expect(errorsByPage.get(page) ?? []).toEqual([])
})

test('active lesson stays unique during immediate switching, old hover and keyboard selection', async ({
  page,
}) => {
  const results = []
  for (const number of [3, 6, 1, 4, 3]) {
    await lesson(page, number).focus()
    await page.keyboard.press('Enter')
    await expect(page.locator('.lesson-card[aria-current="true"]')).toHaveCount(1)
    await expect(lesson(page, number)).toHaveAttribute('aria-current', 'true')
    await expect(page.locator('.assessment-panel')).toHaveAttribute(
      'data-lesson-id',
      `5a-lesson-${number}`,
    )
    await expect(page.locator('.assessment-panel')).toHaveAttribute('data-phase', 'inClass')
    const current = await page.evaluate((id) => {
      const record = JSON.parse(localStorage.getItem('stacker.data.v3') ?? '{"records":{}}')
        .records[`student-1:${id}:inClass`]
      return (
        record ??
        (id === '5a-lesson-1' || id === '5a-lesson-2' || id === '5a-lesson-3'
          ? { independence: 2, number: 3, complexity: 2 }
          : { independence: null, number: null, complexity: null })
      )
    }, `5a-lesson-${number}`)
    for (const dimension of ['independence', 'number', 'complexity']) {
      if (current[dimension] === null) await expect(chosen(page, dimension)).toHaveCount(0)
      else
        await expect(chosen(page, dimension)).toHaveAttribute(
          'data-level',
          String(current[dimension]),
        )
    }
    const topic = await lesson(page, number).locator('strong').textContent()
    await expect(page.locator('#assessment-heading')).toHaveText(topic!)
    await expect(page.locator('.lesson-date')).toHaveText(
      (await lesson(page, number).locator('time').textContent())!,
    )
    await expect(page.locator('.phase-bar')).toContainText(
      current.number === null ? 'Not recorded' : 'Completed',
    )
    await choose(page, 'number', (number % 5) + 1)
    expect(
      await page.evaluate(
        (id) =>
          JSON.parse(localStorage.getItem('stacker.data.v3')!).records[`student-1:${id}:inClass`]
            .number,
        `5a-lesson-${number}`,
      ),
    ).toBe((number % 5) + 1)
    results.push({
      lesson: number,
      topic,
      target: `student-1:5a-lesson-${number}:inClass`,
      result: 'PASS',
    })
  }
  await lesson(page, 3).hover()
  const immediate = await page.evaluate(async () => {
    document.querySelector<HTMLButtonElement>('[data-lesson-id="5a-lesson-6"].lesson-card')!.click()
    await Promise.resolve()
    await Promise.resolve()
    const old = document.querySelector('.lesson-card[data-lesson-id="5a-lesson-3"]')!
    return {
      activeCount: document.querySelectorAll('.lesson-card[aria-current="true"]').length,
      oldShadow: getComputedStyle(old).boxShadow,
      oldTransition: getComputedStyle(old).transitionDuration,
      newTopic: document.querySelector('#assessment-heading')!.textContent,
    }
  })
  expect(immediate).toEqual({
    activeCount: 1,
    oldShadow: 'none',
    oldTransition: '0s',
    newTopic: 'Daily Routine',
  })
  await shot(page, '14_Lesson_6_Active')
  await page.reload()
  await expect(lesson(page, 6)).toHaveAttribute('aria-current', 'true')
  evidence('active_lesson_results', { sequence: results, immediate, result: 'PASS' })
})

test('rapid switch/edit/reload writes only the captured current target', async ({ page }) => {
  for (const number of [6, 1, 4, 3, 6, 3]) {
    await lesson(page, number).click()
    await phase(page, true)
    await choose(page, 'complexity', (number % 5) + 1)
  }
  await page.reload()
  await expect(chosen(page, 'complexity')).toHaveAttribute('data-level', '4')
  const records = await page.evaluate(
    () => JSON.parse(localStorage.getItem('stacker.data.v3')!).records,
  )
  for (const number of [6, 1, 4, 3])
    expect(records[`student-1:5a-lesson-${number}:afterClass`].complexity).toBe((number % 5) + 1)
  expect(records['student-1:5a-lesson-3:inClass'].complexity).toBe(2)
})

test('visual states are independent, stable in size, and retain paper colors', async ({ page }) => {
  await shot(page, '08_InClass_Selected')
  await phase(page, true)
  await shot(page, '09_AfterClass_Selected')
  await lesson(page, 6).click()
  const emptyBorders = await page
    .locator('.stack-level')
    .evaluateAll((elements) => elements.map((element) => getComputedStyle(element).borderColor))
  expect(emptyBorders).not.toContain('rgb(50, 77, 67)')
  await shot(page, '10_Empty_Assessment')
  const before = await page.locator('.stack-level').evaluateAll((elements) =>
    elements.map((element) => {
      const r = element.getBoundingClientRect()
      return { x: r.x, y: r.y, width: r.width, height: r.height }
    }),
  )
  await choose(page, 'independence', 3)
  await page.mouse.move(0, 0)
  await expect(stack(page, 'independence')).toHaveAttribute('data-state', 'selected')
  await expect(stack(page, 'number')).toHaveAttribute('data-state', 'empty')
  await expect(stack(page, 'complexity')).toHaveAttribute('data-state', 'empty')
  await expect(chosen(page, 'independence')).toHaveCSS('background-color', 'rgb(217, 234, 211)')
  const after = await page.locator('.stack-level').evaluateAll((elements) =>
    elements.map((element) => {
      const r = element.getBoundingClientRect()
      return { x: r.x, y: r.y, width: r.width, height: r.height }
    }),
  )
  expect(after).toEqual(before)
  await expect(chosen(page, 'independence').locator('.tier-check svg')).toHaveAttribute(
    'width',
    '20',
  )
  await expect(stack(page, 'number').locator('.tier-check')).toHaveCount(0)
  await expect(stack(page, 'independence').locator('[data-level="5"]')).not.toHaveCSS(
    'background-color',
    await stack(page, 'number')
      .locator('[data-level="5"]')
      .evaluate((element) => getComputedStyle(element).backgroundColor),
  )
  await shot(page, '11_Partial_Assessment')
  await chosen(page, 'independence').focus()
  await page.keyboard.press('ArrowUp')
  await expect(chosen(page, 'independence')).toBeFocused()
  await expect(chosen(page, 'independence')).toHaveCSS('outline-style', 'solid')
  await shot(page, '17_Keyboard_Focus')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(chosen(page, 'independence')).toHaveCSS('transition-duration', '0s')
  evidence('visual_states', {
    independent: true,
    geometryUnchanged: true,
    checkIcon: 20,
    reducedMotion: true,
    result: 'PASS',
  })
})

test('twenty lessons and same-name fixture students remain usable without changing demo fixtures', async ({
  page,
}) => {
  await page.evaluate(() => localStorage.removeItem('stacker.data.v3'))
  await page.route('**/src/fixtures/demo.ts*', async (route) => {
    const response = await route.fetch()
    const body = await response.text()
    await route.fulfill({
      response,
      body:
        body +
        '\nstudents[0].name = "Alex Taylor"; students[1].name = "Alex Taylor"; for (let number = 7; number <= 20; number++) lessons.push({ id: `5a-lesson-${number}`, classroomId: "5a", number, topic: `Practice ${number}`, date: "2026-06-01", term: 1 });\n',
    })
  })
  await page.reload()
  await expect(page.locator('.lesson-card')).toHaveCount(20)
  await expect(student(page, 1)).toContainText('student-1')
  await expect(student(page, 2)).toContainText('student-2')
  await lesson(page, 20).click()
  await expect(page.locator('#assessment-heading')).toHaveText('Practice 20')
  const visible = await lesson(page, 20).evaluate((element) => {
    const r = element.getBoundingClientRect()
    const p = element.parentElement!.getBoundingClientRect()
    return r.left >= p.left && r.right <= p.right + 1
  })
  expect(visible).toBe(true)
  await choose(page, 'number', 5)
  await student(page, 2).click()
  await choose(page, 'number', 1)
  await student(page, 1).click()
  await expect(chosen(page, 'number')).toHaveAttribute('data-level', '5')
  await student(page, 2).click()
  await expect(chosen(page, 'number')).toHaveAttribute('data-level', '1')
  evidence('fixture_expansion', {
    lessons: 20,
    sameNameStudents: ['student-1', 'student-2'],
    result: 'PASS',
  })
})

test('pending writes survive navigation, retry and refresh', async ({ page }) => {
  await page.evaluate(() => {
    const original = Storage.prototype.setItem
    Object.defineProperty(window, 'restoreStorage', {
      value: () => {
        Storage.prototype.setItem = original
      },
    })
    Storage.prototype.setItem = function (key, value) {
      if (key === 'stacker.data.v3') throw new DOMException('Full', 'QuotaExceededError')
      original.call(this, key, value)
    }
  })
  await choose(page, 'number', 5)
  await shot(page, '15_Save_Error')
  await student(page, 2).click()
  await lesson(page, 2).click()
  await phase(page, true)
  await choose(page, 'independence', 4)
  await student(page, 1).click()
  await lesson(page, 3).click()
  await phase(page)
  await expect(chosen(page, 'number')).toHaveAttribute('data-level', '5')
  await expect(page.locator('.save-status')).toHaveText('Not saved')
  await page.evaluate(() => (window as unknown as { restoreStorage: () => void }).restoreStorage())
  await page.getByRole('button', { name: 'Retry save', exact: true }).click()
  await page.reload()
  await expect(chosen(page, 'number')).toHaveAttribute('data-level', '5')
  await student(page, 2).click()
  await lesson(page, 2).click()
  await phase(page, true)
  await expect(chosen(page, 'independence')).toHaveAttribute('data-level', '4')
})

test('cross-tab A: different students/lessons survive an explicit editor handoff', async ({
  page,
  context,
}) => {
  const other = await context.newPage()
  await other.setViewportSize({ width: 1440, height: 900 })
  await other.goto('/')
  await expect(other.getByTestId('editing-protection')).toContainText('another tab')
  await student(other, 2).click()
  await lesson(other, 2).click()
  await expect(page.getByRole('heading', { name: 'Emily Chen' })).toBeVisible()
  await expect(other.getByRole('radio').first()).toBeDisabled()
  await choose(page, 'number', 5)
  await shot(page, '16a_MultiTab_Editor')
  await shot(other, '16_MultiTab_Protection')
  await page.close()
  await other.getByRole('button', { name: 'Enable editing' }).click()
  await expect(other.getByRole('radio').first()).toBeEnabled()
  await choose(other, 'complexity', 4)
  await other.reload()
  await expect(chosen(other, 'complexity')).toHaveAttribute('data-level', '4')
  const records = await other.evaluate(
    () => JSON.parse(localStorage.getItem('stacker.data.v3')!).records,
  )
  expect(records['student-1:5a-lesson-3:inClass'].number).toBe(5)
  expect(records['student-2:5a-lesson-2:inClass'].complexity).toBe(4)
  const reopened = await context.newPage()
  await reopened.goto('/')
  await lesson(reopened, 3).click()
  await expect(chosen(reopened, 'number')).toHaveAttribute('data-level', '5')
  evidence('multi_tab_A', {
    strategy: 'exclusive Web Lock with explicit handoff',
    emily: records['student-1:5a-lesson-3:inClass'],
    jack: records['student-2:5a-lesson-2:inClass'],
    result: 'PASS',
  })
})

test('cross-tab B: opposite phases and navigation remain separate', async ({ page, context }) => {
  const other = await context.newPage()
  await other.goto('/')
  await phase(other, true)
  await choose(page, 'independence', 5)
  await expect(page.getByRole('button', { name: 'In Class', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.close()
  await other.getByRole('button', { name: 'Enable editing' }).click()
  await choose(other, 'number', 1)
  await other.reload()
  const records = await other.evaluate(
    () => JSON.parse(localStorage.getItem('stacker.data.v3')!).records,
  )
  expect(records['student-1:5a-lesson-3:inClass'].independence).toBe(5)
  expect(records['student-1:5a-lesson-3:afterClass'].number).toBe(1)
  evidence('multi_tab_B', {
    independentNavigation: true,
    inClass: records['student-1:5a-lesson-3:inClass'],
    afterClass: records['student-1:5a-lesson-3:afterClass'],
    result: 'PASS',
  })
})

test('cross-tab C: stale and simultaneous same-record attempts cannot overwrite the editor', async ({
  page,
  context,
}) => {
  const other = await context.newPage()
  await other.goto('/')
  await expect(other.getByRole('radio').first()).toBeDisabled()
  await choose(page, 'number', 5)
  await other
    .locator('[data-testid="stack-number"] [data-level="1"]')
    .evaluate((element) => (element as HTMLButtonElement).click())
  await Promise.all([
    choose(page, 'complexity', 4),
    other.getByRole('button', { name: 'Enable editing' }).click(),
  ])
  await expect(other.getByTestId('editing-protection')).toContainText('Read-only')
  await expect(chosen(other, 'number')).toHaveAttribute('data-level', '5')
  const before = await other.evaluate(
    () =>
      JSON.parse(localStorage.getItem('stacker.data.v3')!).records['student-1:5a-lesson-3:inClass'],
  )
  expect(before).toMatchObject({ independence: 2, number: 5, complexity: 4 })
  await page.close()
  await other.getByRole('button', { name: 'Enable editing' }).click()
  await choose(other, 'independence', 4)
  await expect(chosen(other, 'number')).toHaveAttribute('data-level', '5')
  await expect(chosen(other, 'complexity')).toHaveAttribute('data-level', '4')
  evidence('multi_tab_C', {
    staleWritePrevented: true,
    concurrentWritePrevented: true,
    reloadedBeforeHandoff: true,
    before,
    result: 'PASS',
  })
})

test('editing lock recovers after writer refresh and renderer crash', async ({ page, context }) => {
  await choose(page, 'number', 5)
  await page.reload()
  await ready(page)
  await expect(chosen(page, 'number')).toHaveAttribute('data-level', '5')
  const other = await context.newPage()
  await other.goto('/')
  await expect(other.getByRole('radio').first()).toBeDisabled()
  const cdp = await context.newCDPSession(page)
  const crashed = page.waitForEvent('crash')
  void cdp.send('Page.crash').catch(() => undefined)
  await crashed
  await other.getByRole('button', { name: 'Enable editing' }).click()
  await expect(other.getByRole('radio').first()).toBeEnabled()
  await expect(chosen(other, 'number')).toHaveAttribute('data-level', '5')
  await page.close()
  evidence('multi_tab_recovery', {
    refresh: 'PASS',
    rendererCrash: 'PASS',
    savedDataPreserved: true,
  })
})

test('evidence: search, class switching, reset cancellation and last student visibility', async ({
  page,
}) => {
  await page.getByRole('searchbox').fill('emily')
  await shot(page, '12_Student_Search')
  await page.getByRole('searchbox').fill('')
  await student(page, 30).click()
  await expect(page.getByRole('heading', { name: 'Oliver Evans' })).toBeVisible()
  const visible = await student(page, 30).evaluate((element) => {
    const r = element.getBoundingClientRect()
    return r.bottom <= document.querySelector('.sidebar-footer')!.getBoundingClientRect().top
  })
  expect(visible).toBe(true)
  await page.getByLabel('Class', { exact: true }).selectOption('5b')
  await shot(page, '13_Class_Switch')
  await choose(page, 'number', 5)
  await page.getByRole('button', { name: 'Reset demo data' }).click()
  await shot(page, '18_Reset_Confirmation')
  await page.getByRole('button', { name: 'Cancel', exact: true }).click()
  await expect(chosen(page, 'number')).toHaveAttribute('data-level', '5')
})
