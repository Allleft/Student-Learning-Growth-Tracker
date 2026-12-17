# M3 UI review

The original logo, green theme, typography, shared Stack component and level labels are preserved. The active keyboard dimension has a green outer outline. Each recorded selection keeps its individual checkmark. The sticky identity row shows the current student, saved status and queue position. The overview displays note presence without showing private note text.

## Browser inspection

The review used actual Chromium screenshots at simulated viewport sizes. The viewport test compares document and workspace widths, scrolls to the last student and measures the Quick Entry controls.

| Viewports               | Observed behavior                                                                                                                                                            |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1920 × 1080, 1440 × 900 | Full roster table, separate lesson rail and three parallel Stacks. Compact count row and summary bar remain visible above the scrolling roster.                              |
| 1366 × 768, 1280 × 800  | Three Stacks and Save & Next fit in the normal entry state. Expanded details and warnings can require vertical scrolling.                                                    |
| 1180 × 820, 1024 × 768  | Narrower lesson rail and shorter tier buttons preserve the three-column layout.                                                                                              |
| 390 × 844               | Lessons scroll horizontally within their own strip. Student cards show labelled values and actions. Stacks are vertical. The sticky action row keeps Save & Next accessible. |

The evidence set includes Students, both phases, filters, search, keyboard focus, the count conflict, both attendance decisions, makeup work, failed save, expired session, empty roster, all absent, review and the queue summary. No unintended document-level horizontal overflow was measured. These checks do not cover a physical iPad, native mobile keyboard or VoiceOver.
