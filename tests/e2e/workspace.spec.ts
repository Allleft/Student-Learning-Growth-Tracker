import { test, expect, type Page } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'

const browserErrors = new WeakMap<Page, string[]>()

const stack = (page: Page, dimension: string) => page.getByTestId(`stack-${dimension}`)
const choose = async (page: Page, dimension: string, level: number) =>
  stack(page, dimension).locator(`[data-level="${level}"]`).click()
const selected = (page: Page, dimension: string) =>
  stack(page, dimension).locator('[aria-checked="true"]')
const lesson = (page: Page, topic: string) =>
  page
    .getByRole('navigation', { name: 'Lessons', exact: true })
    .getByRole('button', { name: new RegExp(topic) })
const student = (page: Page, name: string) =>
  page
    .getByRole('complementary', { name: 'Student list' })
    .locator('.student-item')
    .filter({ hasText: name })

test.beforeEach(async ({ page }) => {
  const errors: string[] = []
  browserErrors.set(page, errors)
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Emily Chen' })).toBeVisible()
})

test.afterEach(async ({ page }) => {
  expect(browserErrors.get(page), 'browser console and uncaught errors').toEqual([])
})

test('paper reference, default selections, colors and narrowing widths', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await expect(selected(page, 'independence')).toHaveText('memorise')
  await expect(selected(page, 'number')).toHaveText('11-20')
  await expect(selected(page, 'complexity')).toHaveText('sentence')
  const groups = page.getByRole('radiogroup')
  await expect(groups).toHaveCount(3)
  const expectedColors = [
    'rgb(201, 218, 248)',
    'rgb(255, 242, 204)',
    'rgb(217, 234, 211)',
    'rgb(244, 204, 204)',
    'rgb(252, 229, 205)',
  ]
  for (const dimension of ['independence', 'number', 'complexity']) {
    const radios = stack(page, dimension).getByRole('radio')
    for (let i = 0; i < 5; i++) {
      await expect(radios.nth(i)).toHaveCSS(
        '--tier-color',
        ['#C9DAF8', '#FFF2CC', '#D9EAD3', '#F4CCCC', '#FCE5CD'][i]!,
      )
      if ((await radios.nth(i).getAttribute('aria-checked')) === 'true')
        await expect(radios.nth(i)).toHaveCSS('background-color', expectedColors[i]!)
      else await expect(radios.nth(i)).not.toHaveCSS('background-color', expectedColors[i]!)
    }
    const widths = await radios.evaluateAll((elements) =>
      elements.map((element) => element.getBoundingClientRect().width),
    )
    expect(widths).toEqual([...widths].sort((a, b) => a - b))
  }
  expect(errors).toEqual([])
  await page.screenshot({ path: '.local/screenshots/desktop-overview.png', fullPage: true })
})

test('student, lesson and phase isolation with refresh restoration', async ({ page }) => {
  await choose(page, 'independence', 5)
  await choose(page, 'number', 5)
  await choose(page, 'complexity', 4)
  await student(page, 'Jack Wilson').click()
  await student(page, 'Emily Chen').click()
  await expect(selected(page, 'independence')).toHaveAttribute('data-level', '5')
  await page.getByRole('button', { name: 'After Class', exact: true }).click()
  await expect(selected(page, 'independence')).toHaveAttribute('data-level', '3')
  await expect(selected(page, 'number')).toHaveAttribute('data-level', '4')
  await page.screenshot({ path: '.local/screenshots/after-class.png', fullPage: true })
  await page.getByRole('button', { name: 'In Class', exact: true }).click()
  await lesson(page, 'Greetings').click()
  await expect(selected(page, 'number')).toHaveAttribute('data-level', '3')
  await lesson(page, 'My Family').click()
  await expect(selected(page, 'number')).toHaveAttribute('data-level', '3')
  await lesson(page, 'Animals').click()
  await page.reload()
  await expect(selected(page, 'independence')).toHaveAttribute('data-level', '5')
  await expect(selected(page, 'complexity')).toHaveAttribute('data-level', '4')
})

