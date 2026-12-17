# M1-R1 UI review

Reviewed actual Chromium screenshots captured from the running application on 17 December 2026 (Australia/Sydney). No generated mockups or edited screenshot content were used. Six baseline screenshots are preserved with source provenance; twenty final screenshots cover seven viewports and the requested interaction states, plus the editing tab and production preview.

## Before and after

The baseline 1366×768 and 1024×768 captures cut off Level 1 and the bottom dimension headings. The baseline empty-assessment capture also shows the old Lesson 3 border while the panel already displays Lesson 6. Baseline selected and unselected tiers share full-strength backgrounds, making selection rely mostly on the outline and small check.

The final desktop/tablet captures show all five tiers and dimension headings in the initial viewport. Comfortable layouts retain their spacing; compact layouts reduce navigation and profile whitespace while retaining 48px tier targets. The mobile capture uses vertical stacks and intentional scrolling; student and phase context remain in the sticky assessment heading. No horizontal page overflow, clipped rubric labels or overlapping checks were observed.

## Selection states

- Selected: original color at full strength, fixed 2px dark green border, bold label and 20px check inside a 22px marker.
- Unselected in an assessed dimension: 40% original background mixed with white; fully opaque, readable text.
- Empty dimension: 75% original background, normal label weight, no check or false selected border. It remains visibly usable.
- Partial assessment: only the assessed dimension has subdued alternatives; the other two keep the empty treatment.
- Keyboard: distinct blue focus outline, separate from the green selection border. The focus screenshot shows both without changing geometry.

All three columns retain the original colors, labels, top-to-bottom order, widening tier proportions and bottom headings. Check space is reserved on both sides to maintain label centering. Before/after phase captures show visibly stronger selection emphasis without changing the rubric.

## Interaction and exception review

The final Lesson 6 capture deliberately leaves the pointer over Lesson 3: the old card has neutral hover styling, while only Lesson 6 has the green active border and dot. Its panel title and edited Number value match Lesson 6. Immediate-frame regression tests supplement the stable screenshot.

Visual inspection identified a separate transient old Stack border on context changes. Stack instances are now keyed by student, lesson and phase, and border changes are immediate. Regenerated empty and partial captures have no stale selected outlines; the immediate empty-state regression also passes.

Search and class-switch screenshots retain clear selection and context. Save-error and read-only screenshots display explicit messages. The second tab cannot edit, while the companion editor screenshot retains editing controls. The reset dialog clearly describes its consequence and offers Cancel. Production preview matches the development layout and restores the actual edited value after reload.

Warning/read-only banners can push the bottom headings below the first viewport; scrolling is intentionally allowed so warnings remain visible. Initial-screen compact-layout acceptance refers to the normal editing state. Mobile scrolling is expected, not a failed desktop visibility requirement.

## Result and limits

**PASS** for the inspected application screenshots and measured viewport requirements. Measurements and filenames are in M1_TEST_REPORT.md and the external evidence package. Physical iPad, Safari, Firefox, screen-reader use and teacher usability trials are **NOT VERIFIED**; browser viewport simulation does not establish those results.
