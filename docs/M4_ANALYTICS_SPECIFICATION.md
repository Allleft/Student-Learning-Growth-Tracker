# M4 statistical definitions

Each Stack is an ordinal self-assessment from level 1 to level 5. The original English rubric labels are authoritative. Numerical differences count level steps. They do not measure a percentage change in ability, a grade, a rank or a teaching effect. Tasks can differ in difficulty.

## Scope and eligibility

Use the selected class and its current active roster. Historical enrolment dates are unavailable. Archived students and lessons are excluded until restored. Order active lessons by actual date, term, lesson number and stable ID. Same-day lessons stay separate. Compare validated YYYY-MM-DD strings without converting to UTC. Current Term, all terms in the selected class year and inclusive custom bounds use lesson dates. Invalid or reversed bounds give a prompt. A valid empty interval gives an empty state.

Match by student ID, lesson ID and phase. A missing assessment or null dimension contributes no level. Text alone and Actual Number alone cannot supply one. Never substitute an interval midpoint or carry a previous value forward. Explicit absence excludes the entire In Class observation, even if stored. Timeline retains that assessment. After Class uses every recorded dimension including makeup work. An unmarked absence status means only that no absence was marked.

## Personal report

- Lessons counts all scoped active lessons. Absent counts marked classroom absences.
- In Class completed requires three levels and no absence. After Class completed requires three levels regardless of classroom absence.
- Fully completed follows M3 and counts lessons with three levels in both phases, including retained work. A note explains any retained completions.
- Latest looks back for each dimension separately in the selected phase. Its source lesson and date can differ from the others. Unavailable levels show Not recorded.
- Trends use the same lesson categories and fixed 1–5 scale. Nulls create gaps. Smoothing and connecting across gaps are disabled. The table and tooltips derive from the same observations.
- Timeline shows every scoped lesson, including empty lessons, and the original assessment details when expanded.

## Matched comparisons

For a fixed student across lessons or a fixed lesson across students, require the same student, lesson and dimension, a level in both phases and no classroom absence. Group the sign of After Class minus In Class into Higher, Same and Lower. Their counts sum to Comparable. Each percentage divides by the comparable count for that dimension. A zero denominator is unavailable. Group drill-down uses exactly those rows and links to Compare.

## Class measures

| Measure                 | In Class                          | After Class                       |
| ----------------------- | --------------------------------- | --------------------------------- |
| Eligible                | Active minus explicitly absent    | All active                        |
| Completion rate         | Completed / eligible              | Completed / eligible              |
| Valid for one dimension | Eligible with that level recorded | Eligible with that level recorded |
| Missing                 | Eligible minus valid              | Eligible minus valid              |
| Excluded                | Absent                            | None                              |
| Level share             | Level count / valid               | Level count / valid               |

M3 status counts come from overview and summary. A partial record contributes only its recorded dimensions. Five counts sum to valid, and valid plus missing plus excluded equals the active roster size. Absences are also reported independently. A zero denominator shows N/A or No recorded levels. Tier width identifies level only. Class trend normalizes each lesson to its own valid observations and shows the sample sizes beside it. Empty bars stay empty. Different lessons may represent different contributors. Rounding can affect displayed totals.
