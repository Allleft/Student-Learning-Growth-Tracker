import { it, expect, describe } from 'vitest'
import { mkdirSync, writeFileSync } from 'node:fs'
import {
  classAnalysis,
  classRows,
  courses,
  delta,
  directions,
  distribution,
  level,
  progress,
  validRange,
  phases,
} from '../../src/domain/analytics'
import { dimensions } from '../../src/domain/assessment'
import { freshSnapshot, validSnapshot } from '../../src/repositories/localStorage'
import { extended } from '../../src/fixtures/extended'
import { individual, individualExpected, classroom, distributionExpected } from '../fixtures/m4'

function output(folder: string, name: string, value: unknown) {
  const path = '.local/m4/' + folder
  mkdirSync(path, { recursive: true })
  writeFileSync(path + '/' + name + '.json', JSON.stringify(value, null, 2))
}
const range = { mode: 'term' as const, term: 1, start: '2026-02-10', end: '2026-02-24' }
const d = individual()
const stats = progress(d, d.students[0]!, courses(d, '5a', range))
describe('hand-calculated individual series', () => {
  it('checks paired contributors and percentages', () => {
    const c = stats.changes[0]!
    const ids = directions.map((dir) => c.groups[dir].map((r) => r.lesson.number))
    const pct = ids.map((a) => (100 * a.length) / c.comparable)
    expect(c.comparable).toBe(5)
    expect(ids).toEqual([[1, 3, 8], [2], [4]])
    expect(pct).toEqual([60, 20, 20])
    expect(stats.changes[1]!.comparable).toBe(0)
    output('fixtures', 'individual_growth_input', d)
    output('fixtures', 'individual_growth_expected', individualExpected)
    output('verification', 'paired_growth_results', {
      ids,
      pct,
      comparable: c.comparable,
      keys: directions.map((dir) => c.groups[dir].map((r) => r.lesson.id)),
    })
  })
  it('excludes absent in class only and preserves a gap', () => {
    const values = phases.map((p) => stats.rows.map((r) => level(r, p, 'independence')))
    expect(values).toEqual([individualExpected.inClass, individualExpected.afterClass])
    expect(stats.rows[6]!.inClass.independence).toBe(4)
    expect(delta(stats.rows[6]!, 'independence')).toBeNull()
    expect(delta(stats.rows[3]!, 'independence')).toBe(-1)
    output('verification', 'missing_data_results', { values, retained: stats.rows[6] })
  })
  it('one student and one lesson with retained work', () => {
    const a = progress(d, d.students[0]!, [d.lessons[6]!])
    expect(a.metrics).toMatchObject({ lessons: 1, absent: 1, inClass: 0 })
    expect(a.latest('inClass')[0]?.row).toBeUndefined()
    expect(a.latest('afterClass')[0]?.row?.afterClass.independence).toBe(5)
  })
  it('latest levels use their own lessons and skip empty dimensions', () => {
    const data = individual()
    data.records['student-1:5a-lesson-4:inClass']!.number = 2
    const latest = progress(data, data.students[0]!, data.lessons).latest('inClass')
    expect(latest.map((v) => v.row?.lesson.number)).toEqual([8, 4, undefined])
  })
  it('orders by lesson dates, terms, numbers and IDs independently of edits', () => {
    const data = individual()
    data.lessons.reverse()
    data.lessons[0]!.date = '2026-01-01'
    data.lessons[1]!.date = '2026-01-01'
    data.lessons[1]!.term = 2
    const ordered = courses(data, '5a', { ...range, mode: 'all' })
    expect(ordered.map((l) => l.number)).toEqual([8, 7, 1, 2, 3, 4, 5, 6])
    expect(courses(data, '5a', range)).toHaveLength(7)
  })
  it('includes both endpoints and multiple lessons on a date', () => {
    expect(courses(d, '5a', { ...range, mode: 'custom' }).map((l) => l.number)).toEqual([
      2, 3, 4, 5,
    ])
  })
  it.each(['2026-02-30', 'invalid', '2026-04-01', ''])('rejects start %s', (start) => {
    const filter = { ...range, mode: 'custom' as const, start }
    expect(validRange(filter)).toBe(false)
    expect(courses(d, '5a', filter)).toEqual([])
  })
  it('archived lessons and student do not contribute', () => {
    const data = individual()
    data.lessons.forEach((l) => (l.archivedAt = '2026-01-01'))
    expect(courses(data, '5a', range)).toEqual([])
    expect(progress(d, { ...d.students[0]!, archivedAt: '2026-01-01' }, d.lessons).rows).toEqual([])
  })
})
describe('independent denominators', () => {
  const data = classroom(),
    l = data.lessons[2]!
  for (const phase of phases)
    it('matches exact counts and IDs for ' + phase, () => {
      const a = classAnalysis(data, l, phase)
      for (const dist of a.distributions) {
        expect([...dist.tiers].reverse().map((v) => v.count)).toEqual(
          distributionExpected[phase][dist.dimension],
        )
        expect(dist.valid + dist.excluded.length + dist.missing.length).toBe(30)
        expect(dist.tiers.reduce((n, v) => n + v.rows.length, 0)).toBe(dist.valid)
      }
      const v = a.distributions[0]!
      if (phase === 'inClass') {
        expect(v.valid).toBe(26)
        expect(v.missing).toHaveLength(2)
        expect(v.excluded).toHaveLength(2)
        expect(v.tiers[2]!.ratio).toBeCloseTo(10 / 26)
        expect(v.tiers[2]!.rows.map((r) => r.student.id)).toEqual(
          distributionExpected.level3.map((i) => 'student-' + i),
        )
        expect(a.metrics.eligible).toBe(28)
      } else {
        expect(v.valid).toBe(27)
        expect(v.missing).toHaveLength(3)
        expect(v.excluded).toHaveLength(0)
        expect(a.metrics.eligible).toBe(30)
        expect(v.tiers[2]!.rows.filter((r) => r.absent)).toHaveLength(2)
      }
    })
  it('retains different valid sets, compares the same students and preserves exact counts', () => {
    const a = classAnalysis(data, l, 'inClass')
    expect(a.changes.map((c) => c.comparable)).toEqual([25, 24, 22])
    expect(a.changes[0]?.groups.Higher).toHaveLength(7)
    expect(a.changes[0]?.groups.Lower).toHaveLength(8)
    expect(a.rows[0]?.inClass.actualNumber).toBe(8)
    const collect = (rows: typeof a.rows) => rows.map((r) => r.student.id)
    output('fixtures', 'class_distribution_input', data)
    output('fixtures', 'class_distribution_expected', distributionExpected)
    output(
      'verification',
      'distribution_results',
      Object.fromEntries(
        phases.map((p) => [
          p,
          classAnalysis(data, l, p).distributions.map((x) => ({
            dimension: x.dimension,
            valid: x.valid,
            missing: collect(x.missing),
            excluded: collect(x.excluded),
            levels: x.tiers.map((v) => ({
              value: v.value,
              count: v.count,
              ids: collect(v.rows),
              ratio: v.ratio,
            })),
          })),
        ]),
      ),
    )
  })
  it.each(['absent', 'empty', 'archived', 'text'])('handles no data for %s', (kind) => {
    const x = classroom()
    if (kind === 'empty' || kind === 'text') x.records = {}
    if (kind === 'text')
      x.records['student-1:5a-lesson-3:inClass'] = {
        independence: null,
        number: null,
        complexity: null,
        teacherNotes: 'Only text',
      }
    if (kind === 'absent')
      for (const s of x.students)
        x.attendance[s.id + ':' + l.id] = {
          studentId: s.id,
          lessonId: l.id,
          status: 'absent',
          updatedAt: l.date,
        }
    const a = classAnalysis(x, kind === 'archived' ? { ...l, archivedAt: l.date } : l, 'inClass')
    for (const v of a.distributions) {
      expect(v.valid).toBe(0)
      expect(v.tiers.every((t) => t.ratio === null)).toBe(true)
    }
    if (kind === 'absent' || kind === 'archived') expect(a.metrics.rate).toBe('N/A')
  })
  it('keeps namesakes distinct and excludes archived students', () => {
    const x = classroom()
    x.students.forEach((s) => (s.name = 'Same Name'))
    x.students[2]!.archivedAt = l.date
    expect(new Set(classRows(x, l).map((r) => r.student.id)).size).toBe(29)
  })
  it('all equal values belong to one tier', () => {
    const v = distribution(classRows(data, l), 'afterClass', 'independence')
    expect(v.tiers[2]?.ratio).toBe(1)
  })
})
it('deterministic extended data preserves the original two Emily records and all invariants', () => {
  const data = extended(freshSnapshot())
  expect(validSnapshot(data)).toBe(true)
  expect(data).toEqual(extended(freshSnapshot()))
  const original = freshSnapshot()
  for (const p of phases) {
    const k = 'student-1:5a-lesson-3:' + p
    expect(data.records[k]).toEqual(original.records[k])
  }
  for (const student of data.students) {
    const a = progress(data, student, courses(data, student.classroomId, { ...range, mode: 'all' }))
    expect(a.rows).toHaveLength(16)
    for (const c of a.changes)
      expect(directions.reduce((n, dir) => n + c.groups[dir].length, 0)).toBe(c.comparable)
  }
  for (const l of data.lessons)
    for (const p of phases)
      for (const dim of dimensions) {
        const rows = classRows(data, l),
          dist = distribution(rows, p, dim)
        expect(dist.valid + dist.missing.length + dist.excluded.length).toBe(rows.length)
      }
})
