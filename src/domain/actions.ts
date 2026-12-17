import { labels, numberLevel, type Assessment, type Level } from './assessment'
import type { Catalog, Course, Pupil } from './catalog'

export type Request =
  | { type: 'reset' | 'clear' | 'entire' }
  | { type: 'level'; level: Level | null }
  | { type: 'count'; count: number }
  | { type: 'discard'; target: string }
  | { type: 'attendance'; studentId: string }
  | { type: 'cancelAttendance' }

export function actionCopy(
  action: Request,
  description: string,
  current: Assessment,
  sample = false,
  annual = false,
) {
  switch (action.type) {
    case 'cancelAttendance':
      return {
        title: 'Discard attendance change?',
        message: 'Keep the saved attendance and discard this unsaved action?',
        confirmLabel: 'Discard change',
      }
    case 'reset':
      return {
        title: 'Reset demo data?',
        message:
          (annual
            ? 'Replace the 2026 full-year sample only? Your normal workspace and previous sample will stay unchanged.'
            : sample
              ? 'Replace sample data only? Your normal workspace will stay unchanged.'
              : 'Replace your normal workspace? Sample data will stay unchanged.') +
          ' All edits, pending changes and older active records in this workspace will be removed. The original migration backup will be kept.',
        confirmLabel: 'Reset demo',
      }
    case 'discard':
      return {
        title: 'Discard unavailable draft?',
        message:
          'Remove only the unsaved draft for ' +
          description +
          ' from this tab? Saved learning records will be kept.',
        confirmLabel: 'Discard draft',
      }
    case 'level':
      return {
        title: 'Update Number?',
        message:
          action.level === null
            ? 'Clearing Number also removes the recorded count of ' + current.actualNumber + '.'
            : 'The recorded count of ' +
              current.actualNumber +
              ' does not match ' +
              labels.number[action.level] +
              '.',
        confirmLabel: action.level === null ? 'Clear both' : 'Change level and clear actual number',
      }
    case 'count': {
      const level = numberLevel(action.count)
      if (!level) throw Error('Invalid count')
      return {
        title: 'Count and level differ',
        message:
          'The count of ' +
          action.count +
          ' belongs to ' +
          labels.number[level] +
          '. Update the selected Number level?',
        confirmLabel: 'Update Number level to ' + labels.number[level],
      }
    }
    default: {
      const entire = action.type === 'entire'
      const label = entire ? 'Clear entire assessment' : 'Clear stack selections'
      return {
        title: label + '?',
        message:
          (entire
            ? 'Remove all three levels, the exact count, reflections, example and teacher notes'
            : 'Remove all three levels and the exact count, keeping reflections, example and teacher notes') +
          ' for ' +
          description +
          '? The other phase will be kept.',
        confirmLabel: label,
      }
    }
  }
}
export function activeTarget(data: Catalog, key: string) {
  const [studentId, lessonId] = key.split(':')
  const student = data.students.find((s) => s.id === studentId)
  const lesson = data.lessons.find((l) => l.id === lessonId)
  return (
    !!student &&
    !!lesson &&
    !student.archivedAt &&
    !lesson.archivedAt &&
    student.classroomId === lesson.classroomId
  )
}
export type Entry = Pupil | Course
export type Management =
  | { type: 'create'; item: Entry }
  | { type: 'edit'; baseline: Entry; item: Entry }
  | { type: 'archive' | 'restore'; baseline: Entry }
export const staleForm =
  'This record or editing session has changed. Copy any draft text you need, then close and reopen the form.'
export function sameEntry(a?: Entry, b?: Entry) {
  if (!a || !b) return a === b
  if (a.id !== b.id || a.classroomId !== b.classroomId || a.archivedAt !== b.archivedAt)
    return false
  if ('name' in a)
    return (
      'name' in b && a.firstName === b.firstName && a.lastName === b.lastName && a.name === b.name
    )
  return (
    'topic' in b &&
    a.topic === b.topic &&
    a.date === b.date &&
    a.term === b.term &&
    a.number === b.number
  )
}
// Archive and restore change only the live row's archive timestamp.
export function catalogChange(data: Catalog, action: Management): Entry | undefined {
  const expected = action.type === 'create' ? action.item : action.baseline
  const list = 'name' in expected ? data.students : data.lessons
  const live = list.find((x) => x.id === expected.id)
  if (action.type === 'create')
    return !live && action.item.archivedAt === null ? { ...action.item } : undefined
  if (!live || !sameEntry(live, action.baseline)) return
  if (action.type === 'restore') return live.archivedAt ? { ...live, archivedAt: null } : undefined
  if (live.archivedAt) return
  if (action.type === 'archive') return { ...live, archivedAt: new Date().toISOString() }
  if (action.type !== 'edit') return
  const item = action.item
  if (
    item.id !== live.id ||
    item.classroomId !== live.classroomId ||
    item.archivedAt !== live.archivedAt
  )
    return
  if ('name' in item && 'name' in live)
    return { ...live, firstName: item.firstName, lastName: item.lastName, name: item.name }
  if ('topic' in item && 'topic' in live)
    return { ...live, number: item.number, topic: item.topic, date: item.date, term: item.term }
}
