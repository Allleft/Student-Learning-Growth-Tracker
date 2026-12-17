# M2 visual review

The review used actual Chromium application captures. All 26 requested states were inspected, including the full desktop comparison, both reflection forms, count conflict, student and lesson dialogs, empty states, phone and tablet layouts, failed save and text conflict. The external ZIP includes the original browser captures. The source reference image is excluded.

| Viewport    | Minimum editing tier | All editing levels and titles initially visible | Compare layout      | Unexpected horizontal overflow |
| ----------- | -------------------- | ----------------------------------------------- | ------------------- | ------------------------------ |
| 1920 × 1080 | 68 px                | Yes                                             | Side by side        | No                             |
| 1440 × 900  | 52 px                | Yes                                             | Side by side        | No                             |
| 1366 × 768  | 48 px                | Yes                                             | Stacked phases      | No                             |
| 1280 × 800  | 48 px                | Yes                                             | Stacked phases      | No                             |
| 1180 × 820  | 48 px                | Yes                                             | Stacked phases      | No                             |
| 1024 × 768  | 48 px                | Yes                                             | Stacked phases      | No                             |
| 390 × 844   | 60 px                | Vertical scroll                                 | Vertical dimensions | No                             |

Measurements refer to the initial editing state. Error and read-only notices use additional space. The lesson strip intentionally scrolls horizontally. Compare changes layout according to its container width, so collapsing the sidebar can make a wider layout available. The seven Compare tests measured 30 read-only tiers, text fit, marker separation, horizontal bounds, modal dimensions and Escape dismissal. All passed.

The editing screen retains the original five colors and progressive widths, selected check and stable geometry. Optional text follows the Stacks. The overview and full comparison show separate phase statuses, directional changes, original values and the text for each phase. The missing and partial cases keep the recorded side visible. Count mismatches and archive operations require confirmation. Save and conflict banners remain visible without changing the rubric.

During review the management dialog was narrowed to a maximum of 490 px, the mobile Dimension column was widened, and the full desktop capture was taken in a taller viewport to include all text inside the scrollable workspace. The device results are Chromium viewport simulations. Physical iPad, phone hardware, screen readers and OS-level IME behavior were not verified.
