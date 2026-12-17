import {
  assessmentKey,
  completion,
  emptyAssessment,
  type Assessment,
  type Phase,
} from './assessment'
import type { Catalog, Pupil } from './catalog'

export interface Absence {
  studentId: string
  lessonId: string
  status: 'absent'
  updatedAt: string
}
export type Attendance = Record<string, Absence>
export const attendanceKey = (studentId: string, lessonId: string) => studentId + ':' + lessonId
export function validAttendance(data: Catalog, attendance: Attendance) {
  if (!attendance || typeof attendance !== 'object' || Array.isArray(attendance)) return false
  const students = new Map(data.students.map((s) => [s.id, s.classroomId]))
  const lessons = new Map(data.lessons.map((l) => [l.id, l.classroomId]))
  return Object.entries(attendance).every(
    ([key, a]) =>
      !!a &&
      a.status === 'absent' &&
      key === attendanceKey(a.studentId, a.lessonId) &&
      students.has(a.studentId) &&
      students.get(a.studentId) === lessons.get(a.lessonId) &&
      typeof a.updatedAt === 'string' &&
      Number.isFinite(Date.parse(a.updatedAt)),
  )
}
export const filters = [
  'All students',
  'Completed',
  'In progress',
  'Not recorded',
  'Incomplete',
  'Absent',
] as const
export type Filter = (typeof filters)[number]
export function overview(
  roster: Pupil[],
  data: { records: Record<string, Assessment>; attendance: Attendance },
  lessonId: string,
  phase: Phase,
) {
  return roster
    .filter((s) => !s.archivedAt)
    .map((student) => {
      const key = assessmentKey(student.id, lessonId, phase)
      const record = data.records[key] ?? emptyAssessment()
      const absent = !!data.attendance[attendanceKey(student.id, lessonId)]
      const academic = completion(record)
      const status = phase === 'inClass' && absent ? ('Absent' as const) : academic
      return {
        student,
        record,
        key,
        academic,
        status,
        absent,
        incomplete: status === 'In progress' || status === 'Not recorded',
      }
    })
}
export type Row = ReturnType<typeof overview>[number]
export function filtered(rows: Row[], filter: Filter, query: string) {
  const search = query.trim().normalize().toLowerCase()
  return rows.filter(
    (r) =>
      (filter === 'All students' ||
        filter === r.status ||
        (filter === 'Absent' && r.absent) ||
        (filter === 'Incomplete' && r.incomplete)) &&
      [r.student.name, r.student.firstName + ' ' + r.student.lastName, r.student.id].some((s) =>
        s.normalize().toLowerCase().includes(search),
      ),
  )
}
export function summary(rows: Row[]) {
  const counts = { Completed: 0, 'In progress': 0, 'Not recorded': 0, Absent: 0 }
  let absences = 0
  for (const row of rows) {
    counts[row.status]++
    if (row.absent) absences++
  }
  const eligible = rows.length - counts.Absent
  return {
    counts,
    total: rows.length,
    eligible,
    absences,
    rate: eligible ? ((100 * counts.Completed) / eligible).toFixed(2) + '%' : 'N/A',
  }
}
