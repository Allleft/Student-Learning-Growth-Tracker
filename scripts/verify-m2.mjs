import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync, spawn, execFileSync } from 'node:child_process'

const output = '.local/m2/verification'
fs.mkdirSync(output, { recursive: true })
const results = []
const commands = [
  ['npm_ci', 'npm ci'],
  ['typecheck', 'npm run typecheck'],
  ['lint', 'npm run lint'],
  ['format_check', 'npm run format:check'],
  [
    'unit_tests',
    `npm run test -- --reporter=default --reporter=json --outputFile=${output}/unit_results.json`,
  ],
  ['e2e_tests', 'npm run test:e2e -- --workers=2 --reporter=line,json'],
  ['build', 'npm run build'],
  ['bfcache', 'node scripts/verify-recovery-bfcache.mjs'],
  ['npm_audit', 'npm audit --json'],
  ['npm_audit_production', 'npm audit --omit=dev --json'],
  ['dependency_versions', 'npm ls --depth=0'],
  ['dependency_paths', 'npm explain glob minimatch editorconfig js-beautify'],
]
for (const [name, command] of commands) {
  const started = Date.now()
  console.log(`Running ${command}`)
  const result = spawnSync('cmd.exe', ['/d', '/s', '/c', command], {
    encoding: 'utf8',
    timeout: 240000,
    env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_FILE: path.resolve(output, 'e2e_results.json') },
  })
  const audit = name.startsWith('npm_audit')
  fs.writeFileSync(
    `${output}/${name}.${audit ? 'json' : 'txt'}`,
    audit
      ? result.stdout
      : `$ ${command}\n${result.stdout}\n${result.stderr}\nExit: ${result.status}\n`,
  )
  results.push({ name, command, exitCode: result.status, seconds: (Date.now() - started) / 1000 })
  console.log(`${name}: exit ${result.status}`)
  if (result.status !== 0 && !audit) {
    fs.writeFileSync(`${output}/command_results.json`, JSON.stringify(results, null, 2))
    console.error(result.stdout, result.stderr)
    process.exit(1)
  }
}
fs.writeFileSync(
  `${output}/environment.txt`,
  `Windows\nNode ${process.version}\nnpm ${execFileSync('cmd.exe', ['/d', '/s', '/c', 'npm --version'], { encoding: 'utf8' }).trim()}\nClient date: 2026-12-17, Australia/Sydney\nBrowser: Chromium via Playwright\n`,
)
for (const file of fs
  .readdirSync('.local/r1/verification')
  .filter((name) => /^(viewport-\d+|multi_tab_\w+|assessment_60_records)\.json$/.test(name))) {
  fs.copyFileSync('.local/r1/verification/' + file, output + '/' + file)
}
const viewports = fs
  .readdirSync(output)
  .filter((file) => /^viewport-\d+\.json$/.test(file))
  .map((file) => {
    const editing = JSON.parse(fs.readFileSync(output + '/' + file, 'utf8'))
    return {
      ...editing,
      compare: JSON.parse(
        fs.readFileSync(output + '/compare_viewport_' + editing.width + '.json', 'utf8'),
      ),
    }
  })
fs.writeFileSync(`${output}/viewport_measurements.json`, JSON.stringify(viewports, null, 2))
const tabs = ['A', 'B', 'C', 'recovery'].map((name) =>
  JSON.parse(fs.readFileSync(`${output}/multi_tab_${name}.json`, 'utf8')),
)
fs.writeFileSync(`${output}/multi_tab_results.json`, JSON.stringify(tabs, null, 2))
fs.writeFileSync(`${output}/command_results.json`, JSON.stringify(results, null, 2))

const preview = spawn(
  process.execPath,
  [
    'node_modules/vite/bin/vite.js',
    'preview',
    '--host',
    '127.0.0.1',
    '--port',
    '8158',
    '--strictPort',
  ],
  { stdio: 'pipe', windowsHide: true },
)
let previewLog = ''
preview.stdout.on('data', (chunk) => {
  previewLog += chunk
})
preview.stderr.on('data', (chunk) => {
  previewLog += chunk
})
try {
  let available = false
  for (let attempt = 0; attempt < 40; attempt++) {
    if (preview.exitCode !== null) throw new Error('Preview server exited; see preview log.')
    try {
      available = (await fetch('http://127.0.0.1:8158')).ok
    } catch {
      /* Poll only the server started above. */
    }
    if (available) break
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
  if (!available) throw new Error('Preview server did not become available.')
  const { chromium } = await import('@playwright/test')
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.goto('http://127.0.0.1:8158')
    await page.getByRole('button', { name: 'Reset demo data' }).waitFor()
    await page
      .getByTestId('stack-number')
      .getByRole('radio', { name: '51-100+', exact: true })
      .click()
    await page.reload()
    if (
      !(
        (await page
          .getByRole('radio', { name: '51-100+', exact: true })
          .getAttribute('aria-checked')) === 'true'
      )
    )
      throw new Error('Production preview did not restore edited data.')
    if (errors.length) throw new Error(errors.join('\n'))
    await page.screenshot({ path: '.local/m2/screenshots/27_Production_Preview.png' })
    previewLog += '\nProduction preview: PASS; real browser edit and reload verified.\n'
  } finally {
    await browser.close()
  }
} finally {
  preview.kill()
  fs.writeFileSync(
    `${output}/preview.txt`,
    `Equivalent to npm run preview -- --port 8158\n${previewLog}`,
  )
}
const migration = '.local/m2/migration'
const resultsByVersion = [1, 2].map((v) =>
  JSON.parse(fs.readFileSync(migration + '/comparison_v' + v + '.json', 'utf8')),
)
fs.writeFileSync(
  migration + '/migration_comparison.json',
  JSON.stringify(resultsByVersion, null, 2),
)
fs.writeFileSync(output + '/migration_results.json', JSON.stringify(resultsByVersion, null, 2))
fs.copyFileSync(migration + '/migrated_v3_from_v2.json', migration + '/migrated_v3_output.json')
const source = {}
for (const dir of ['src', 'tests', 'scripts']) {
  for (const file of fs.readdirSync(dir, { recursive: true })) {
    const name = path.join(dir, file)
    if (fs.statSync(name).isFile())
      source[name.replaceAll('\\', '/')] = createHash('sha256')
        .update(fs.readFileSync(name))
        .digest('hex')
  }
}
for (const name of [
  'package.json',
  'package-lock.json',
  'index.html',
  'tsconfig.json',
  'vite.config.ts',
  'playwright.config.ts',
  'eslint.config.js',
])
  source[name] = createHash('sha256').update(fs.readFileSync(name)).digest('hex')
fs.writeFileSync(output + '/tested-source.json', JSON.stringify(source, null, 2))
console.log('Verification and production preview complete.')
