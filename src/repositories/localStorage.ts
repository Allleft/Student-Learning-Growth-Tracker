import { validAssessment, type Assessment, type Phase } from '../domain/assessment'
import { classrooms, demoRecords, lessons, students } from '../fixtures/demo'

export const STORAGE_KEY = 'stacker.demo.v1'
export const NAVIGATION_KEY = 'stacker.navigation.v1'
export const EDIT_LOCK = 'stacker.assessments.editor'
export interface Selection {
  classroomId: string
  studentId: string
  lessonId: string
  phase: Phase
}
export interface Snapshot {
  version: 1
  records: Record<string, Assessment>
  selection: Selection
}
export interface StoragePort {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}
export const freshSnapshot = (): Snapshot => ({
  version: 1,
  records: demoRecords(),
  selection: {
    classroomId: '5a',
    studentId: 'student-1',
    lessonId: '5a-lesson-3',
    phase: 'inClass',
  },
})

export function validSelection(selection: Selection) {
  return (
    classrooms.some((item) => item.id === selection.classroomId) &&
    students.some(
      (item) => item.id === selection.studentId && item.classroomId === selection.classroomId,
    ) &&
    lessons.some(
      (item) => item.id === selection.lessonId && item.classroomId === selection.classroomId,
    ) &&
    ['inClass', 'afterClass'].includes(selection.phase)
  )
}
export function validSnapshot(value: unknown): value is Snapshot {
  if (!value || typeof value !== 'object') return false
  const data = value as Partial<Snapshot>
  if (
    data.version !== 1 ||
    !data.records ||
    typeof data.records !== 'object' ||
    Array.isArray(data.records) ||
    !data.selection
  )
    return false
  const selection = data.selection
  if (!validSelection(selection)) return false
  return Object.entries(data.records).every(([key, assessment]) => {
    const [studentId, lessonId, phase, extra] = key.split(':')
    const student = students.find((item) => item.id === studentId)
    return (
      extra === undefined &&
      student &&
      lessons.some(
        (lesson) => lesson.id === lessonId && lesson.classroomId === student.classroomId,
      ) &&
      (phase === 'inClass' || phase === 'afterClass') &&
      validAssessment(assessment)
    )
  })
}
export function load(storage: StoragePort, navigation?: StoragePort): Snapshot {
  const raw = storage.getItem(STORAGE_KEY)
  let value: unknown = raw === null ? freshSnapshot() : parseStoredJson(raw)
  // Version 2 separates shared business data from tab-local navigation; v1 remains readable.
  if (
    value &&
    typeof value === 'object' &&
    'version' in value &&
    value.version === 2 &&
    'records' in value
  ) {
    value = { version: 1, records: value.records, selection: freshSnapshot().selection }
  }
  if (!validSnapshot(value))
    throw new Error('Stored data is invalid or uses an unsupported version.')
  if (navigation) {
    const saved = navigation.getItem(NAVIGATION_KEY)
    if (saved !== null) {
      const selection = JSON.parse(saved) as Selection
      if (!selection || !validSelection(selection)) throw new Error('Invalid tab navigation.')
      value.selection = selection
    }
  }
  return value
}
function parseStoredJson(raw: string): unknown {
  const parsed: unknown = JSON.parse(raw)
  // JSON.parse silently keeps the last duplicate key; reject ambiguous assessment snapshots.
  const tokens = raw.match(/"(?:\\.|[^"\\])*"|[{}:,]|\[|\]/g) ?? []
  const objects: Array<Set<string> | null> = []
  for (const [index, token] of tokens.entries()) {
    if (token === '{') objects.push(new Set())
    else if (token === '[') objects.push(null)
    else if (token === '}' || token === ']') objects.pop()
    else if (token.startsWith('"') && tokens[index + 1] === ':') {
      const keys = objects.at(-1)
      const key = JSON.parse(token) as string
      if (keys?.has(key)) throw new Error('Duplicate stored identifier.')
      keys?.add(key)
    }
  }
  return parsed
}
export function save(storage: StoragePort, snapshot: Snapshot) {
  storage.setItem(STORAGE_KEY, JSON.stringify({ version: 2, records: snapshot.records }))
}
export function saveNavigation(storage: StoragePort, selection: Selection) {
  storage.setItem(NAVIGATION_KEY, JSON.stringify(selection))
}
