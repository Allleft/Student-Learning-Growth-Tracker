# M4 interface and accessibility review

The existing logo, green navigation, original five pastel levels, headings, ordering and labels are retained. The visual distinction between level color and line identity matters. Personal charts use teal, blue and purple with distinct point shapes and dashed lines for phase comparison. Class tiers use the original palette and fixed rubric widths. The count, share and contributing IDs are independent of tier width. Class bars normalize each lesson separately and print all five counts.

## Checks on real renders

Reviewed screenshots of the personal and class views at 1920×1080, 1440×900, 1366×768, 1280×800, 1180×820, 1024×768 and 390×844 in Chromium. Both views passed document and workspace width assertions at each size. Narrow screens stack metrics and distributions. Wide tables scroll within their panels. An earlier mobile header clipped the logo. Adjusting style order and header space fixed the overlap. The sidebar resize check confirmed the SVG grew on collapse.

The screenshot set covers the original editor, latest levels, chart modes, tooltip, gaps, table, paired contributors, timeline, class distributions, makeup, empty and all-absent states, sample banner, Quick Entry, Compare and production preview. A duplicate name includes a student identifier. A deliberately long multilingual topic containing markup was rendered as text. The timeline retained newlines and multilingual notes. An absence overview was recaptured from the production build so the eligible count is visible.

## Interaction checks

- Hover exposed lesson, attendance and per-series values. Clicking the visible data point opened the correct source phase. Legend interaction hid the selected series. For overlapping points, read all values in the tooltip or use Table.
- Table links respond to Enter. Labels and words communicate direction alongside color. Expanded cards expose original text without editing it.
- An isolated 1024×768 Chromium touch simulation with reduced motion tapped a chart tooltip, table link and level list. The tooltip included Actual Number 17. The sample list returned 11 students. No business-key write was observed. The separate fixed statistical fixture returns ten students at that level.
- No physical iPad, native Safari, assistive-technology certification, native IME session or teacher study is claimed. Firefox and WebKit binaries were absent. The [trial form](TEACHER_USABILITY_CHECKLIST.md) is ready for observation.
