# M3 data model

The browser stores one V4 JSON document under `stacker.data.v4`. Classrooms, students and lessons keep their existing IDs, class membership, term, dates, archived timestamps and uniqueness constraints. A classroom is required. Students and lessons may be empty.

| Collection | Key                      | Contents                                                                                                                                  |
| ---------- | ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| records    | studentId:lessonId:phase | Three nullable levels, nullable actualNumber, nextStep, growth, newNextStep, sentenceExample, teacherNotes, updatedAt and rubricVersion 1 |
| attendance | studentId:lessonId       | studentId, lessonId, status equal to absent and a valid updatedAt timestamp                                                               |

Only inClass and afterClass are valid assessment phases. Cross-class references, missing entities, unknown phases, inconsistent actual counts, invalid statuses and duplicate JSON keys are rejected. Archive retains IDs and related business entries.

Session storage keeps `stacker.navigation.v1` for individual navigation and `stacker.workspace.v1` for the work mode, query, filter, scroll and optional batch. A batch has a fixed class, term, lesson, phase, ordered student IDs, current student ID, skipped IDs and a scope label. A null current ID represents the summary. No queue or navigation state is stored in assessment records.
