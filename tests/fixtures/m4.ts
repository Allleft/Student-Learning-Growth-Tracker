import { freshSnapshot } from '../../src/repositories/localStorage'
import { extended } from '../../src/fixtures/extended'
import { completeFields, type Level } from '../../src/domain/assessment'
const timestamp = '2026-02-17T08:00:00Z'
export const individualExpected = {
  higher: [1, 3, 8],
  same: [2],
  lower: [4],
  comparable: 5,
  percent: [60, 20, 20],
  inClass: [1, 2, 2, 3, null, 3, null, 4],
  afterClass: [2, 2, 3, 2, 4, null, 5, 5],
}
export function individual() {
  const data = extended(freshSnapshot())
  data.records = {}
  data.attendance = {}
  data.students = data.students.slice(0, 1)
  data.lessons = data.lessons.slice(0, 8)
  const pairs: [Level | null, Level | null][] = [
    [1, 2],
    [2, 2],
    [2, 3],
    [3, 2],
    [null, 4],
    [3, null],
    [4, 5],
    [4, 5],
  ]
  for (const [i, [a, b]] of pairs.entries()) {
    const id = 'student-1:5a-lesson-' + (i + 1)
    data.records[id + ':inClass'] = completeFields({
      independence: a,
      number: i === 6 ? 3 : null,
      complexity: null,
    })
    data.records[id + ':afterClass'] = completeFields({
      independence: b,
      number: null,
      complexity: null,
    })
    if (i === 6)
      data.attendance[id] = {
        studentId: 'student-1',
        lessonId: '5a-lesson-7',
        status: 'absent',
        updatedAt: timestamp,
      }
  }
  return data
}
export const distributionExpected = {
  inClass: {
    independence: [2, 5, 10, 7, 2],
    number: [0, 24, 0, 0, 0],
    complexity: [0, 0, 0, 22, 0],
  },
  afterClass: {
    independence: [0, 0, 27, 0, 0],
    number: [0, 27, 0, 0, 0],
    complexity: [0, 0, 27, 0, 0],
  },
  level3: [8, 9, 10, 11, 12, 13, 14, 15, 16, 17],
  absent: [29, 30],
  afterMissing: [26, 27, 28],
}
export function classroom() {
  const data = freshSnapshot()
  data.students = data.students.slice(0, 30)
  data.records = {}
  for (let n = 1; n <= 30; n++) {
    const studentId = 'student-' + n
    const k = studentId + ':5a-lesson-3'
    data.records[k + ':inClass'] = completeFields({
      independence:
        n <= 2 ? 1 : n <= 7 ? 2 : n <= 17 ? 3 : n <= 24 ? 4 : n <= 26 ? 5 : n <= 28 ? null : 3,
      number: n <= 24 ? 2 : null,
      actualNumber: n <= 24 ? 8 : null,
      complexity: n <= 22 ? 4 : null,
    })
    if (n >= 29)
      data.attendance[k] = {
        studentId,
        lessonId: '5a-lesson-3',
        status: 'absent',
        updatedAt: timestamp,
      }
    if (n < 26 || n > 28)
      data.records[k + ':afterClass'] = completeFields({
        independence: 3,
        number: 2,
        complexity: 3,
      })
  }
  return data
}
