# M2 data model

The shared JSON document in `stacker.data.v3` contains version 3, classrooms, students, lessons and records. A normalized in-memory snapshot also contains a tab-local selection. The shared document excludes navigation.

| Entity              | Persistent fields and constraints                                                                                                                                                  |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Classroom           | id, name, yearLevel, academicYear. Each classroom belongs to one academic year.                                                                                                    |
| Student             | id, classroomId, firstName, lastName, name (display name), archivedAt. New IDs use crypto.randomUUID().                                                                            |
| Lesson              | id, classroomId, number, topic, date, term, archivedAt. Numbers are positive safe integers reserved across active and archived lessons in each class and term.                     |
| Assessment identity | Record key `studentId:lessonId:phase` contains stable IDs and inClass or afterClass. The student and lesson must belong to the same class.                                         |
| Assessment data     | independence, number and complexity are each null or 1–5. actualNumber is a nullable positive safe integer matching the selected range.                                            |
| Text                | nextStep for In Class. growth and newNextStep for After Class. Each phase has its own sentenceExample and teacherNotes. Empty text uses the empty string.                          |
| Metadata            | rubricVersion 1 identifies the original five-tier rubric. updatedAt is null for historical data without a timestamp and an ISO timestamp on edit. Schema version 3 is independent. |

Dates use YYYY-MM-DD calendar strings. The display formatter fixes the calendar representation across time zones. Term is 1–4. A null archivedAt denotes active membership. Reinstatement removes the archive timestamp without altering the original ID.

The session key `stacker.navigation.v1` contains classroomId, studentId, lessonId, term, phase and an optional Compare flag. Recovery filters by active membership and class. Missing selections fall back to an available entry or an empty state. Existing navigation without a term uses Term 1.

Only the three levels affect phase completion. Both completed phases count toward progress for an active lesson. Optional text can exist when no levels have been recorded. Exact count ranges are 1–3, 4–10, 11–20, 21–50 and 51 or more. The last paper label remains 51-100+.
