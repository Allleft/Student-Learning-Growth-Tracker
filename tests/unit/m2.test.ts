import { describe, it, expect } from 'vitest'
import { mkdirSync, writeFileSync } from 'node:fs'
import {
  numberLevel,
  difference,
  sameRecord,
  emptyAssessment,
  completion,
  textFields,
  type Level,
} from '../../src/domain/assessment'
import { initialCatalog, recover, validDate } from '../../src/domain/catalog'
import {
  load,
  initialize,
  LEGACY_KEY,
  BACKUP_KEY,
  STORAGE_KEY,
  migrate,
  validSnapshot,
  NAVIGATION_KEY,
} from '../../src/repositories/localStorage'
function evidence(name: string, data: unknown) {
  const path = '.local/m2/migration'
  mkdirSync(path, { recursive: true })
  writeFileSync(path + '/' + name + '.json', JSON.stringify(data, null, 2))
}
const records = Object.fromEntries(
  Array.from({ length: 60 }, (_, i) => [
    'student-' + (Math.floor(i / 2) + 1) + ':5a-lesson-6:' + (i % 2 ? 'afterClass' : 'inClass'),
    {
      independence: (i % 5) + 1,
      number: i % 7 ? (Math.floor(i / 5) % 5) + 1 : null,
      complexity: i % 3 ? 2 : null,
    },
  ]),
)
const selection = {
  classroomId: '5a',
  studentId: 'student-2',
  lessonId: '5a-lesson-6',
  phase: 'afterClass' as const,
}
const old = (version: number) =>
  JSON.stringify({ version, records, ...(version === 1 ? { selection } : {}) })
describe('M2 migration', () => {
  it.each([1, 2])(
    'preserves every original record and null from v%i with verified backup',
    (version) => {
      localStorage.clear()
      const raw = old(version)
      localStorage.setItem(LEGACY_KEY, raw)
      const preview = load(localStorage)
      expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
      const data = initialize(localStorage)
      expect(data).toEqual(preview)
      expect(Object.keys(data.records)).toHaveLength(60)
      for (const [key, record] of Object.entries(records)) {
        expect(data.records[key]).toMatchObject({
          ...record,
          actualNumber: null,
          teacherNotes: '',
          nextStep: '',
          growth: '',
          newNextStep: '',
          sentenceExample: '',
          rubricVersion: 1,
        })
        expect(completion(data.records[key]!)).toBe(
          completion(record as ReturnType<typeof emptyAssessment>),
        )
      }
      expect(data.students.map((s) => s.id)).toEqual(initialCatalog().students.map((s) => s.id))
      expect(data.lessons.map((s) => s.id)).toEqual(initialCatalog().lessons.map((s) => s.id))
      if (version === 1) expect(data.selection).toMatchObject(selection)
      expect(localStorage.getItem(BACKUP_KEY)).toBe(raw)
      expect(localStorage.getItem(LEGACY_KEY)).toBe(raw)
      const stored = localStorage.getItem(STORAGE_KEY)!
      expect(initialize(localStorage).records).toEqual(data.records)
      localStorage.setItem(LEGACY_KEY, old(99))
      expect(initialize(localStorage).records).toEqual(data.records)
      expect(localStorage.getItem(STORAGE_KEY)).toBe(stored)
      evidence('fictional_v' + version + '_input', JSON.parse(raw))
      evidence('migrated_v4_from_v' + version, JSON.parse(stored))
      evidence('comparison_v' + version, {
        before: Object.keys(records).length,
        after: Object.keys(data.records).length,
        matchedKeys: Object.keys(data.records),
        backupVerified: true,
        result: 'PASS',
      })
    },
  )
  it.each([
    'bad json',
    old(9),
    '{"version":2,"records":[]}',
    '{"version":2,"records":{},"records":{}}',
  ])('rejects invalid source %#', (raw) => {
    localStorage.clear()
    localStorage.setItem(LEGACY_KEY, raw)
    expect(() => initialize(localStorage)).toThrow()
    expect(localStorage.getItem(LEGACY_KEY)).toBe(raw)
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })
  it.each(['backup', 'quota', 'readback'])('protects legacy during %s failure', (mode) => {
    const memory = new Map([[LEGACY_KEY, old(2)]])
    const storage = {
      getItem: (key: string) =>
        mode === 'readback' && key === STORAGE_KEY && memory.has(key)
          ? 'broken'
          : (memory.get(key) ?? null),
      setItem: (key: string, value: string) => {
        if ((mode === 'backup' && key === BACKUP_KEY) || (mode === 'quota' && key === STORAGE_KEY))
          throw new DOMException('Full', 'QuotaExceededError')
        memory.set(key, value)
      },
      removeItem: (key: string) => memory.delete(key),
    }
    expect(() => initialize(storage)).toThrow()
    expect(memory.get(LEGACY_KEY)).toBe(old(2))
    expect(memory.has(STORAGE_KEY)).toBe(false)
  })
  it('rejects contradictory counts, unknown IDs and invalid V4 field types', () => {
    const data = migrate(old(2))
    const record = Object.values(data.records)[0]!
    record.actualNumber = 51
    expect(validSnapshot(data)).toBe(false)
    record.actualNumber = null
    record.teacherNotes = 'a'.repeat(4001)
    expect(validSnapshot(data)).toBe(false)
    record.teacherNotes = ''
    data.students[0]!.classroomId = 'missing'
    expect(validSnapshot(data)).toBe(false)
  })
  it('recovers invalid and archived navigation and empty terms without inventing selections', () => {
    const data = migrate(old(1))
    data.students[1]!.archivedAt = new Date().toISOString()
    expect(recover(data, { ...selection, term: 4, compare: true })).toMatchObject({
      studentId: 'student-1',
      lessonId: '',
      compare: true,
    })
    localStorage.clear()
    localStorage.setItem(LEGACY_KEY, old(2))
    sessionStorage.setItem(NAVIGATION_KEY, JSON.stringify({ ...selection, studentId: 'missing' }))
    expect(load(localStorage, sessionStorage).selection.studentId).toBe('student-1')
  })
})
describe('M2 domain', () => {
  it.each([
    [1, 1],
    [3, 1],
    [4, 2],
    [10, 2],
    [11, 3],
    [20, 3],
    [21, 4],
    [50, 4],
    [51, 5],
    [100, 5],
    [101, 5],
    [0, null],
    [-1, null],
    [1.5, null],
    [NaN, null],
    [null, null],
    [Number.MAX_SAFE_INTEGER + 1, null],
  ])('maps %s to %s', (count, level) => expect(numberLevel(count)).toBe(level))
  it.each([
    [1, 5, 4],
    [5, 1, -4],
    [3, 3, 0],
    [null, null, null],
    [1, null, null],
    [null, 5, null],
  ])('compares %s and %s', (a, b, delta) =>
    expect(difference(a as Level | null, b as Level | null)).toBe(delta),
  )
  it.each([...textFields, 'actualNumber'])(
    'detects changes to %s independent of metadata',
    (field) => {
      const a = { ...emptyAssessment(), updatedAt: '2026-02-01' }
      expect(sameRecord(a, { ...a, updatedAt: '2026-02-02' })).toBe(true)
      expect(sameRecord(a, { ...a, [field]: field === 'actualNumber' ? 8 : '中文' })).toBe(false)
    },
  )
  it('validates local calendar dates', () => {
    expect(validDate('2028-02-29')).toBe(true)
    expect(validDate('2026-02-29')).toBe(false)
  })
})
