# Browser and device coverage

Windows 11 x64, non-elevated process. Headless Playwright used the installed browser channels in fresh isolated profiles.

| Browser                      | Portable UI  | Dedicated persisted history return |
| ---------------------------- | ------------ | ---------------------------------- |
| Chromium 160.0.8195.19       | PASS         | PASS                               |
| Google Chrome 157.0.8103.79  | PASS         | PASS                               |
| Microsoft Edge 159.0.4402.55 | PASS         | PASS                               |
| Playwright Firefox           | NOT VERIFIED | NOT VERIFIED                       |
| Playwright WebKit            | NOT VERIFIED | NOT VERIFIED                       |

The UI checks cover Web Locks, local and session state after reload, Unicode, confirmation cancellation, Quick Entry keys, a real SVG and a simulated touch tooltip. The simple about:blank round trip in browser_results.json is observational. The separate `node scripts/verify-m3-history.mjs --portable chrome` probe uses trusted lifecycle events and a document token. It navigates away, changes a saved level in a second tab, then returns and checks the new value and identical persisted bytes. Repeat with chromium and msedge. The dedicated probe is the evidence for cache restoration.

Without Web Locks the application remains read-only and recommends a compatible Edge or Chrome browser. The test machine did not have Playwright Firefox or WebKit binaries. Real iPad, Safari, physical touch, native input methods, Windows 10, a second Windows account and a clean Windows machine remain unverified. See the [UI review](RC1_UI_REVIEW.md).
