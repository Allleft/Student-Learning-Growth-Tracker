# Audit of the 2026 fixture

The audit compares exact member IDs for 576 lesson, phase and dimension combinations and exact lesson IDs for 255 pupil and dimension combinations. All 831 match. It checks duplicate keys, roster and lesson references, classroom membership, dates, attendance, field limits, levels, counts and reproducibility. The raw snapshot and CSVs in the evidence package allow independent recalculation.

| Class | Pupils | Lessons | Phase records | Absent | Make-ups | In complete | After complete |
| ----- | -----: | ------: | ------------: | -----: | -------: | ----------: | -------------: |
| 5A    |     30 |      32 |          1739 |     49 |       32 |         848 |            819 |
| 5B    |     28 |      32 |          1565 |     58 |       41 |         763 |            722 |
| 5C    |     27 |      32 |          1510 |     45 |       29 |         743 |            682 |
| Total |     85 |      96 |          4814 |    152 |      102 |        2354 |           2223 |

Of 2,720 pupil-lessons, 152 (5.59%) have an absence and 102 of these have an after-class record. Of 5,440 possible phase records, 4,577 have all three levels, 236 (4.90% of stored records) have partial levels and one is text only. There are 243 classroom-only and 133 after-only pupil-lessons. The 2,568 present pupils have 2,354 complete (91.67%), 107 partial, one text-only and 106 missing classroom records. After class there are 2,223 complete (81.73% of all opportunities), 129 partial and 368 missing.

## Observed levels

Count each valid field separately. Missing values and absence never imply level 1.

| Phase and dimension  |   1 |   2 |   3 |   4 |   5 |
| -------------------- | --: | --: | --: | --: | --: |
| In · Independence    | 434 | 689 | 591 | 399 | 311 |
| In · Number          | 344 | 647 | 658 | 534 | 242 |
| In · Complexity      | 372 | 621 | 664 | 572 | 198 |
| After · Independence | 356 | 493 | 561 | 429 | 462 |
| After · Number       | 259 | 466 | 627 | 507 | 451 |
| After · Complexity   | 322 | 474 | 564 | 506 | 450 |

The 83 non-empty classroom paths are distinct including their gaps. Two pupils have no assessments. Among adjacent lessons with both classroom levels recorded, 3,929 steps stay level, 2,455 move by one and 55 by two. None move by three or four.

## Paired changes

Each comparison needs two valid observations in the same dimension, pupil and lesson with no absence. Percentages use each row's comparable count. Higher, same and lower sum to that count.

| Dimension    | Comparable | Higher | Same | Lower |    +2 |     +1 |      0 |     −1 |    −2 |
| ------------ | ---------: | -----: | ---: | ----: | ----: | -----: | -----: | -----: | ----: |
| Independence |       2135 |    848 |  972 |   315 | 4.78% | 34.94% | 45.53% | 13.58% | 1.17% |
| Number       |       2148 |    900 |  921 |   327 | 5.31% | 36.59% | 42.88% | 13.78% | 1.44% |
| Complexity   |       2152 |    918 |  907 |   327 | 4.55% | 38.10% | 42.15% | 13.20% | 2.00% |

## Optional fields

Actual Number occurs in 2,481 of 4,735 valid Number fields (52.40%). Values span 1–83 and include all specified boundaries. All match their interval. Of 4,814 phase records, 2,861 (59.43%) contain a reflection, 1,736 (36.06%) contain notes and 1,471 (30.56%) contain an example. A reflection record can contain two fields.

| Exact field      | Filled | Distinct | Most repetitions |
| ---------------- | -----: | -------: | ---------------: |
| Next step        |   1175 |     1062 |                4 |
| Growth           |   1362 |     1076 |                4 |
| New next step    |    773 |      718 |                3 |
| Teacher notes    |   1736 |     1559 |                6 |
| Japanese example |   1471 |      160 |               25 |

Repetition counts use whole strings. Sentence frames recur, and the 32 topics each deliberately reuse five example forms. This check cannot establish linguistic correctness or educational validity.