test('class switching and case-insensitive search with empty state', async ({ page }) => {
  await page.getByRole('searchbox', { name: 'Search students' }).fill('jAcK')
  await student(page, 'Jack Wilson').click()
  await expect(page.getByRole('heading', { name: 'Jack Wilson' })).toBeVisible()
  await page.getByRole('searchbox').fill('missing student')
  await expect(page.getByText('No students found')).toBeVisible()
  await page.getByLabel('Class', { exact: true }).selectOption('5b')
  await expect(page.getByRole('searchbox')).toHaveValue('')
  await expect(page.getByRole('heading', { name: 'Amelia White' })).toBeVisible()
  await choose(page, 'number', 5)
  await page.getByLabel('Class', { exact: true }).selectOption('5a')
  await lesson(page, 'Animals').click()
  await expect(selected(page, 'number')).toHaveAttribute('data-level', '3')
})

test('partial and empty assessments remain null after reload; explicit clear confirmation', async ({
  page,
}) => {
  await lesson(page, 'Daily Routine').click()
  await page.screenshot({ path: '.local/screenshots/empty-assessment.png', fullPage: true })
  await choose(page, 'independence', 1)
  await expect(page.locator('.phase-bar')).toContainText('In progress')
  await page.screenshot({ path: '.local/screenshots/partial-assessment.png', fullPage: true })
  await page.reload()
  await expect(selected(page, 'independence')).toHaveAttribute('data-level', '1')
  await expect(selected(page, 'number')).toHaveCount(0)
  await page.getByRole('button', { name: 'Clear stack selections', exact: true }).click()
  await page.getByRole('button', { name: 'Cancel', exact: true }).click()
  await expect(selected(page, 'independence')).toHaveCount(1)
  await page.getByRole('button', { name: 'Clear stack selections', exact: true }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Clear stack selections', exact: true })
    .click()
  await expect(page.locator('.phase-bar')).toContainText('Not recorded')
})

test('keyboard radio behavior and repeated click keep exactly one selected', async ({ page }) => {
  const current = selected(page, 'independence')
  await current.focus()
  await page.keyboard.press('ArrowUp')
  await expect(selected(page, 'independence')).toHaveAttribute('data-level', '3')
  await page.keyboard.press('Home')
  await expect(selected(page, 'independence')).toHaveAttribute('data-level', '5')
  await selected(page, 'independence').click()
  await expect(selected(page, 'independence')).toHaveCount(1)
  await page.getByRole('button', { name: 'Clear Independence', exact: true }).click()
  await expect(selected(page, 'independence')).toHaveCount(0)
  await expect(selected(page, 'number')).toHaveAttribute('data-level', '3')
})

test('write failure keeps edits and retry persists them', async ({ page }) => {
  await page.evaluate(() => {
    const original = Storage.prototype.setItem
    Object.defineProperty(window, 'restoreStorage', {
      value: () => {
        Storage.prototype.setItem = original
      },
    })
    Storage.prototype.setItem = () => {
      throw new DOMException('Full', 'QuotaExceededError')
    }
  })
  await choose(page, 'number', 5)
  await expect(page.getByRole('alert')).toContainText('could not be saved')
  await expect(selected(page, 'number')).toHaveAttribute('data-level', '5')
  await page.evaluate(() => {
    ;(window as unknown as { restoreStorage: () => void }).restoreStorage()
  })
  await page.getByRole('button', { name: 'Retry save' }).click()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await page.reload()
  await expect(selected(page, 'number')).toHaveAttribute('data-level', '5')
})

test('corrupt storage is protected until reset, with a cancel escape', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('stacker.data.v3', '{"version":99}'))
  await page.reload()
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(stack(page, 'number').getByRole('radio').first()).toBeDisabled()
  await page.getByRole('button', { name: 'Reset demo data' }).click()
  await page.keyboard.press('Escape')
  expect(await page.evaluate(() => localStorage.getItem('stacker.data.v3'))).toBe('{"version":99}')
  await page.getByRole('button', { name: 'Reset demo data' }).click()
  await page.getByRole('button', { name: 'Reset demo', exact: true }).click()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(selected(page, 'number')).toHaveAttribute('data-level', '3')
})

