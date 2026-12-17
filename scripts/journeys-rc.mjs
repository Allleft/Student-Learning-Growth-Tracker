import { chromium, expect } from '@playwright/test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
const root = path.resolve(process.argv[2])
const version = JSON.parse(fs.readFileSync(path.join(root, 'VERSION.json')))
const url = version.origin
const key = 'stacker.data.v4'
const emily = 'student-1:5a-lesson-3:inClass'
const names =
  '- Windows_Package_Folder Windows_Startup Windows_Running Student_Workspace InClass_Assessment AfterClass_Assessment Compare Reflection Class_Overview Quick_Entry Quick_Entry_End Attendance Individual_Progress Learning_Trends Phase_Comparison Learning_Timeline Class_Analytics Distribution Student_Drilldown Sample_Mode Reset_Confirmation Save_Failure iPad_Overview Mobile_Overview Teacher_Guide_EN Teacher_Guide_ZH Offline_Verification Production_Version'.split(
    ' ',
  )
const base = '.local/rc/'
const write = (name, obj) =>
  fs.writeFileSync(base + 'verification/' + name + '.json', JSON.stringify(obj, null, 2))
for (const d of ['screenshots', 'verification']) fs.mkdirSync(base + d, { recursive: true })
const outside = [],
  errors = [],
  resources = new Set()
const options = {
  headless: true,
  viewport: { width: 1440, height: 900 },
  args: [
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
    '--disable-background-networking',
  ],
}
let c, p
async function open(profile) {
  c = await chromium.launchPersistentContext(profile, options)
  c.setDefaultTimeout(8000)
  await c.route('**/*', (route) => {
    const link = route.request().url()
    if (new URL(link).origin !== url) {
      outside.push(link)
      return route.abort()
    }
    resources.add(new URL(link).pathname)
    return route.continue()
  })
  p = c.pages()[0]
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await p.goto(url, { waitUntil: 'networkidle' })
  await p.locator('#teacherNotes:enabled').waitFor()
}
const button = (name) => p.getByRole('button', { name, exact: true })
const click = (name) => button(name).click()
const fill = (id, value) => p.locator('#' + id).fill(value)
const field = (name, v) => p.locator('dialog').getByLabel(name, { exact: true }).fill(v)
const level = (d, n) =>
  p
    .getByTestId('stack-' + d)
    .locator('[data-level="' + n + '"]')
    .click()
