import {
  assessmentKey,
  completion,
  dimensions,
  emptyAssessment,
  lessonComplete,
  levels,
  type Dimension,
  type Level,
  type Phase,
} from '../assessment'
import { validDate, type Course, type Pupil } from '../catalog'
import { attendanceKey, overview, summary } from '../overview'
import type { Snapshot } from '../../repositories/localStorage'

export const phases: Phase[] = ['inClass', 'afterClass']
export const phaseNames = { inClass: 'In Class', afterClass: 'After Class' }
export type Range = { mode: 'term' | 'all' | 'custom'; term: number; start: string; end: string }
export function validRange(r: Range) {
  return r.mode !== 'custom' || (validDate(r.start) && validDate(r.end) && r.start <= r.end)
}
export function courses(data: Snapshot, classId: string, r: Range) {
  if (!validRange(r)) return []
  return data.lessons
    .filter(
      (l) =>
        !l.archivedAt &&
        l.classroomId === classId &&
        (r.mode === 'term'
          ? l.term === r.term
          : r.mode === 'custom'
            ? l.date >= r.start && l.date <= r.end
            : true),
    )
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        a.term - b.term ||
        a.number - b.number ||
        (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
    )
}
export function observe(data: Snapshot, student: Pupil, lesson: Course) {
  const read = (phase: Phase) =>
    data.records[assessmentKey(student.id, lesson.id, phase)] ?? emptyAssessment()
  const absent = !!data.attendance[attendanceKey(student.id, lesson.id)]
  const inClass = read('inClass'),
    afterClass = read('afterClass')
  return { student, lesson, absent, inClass, afterClass }
}
export type Observation = ReturnType<typeof observe>
export function level(row: Observation, phase: Phase, d: Dimension) {
  return phase === 'inClass' && row.absent ? null : row[phase][d]
}
export const directions = ['Higher', 'Same', 'Lower'] as const
export type Direction = (typeof directions)[number]
export function delta(row: Observation, d: Dimension) {
  const before = level(row, 'inClass', d),
    after = row.afterClass[d]
  return before === null || after === null ? null : after - before
}
export function paired(rows: Observation[]) {
  return dimensions.map((d) => {
    const groups: Record<Direction, Observation[]> = { Higher: [], Same: [], Lower: [] }
    let comparable = 0
    for (const row of rows) {
      const change = delta(row, d)
      if (change === null) continue
      comparable++
      groups[change > 0 ? 'Higher' : change < 0 ? 'Lower' : 'Same'].push(row)
    }
    return { dimension: d, groups, comparable }
  })
}
export function progress(data: Snapshot, student: Pupil, lessons: Course[]) {
  const rows = student.archivedAt
    ? []
    : lessons
        .filter((l) => !l.archivedAt && l.classroomId === student.classroomId)
        .map((l) => observe(data, student, l))
  const newest = [...rows].reverse()
  const latest = (phase: Phase) =>
    dimensions.map((d) => ({ dimension: d, row: newest.find((r) => level(r, phase, d) !== null) }))
  return {
    rows,
    latest,
    changes: paired(rows),
    metrics: {
      lessons: rows.length,
      inClass: rows.filter((r) => !r.absent && completion(r.inClass) === 'Completed').length,
      afterClass: rows.filter((r) => completion(r.afterClass) === 'Completed').length,
      full: rows.filter((r) => lessonComplete(r.inClass, r.afterClass)).length,
      absent: rows.filter((r) => r.absent).length,
      retainedComplete: rows.filter((r) => r.absent && lessonComplete(r.inClass, r.afterClass))
        .length,
    },
  }
}
export function distribution(rows: Observation[], phase: Phase, d: Dimension) {
  const groups: Record<Level, Observation[]> = { 1: [], 2: [], 3: [], 4: [], 5: [] }
  const excluded: Observation[] = [],
    missing: Observation[] = []
  for (const row of rows) {
    const value = level(row, phase, d)
    if (row.absent && phase === 'inClass') excluded.push(row)
    else if (value === null) missing.push(row)
    else groups[value].push(row)
  }
  const valid = rows.length - excluded.length - missing.length
  return {
    dimension: d,
    valid,
    missing,
    excluded,
    absent: rows.filter((r) => r.absent).length,
    tiers: levels.map((value) => ({
      value,
      rows: groups[value],
      count: groups[value].length,
      ratio: valid ? groups[value].length / valid : null,
    })),
  }
}
export function classRows(data: Snapshot, lesson: Course) {
  return lesson.archivedAt
    ? []
    : data.students
        .filter((s) => !s.archivedAt && s.classroomId === lesson.classroomId)
        .map((s) => observe(data, s, lesson))
}
export function classAnalysis(data: Snapshot, lesson: Course, phase: Phase) {
  const rows = classRows(data, lesson)
  return {
    rows,
    metrics: summary(
      overview(
        rows.map((r) => r.student),
        data,
        lesson.id,
        phase,
      ),
    ),
    changes: paired(rows),
    distributions: dimensions.map((d) => distribution(rows, phase, d)),
  }
}
