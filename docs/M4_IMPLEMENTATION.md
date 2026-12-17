# M4 implementation

The existing Vue 3 workspace still opens on Assessments. Students → Progress keeps the roster and lesson context. Analytics uses the active class, academic year, term, lesson and phase. The academic year belongs to the classroom in schema V4. Choosing another year selects a class in it. The supplied classes both belong to 2026.

## From storage to a chart

1. The tracker validates schema V4 and captures saved values before overlaying pending edits. Its computed `saved` snapshot supplies every report. Failure to validate blocks results.
2. `src/domain/analytics/index.ts` selects active courses and joins both assessment keys and attendance for a student and lesson. It keeps original observations alongside filtered levels. Each bucket holds its contributors. Class completion reuses the M3 overview and summary.
3. `src/stores/reports.ts` keeps range, phase, dimension, comparison, table, expanded cards and navigation context in memory. Before a drill-down it saves the selection, filters and scroll offset. Back restores them after the report mounts. Navigation clears incompatible selections when the class, term or student changes.
4. `Reports.vue` dispatches to ProgressView or ClassView. Both use ChangePanel for paired counts and drill-down. Timeline links back to the existing assessment editor and Compare. No second editor or chart database is involved.

## Rendering and cost

Vite loads the reports asynchronously. Only the personal chart imports Apache ECharts 6.1.0, pinned through npm. The module registers LineChart, Grid, Tooltip, Legend and SVGRenderer. Vite separates the rendering code. Class distributions use the existing rubric colors and widths. The longitudinal class bars use proportional CSS segments and explicit counts. No external chart service is used.

The personal chart waits for a nonzero host. One ResizeObserver monitors container changes including sidebar resizing. Replacing options drops previous series on filter changes. Unmount disconnects the observer and disposes the instance and its handlers. The chart has no animation. A data table provides keyboard links for individual values and overlapping points. User text in tooltips goes through textContent.

## Data sources

The normal starter fixture and schema migrations are unchanged. Only sample mode seeds the deterministic two-term fixture via the scoped storage port. The same code handles both datasets, including errors and retries. See the [integrity review](M4_DATA_INTEGRITY_REVIEW.md), [measures](M4_ANALYTICS_SPECIFICATION.md) and [timings](M4_PERFORMANCE.md).
