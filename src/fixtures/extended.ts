import { assessmentKey, completeFields, type Level } from '../domain/assessment'
import type { Snapshot } from '../repositories/localStorage'

const topics = [
  'Greetings',
  'My Family',
  'Animals',
  'Food',
  'Daily Routine',
  'My Hobbies',
  'Our School',
  'At the Market',
  'Travel',
  'Weather',
  'Sports',
  'At the Café',
  'My Weekend',
  'Directions',
  'Friends',
  'A Day Out',
]
const clamp = (n: number) => Math.min(5, Math.max(1, n)) as Level
export function extended(data: Snapshot) {
  const emily = data.records
  data.records = {}
  data.lessons = data.classrooms.flatMap((c) =>
    topics.map((topic, i) => {
      const term = i < 8 ? 1 : 2
      const day = [3, 10, 17, 24, 24, 10, 17, 24][i % 8]!
      const date =
        '2026-0' + ((term === 1 ? 2 : 5) + (i % 8 > 4 ? 1 : 0)) + '-' + String(day).padStart(2, '0')
      return {
        id: c.id + '-lesson-' + (i + 1),
        classroomId: c.id,
        number: i + 1,
        topic,
        term,
        date,
        archivedAt: null,
      }
    }),
  )
  for (const [j, s] of data.students.entries()) {
    if (j === 29) continue
    for (const l of data.lessons.filter((l) => l.classroomId === s.classroomId)) {
      const i = l.number - 1
      const key = s.id + ':' + l.id
      const intro = 1 + Math.floor(i / 4)
      const style = j % 7
      const base = style === 0 ? intro : style === 3 ? 3 : 2 + ((j + i) % 3)
      const count = style === 1 ? intro : style === 2 ? 1 : style === 3 ? 3 : 2 + ((j * 3 + i) % 3)
      const depth = style === 2 ? intro : style === 1 || style === 3 ? 2 : 1 + ((i + j) % 4)
      if ((i + j) % 13 === 8)
        data.attendance[key] = {
          studentId: s.id,
          lessonId: l.id,
          status: 'absent',
          updatedAt: l.date + 'T12:00:00.000Z',
        }
      for (const phase of ['inClass', 'afterClass'] as const) {
        const id = assessmentKey(s.id, l.id, phase)
        if (j === 0 && i === 2) {
          data.records[id] = emily[id]!
          continue
        }
        const after = phase === 'afterClass'
        if ((j === 27 && i > 1 && after) || (j === 7 && i % 4 === 0 && !after)) continue
        const shift = !after || style === 5 || style === 3 ? 0 : style === 6 ? -1 : 1
        const number = j === 28 || (j === 7 && i % 3 === 0) ? null : clamp(count + shift)
        data.records[id] = completeFields({
          independence: clamp(base + shift),
          number,
          complexity: j === 7 && i % 2 === 0 ? null : clamp(depth + (style === 1 ? 0 : shift)),
          actualNumber: number ? [0, 2, 8, 17, 32, 58][number]! : null,
          teacherNotes:
            (j === 0 && i % 4 === 1) || j === 11
              ? 'Shared an example.\n主动举例。\n自分の言葉で話しました。'
              : '',
          sentenceExample: i % 5 === 1 ? '今日は晴れです。' : '',
          nextStep: !after && i % 4 === 1 ? 'I will try a longer sentence.' : '',
          growth: after && i % 4 === 1 ? 'I asked a question on my own.' : '',
          newNextStep: after && i % 4 === 1 ? 'Use another example.' : '',
          updatedAt: l.date + (after ? 'T14:00:00.000Z' : 'T11:00:00.000Z'),
        })
      }
    }
  }
  return data
}
