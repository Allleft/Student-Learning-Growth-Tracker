import {
  validAssessment,
  completeFields,
  numberLevel,
  textFields,
  limitFor,
  dimensions,
  type Assessment,
} from '../domain/assessment'
import {
  initialCatalog,
  recover,
  validCatalog,
  type Catalog,
  type Selection,
} from '../domain/catalog'
import { demoRecords } from '../fixtures/demo'
import { validAttendance, type Attendance } from '../domain/overview'
export type { Selection }
export const STORAGE_KEY = 'stacker.data.v4'
export const V3_KEY = 'stacker.data.v3'
export const LEGACY_KEY = 'stacker.demo.v1'
export const BACKUP_KEY = 'stacker.backup.pre-v4'
export const NAVIGATION_KEY = 'stacker.navigation.v1'
export const EDIT_LOCK = 'stacker.assessments.editor'
export interface Snapshot extends Catalog {
  version: 4
  attendance: Attendance
  records: Record<string, Assessment>
  selection: Selection
}
export interface StoragePort {
  initial?: () => Snapshot
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem?(key: string): void
}
const initial: Selection = {
  classroomId: '5a',
  studentId: 'student-1',
  lessonId: '5a-lesson-3',
  phase: 'inClass',
  term: 1,
  compare: false,
}
export function freshSnapshot(): Snapshot {
  const records = demoRecords()
  Object.assign(records['student-1:5a-lesson-3:inClass'] ?? {}, {
    nextStep: 'I want to make my own sentences with some help.',
    sentenceExample: 'Ringo o tabete mo ii desu ka?',
    teacherNotes: 'Emily recalled the animal names with a picture prompt.',
  })
  Object.assign(records['student-1:5a-lesson-3:afterClass'] ?? {}, {
    growth: 'I can now make more sentences about animals with some help.',
    newNextStep: 'I want to make sentences independently.',
    sentenceExample: 'Neko ga suki desu.',
    teacherNotes: 'Used a sentence independently after practice.',
  })
  return {
    version: 4,
    attendance: {},
    ...initialCatalog(),
    records: normalize(records),
    selection: { ...initial },
  }
}
function normalize(records: Record<string, Assessment>) {
  return Object.fromEntries(
    Object.entries(records).map(([key, value]) => [key, completeFields(value)]),
  )
}
function validRecords(data: Catalog, records: Record<string, Assessment>, legacy = false) {
  if (!records || typeof records !== 'object' || Array.isArray(records)) return false
  const pupils = new Map(data.students.map((s) => [s.id, s.classroomId]))
  const lessons = new Map(data.lessons.map((l) => [l.id, l.classroomId]))
  return Object.entries(records).every(([key, v]) => {
    const [student, lesson, phase, extra] = key.split(':')
    if (
      !student ||
      !lesson ||
      extra !== undefined ||
      !pupils.has(student) ||
      pupils.get(student) !== lessons.get(lesson) ||
      (phase !== 'inClass' && phase !== 'afterClass') ||
      !validAssessment(v)
    )
      return false
    if (legacy) return true
    return (
      v.rubricVersion === 1 &&
      (v.updatedAt === null ||
        (typeof v.updatedAt === 'string' && Number.isFinite(Date.parse(v.updatedAt)))) &&
      (v.actualNumber === null ||
        (typeof v.actualNumber === 'number' &&
          v.number !== null &&
          numberLevel(v.actualNumber) === v.number)) &&
      textFields.every((f) => typeof v[f] === 'string' && v[f].length <= limitFor(f))
    )
  })
}
export function validSnapshot(value: unknown): value is Snapshot {
  if (!value || typeof value !== 'object') return false
  const data = value as Snapshot
  if (
    data.version !== 4 ||
    !validCatalog(data) ||
    !validAttendance(data, data.attendance) ||
    !validRecords(data, data.records) ||
    !data.selection
  )
    return false
  const choice = recover(data, data.selection)
  return (
    choice.studentId === data.selection.studentId &&
    choice.classroomId === data.selection.classroomId &&
    choice.lessonId === data.selection.lessonId &&
    choice.phase === data.selection.phase
  )
}
export function migrate(raw: string): Snapshot {
  const legacy = parseStoredJson(raw) as {
    version: number
    records: Record<string, Assessment>
    selection?: Selection
  }
  if (legacy?.version === 3) {
    const source = legacy as unknown as Catalog & { records: Record<string, Assessment> }
    if (!validCatalog(source) || !validRecords(source, source.records))
      throw Error('Invalid V3 data')
    const { classrooms, students, lessons, records } = source
    return {
      version: 4,
      classrooms,
      students,
      lessons,
      records,
      attendance: {},
      selection: recover(source, initial),
    }
  }
  const catalog = initialCatalog()
  if (!legacy || ![1, 2].includes(legacy.version) || !validRecords(catalog, legacy.records, true))
    throw Error('Unsupported or corrupt legacy data')
  const selection = legacy.version === 1 ? legacy.selection : initial
  if (!selection) throw Error('Missing legacy selection')
  const data: Snapshot = {
    ...catalog,
    version: 4,
    attendance: {},
    selection: recover(catalog, selection),
    records: normalize(
      Object.fromEntries(
        Object.entries(legacy.records).map(([k, v]) => [
          k,
          { independence: v.independence, number: v.number, complexity: v.complexity },
        ]),
      ),
    ),
  }
  if (
    !validSnapshot(data) ||
    Object.keys(data.records).length !== Object.keys(legacy.records).length ||
    Object.entries(legacy.records).some(([k, v]) =>
      dimensions.some((d) => data.records[k]?.[d] !== v[d]),
    )
  )
    throw Error('Migration mismatch')
  return data
}
function decode(raw: string) {
  const data = parseStoredJson(raw) as Snapshot
  if (
    !data ||
    data.version !== 4 ||
    !validCatalog(data) ||
    !validAttendance(data, data.attendance) ||
    !validRecords(data, data.records)
  )
    throw Error('Invalid or unsupported stored data')
  data.selection = recover(data, initial)
  return data
}
export function load(storage: StoragePort, navigation?: StoragePort): Snapshot {
  const raw = storage.getItem(STORAGE_KEY)
  const old = raw === null ? (storage.getItem(V3_KEY) ?? storage.getItem(LEGACY_KEY)) : null
  const data =
    raw !== null
      ? decode(raw)
      : old !== null
        ? migrate(old)
        : (storage.initial?.() ?? freshSnapshot())
  if (navigation) {
    const nav = navigation.getItem(NAVIGATION_KEY)
    if (nav !== null) {
      const selection = JSON.parse(nav)
      if (!selection || typeof selection !== 'object') throw Error('Invalid tab navigation')
      data.selection = recover(data, selection)
    }
  }
  return data
}
// Only the lock holder may initialise or migrate. Older clients cannot overwrite the V4 key.
export function initialize(storage: StoragePort) {
  if (storage.getItem(STORAGE_KEY) !== null) return load(storage)
  const v3 = storage.getItem(V3_KEY)
  const sourceKey = v3 === null ? LEGACY_KEY : V3_KEY
  const raw = v3 ?? storage.getItem(sourceKey)
  const data = raw === null ? (storage.initial?.() ?? freshSnapshot()) : migrate(raw)
  if (raw !== null) {
    const backup = storage.getItem(BACKUP_KEY)
    if (backup !== null && backup !== raw) throw Error('Different backup already exists')
    if (backup === null) storage.setItem(BACKUP_KEY, raw)
    if (
      storage.getItem(BACKUP_KEY) !== raw ||
      storage.getItem(sourceKey) !== raw ||
      storage.getItem(STORAGE_KEY) !== null
    )
      throw Error('Backup verification failed')
  }
  try {
    save(storage, data)
    const saved = load(storage)
    if (JSON.stringify(payload(saved)) !== JSON.stringify(payload(data)))
      throw Error('Verification failed')
  } catch (error) {
    storage.removeItem?.(STORAGE_KEY)
    throw error
  }
  return data
}
function parseStoredJson(raw: string): unknown {
  const parsed: unknown = JSON.parse(raw)
  // A byte-identical round trip guarantees there were no duplicate keys.
  if (JSON.stringify(parsed) === raw) return parsed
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

function payload(data: Snapshot) {
  return {
    version: 4,
    attendance: data.attendance,
    classrooms: data.classrooms,
    students: data.students,
    lessons: data.lessons,
    records: normalize(data.records),
  }
}
export function save(storage: StoragePort, snapshot: Snapshot) {
  const data = payload(snapshot)
  if (
    snapshot.version !== 4 ||
    !validCatalog(data) ||
    !validAttendance(data, data.attendance) ||
    !validRecords(data, data.records)
  )
    throw Error('Invalid data')
  const raw = JSON.stringify(data)
  storage.setItem(STORAGE_KEY, raw)
  if (storage.getItem(STORAGE_KEY) !== raw) throw Error('Write verification failed')
}
export function saveNavigation(storage: StoragePort, selection: Selection) {
  storage.setItem(NAVIGATION_KEY, JSON.stringify(selection))
}
