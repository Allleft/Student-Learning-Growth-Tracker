import { describe, it, expect } from 'vitest'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { fullYear, fixtureVersion, profile, seed } from '../../src/fixtures/fullYear'
import { extended } from '../../src/fixtures/extended'
import { freshSnapshot, validSnapshot, save } from '../../src/repositories/localStorage'
import { courses, progress, classAnalysis } from '../../src/domain/analytics'
import { numberLevel, dimensions } from '../../src/domain/assessment'

const year = fullYear(freshSnapshot())
const all = { mode: 'all', term: 1, start: '', end: '' } as const
const dir = '.local/rc2/dataset/'
function emit(name: string, value: unknown) {
  mkdirSync(dir, { recursive: true })
  writeFileSync(
    dir + name + '.json',
    typeof value === 'string' ? value : JSON.stringify(value, null, 2),
  )
}
const digest = (value: string) => createHash('sha256').update(value).digest('hex')
function payload() {
  let raw = ''
  save(
    {
      getItem: () => raw,
      setItem: (_, s) => {
        raw = s
      },
    },
    fullYear(freshSnapshot()),
  )
  return raw
}
describe('RC.2 full-year fixture', () => {
  it('reproduces identical saved bytes without mutating the existing fixtures', () => {
    const old = JSON.stringify(extended(freshSnapshot())),
      normal = JSON.stringify(freshSnapshot())
    const first = payload(),
      second = payload()
    expect(digest(first)).toBe(digest(second))
    expect(JSON.stringify(extended(freshSnapshot()))).toBe(old)
    expect(JSON.stringify(freshSnapshot())).toBe(normal)
    expect(validSnapshot(year)).toBe(true)
    emit('full_year_sample', first)
    emit('generation_parameters', {
      seed,
      fixtureVersion,
      hashes: [digest(first), digest(second)],
      profiles: Object.fromEntries(year.students.map((s, i) => [s.id, profile(i)])),
    })
  })
  it('has a full calendar for every class and every profile type in each', () => {
    expect(year.students).toHaveLength(85)
    expect(year.lessons).toHaveLength(96)
    for (const [i, c] of year.classrooms.entries()) {
      const students = year.students.filter((s) => s.classroomId === c.id)
      expect(students).toHaveLength([30, 28, 27][i]!)
      expect(new Set(students.map((s) => profile(year.students.indexOf(s)).kind)).size).toBe(12)
      const lessons = courses(year, c.id, all)
      expect(lessons).toHaveLength(32)
      for (let term = 1; term <= 4; term++)
        expect(lessons.filter((l) => l.term === term)).toHaveLength(8)
      expect(lessons.every((l) => ![0, 6].includes(new Date(l.date).getUTCDay()))).toBe(true)
    }
  })
  it('retains the Animals case and each featured classroom trajectory', () => {
    for (const phase of ['inClass', 'afterClass']) {
      const key = 'student-1:5a-lesson-3:' + phase
      expect(year.records[key]).toEqual(freshSnapshot().records[key])
    }
    const endpoints = [
      '221454',
      '443555',
      '231353',
      '111232',
      '121444',
      '232454',
      '313425',
      '122244',
    ]
    for (const [index, code] of endpoints.entries()) {
      const levels = [1, 32].flatMap((i) =>
        dimensions.map(
          (d) => year.records['student-' + (index + 1) + ':5a-lesson-' + i + ':inClass']![d],
        ),
      )
      expect(levels.join('')).toBe(code)
    }
  })
  it('matches every exact count and retains edge and interval-only observations', () => {
    const counts = new Set()
    for (const r of Object.values(year.records))
      if (r.actualNumber != null) {
        expect(numberLevel(r.actualNumber)).toBe(r.number)
        counts.add(r.actualNumber)
      }
    for (const n of [1, 3, 4, 10, 11, 20, 21, 50, 51]) expect(counts.has(n)).toBe(true)
    expect(Object.values(year.records).some((r) => r.number && !r.actualNumber)).toBe(true)
  })
  it('preserves classroom gaps, makeup and the final review queue', () => {
    expect(Object.keys(year.attendance).length / 2720).toBeGreaterThan(0.04)
    expect(Object.keys(year.attendance).length / 2720).toBeLessThan(0.08)
    const lesson = year.lessons[31]!
    const result = classAnalysis(year, lesson, 'inClass')
    expect(result.metrics.absences).toBeGreaterThan(0)
    for (const status of ['Completed', 'Not recorded', 'In progress'] as const)
      expect(result.metrics.counts[status]).toBeGreaterThan(0)
    expect(year.attendance['student-9:5a-lesson-4']).toBeDefined()
    expect(year.records['student-9:5a-lesson-4:afterClass']?.number).toBeTruthy()
  })
  it('exports the exact contributing IDs from yearly progress and class analytics for independent checks', () => {
    const output: Record<string, unknown> = {}
    for (const s of year.students) {
      const result = progress(year, s, courses(year, s.classroomId, all))
      expect(result.rows).toHaveLength(32)
      for (const c of result.changes) {
        output[s.id + ':' + c.dimension] = Object.fromEntries(
          Object.entries(c.groups).map(([k, rows]) => [k, rows.map((r) => r.lesson.id)]),
        )
      }
    }
    for (const l of year.lessons)
      for (const phase of ['inClass', 'afterClass'] as const) {
        const result = classAnalysis(year, l, phase)
        for (const d of result.distributions) {
          expect(d.valid + d.excluded.length + d.missing.length).toBe(result.rows.length)
          output[l.id + ':' + phase + ':' + d.dimension] = Object.fromEntries(
            d.tiers.map((t) => [t.value, t.rows.map((r) => r.student.id)]),
          )
        }
      }
    expect(Object.keys(output)).toHaveLength(831)
    emit('analytics_observed', output)
  })
})