test('30 students × two phases preserve all 60 identifiable records', async ({ page }) => {
  test.setTimeout(180_000)
  await lesson(page, 'Daily Routine').click()
  const entries = page.locator('.student-item')
  const expected: Record<string, { independence: number; number: number; complexity: number }> = {}
  for (let index = 0; index < 30; index++) {
    await entries.nth(index).click()
    for (const [offset, phase] of ['inClass', 'afterClass'].entries()) {
      await page
        .getByRole('button', {
          name: phase === 'inClass' ? 'In Class' : 'After Class',
          exact: true,
        })
        .click()
      const values = {
        independence: Math.floor((index * 2 + offset) / 25) + 1,
        number: (Math.floor((index * 2 + offset) / 5) % 5) + 1,
        complexity: ((index * 2 + offset) % 5) + 1,
      }
      for (const [dimension, value] of Object.entries(values)) await choose(page, dimension, value)
      await page.locator('#teacherNotes').fill('Record ' + index + ' ' + phase + ' · こんにちは')
      expected[`student-${index + 1}:5a-lesson-6:${phase}`] = values
    }
  }
  await page.locator('#teacherNotes').blur()
  await page.reload()
  const records = await page.evaluate(
    () => JSON.parse(localStorage.getItem('stacker.data.v3')!).records as Record<string, unknown>,
  )
  expect(Object.keys(records).filter((key) => key.includes(':5a-lesson-6:'))).toHaveLength(60)
  for (const [key, value] of Object.entries(expected))
    expect(records[key], key).toMatchObject({
      ...value,
      teacherNotes:
        'Record ' +
        (Number(key.split(':')[0]?.slice(8)) - 1) +
        ' ' +
        key.split(':')[2] +
        ' · こんにちは',
    })
  mkdirSync('.local/r1/verification', { recursive: true })
  writeFileSync(
    '.local/r1/verification/assessment_60_records.json',
    JSON.stringify(
      {
        students: 30,
        assessments: 60,
        stackSelections: 180,
        uniqueKeys: 60,
        expected,
        actual: Object.fromEntries(Object.keys(expected).map((key) => [key, records[key]])),
        result: 'PASS',
      },
      null,
      2,
    ),
  )
  for (let index = 0; index < 30; index++) {
    await entries.nth(index).click()
    for (const phase of ['inClass', 'afterClass']) {
      await page
        .getByRole('button', {
          name: phase === 'inClass' ? 'In Class' : 'After Class',
          exact: true,
        })
        .click()
      await expect(page.locator('#teacherNotes')).toHaveValue(
        'Record ' + index + ' ' + phase + ' · こんにちは',
      )
      for (const [dimension, value] of Object.entries(
        expected[`student-${index + 1}:5a-lesson-6:${phase}`]!,
      ))
        await expect(selected(page, dimension)).toHaveAttribute('data-level', String(value))
    }
  }
})

