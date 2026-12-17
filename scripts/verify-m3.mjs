import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawnSync } from 'node:child_process'

const output = '.local/m3/verification'
fs.mkdirSync(output, { recursive: true })
const commands = [
  ['typecheck', 'npm run typecheck'],
  ['lint', 'npm run lint'],
  ['format_check', 'npm run format:check'],
  [
    'unit_tests',
    `npm run test -- --reporter=default --reporter=json --outputFile=${output}/unit_results.json`,
  ],
  ['e2e_tests', 'npm run test:e2e -- --workers=2 --reporter=line,json'],
  ['build', 'npm run build'],

  ['quick_history', 'node scripts/verify-m3-history.mjs'],
  ['bfcache', 'node scripts/verify-recovery-bfcache.mjs'],
]
const results = []
for (const [name, command] of commands) {
  console.log(`Running ${command}`)
  const start = Date.now()
  const result = spawnSync('cmd.exe', ['/d', '/s', '/c', command], {
    encoding: 'utf8',
    timeout: 720000,
    env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_FILE: path.resolve(output, 'e2e_results.json') },
  })
  fs.writeFileSync(
    `${output}/${name}.txt`,
    `$ ${command}\n${result.stdout}\n${result.stderr}\nExit: ${result.status}\n`,
  )
  results.push({ name, command, exitCode: result.status, seconds: (Date.now() - start) / 1000 })
  fs.writeFileSync(`${output}/command_results.json`, JSON.stringify(results, null, 2))
  console.log(`${name}: exit ${result.status}`)
  if (result.status !== 0) {
    console.error(result.stdout, result.stderr)
    process.exit(1)
  }
}
fs.copyFileSync(
  '.local/r1/verification/assessment_60_records.json',
  `${output}/assessment_60_records.json`,
)
for (const name of [
  'bfcache_results',
  'text_recovery_results',
  'comparison_results',
  'integration_results',
])
  fs.copyFileSync('.local/m2/verification/' + name + '.json', output + '/' + name + '.json')
for (const name of ['comparison_v1', 'comparison_v2'])
  fs.copyFileSync('.local/m2/migration/' + name + '.json', output + '/' + name + '.json')
for (const file of [
  'fictional_v1_input',
  'fictional_v2_input',
  'migrated_v4_from_v1',
  'migrated_v4_from_v2',
])
  fs.copyFileSync('.local/m2/migration/' + file + '.json', '.local/m3/migration/' + file + '.json')
const read = (name) => JSON.parse(fs.readFileSync(output + '/' + name + '.json', 'utf8'))
const write = (name, val) =>
  fs.writeFileSync(output + '/' + name + '.json', JSON.stringify(val, null, 2))
write('migration_results', {
  v1: read('comparison_v1'),
  v2: read('comparison_v2'),
  v3: JSON.parse(fs.readFileSync('.local/m3/migration/migration_comparison.json')),
})
const stale = Object.fromEntries(
  ['mark', 'remove', 'save', 'attendance-conflict', 'lesson', 'student'].map((x) => [
    x,
    read('stale_' + x),
  ]),
)
write('stale_action_results', stale)
write('recovery_results', {
  recovery: read('text_recovery_results'),
  bfcache: read('bfcache_results').map((r) => ({
    mode: r.mode,
    pending: r.pending,
    actualBFCache: r.actualBFCache,
  })),
  stale,
})
const unit = JSON.parse(fs.readFileSync(`${output}/unit_results.json`, 'utf8'))
const browser = JSON.parse(fs.readFileSync(`${output}/e2e_results.json`, 'utf8'))
const hashes = []
function walk(dir) {
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = `${dir}/${item.name}`
    if (item.isDirectory()) walk(file)
    else
      hashes.push({
        path: file,
        sha256: crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),
      })
  }
}
for (const dir of ['src', 'tests', 'scripts']) walk(dir)
for (const file of [
  'package.json',
  'package-lock.json',
  'vite.config.ts',
  'playwright.config.ts',
  'tsconfig.json',
  'eslint.config.js',
])
  hashes.push({
    path: file,
    sha256: crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),
  })
fs.writeFileSync(
  `${output}/tested-source.json`,
  JSON.stringify(Object.fromEntries(hashes.map((x) => [x.path, x.sha256])), null, 2),
)
fs.writeFileSync(
  `${output}/environment.txt`,
  `Windows\nNode ${process.version}\nClient date 2026-12-17 Australia/Sydney\nBrowser version and real persisted events: bfcache_results.json\n`,
)
console.log(
  JSON.stringify({
    unitAndComponent: unit.numPassedTests,
    browser: browser.stats.expected,
    failures: unit.numFailedTests + browser.stats.unexpected,
  }),
)
