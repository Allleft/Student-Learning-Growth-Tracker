# Building the Windows demo

The application version comes from package.json. The launcher version, runtime and Git revision are written to VERSION.json at packaging time. The packager rejects disagreement between the source metadata, both lockfile versions and the built entry chunk. Only the static Vite output, bundled runtime, server, launchers, documentation, five fictional screenshots, notices and integrity metadata are distributed.

## Prerequisites for maintainers

Use a clean Windows x64 checkout, Python 3.13, Git and the Node v24.13.1 x64 Windows executable. Obtain [SHASUMS256.txt](https://nodejs.org/dist/v24.13.1/SHASUMS256.txt) and [LICENSE](https://raw.githubusercontent.com/nodejs/node/v24.13.1/LICENSE) from the official version and place them in .local/rc. The executable must match the official win-x64/node.exe SHA256 e3be0545990c90995d7bf3a7af5d64af1f2e0fc1bbd9b79c27f7abc1e9676e50. No runtime binary or personal profile is in Git. Install the Playwright Chromium binaries for development checks.

Run from the repository in PowerShell with a new destination for each build.

```powershell
npm ci
npm run build
py -X utf8 scripts/package-rc.py --stage --out .local/rc/stage
node scripts/verify-portable.mjs .local/rc/stage/Stacker_Windows_1.0.0-rc.1 --serve
```

In a second terminal, capture fresh offline images, stop only the staged copy and assemble the distribution.

```powershell
$stage = '.local/rc/stage/Stacker_Windows_1.0.0-rc.1'
node scripts/journeys-rc.mjs $stage
& "$stage/Stop Stacker.cmd"
py -X utf8 scripts/package-rc.py --out .local/rc/delivery
$demo = '.local/rc/delivery/Extracted 教师演示/Stacker_Windows_1.0.0-rc.1'
node scripts/verify-portable.mjs $demo
node scripts/verify-portable.mjs $demo --serve
```

While that copy runs, use another terminal for the journeys, browser and measurement commands. Set $demo there too. Run `node scripts/browsers-rc.mjs $demo`, `node scripts/journeys-rc.mjs $demo`, `node scripts/verify-m3-history.mjs --portable chromium` and `node scripts/measure-rc.mjs portable`. Stop via the matching Stop script. The test harness suppresses opening the user's default browser and opens isolated Playwright profiles. The ordinary launcher calls the Windows URL handler after health verification.

## Process and delivery checks

Windows command files use their own directory. Runtime path, architecture and version are checked. The server preloads only approved app paths, verifying containment and manifest digests before serving bytes. There is no working-directory fallback. Health, port reuse and stop compare version, folder-specific instance identity and the active server's random identifier. The named pipe closes only the matching server. No PID killing, remote stop route or random alternative port is used.

The final ZIP is reopened and extracted. The manifest covers every payload file except itself. Its bytes are compared separately. The engineering archive records the ZIP hash, manifest, runtime provenance and verification logs. Keep those two archives separate.
