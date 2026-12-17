import { describe, it, expect, beforeEach } from 'vitest'
import { mkdirSync, writeFileSync } from 'node:fs'
import {
  overview,
  summary,
  filtered,
  validAttendance,
  type Attendance,
} from '../../src/domain/overview'
import {
  freshSnapshot,
  initialize,
  STORAGE_KEY,
  V3_KEY,
  BACKUP_KEY,
  load,
  validSnapshot,
} from '../../src/repositories/localStorage'
import { completeFields } from '../../src/domain/assessment'
import { catalogChange } from '../../src/domain/actions'

const time = '2026-12-17T00:00:00.000Z'
const marker = {
  studentId: 'student-1',
  lessonId: '5a-lesson-3',
  status: 'absent' as const,
  updatedAt: time,
}
const key = 'student-1:5a-lesson-3'
function legacy() {
  const data = freshSnapshot()
  data.students.push({ ...data.students[0]!, id: 'dynamic', archivedAt: time })
  data.lessons.push({ ...data.lessons[0]!, id: 'new', term: 3, archivedAt: time })
  data.records['dynamic:new:inClass'] = completeFields({
    independence: 2,
    number: 2,
    complexity: null,
    actualNumber: 8,
    teacherNotes: '中文 · notes',
    nextStep: '試す',
    sentenceExample: '日本語',
    updatedAt: time,
  })
  data.records['dynamic:new:afterClass'] = completeFields({
    independence: 3,
    number: 3,
    complexity: 4,
    growth: '進歩',
    newNextStep: '中文',
    updatedAt: time,
  })
  return {
    version: 3,
    students: data.students,
    lessons: data.lessons,
    classrooms: data.classrooms,
    records: data.records,
  }
}
beforeEach(() => localStorage.clear())
describe('V4 migration and attendance integrity', () => {
  it('retains every V3 field, verifies raw backup and isolates later legacy writes', () => {
    const source = legacy(),
      raw = JSON.stringify(source)
    localStorage.setItem(V3_KEY, raw)
    expect(load(localStorage).attendance).toEqual({})
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
    initialize(localStorage)
    const output = JSON.parse(localStorage.getItem(STORAGE_KEY)!)
    expect(output).toEqual({ ...source, version: 4, attendance: {} })
    expect(localStorage.getItem(V3_KEY)).toBe(raw)
    expect(localStorage.getItem(BACKUP_KEY)).toBe(raw)
    localStorage.setItem(V3_KEY, '{}')
    expect(initialize(localStorage).records).toEqual(source.records)
    const path = '.local/m3/migration/'
    mkdirSync(path, { recursive: true })
    for (const [name, data] of Object.entries({
      fictional_v3_input: source,
      migrated_output: output,
      migration_comparison: {
        before: Object.keys(source.records).length,
        after: Object.keys(output.records).length,
        allFieldsEqual: true,
        backupVerified: true,
        ids: Object.keys(source.records),
      },
    }))
      writeFileSync(path + name + '.json', JSON.stringify(data, null, 2))
  })
  it.each(['quota', 'backup', 'readback'])('preserves V3 after %s failure', (mode) => {
    const raw = JSON.stringify(legacy())
    const map = new Map([[V3_KEY, raw]])
    expect(() =>
      initialize({
        getItem: (k) =>
          mode === 'readback' && k === STORAGE_KEY && map.has(k) ? '{}' : (map.get(k) ?? null),
        setItem(k, v) {
          if (k === (mode === 'backup' ? BACKUP_KEY : mode === 'quota' ? STORAGE_KEY : ''))
            throw Error('quota')
          map.set(k, v)
        },
        removeItem: (k) => map.delete(k),
      }),
    ).toThrow()
    expect(map.get(V3_KEY)).toBe(raw)
    expect(map.has(STORAGE_KEY)).toBe(false)
  })
  it.each([
    '{',
    '{"version":7}',
    JSON.stringify(legacy()).replace('"version":3', '"version":3,"version":3'),
  ])('rejects corrupt V3 input %#', (raw) => {
    localStorage.setItem(V3_KEY, raw)
    expect(() => initialize(localStorage)).toThrow()
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })
  it('rejects duplicate absence keys and future data without fallback', () => {
    const raw = JSON.stringify(freshSnapshot()).replace(
      '"attendance":{}',
      '"attendance":{"' +
        key +
        '":' +
        JSON.stringify(marker) +
        ',"' +
        key +
        '":' +
        JSON.stringify(marker) +
        '}',
    )
    localStorage.setItem(STORAGE_KEY, raw)
    expect(() => initialize(localStorage)).toThrow()
    expect(localStorage.getItem(STORAGE_KEY)).toBe(raw)
  })
  it.each([
    { studentId: 'unknown' },
    { lessonId: 'unknown' },
    { lessonId: '5b-lesson-1' },
    { status: 'present' },
    { updatedAt: 'bad' },
  ])('rejects invalid absence %j', (patch) => {
    const a = { ...marker, ...patch }
    expect(
      validAttendance(freshSnapshot(), { [a.studentId + ':' + a.lessonId]: a } as Attendance),
    ).toBe(false)
  })
  it('rejects wrong key', () =>
    expect(validAttendance(freshSnapshot(), { invalid: marker })).toBe(false))
  it.each(['student', 'lesson'])(
    'archive and restore %s without losing attendance or grades',
    (kind) => {
      const d = freshSnapshot()
      d.attendance[key] = marker
      const item = kind === 'student' ? d.students[0]! : d.lessons[2]!
      const original = { ...item }
      Object.assign(item, catalogChange(d, { type: 'archive', baseline: original }))
      expect(item.archivedAt).toBeTruthy()
      d.selection.studentId = 'student-2'
      d.selection.lessonId = '5a-lesson-1'
      expect(validSnapshot(d)).toBe(true)
      Object.assign(item, catalogChange(d, { type: 'restore', baseline: item }))
      expect(item).toEqual(original)
      expect(d.attendance[key]).toEqual(marker)
      expect(d.records).toEqual(freshSnapshot().records)
    },
  )
})
describe('active class metrics', () => {
  const d = freshSnapshot()
  const list = d.students.filter((s) => s.classroomId === '5a')
  d.attendance[key] = marker
  const rows = overview(list, d, marker.lessonId, 'inClass')
  it('keeps the work underneath the absence', () => {
    expect(rows[0]).toMatchObject({ academic: 'Completed', status: 'Absent', incomplete: false })
    expect(summary(rows).eligible).toBe(29)
    expect(Object.values(summary(rows).counts).reduce((a, b) => a + b)).toBe(30)
  })
  it('keeps makeup work in the denominator', () => {
    const after = overview(list, d, marker.lessonId, 'afterClass')
    expect(after[0]?.status).toBe('Completed')
    expect(summary(after)).toMatchObject({ eligible: 30, absences: 1 })
  })
  it.each([
    'Completed',
    'In progress',
    'Not recorded',
    'Absent',
    'Incomplete',
    'All students',
  ] as const)('filters %s without changing order', (filter) => {
    const selected = filtered(rows, filter, '')
    expect(selected.length).toBeGreaterThan(0)
    expect(selected).toEqual(
      rows.filter(
        (r) =>
          filter === 'All students' ||
          r.status === filter ||
          (filter === 'Incomplete' && r.incomplete),
      ),
    )
  })
  it('supports Unicode and namesakes by ID', () => {
    const names = overview(
      list.slice(0, 2).map((x) => ({ ...x, name: '陈 Éva' })),
      d,
      marker.lessonId,
      'inClass',
    )
    expect(filtered(names, 'All students', '陈 e\u0301V')).toHaveLength(2)
    expect(filtered(names, 'All students', 'student-2')[0]?.student.id).toBe('student-2')
  })
  it('excludes archived students and handles no eligible students', () => {
    expect(overview([{ ...list[0]!, archivedAt: time }], d, marker.lessonId, 'inClass')).toEqual([])
    expect(summary([]).rate).toBe('N/A')
    expect(summary(rows.slice(0, 1)).rate).toBe('N/A')
  })
  it('counts fully completed classes', () =>
    expect(summary(rows.filter((r) => r.status === 'Completed')).rate).toBe('100.00%'))
})
