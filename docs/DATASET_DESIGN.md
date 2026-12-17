# The 2026 sample year

All 85 identities, dates, observations and examples are fictional. The generator uses roster positions and lesson numbers, with no demographic input. Names appear only for demonstration. The profile parameters are absent from student records and reports.

## Reproduce the sample

Use Node with the lockfile, run `npm ci`, then `npm run test` and `py -X utf8 scripts/audit-year.py`. Vitest exports the V4 snapshot, parameters, hashes and observed report IDs to `.local/rc2/dataset`. The independent standard-library script reconstructs the expected groups from the snapshot and emits student, class, term and paired-change CSVs plus a JSON audit. In the evidence folder run `py -X utf8 dataset/independent_validation_script.py` directly.

Version `2026.v1` uses seed 20261218 and separate deterministic sequences for each pupil and pupil-lesson. Both generated snapshots have SHA256 `5797b2cc146c34abbf7e43b4d96070345e760215fbf2897e8d18daa7bc2863b1`. The calendar uses eight weekly lessons per term beginning 3 February, 28 April, 28 July and 13 October 2026 in 5A. Classes 5B and 5C meet one and two days later. The ordered topics and difficulty inputs are in `src/fixtures/yearLanguage.ts`. Lesson IDs combine class and lesson number.

## Learning paths

`src/fixtures/fullYear.ts` varies initial levels, ceilings, rates, familiarity, noise, practice effects, absence and record completeness. All classes mix steady, advanced, high quantity, slow, late breakthrough, variable, high complexity, support-dependent, independent, strong practice, plateau and recovery trajectories. Examples include a delayed rise, a flat middle period, a local dip and a fluctuating path. Topic effects, difficulty and bounded variation precede rounding. After-class levels use separate bounded changes influenced by practice and difficulty. Missing fields stay empty, and an absent pupil has no classroom assessment. A later submission can still exist.

First and last classroom levels are shown in Independence / Number / Complexity order. The eight featured endpoints are deliberate anchors.

| Student         | First | Last  | What to inspect                                                      |
| --------------- | ----- | ----- | -------------------------------------------------------------------- |
| Emily Chen      | 2/2/1 | 4/5/4 | Steady growth. Animals retains the original 2/3/2 and 3/4/2 records. |
| Jack Wilson     | 4/4/3 | 5/5/5 | Early strength and a ceiling                                         |
| Olivia Brown    | 2/3/1 | 3/5/3 | Quantity outpaces sentence structure                                 |
| Lucas Martin    | 1/1/1 | 2/3/2 | Long stable stretches                                                |
| Sophie Anderson | 1/2/1 | 4/4/4 | Rise from Term 3                                                     |
| Ethan Davis     | 2/3/2 | 4/5/4 | Dips and rebounds by topic                                           |
| Chloe Taylor    | 3/1/3 | 4/2/5 | More complex language with low volume                                |
| Daniel Lee      | 1/2/2 | 2/4/4 | Independence remains lower                                           |

In 5A try Mia Thompson on Colours for a make-up, Noah Smith on lesson 6 for text only and Alice Turner for a recent gap. Two pupils in the other classes have no history. In 5A lesson 32, six partial and six unrecorded classroom entries form the incomplete queue alongside 16 complete and two absent pupils.

## Language

Topic cards combine a vocabulary item, a sentence, a reason and dialogue turns with romanisation and selected English glosses. Complexity selects the form from a single word through multi-turn dialogue. Reflections use topic tasks, support and available change information. Observations use concrete practice prompts. The bank is authored locally and intentionally shared. No remote text service or student data is involved. These illustrative examples have not been certified by a Japanese language teacher. Check wording before classroom use.
