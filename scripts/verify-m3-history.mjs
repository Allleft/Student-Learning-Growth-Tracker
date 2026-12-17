import fs from 'node:fs'
import path from 'node:path'
import http from 'node:http'
import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'

// CDP observes actual history navigation; synthetic lifecycle tests are reported separately.
const portable = process.argv[2] === '--portable'
const channel = portable ? process.argv[3] || 'chromium' : 'chromium'
const output = portable ? '.local/rc/history/' + channel : '.local/m3'
fs.mkdirSync(`${output}/verification`, { recursive: true })
fs.mkdirSync(`${output}/screenshots`, { recursive: true })
const root = path.resolve('dist')
const server = http.createServer((request, response) => {
  const pathname = new URL(request.url, 'http://localhost').pathname
  if (pathname === '/away.html') {
    response.setHeader('Content-Type', 'text/html')
    response.end(
      '<!doctype html><title>Recovery navigation probe</title><main id="away">Away from Stacker</main>',
    )
    return
  }
  const file = path.resolve(root, `.${pathname === '/' ? '/index.html' : pathname}`)
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) {
    response.writeHead(404).end()
    return
  }
  response.setHeader(
    'Content-Type',
    { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' }[
      path.extname(file)
    ] ?? 'application/octet-stream',
  )
  response.end(fs.readFileSync(file))
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const origin = portable ? 'http://127.0.0.1:8159' : `http://127.0.0.1:${server.address().port}`
const results = []
const init = `
window.__documentToken = crypto.randomUUID();
window.__failWrites = false;
const originalSetItem = Storage.prototype.setItem;
Storage.prototype.setItem = function(key, value) {
  if (key === 'stacker.data.v4' && window.__failWrites) throw new Error('Probe quota failure');
  return originalSetItem.call(this, key, value);
};
for (const type of ['pageshow', 'pagehide']) addEventListener(type, event => {
  const events = JSON.parse(sessionStorage.getItem('recovery-probe-events') || '[]');
  events.push({type, persisted:event.persisted, isTrusted:event.isTrusted, token:window.__documentToken, path:location.pathname});
  sessionStorage.setItem('recovery-probe-events', JSON.stringify(events));
});`
const stateExpression = `({
  position:document.querySelector('.entry-focus')?.getAttribute('data-testid'),
  latest:document.querySelector('[data-latest="independence"] b')?.textContent,
  dialog:document.querySelector('dialog[open]')?.innerText??null,
  disabled:document.querySelector('dialog .primary-button')?.disabled,
  name:document.querySelector('h1')?.textContent,
  draft:document.querySelector('dialog input')?.value,
  jack:JSON.parse(localStorage.getItem('stacker.data.v4')||'{"records":{}}').records['student-2:5a-lesson-3:inClass'],
  student:JSON.parse(localStorage.getItem('stacker.data.v4')||'{"students":[]}').students[0],
  token: window.__documentToken,
  number: document.querySelector('[data-testid="stack-number"] [aria-checked="true"]')?.getAttribute('data-level'),
  status: document.querySelector('.save-status')?.textContent.trim(),
  error: document.querySelector('[role="alert"]')?.textContent.trim() ?? '',
  enabled: document.querySelector('[role="radio"]')?.disabled === false,
  stored: JSON.parse(localStorage.getItem('stacker.data.v4') || '{"records":{}}').records['student-1:5a-lesson-3:inClass'],
  events: JSON.parse(sessionStorage.getItem('recovery-probe-events') || '[]'),
  notRestoredReasons: performance.getEntriesByType('navigation')[0]?.notRestoredReasons?.toJSON?.() ?? null
})`
async function run(browser, mode, scenario) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  try {
    const page = await context.newPage()
    const cdp = await context.newCDPSession(page)
    const dialogs = [],
      notUsed = [],
      exceptions = []
    page.on('dialog', (dialog) => {
      void dialog.accept()
    })
    await cdp.send('Page.enable')
    await cdp.send('Runtime.enable')
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: init })
    cdp.on('Runtime.exceptionThrown', (event) => exceptions.push(event.exceptionDetails.text))
    cdp.on('Page.backForwardCacheNotUsed', (event) => notUsed.push(event))
    cdp.on('Page.javascriptDialogOpening', (event) => {
      dialogs.push({ type: event.type, message: event.message })
    })
    const evaluate = async (expression) => {
      const result = await cdp.send('Runtime.evaluate', {
        expression,
        returnByValue: true,
        awaitPromise: true,
      })
      if (result.exceptionDetails) throw new Error(result.exceptionDetails.text)
      return result.result.value
    }
    const wait = async (expression) => {
      for (let i = 0; i < 100; i++) {
        try {
          if (await evaluate(expression)) return
        } catch {
          /* Context changes during actual navigation. */
        }
        await new Promise((resolve) => setTimeout(resolve, 50))
      }
      throw new Error(`Probe condition timed out: ${expression}`)
    }
    await cdp.send('Page.navigate', { url: origin })
    await wait(`document.querySelector('[role="radio"]')?.disabled === false`)
    const click = (p, name) => p.getByRole('button', { name, exact: true }).click()
    if (scenario === 'number') {
      await page.locator('#actual').fill('12')
      await click(page, 'Apply count')
    }
    const progress = scenario === 'progress'
    if (progress) {
      await click(page, 'Progress')
      await page.locator('.trend-chart svg').waitFor()
    } else {
      await click(page, 'Lessons')
      await click(page, 'Quick Entry')
    }
    if (scenario === 'attendance') await click(page, 'Mark absent')
    if (scenario === 'number') {
      await page.keyboard.type('22')
      await page.locator('dialog .primary-button').waitFor()
    }
    const before = await evaluate(stateExpression)
    assert.equal(!!before.dialog, !progress && scenario !== 'save')
    await cdp.send('Page.navigate', { url: origin + (portable ? '/health' : '/away.html') })
    await wait(
      portable
        ? `location.pathname === "/health" && document.body?.textContent.includes("Stacker/")`
        : `!!document.getElementById('away')`,
    )
    const other = await context.newPage()
    await other.goto(origin)
    await other.locator('#teacherNotes').fill('Saved elsewhere')
    await other.locator('#teacherNotes').blur()
    if (progress) await other.getByTestId('stack-independence').locator('[data-level="5"]').click()
    const expected = await other.evaluate(() => localStorage.getItem('stacker.data.v4'))
    await other.close()
    const history = await cdp.send('Page.getNavigationHistory')
    await cdp.send('Page.navigateToHistoryEntry', {
      entryId: history.entries[history.currentIndex - 1].id,
    })
    await wait(
      `location.pathname === '/' && document.querySelector('.reset-button')?.disabled === false && !!document.querySelector('${progress ? 'h1' : '.identity'}')`,
    )
    const restored = await evaluate(stateExpression)
    const shown = restored.events
      .filter((event) => event.type === 'pageshow' && event.path === '/')
      .at(-1)
    const cached = shown?.persisted === true && shown.isTrusted && before.token === restored.token
    const image = await cdp.send('Page.captureScreenshot', { format: 'png' })
    fs.writeFileSync(
      output + '/screenshots/history-' + mode + '-' + scenario + '.png',
      Buffer.from(image.data, 'base64'),
    )
    if (cached) {
      assert.equal(restored.dialog, null)
      if (scenario === 'number') {
        assert.equal(before.position, 'stack-number')
        assert.equal(restored.position, before.position)
        assert.equal(restored.stored.actualNumber, 12)
        assert.equal(restored.stored.number, 3)
      }
      if (progress) {
        assert.match(before.latest, /Level 2/)
        assert.match(restored.latest, /Level 5/)
      } else {
        assert.equal(restored.enabled, false)
        await evaluate("document.querySelector('.quick-actions .primary-button').click()")
      }
    }
    const attempted = await evaluate(stateExpression)
    const unchanged = (await evaluate("localStorage.getItem('stacker.data.v4')")) === expected
    assert.equal(restored.name, 'Emily Chen')
    assert.equal(attempted.name, 'Emily Chen')
    assert.ok(unchanged)
    assert.deepEqual(exceptions, [])
    return {
      mode,
      scenario,
      browser: browser.version(),
      before,
      restored,
      attempted,
      unchanged,
      actualBFCache: cached ? 'verified' : 'NOT VERIFIED',
      dialogs,
      notUsed,
      exceptions,
      result: 'No persisted mutation',
    }
  } finally {
    await context.close()
  }
}
try {
  for (const mode of portable ? ['enabled'] : ['default-disabled', 'enabled']) {
    const browser = await chromium.launch({
      channel,
      headless: true,
      ...(mode === 'enabled' ? { ignoreDefaultArgs: ['--disable-back-forward-cache'] } : {}),
    })
    try {
      for (const scenario of portable
        ? ['progress']
        : ['save', 'attendance', 'number', 'progress']) {
        for (let attempt = 0; attempt < 3; attempt++) {
          if (
            results.some(
              (r) =>
                r.mode === mode &&
                r.scenario === scenario &&
                (mode === 'default-disabled' || r.actualBFCache === 'verified'),
            )
          )
            break
          const result = await run(browser, mode, scenario)
          results.push(result)
          fs.writeFileSync(
            `${output}/verification/quick_history.json`,
            JSON.stringify(results, null, 2),
          )
          console.log(
            JSON.stringify({
              mode,
              scenario,
              unchanged: result.unchanged,
              actualBFCache: result.actualBFCache,
              persisted: result.restored.events
                .filter((e) => e.type === 'pageshow' && e.path === '/')
                .at(-1)?.persisted,
              restoredNumber: result.restored.number,
            }),
          )
        }
      }
    } finally {
      await browser.close()
    }
  }
} finally {
  await new Promise((resolve) => server.close(resolve))
}
