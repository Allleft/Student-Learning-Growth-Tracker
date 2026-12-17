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
        if (key === 'stacker.demo.v1' && probe.recoveryFailure)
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
  return page.evaluate(() => JSON.parse(localStorage.getItem('stacker.demo.v1')!).records)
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
