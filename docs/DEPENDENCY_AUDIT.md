# M1-R1 dependency audit

The complete audit and production-only audit are saved as JSON in the evidence package. No force fix or major-version override is used. The existing application stack is retained.

## Four existing moderate findings

| Package      | Installed version     | Path / type                                                   | Advisory                                                 | Compatible fix and decision                                                                                                          |
| ------------ | --------------------- | ------------------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| glob         | 10.5.0                | @vue/test-utils → js-beautify → glob; transitive dev          | GHSA-3g3m-2fjr-6pw4, GHSA-c6wh-w8c3-cv3g; also minimatch | Latest available 10.x is 10.5.0, still affected. Retain; no unverified major override.                                               |
| minimatch    | 9.0.9 (nested copies) | js-beautify → glob / editorconfig → minimatch; transitive dev | GHSA-g3hv-75wg-m249, GHSA-c859-jr93-m5j4                 | Latest available 9.x is 9.0.9, still affected. Root minimatch 11.0.13 is unaffected but cannot be assumed compatible as an override. |
| editorconfig | 1.0.7                 | @vue/test-utils → js-beautify → editorconfig; transitive dev  | Inherits affected minimatch                              | Latest available 1.x is 1.0.7. Retain pending upstream compatible release.                                                           |
| js-beautify  | 1.15.4                | @vue/test-utils → js-beautify; transitive dev                 | Inherits glob/editorconfig findings                      | Latest 2.0.3 is a major change and still requests affected glob/editorconfig ranges. No stack-wide update or test-tool removal.      |

`npm explain` confirms these paths. All four are **development dependencies**, excluded from the application bundle. The issues concern development tooling paths/glob matching; they are not evidence of production student-data exposure. Risk is retained transparently, not described as zero risk. Avoid feeding untrusted filesystem/configuration input to the development toolchain; reassess when compatible upstream fixes arrive.

Production-only audit previously reported zero findings and is repeated during clean-install verification. The full audit is expected to exit nonzero while these findings remain; that is recorded as **reviewed residual risk**, not a failed hidden check or a blanket clean-audit claim.

Primary advisory records: [glob cancellation](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4), [glob absolute ignore](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g), [minimatch amplification](https://github.com/advisories/GHSA-g3hv-75wg-m249), [minimatch escape](https://github.com/advisories/GHSA-c859-jr93-m5j4).

## Final clean-install result

Full audit: 4 findings (4 moderate). Production-only audit: 0. Complete JSON and npm explain output are included in verification/. No dependency versions were force-upgraded for M1-R1.
