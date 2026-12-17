import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { setTimeout as wait } from 'node:timers/promises'
import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'
const root = path.resolve(process.argv[2])
const option = process.argv[3]
const version = JSON.parse(fs.readFileSync(path.join(root, 'VERSION.json')))
const url = version.origin
assert.equal(url, 'http://127.0.0.1:8159')
const dir = '.local/rc2/verification/'
fs.mkdirSync(dir, { recursive: true })
const write = (name, r) => fs.writeFileSync(dir + name + '.json', JSON.stringify(r, null, 2))
const logs = []
function launch(action, folder = root) {
  const { SystemRoot, TEMP, ComSpec } = process.env
  const started = performance.now()
  const cp = spawn(ComSpec, ['/d', '/c', '"' + path.join(folder, action + ' Stacker.cmd') + '"'], {
    cwd: SystemRoot,
    windowsHide: true,
    windowsVerbatimArguments: true,
    env: { SystemRoot, TEMP, ComSpec, Path: path.join(SystemRoot, 'System32'), STACKER_TEST: '1' },
  })
  const info = { action, code: null, output: '' }
  logs.push(info)
  for (const stream of [cp.stdout, cp.stderr])
    stream.on('data', (data) => {
      info.output += data
      process.stdout.write(data)
    })
  const done = once(cp, 'close').then(([code]) => {
    info.code = code
    return code
  })
  return { info, done, started }
}
async function complete(action, folder, expected = 0) {
  const result = launch(action, folder)
  const code = await Promise.race([result.done, wait(12000, 'timeout', { ref: false })])
  assert.equal(code, expected, result.info.output)
  return result.info.output
}
const health = async () =>
  await (await fetch(url + '/health', { signal: AbortSignal.timeout(1200) })).text()
async function start() {
  const proc = launch('Start')
  for (let i = 0; i < 150 && !proc.info.output.includes('is ready') && proc.info.code === null; i++)
    await wait(80)
  assert.equal(proc.info.code, null, proc.info.output)
  assert.match(proc.info.output, /is ready/)
  const id = await health()
  assert.ok(id.startsWith('Stacker/' + version.version + '/'))
  return { ...proc, id, ms: performance.now() - proc.started }
}
async function stop(proc) {
  await complete('Stop')
  assert.equal(await proc.done, 0)
  await assert.rejects(health)
}
async function run() {
  const conflict = createServer((req, res) => res.end('other service'))
  conflict.listen(8159, '127.0.0.1')
  await once(conflict, 'listening')
  try {
    assert.match(await complete('Start', root, 1), /Port 8159/)
    assert.match(await complete('Stop'), /already stopped/)
    assert.equal(await health(), 'other service')
    write('port_conflict_results', { preserved: true, logs: logs.slice() })
  } finally {
    conflict.close()
    await once(conflict, 'close')
  }
  const temp = fs.mkdtempSync(path.resolve('.local/rc2/副本 test '))
  function copy(item) {
    const from = path.join(root, item)
    const to = path.join(temp, item)
    if (fs.statSync(from).isDirectory()) {
      fs.mkdirSync(to)
      for (const child of fs.readdirSync(from)) copy(path.join(item, child))
    } else fs.copyFileSync(from, to)
  }
  for (const item of [
    'Start Stacker.cmd',
    'Stop Stacker.cmd',
    'VERSION.json',
    'server',
    'checksums',
  ])
    copy(item)
  const missing = await complete('Start', temp, 1)
  assert.match(missing, /missing/i)
  assert.match(missing, /请勿在压缩包内运行/)
  copy('runtime')
  assert.match(await complete('Start', temp, 1), /missing/i)
  copy('app')
  const wrong = spawn(process.execPath, [path.join(temp, 'server/server.mjs'), 'start'], {
    windowsHide: true,
  })
  assert.equal((await once(wrong, 'close'))[0], 1)
  const rounds = []
  const browser = await chromium.launch()
  const p = await browser.newPage()
  const key = 'sample.2026.v1.stacker.data.v4'
  let original
  try {
    for (let i = 0; i < 10; i++) {
      const proc = await start()
      try {
        if (!i) {
          assert.match(await complete('Start'), /existing Stacker/)
          assert.match(await complete('Stop', temp), /already stopped/)
          assert.equal(await health(), proc.id)
          for (const name of [
            'server/server.mjs',
            'runtime/LICENSE',
            '.env',
            'app/',
            'assets/',
            'VERSION.json',
            'checksums/MANIFEST.json',
            'src/App.vue',
            'Stop%20Stacker.cmd',
          ]) {
            assert.equal((await fetch(url + '/' + name)).status, 404, name)
          }
          assert.equal((await fetch(url + '/stop', { method: 'POST' })).status, 404)
          await p.goto(url + '/?dataset=sample&year=2026')
          await p.locator('#teacherNotes').fill('Portable restart · 中文')
          await p.locator('#teacherNotes').blur()
          original = await p.evaluate((k) => localStorage.getItem(k), key)
          assert.ok(original.includes('Portable restart'))
          assert.equal(JSON.parse(original).students.length, 85)
          assert.equal(JSON.parse(original).lessons.length, 96)
        } else {
          await p.reload()
          await p.locator('.assessment-panel').waitFor()
          assert.equal(await p.evaluate((k) => localStorage.getItem(k), key), original)
        }
      } finally {
        await stop(proc)
      }
      rounds.push({ cycle: i + 1, ms: proc.ms, version: version.version, closed: true })
    }
    await complete('Stop')
  } finally {
    await browser.close()
  }
  write('portable_startup_results', { rounds, logs })
  write('portable_shutdown_results', {
    cycles: rounds.length,
    portFree: true,
    otherCopyCouldNotStop: true,
    repeatStop: true,
  })
  write('dependency_independence_results', {
    runtime: version.runtime,
    arch: version.platform,
    system32Only: true,
    workingDirectory: 'Windows',
    nodeModules: false,
    missingFilesRejected: true,
    restartBytesIdentical: true,
  })
}
if (option === '--serve') {
  const proc = await start()
  console.log('Serving until Stop Stacker.cmd')
  assert.equal(await proc.done, 0)
} else await run()
