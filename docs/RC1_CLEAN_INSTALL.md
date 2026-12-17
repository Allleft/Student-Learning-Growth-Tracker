# RC.1 clean installation

The accepted M4 head 06bd6ef24a3e1afed9323bd8f7e1b67c64713b95 is an ancestor of main db11730baa9260f0375175f57b96b9dafa632373. The trees matched. The starting checkout was clean. No local tag was added.

A separate no-local clone of the release branch was created in a new directory on D with CJK characters and spaces, outside the development tree. It had no node_modules, dist, .local or IDE inputs. Checkout used LF to compare byte hashes against Git blobs. Node v24.13.1 x64, npm 11.8.0, Python 3.13.13, Git 2.53.0.windows.1 and Windows 11 Home build 22631 were used. Playwright browser executables are developer prerequisites.

After `npm ci`, set `$env:STACKER_RC_TEST='1'` in PowerShell and run `node scripts/verify-m3.mjs` followed by `py -X utf8 scripts/check-m4.py`. This starts a dedicated test server on 8167 with reuse disabled. It avoids accidentally passing against a developer server on 8157. The runner invokes typecheck, ESLint, format checking, Vitest, two-worker Playwright, build and two production history probes. Legacy evidence directories are created by these commands. No source outside Git was needed to run the suite.

The first clean run at a2017e2 passed with 179 Vitest and 104 browser cases. The final evidence records the subsequent clean checkout containing the additional packaging tools and the SHA of the exact tested files. The distribution step additionally needs the official license, checksum list and freshly captured fictional guide screenshots. See the [packaging procedure](RC1_PORTABLE_PACKAGE.md).
