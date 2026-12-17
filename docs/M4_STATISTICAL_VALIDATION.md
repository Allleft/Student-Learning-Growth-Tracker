# Independent statistical validation

Run `npm run test` to create the fictional V4 inputs and fixed expectations in `.local/m4/fixtures`. Then run `py -X utf8 scripts/check-m4.py`. The extracted evidence also supports `py -X utf8 fixtures/independent_verification_script.py` from the package root. Python uses only its standard library. It reads the raw keys directly, rebuilds pairs and student buckets, checks fixed answers and compares the output with the supplied independent results. It imports no application logic. Vitest separately checks TypeScript against the fixed expectations. Playwright verifies rendered points, table rows and contributing names.

## Independence for student-1

| Lesson | Stored In | Stored After | Decision                         |
| ------ | --------- | ------------ | -------------------------------- |
| 1      | 1         | 2            | Higher                           |
| 2      | 2         | 2            | Same                             |
| 3      | 2         | 3            | Higher                           |
| 4      | 3         | 2            | Lower                            |
| 5      | Missing   | 4            | No pair                          |
| 6      | 3         | Missing      | No pair                          |
| 7      | 4         | 5            | Absent, retain 4, include only 5 |
| 8      | 4         | 5            | Higher                           |

Six eligible classroom observations and seven after-class observations give five matches. Lessons 1, 3 and 8 give 3/5 Higher (60%). Lesson 2 gives 1/5 Same (20%). Lesson 4 gives 1/5 Lower (20%). The chart has gaps at lessons 5 and 7 for In Class and lesson 6 for After Class.

## Class 5A, lesson 3

In Class Independence has 26 valid, two missing and two excluded. Levels 1 to 5 contain 2, 5, 10, 7 and 2 observations. Dividing each by 26 gives 7.69%, 19.23%, 38.46%, 26.92% and 7.69%. The Level 3 list must contain exactly the ten IDs specified in class_distribution_expected.json. Number uses 24 and Complexity uses 22. After Class Independence has 27 valid and three missing, including recorded makeup among the valid observations. No additional subtraction applies.

The independent result contains per-level IDs, missing IDs and excluded IDs. Application output is in verification/distribution_results.json and paired_growth_results.json. Additional checks include an empty roster of eligible pupils when all are absent, empty history, partial entries, an entire missing dimension, tied dates, mismatched numbering, archived entities, duplicate names, actual counts and reversed date limits. Zero denominators never produce a fabricated level or rate.
