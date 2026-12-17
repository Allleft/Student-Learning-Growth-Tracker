# RC.2 verification

## Clean checkout

A separate checkout of `b443f27f904c648d30ca66a535d4cbd020a8d164` started without installed dependencies, build output or test evidence. The final report commit adds documentation only. The evidence builder checks the diff and the hashes of tested files against committed source. Tools were Windows x64, Node v24.13.1, npm 11.8.0, Playwright 1.66.0 and Python 3.13.13.

```powershell
npm ci
$env:STACKER_RC_TEST='1'
node scripts/verify-m3.mjs
py -X utf8 scripts/check-m4.py
py -X utf8 scripts/audit-year.py
```

The runner executes typecheck, lint, format:check, Vitest, Playwright with two workers and build, then checks production navigation and back/forward cache recovery. The separate service on 8167 isolates the test checkout. The teaching package always uses 8159. The install reported four moderate dependency advisories. Dependency versions remain pinned for this targeted release.

All checks passed. The original 283 tests remain. Six new fixture tests and five new browser tests bring the total to 294 (185 Vitest, 109 Playwright). The old individual eight-lesson and 30-student class fixtures pass the independent M4 audit. The full-year audit checks 831 groups independently. Evidence includes migration, recovery, stale action, keyboard, confirmation and queue results.

## Browser and portable checks

Run the following in a fresh output location with port 8159 free. Supply the Windows x64 Node v24.13.1 executable on PATH, its LICENSE and official SHASUMS256.txt under `.local/rc2` for the packager. The full-year browser tests generate the five guide images before packaging. The extracted package has its own runtime.

```powershell
py -X utf8 scripts/package-rc.py --out .local/rc2/new-build
$root='.local/rc2/new-build/Stacker_Windows_1.0.0-rc.2_Verified/Stacker_Windows_1.0.0-rc.2'
node scripts/verify-portable.mjs $root
node scripts/verify-portable.mjs $root --serve
```

While serving, use a second PowerShell session in the same project.

```powershell
node scripts/measure-year.mjs portable
$env:STACKER_PORTABLE='1'
npx playwright test tests/e2e/fullYear.spec.ts --workers=2
& '.local/rc2/new-build/Stacker_Windows_1.0.0-rc.2_Verified/Stacker_Windows_1.0.0-rc.2/Stop Stacker.cmd'
```

The staging package passed ten start/stop cycles and a byte comparison after relaunch. The harness runs the real commands with System32 on PATH, suppresses automatic browser handoff and drives Chromium separately. It exercises conflicts, repeated start and stop, another copy, missing files, wrong runtime and restricted file serving. Missing runtime and missing app produce bilingual extraction advice. The tests simulate partial extraction. Explorer archive handlers can differ.

Full-year browser checks cover isolation, cancellation, reset, quota failure and retry, profiles, the 32-lesson chart, phase comparison, Japanese text, attendance, class switching, distribution members and incomplete queues. In portable mode the browser rejects off-origin requests. Screenshots include the eight profiles, timeline, tooltip, examples, three classes, four terms and Quick Entry. The 32-row class trend capture uses a taller viewport. The final extracted-package logs and screenshots are stored separately in the evidence ZIP. Repeat runs do not add to the unique test count.
