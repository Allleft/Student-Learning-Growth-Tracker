import { classrooms, lessons, students, type Student, type Lesson } from '../fixtures/demo'
import type { Phase } from './assessment'
export type Pupil = Student & { firstName: string; lastName: string; archivedAt: string | null }
export type Course = Lesson & { archivedAt: string | null }
export type Catalog = {
  classrooms: ((typeof classrooms)[number] & { academicYear: number })[]
  students: Pupil[]
  lessons: Course[]
}
export interface Selection {
  classroomId: string
  studentId: string
  lessonId: string
  phase: Phase
  term?: number
  compare?: boolean
}
export function initialCatalog(): Catalog {
  return {
    classrooms: classrooms.map((c) => ({ ...c, academicYear: 2026 })),
    students: students.map((s) => ({
      ...s,
      firstName: s.name.split(' ')[0] ?? '',
      lastName: s.name.split(' ').slice(1).join(' '),
      archivedAt: null,
    })),
    lessons: lessons.map((l) => ({ ...l, archivedAt: null })),
  }
}
export function validDate(d: string) {
  return (
    typeof d === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(d) &&
    Number.isFinite(Date.parse(d)) &&
    new Date(d + 'T00:00:00Z').toISOString().slice(0, 10) === d
  )
}
export const validTerm = (term: number) => Number.isInteger(term) && term >= 1 && term <= 4
export const activeLessons = (data: Catalog, classId: string, term: number) =>
  data.lessons
    .filter((l) => !l.archivedAt && l.classroomId === classId && l.term === term)
    .sort((a, b) => a.number - b.number)
export function recover(data: Catalog, choice: Selection): Selection {
  const classroomId =
    data.classrooms.find((c) => c.id === choice.classroomId)?.id ?? data.classrooms[0]?.id ?? ''
  const roster = data.students.filter((s) => !s.archivedAt && s.classroomId === classroomId)
  const term = choice.term && validTerm(choice.term) ? choice.term : 1
  const available = activeLessons(data, classroomId, term)
  return {
    classroomId,
    studentId: (roster.find((s) => s.id === choice.studentId) ?? roster[0])?.id ?? '',
    lessonId: (available.find((l) => l.id === choice.lessonId) ?? available[0])?.id ?? '',
    term,
    phase: choice.phase === 'afterClass' ? 'afterClass' : 'inClass',
    compare: choice.compare === true,
  }
}
export function validCatalog(data: Catalog) {
  const id = (s: unknown) => typeof s === 'string' && /^[\w-]+$/.test(s)
  const text = (s: unknown) => typeof s === 'string' && s.trim().length > 0
  const unique = (items: { id: string }[]) =>
    Array.isArray(items) &&
    items.every((x) => x && id(x.id)) &&
    new Set(items.map((x) => x.id)).size === items.length
  if (
    !unique(data.classrooms) ||
    !data.classrooms.length ||
    !unique(data.students) ||
    !unique(data.lessons)
  )
    return false
  const linked = (x: Pupil | Course) =>
    data.classrooms.some((c) => c.id === x.classroomId) &&
    (x.archivedAt === null ||
      (typeof x.archivedAt === 'string' && Number.isFinite(Date.parse(x.archivedAt))))
  return (
    data.classrooms.every(
      (c) =>
        text(c.name) && Number.isSafeInteger(c.academicYear) && Number.isSafeInteger(c.yearLevel),
    ) &&
    data.students.every(
      (s) => linked(s) && text(s.firstName) && text(s.lastName) && text(s.name),
    ) &&
    data.lessons.every(
      (l) =>
        linked(l) &&
        validTerm(l.term) &&
        validDate(l.date) &&
        text(l.topic) &&
        Number.isSafeInteger(l.number) &&
        l.number > 0,
    ) &&
    new Set(data.lessons.map((l) => [l.classroomId, l.term, l.number].join(':'))).size ===
      data.lessons.length
  )
}