for (const [width, height] of [
  [1920, 1080],
  [1440, 900],
  [1366, 768],
  [1280, 800],
  [1024, 768],
  [1180, 820],
  [390, 844],
] as const) {
  test(`layout ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Emily Chen' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    const rows = await page.locator('.stack-tiers').evaluateAll((groups) =>
      groups.map((group) =>
        [...group.children].map((child) => {
          const box = child.getBoundingClientRect()
          return {
            top: box.top,
            height: box.height,
            width: box.width,
            scroll: child.scrollWidth,
            client: child.clientWidth,
          }
        }),
      ),
    )
    for (const group of rows)
      for (const row of group) {
        expect(row.height).toBeGreaterThanOrEqual(44)
        expect(row.scroll).toBeLessThanOrEqual(row.client)
      }
    if (width >= 700)
      for (let index = 0; index < 5; index++) {
        expect(rows[0]![index]!.top).toBe(rows[1]![index]!.top)
        expect(rows[1]![index]!.top).toBe(rows[2]![index]!.top)
      }
    if (width >= 701) {
      for (const heading of await page.locator('.stack-title').all()) {
        expect(
          (await heading.boundingBox())!.y + (await heading.boundingBox())!.height,
        ).toBeLessThanOrEqual(height)
      }
    }
    const metrics = await page.evaluate(() => {
      const tiers = [...document.querySelectorAll<HTMLElement>('.stack-level')]
      const headings = [...document.querySelectorAll<HTMLElement>('.stack-title')].map(
        (element) => element.getBoundingClientRect().bottom,
      )
      const boxes = tiers.map((element) => element.getBoundingClientRect())
      const clipped = tiers.some((element) => {
        const r = element.getBoundingClientRect()
        const label = element.querySelector('.tier-label')!.getBoundingClientRect()
        return (
          label.left < r.left ||
          label.right > r.right ||
          label.top < r.top ||
          label.bottom > r.bottom
        )
      })
      const iconOverlap = tiers.some((element) => {
        const icon = element.querySelector('.tier-check')?.getBoundingClientRect()
        if (!icon) return false
        const label = element.querySelector('.tier-label')!.getBoundingClientRect()
        return (
          label.right > icon.left &&
          label.left < icon.right &&
          label.bottom > icon.top &&
          label.top < icon.bottom
        )
      })
      return {
        width: innerWidth,
        height: innerHeight,
        horizontalOverflow: document.documentElement.scrollWidth > innerWidth,
        minimumTierHeight: Math.min(...boxes.map((r) => r.height)),
        stackTopY: [boxes[0]!.top, boxes[5]!.top, boxes[10]!.top],
        bottomTierY: [boxes[4]!.bottom, boxes[9]!.bottom, boxes[14]!.bottom],
        headingBottomY: headings,
        allFiveLevelsVisible: boxes.every((r) => r.top >= 0 && r.bottom <= innerHeight),
        allHeadingsVisible: headings.every((bottom) => bottom <= innerHeight),
        textClipping: clipped,
        iconOverlap,
        necessaryScrolling: headings.some((bottom) => bottom > innerHeight),
      }
    })
    expect(metrics.textClipping).toBe(false)
    expect(metrics.iconOverlap).toBe(false)
    mkdirSync('.local/r1/verification', { recursive: true })
    writeFileSync(
      `.local/r1/verification/viewport-${width}.json`,
      JSON.stringify(
        { ...metrics, aligned: width < 701 ? 'vertical mobile layout' : true, result: 'PASS' },
        null,
        2,
      ),
    )
    const screenshotNames: Record<number, string> = {
      1920: '01_Desktop_1920x1080',
      1440: '02_Desktop_1440x900',
      1366: '03_Desktop_1366x768',
      1280: '04_Desktop_1280x800',
      1180: '05_iPad_1180x820',
      1024: '06_iPad_1024x768',
      390: '07_Mobile_390x844',
    }
    await page.screenshot({
      path: `.local/r1/screenshots/after/${screenshotNames[width]}.png`,
      fullPage: true,
    })
    await page.screenshot({
      path: `.local/screenshots/layout-${width}x${height}.png`,
      fullPage: true,
    })
    if (width === 390) {
      await page.getByRole('button', { name: 'Toggle student list' }).click()
      await student(page, 'Jack Wilson').click()
      await expect(page.getByRole('heading', { name: 'Jack Wilson' })).toBeVisible()
      await choose(page, 'complexity', 5)
      await expect(selected(page, 'complexity')).toHaveAttribute('data-level', '5')
      await page.screenshot({ path: '.local/screenshots/mobile-assessment.png', fullPage: true })
    }
  })
}
