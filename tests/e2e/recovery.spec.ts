import { test, expect, type Page } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'

const output = '.local/r1-1'
const emily = 'student-1:5a-lesson-3:inClass'
const choose = (page: Page, dimension: string, level: number) =>
  page.getByTestId(`stack-${dimension}`).locator(`[data-level="${level}"]`).click()
const selected = (page: Page, dimension = 'number') =>
  page.getByTestId(`stack-${dimension}`).locator('[aria-checked="true"]')
function evidence(name: string, value: unknown) {
  mkdirSync(`${output}/verification`, { recursive: true })
  writeFileSync(`${output}/verification/${name}.json`, JSON.stringify(value, null, 2))
}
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
async function pending(page: Page) {
  await choose(page, 'number', 2)
  await failWrites(page, true)
  await choose(page, 'number', 5)
  await expect(page.locator('.save-status')).toHaveText('Not saved')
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
async function stored(page: Page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem('stacker.data.v4')!).records)
}
const errors = new WeakMap<Page, string[]>()
test.beforeEach(async ({ page, context }) => {
  const listen = (target: Page) => {
    const messages: string[] = []
    errors.set(target, messages)
    target.on('pageerror', (error) => messages.push(error.message))
    target.on('console', (message) => {
      if (message.type() === 'error') messages.push(message.text())
    })
  }
  context.on('page', listen)
  listen(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await expect(page.getByRole('radio').first()).toBeEnabled()
})
test.afterEach(async ({ context }) => {
  for (const page of context.pages()) expect(errors.get(page) ?? []).toEqual([])
})

test('pending lifecycle recovery keeps Not saved, survives Reset cancellation and retries', async ({
  page,
}) => {
  await pending(page)
  await hide(page)
  await show(page)
  await expect(selected(page)).toHaveAttribute('data-level', '5')
  await expect(page.getByRole('alert')).toContainText('could not be saved')
  await expect(page.locator('.save-status')).toHaveText('Not saved')
  await page.getByRole('button', { name: 'Reset demo data' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByRole('button', { name: 'Cancel', exact: true }).click()
  await expect(selected(page)).toHaveAttribute('data-level', '5')
  await expect(page.locator('.save-status')).toHaveText('Not saved')
  await page.screenshot({ path: `${output}/screenshots/pending-recovered.png`, fullPage: true })
  const beforeRetry = await stored(page)
  expect(beforeRetry[emily].number).toBe(2)
  await failWrites(page, false)
  await page.getByRole('button', { name: 'Retry save', exact: true }).click()
  await expect(page.locator('.save-status')).toHaveText('Saved on this device')
  await page.reload()
  await expect(selected(page)).toHaveAttribute('data-level', '5')
  evidence('pending_recovery', {
    lifecycle: 'synthetic events with real Web Locks, not BFCache',
    beforeRetry: beforeRetry[emily],
    afterReload: (await stored(page))[emily],
    resetCancel: 'PASS',
    result: 'PASS',
  })
})

test('two real tabs preserve pending Emily and newly saved Jack across storage events and handoff', async ({
  page,
  context,
}) => {
  await pending(page)
  await hide(page)
  const other = await context.newPage()
  await other.goto('/')
  await expect(other.getByRole('radio').first()).toBeEnabled()
  await other.locator('[data-student-id="student-2"]').click()
  await choose(other, 'complexity', 5)
  await expect(selected(page)).toHaveAttribute('data-level', '5')
  await expect(page.locator('.save-status')).toHaveText('Not saved')
  await other.close()
  await show(page)
  await failWrites(page, false)
  await page.getByRole('button', { name: 'Retry save', exact: true }).click()
  const records = await stored(page)
  expect(records[emily].number).toBe(5)
  expect(records['student-2:5a-lesson-3:inClass'].complexity).toBe(5)
  await page.reload()
  await expect(selected(page)).toHaveAttribute('data-level', '5')
  await page.locator('[data-student-id="student-2"]').click()
  await expect(selected(page, 'complexity')).toHaveAttribute('data-level', '5')
  evidence('different_records', {
    emily: records[emily],
    jack: records['student-2:5a-lesson-3:inClass'],
    storageEventPreservedPending: true,
    result: 'PASS',
  })
})

test('two real tabs block same-record conflict and retain both versions on repeated retry', async ({
  page,
  context,
}) => {
  await pending(page)
  await hide(page)
  const other = await context.newPage()
  await other.goto('/')
  await expect(other.getByRole('radio').first()).toBeEnabled()
  await choose(other, 'number', 4)
  await expect(page.getByRole('alert')).toContainText('Saving is blocked')
  await other.close()
  await show(page)
  await failWrites(page, false)
  for (let i = 0; i < 2; i++)
    await page.getByRole('button', { name: 'Retry save', exact: true }).click()
  await expect(selected(page)).toHaveAttribute('data-level', '5')
  await expect(page.getByRole('radio').first()).toBeDisabled()
  await expect(page.locator('.save-status')).toHaveText('Not saved')
  expect((await stored(page))[emily].number).toBe(4)
  await page.screenshot({ path: `${output}/screenshots/same-record-conflict.png`, fullPage: true })
  evidence('same_record_conflict', {
    pendingNumber: 5,
    storedNumber: 4,
    writeBlocked: true,
    repeatedRetryPreservedBoth: true,
    result: 'PASS',
  })
})
const r1 = '.local/m2-r1'
const click = (p: Page, name: string) => p.getByRole('button', { name, exact: true }).click()
async function archive(p: Page, student: boolean) {
  await click(p, student ? 'More actions for Emily Chen' : 'More lesson actions')
  const action = student ? 'Archive student' : 'Archive lesson'
  await click(p, action)
  await click(p, action)
}
for (const scenario of ['student', 'lesson', 'record', 'reset', 'actual', 'level', 'both']) {
  test('M2-R1 expires ' + scenario + ' confirmation on lock handoff', async ({ page, context }) => {
    if (scenario === 'student') {
      await page.locator('[data-student-id="student-2"]').click()
      await choose(page, 'number', 4)
      await page.locator('#teacherNotes').fill('Jack has a note')
      await page.locator('[data-student-id="student-1"]').click()
    }
    if (scenario === 'actual') {
      await page.locator('#actual').fill('8')
      await click(page, 'Apply count')
    } else if (scenario === 'level' || scenario === 'both') {
      await page.locator('#actual').fill('12')
      await click(page, 'Apply count')
      if (scenario === 'both') await click(page, 'Clear Number')
      else await choose(page, 'number', 5)
    } else
      await click(
        page,
        scenario === 'reset'
          ? 'Reset demo data'
          : scenario === 'lesson'
            ? 'Clear stack selections'
            : 'Clear entire assessment',
      )
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    const old = await dialog.locator('.primary-button').elementHandle()
    await hide(page)
    const b = await context.newPage()
    await b.goto('/')
    await expect(b.getByRole('radio').first()).toBeEnabled()
    if (scenario === 'student' || scenario === 'lesson') await archive(b, scenario === 'student')
    else if (scenario === 'reset') {
      await click(b, 'Add student')
      await b.getByLabel('First name').fill('Avery')
      await b.getByLabel('Last name').fill('Demo')
      await b.locator('dialog .primary-button').click()
      await click(b, 'Add lesson')
      await b.getByLabel('Topic').fill('New topic')
      await b.locator('dialog .primary-button').click()
    } else {
      await b.locator('#teacherNotes').fill('Newer text')
      await b.locator('#teacherNotes').blur()
    }
    const saved = await b.evaluate(() => localStorage.getItem('stacker.data.v4'))
    await b.close()
    await show(page)
    await expect(dialog).toHaveCount(0)
    await old.evaluate((el) => (el as HTMLButtonElement).click())
    await expect(page.getByRole('alert')).toContainText('expired')
    expect(await page.evaluate(() => localStorage.getItem('stacker.data.v4'))).toBe(saved)
    if (scenario === 'student') {
      await expect(page.locator('h1')).toHaveText('Jack Wilson')
      expect((await stored(page))['student-2:5a-lesson-3:inClass']).toMatchObject({
        number: 4,
        teacherNotes: 'Jack has a note',
      })
    }
    if (scenario === 'lesson')
      await expect(page.locator('.lesson-card.active')).not.toHaveAttribute(
        'data-lesson-id',
        '5a-lesson-3',
      )
    if (scenario === 'reset') {
      expect(saved).toContain('Avery Demo')
      expect(saved).toContain('New topic')
    }
    await page.locator('main').evaluate((el) => (el.scrollTop = 0))
    await page.screenshot({ path: r1 + '/screenshots/expired-' + scenario + '.png' })
  })
}
for (const scenario of [
  'rename',
  'student-archive',
  'lesson-edit',
  'lesson-archive',
  'student-reset',
  'lesson-reset',
  'archive-student',
  'archive-lesson',
]) {
  test('M2-R1 protects stale form ' + scenario, async ({ page, context }) => {
    const student = scenario === 'rename' || scenario.includes('student')
    const menu = student ? 'More actions for Emily Chen' : 'More lesson actions'
    const edit = student ? 'Edit student' : 'Edit lesson'
    const archiving = scenario.startsWith('archive-')
    const label = student ? 'First name' : 'Topic'
    await click(page, menu)
    await click(page, archiving ? (student ? 'Archive student' : 'Archive lesson') : edit)
    if (!archiving) await page.getByLabel(label, { exact: true }).fill('Unsaved draft')
    await hide(page)
    const b = await context.newPage()
    await b.goto('/')
    await expect(b.getByRole('radio').first()).toBeEnabled()
    if (scenario.endsWith('reset')) {
      await click(b, 'Reset demo data')
      await click(b, 'Reset demo')
    } else if (scenario.endsWith('archive')) await archive(b, student)
    else {
      await click(b, menu)
      await click(b, edit)
      await b.getByLabel(label, { exact: true }).fill('Newest')
      if (!student) {
        await b.getByLabel('Date', { exact: true }).fill('2026-09-10')
        await b.locator('dialog select').selectOption('3')
      }
      await click(b, 'Save changes')
    }
    const saved = await b.evaluate(() => localStorage.getItem('stacker.data.v4'))
    await b.close()
    await show(page)
    await expect(page.locator('dialog .primary-button')).toBeDisabled()
    await expect(page.locator('dialog [role=alert]')).toContainText('reopen')
    if (!archiving) {
      await expect(page.getByLabel(label, { exact: true })).toHaveValue('Unsaved draft')
      await page
        .locator('dialog form')
        .evaluate((form) => (form as HTMLFormElement).requestSubmit())
    }
    await page.locator('dialog .primary-button').evaluate((el) => (el as HTMLButtonElement).click())
    expect(await page.evaluate(() => localStorage.getItem('stacker.data.v4'))).toBe(saved)
    await page.screenshot({ path: r1 + '/screenshots/form-' + scenario + '.png' })
    await click(page, 'Cancel')
    if (scenario === 'rename') await expect(page.locator('h1')).toHaveText('Newest Chen')
  })
}
test('M2-R1 detached dynamic draft survives external reset and can be copied or explicitly discarded', async ({
  page,
  context,
}) => {
  await click(page, 'Add student')
  await page.getByLabel('First name').fill('Avery')
  await page.getByLabel('Last name').fill('Example')
  await page.locator('dialog .primary-button').click()
  await click(page, 'Add lesson')
  await page.getByLabel('Topic').fill('Temporary lesson')
  await page.locator('dialog .primary-button').click()
  await failWrites(page, true)
  await page.locator('#teacherNotes').fill('Keep this draft until copied')
  await page.locator('#teacherNotes').blur()
  await hide(page)
  const b = await context.newPage()
  await b.goto('/')
  await click(b, 'Reset demo data')
  await click(b, 'Reset demo')
  await b.close()
  await failWrites(page, false)
  await show(page)
  await expect(page.locator('summary')).toContainText('Avery Example')
  await expect(page.locator('summary')).toContainText('Temporary lesson')
  await page.locator('summary').click()
  await expect(page.locator('details pre')).toContainText(
    'Teacher notes — Keep this draft until copied',
  )
  await expect(page.locator('.save-status')).toHaveText('Not saved')
  await page.screenshot({ path: r1 + '/screenshots/unavailable-draft.png' })
  await choose(page, 'number', 5)
  expect(JSON.stringify(await stored(page))).not.toContain('Keep this draft')
  await click(page, 'Discard unavailable draft')
  await click(page, 'Cancel')
  await expect(page.locator('details')).toBeVisible()
  await click(page, 'Discard unavailable draft')
  await click(page, 'Discard draft')
  await expect(page.locator('details')).toHaveCount(0)
  await expect(page.locator('.save-status')).toHaveText('Saved on this device')
})