const dims = ['independence', 'number', 'complexity']
const read = async (k = key) => p.evaluate((k) => localStorage.getItem(k), k)
const data = async () => JSON.parse(await read())
const plot = () => p.locator('.trend-chart svg path[transform^=matrix]').first().waitFor()
const tier = (n) => p.locator('[data-distribution=independence] [data-tier="' + n + '"]')
async function shot(n, selector) {
  if (selector)
    await p
      .locator(selector)
      .first()
      .evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await p.evaluate(() => document.fonts.ready.then(() => true))
  await p.screenshot({
    path:
      base +
      'screenshots/' +
      (typeof n === 'number' ? String(n).padStart(2, '0') + '_' + names[n] : n) +
      '.png',
    animations: 'disabled',
  })
}
async function add(first) {
  await click('Add student')
  await field('First name', first)
  await field('Last name', 'Example')
  await shot('Management_Student')
  await p.locator('dialog').getByRole('button', { name: 'Add student' }).click()
  await click('Add lesson')
  await field('Topic', 'Orchard')
  await field('Date', '2026-04-14')
  await shot('Management_Lesson')
  await p.locator('dialog').getByRole('button', { name: 'Add lesson' }).click()
}
const results = {}
async function journey(name, fn) {
  if (process.argv[3] && process.argv[3] !== name) return
  console.log('Journey', name)
  const profile = fs.mkdtempSync(path.resolve(base, 'isolated-'))
  await open(profile)
  try {
    const result = await fn(profile)
    assert.deepEqual(errors, [])
    assert.deepEqual(outside, [])
    results[name] = result
    write('journey-' + name, result)
    console.log(name, 'PASS')
  } finally {
    await c.close()
  }
}
await journey('A', async () => {
  const start = await data()
  assert.equal(start.students[0].name, 'Emily Chen')
  assert.equal(start.lessons.find((l) => l.id === '5a-lesson-3').topic, 'Animals')
  assert.deepEqual(
    dims.map((d) => start.records[emily][d]),
    [2, 3, 2],
  )
  assert.deepEqual(
    dims.map((d) => start.records[emily.replace('inClass', 'afterClass')][d]),
    [3, 4, 2],
  )
  await expect(p.locator('.sidebar-footer')).toContainText(version.version)
  await shot(3)
  await shot(4)
  await shot(28)
  await shot(5, '.stack-grid')
  await click('After Class')
  await shot(6, '.stack-grid')
  await click('Compare')
  await shot(7, '.comparison')
  await click('Edit In Class')
  await fill('nextStep', 'I will ask two questions.\n再试一次。')
  await fill('teacherNotes', 'Fictional note · 日本語')
  await fill('actual', '17')
  await click('Apply count')
  await level('independence', 4)
  await shot(8, '.details-grid')
  await p.reload()
  await expect(p.locator('#actual')).toHaveValue('17')
  await expect(p.locator('#teacherNotes')).toHaveValue('Fictional note · 日本語')
  const saved = await data()
  assert.match(saved.records[emily].nextStep, /再试一次/)
  await click('Progress')
  await plot()
  await expect(p.locator('[data-latest=independence]')).toContainText('Level 4')
  await click('Analytics')
  const count = saved.students.filter(
    (s) =>
      s.classroomId === '5a' && saved.records[s.id + ':5a-lesson-3:inClass']?.independence === 4,
  ).length
  await expect(tier(4)).toContainText(count + ' student')
  return { record: saved.records[emily], members: count }
})
await journey('B', async (profile) => {
  await add('Kim')
  const s = await data(),
    sid = s.students.at(-1).id,
    lid = s.lessons.at(-1).id,
    prefix = sid + ':' + lid + ':'
  for (const [i, d] of dims.entries()) await level(d, [2, 3, 2][i])
  await fill('nextStep', 'Learn two verbs.')
  await click('After Class')
  for (const [i, d] of dims.entries()) await level(d, [3, 4, 2][i])
  await fill('growth', 'I made a sentence.')
  await fill('teacherNotes', 'Fictional orchard notes.')
  await click('Compare')
  const records = (await data()).records
  for (const rename of [false, true]) {
    if (rename) {
      await click('More actions for Kim Example')
      await click('Edit student')
      await field('First name', 'Jo')
      await click('Save changes')
      await click('More lesson actions')
      await click('Edit lesson')
      await field('Topic', 'Fruit')
      await click('Save changes')
      await click('Compare')
    }
    await expect(p.locator('.comparison')).toContainText('Learn two verbs.')
    await click('Progress')
    await plot()
    await expect(p.locator('.timeline')).toContainText(rename ? 'Fruit' : 'Orchard')
    await click('Analytics')
    await expect(p.locator('.distribution-grid small').first()).toContainText('1 valid records')
    await click('Students')
  }
  for (const [item, menu] of [
    ['student', 'More actions for Jo Example'],
    ['lesson', 'More lesson actions'],
  ]) {
    await click(menu)
    await click('Archive ' + item)
    await shot('Archive_' + item)
    await click('Archive ' + item)
    await click('Archived ' + item + 's')
    await shot('Restore_' + item)
    await click('Restore')
  }
  await c.close()
  await open(profile)
  const final = await data()
  assert.equal(final.students.find((v) => v.id === sid).name, 'Jo Example')
  assert.equal(final.lessons.find((v) => v.id === lid).topic, 'Fruit')
  assert.deepEqual(final.records, records)
  assert.equal(Object.keys(records).filter((k) => k.startsWith(prefix)).length, 2)
  assert.equal(records[prefix + 'afterClass'].growth, 'I made a sentence.')
  return {
    sid,
    lid,
    records: [records[prefix + 'inClass'], records[prefix + 'afterClass']],
    reopened: true,
  }
})
await journey('C', async () => {
  const initial = await data()
  const expected = {}
  await fill('actual', '12')
  await click('Apply count')
  await click('Lessons')
  await shot(9)
  await click('Quick Entry')
  await shot(10)
  await click('Skip')
  await click('Previous')
  await click('Next incomplete')
  if (await p.locator('.end-card').count()) await click('Return to class overview')
  else await click('Back to class overview')
  for (const phase of ['inClass', 'afterClass']) {
    if (phase === 'afterClass') await click('After Class')
    await click('Quick Entry')
    for (let i = 0; i < 30; i++) {
      const n = i + (phase === 'inClass' ? 0 : 30)
      const choices = [(n % 5) + 1, (Math.floor(n / 5) % 5) + 1, Math.floor(n / 25) + 1]
      const id = initial.students[i].id + ':5a-lesson-3:' + phase
      const note = 'Entry ' + (i + 1) + ' · ' + phase + ' 练习'
      await expect(p.locator('.identity h1')).toHaveText(initial.students[i].name)
      if (phase === 'inClass') {
        await p.keyboard.press(String(choices[0]))
        await p.keyboard.press(String(choices[1]))
        if (i === 0) {
          await click('Cancel')
          await p.keyboard.press('1')
          await click('Change level and clear actual number')
        }
        await p.keyboard.press(String(choices[2]))
      } else for (const [j, d] of dims.entries()) await level(d, choices[j])
      if (!(await p.locator('.extra[open]').count())) await p.locator('.extra summary').click()
      await fill('teacherNotes', note)
      await p.locator('#teacherNotes').blur()
      await p.locator('.extra summary').click()
      expected[id] = {
        independence: choices[0],
        number: choices[1],
        complexity: choices[2],
        teacherNotes: note,
      }
      await p.locator('.identity h1').click()
      if (phase === 'inClass') await p.keyboard.press('Enter')
      else await click('Save & Next')
    }
    await expect(p.locator('.end-card')).toContainText('30 of 30')
    await shot(11)
    await click('Return to class overview')
  }
  await click('In Class')
  await click('Mark absent · Oliver Evans')
  await shot(12)
  await click('Mark absent')
  await p.getByLabel('Filter students').selectOption('Incomplete')
  await expect(p.locator('[data-row]')).toHaveCount(0)
  await click('Clear filters')
  await p.reload()
  const final = await data()
  assert.equal(final.attendance['student-30:5a-lesson-3'].status, 'absent')
  for (const [k, v] of Object.entries(expected))
    for (const [field, value] of Object.entries(v))
      assert.equal(final.records[k][field], value, k + field)
  await click('Analytics')
  await expect(p.locator('.class-metrics')).toContainText('100')
  await expect(p.locator('.distribution-grid small').first()).toContainText('29 valid')
  await click('After Class')
  await expect(p.locator('.distribution-grid small').first()).toContainText('30 valid')
  await click('Students')
  await p.locator('[data-student-id=student-1]').click()
  await click('Progress')
  await plot()
  return {
    expected,
    records: Object.fromEntries(Object.keys(expected).map((k) => [k, final.records[k]])),
    attendance: final.attendance,
  }
})
await journey('D', async () => {
  await fill('nextStep', 'Before switch 中文')
  await click('After Class')
  await click('In Class')
  await expect(p.locator('#nextStep')).toHaveValue('Before switch 中文')
  await fill('teacherNotes', 'Saved before refresh')
  await p.reload()
  await expect(p.locator('#teacherNotes')).toHaveValue('Saved before refresh')
  await p.evaluate(() => {
    const real = Storage.prototype.setItem
    Storage.prototype.setItem = function (k, v) {
      if (k === 'stacker.data.v4') throw new DOMException('quota', 'QuotaExceededError')
      real.call(this, k, v)
    }
    window.reinstate = () => (Storage.prototype.setItem = real)
  })
  await level('independence', 5)
  await expect(p.locator('.save-status')).toContainText('Not saved')
  await shot(22)
  assert.equal((await data()).records[emily].independence, 2)
  await p.evaluate(() => window.reinstate())
  await click('Retry save')
  await expect(p.locator('.save-status')).toContainText('Saved on this device')
  const other = await c.newPage()
  await other.goto(url)
  await expect(other.locator('.save-status')).toContainText('Read-only')
  const session = await c.newCDPSession(p)
  const crashed = p.waitForEvent('crash', { timeout: 8000 })
  session.send('Page.crash').catch(() => {})
  await crashed
  await p.close()
  await other.getByRole('button', { name: 'Enable editing' }).click()
  await expect(other.locator('#teacherNotes')).toBeEnabled()
  p = other
  assert.equal((await data()).records[emily].independence, 5)
  return { quotaRetry: true, crashLockReacquired: true, saved: (await data()).records[emily] }
})
await journey('E', async () => {
  await click('Explore sample data')
  await p.locator('.sample-strip').waitFor()
  const saved = await read('sample.' + key)
  await shot(20)
  await click('Progress')
  await plot()
  await shot(13)
  await p.getByLabel('Time range').selectOption('all')
  await shot(14, '.learn')
  await click('Phase comparison')
  await shot(15, '.learn')
  await p
    .locator('.trend-chart svg path[fill="#2669b4"][transform^=matrix]')
    .first()
    .click({ force: true })
  await expect(p.locator('.assessment-panel')).toHaveAttribute('data-phase', 'afterClass')
  await expect(p.locator('.assessment-panel')).toHaveAttribute('data-lesson-id', '5a-lesson-1')
  await click('← Back to Progress')
  await expect(p.getByLabel('Time range')).toHaveValue('all')
  await p.locator('[data-change=independence] .Higher').click()
  await button('Open Compare').first().click()
  await expect(p.locator('.comparison')).toBeVisible()
  await click('← Back to Progress')
  await p.locator('.timeline-row').first().click()
  await shot(16, '.history-detail')
  await click('Analytics')
  await p.locator('.distribution').waitFor()
  await shot(17)
  await shot(18, '.distribution')
  await tier(3).click()
  await shot(19, '.level-list')
  const member = await p.locator('[data-member]').first().getAttribute('data-member')
  await button('View progress').first().click()
  await plot()
  await expect(p.locator('.student-item.active')).toHaveAttribute('data-student-id', member)
  await shot(27, '.learn')
  await click('← Back to Analytics')
  await expect(p.locator('[data-member]').first()).toHaveAttribute('data-member', member)
  assert.equal(await read('sample.' + key), saved)
  return { member, unchanged: true, phase: 'afterClass', point: '5a-lesson-1' }
})
await journey('F', async (profile) => {
  await fill('teacherNotes', 'Normal workspace only.')
  await p.locator('#teacherNotes').blur()
  const original = await read()
  await click('Explore sample data')
  await p.locator('.sample-strip').waitFor()
  const seed = await read('sample.' + key)
  await fill('teacherNotes', 'Sample only.')
  await p.locator('#teacherNotes').blur()
  await add('Sam')
  const changed = JSON.parse(await read('sample.' + key))
  assert.equal(changed.students.length, 41)
  assert.equal(changed.lessons.length, 33)
  await click('Reset demo data')
  await expect(p.locator('dialog')).toContainText('sample data only')
  await shot(21)
  await click('Reset demo')
  assert.equal(await read('sample.' + key), seed)
  await click('Return to my records')
  await expect(p.locator('#teacherNotes')).toHaveValue('Normal workspace only.')
  await c.close()
  await open(profile)
  assert.equal(await read(), original)
  return { normalIdentical: true, sampleReset: true, reopened: true }
})
if (!process.argv[3]) {
  write('teacher_journey_results', results)
  write('offline_results', {
    url,
    resources: [...resources],
    outside,
    errors,
    policy: 'Only exact loopback origin allowed in isolated contexts. External DNS disabled.',
  })
}
