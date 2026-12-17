export type Level = 1 | 2 | 3 | 4 | 5
export type Dimension = 'independence' | 'number' | 'complexity'
export type Phase = 'inClass' | 'afterClass'
export type AssessmentView = Phase | 'compare'
export const textFields = [
  'nextStep',
  'growth',
  'newNextStep',
  'sentenceExample',
  'teacherNotes',
] as const
export type TextField = (typeof textFields)[number]
export type Assessment = Record<Dimension, Level | null> &
  Partial<Record<TextField, string>> & {
    actualNumber?: number | null
    updatedAt?: string | null
    rubricVersion?: 1
  }
export function numberLevel(n: number | null): Level | null {
  if (n === null || !Number.isSafeInteger(n) || n < 1) return null
  return n <= 3 ? 1 : n <= 10 ? 2 : n <= 20 ? 3 : n <= 50 ? 4 : 5
}
export const limitFor = (field: TextField) => (field === 'teacherNotes' ? 4000 : 2000)
export function difference(before: Level | null, after: Level | null) {
  return before === null || after === null ? null : after - before
}
export function sameRecord(a?: Assessment, b?: Assessment) {
  if (!a || !b) return a === b
  return (
    dimensions.every((d) => a[d] === b[d]) &&
    (a.actualNumber ?? null) === (b.actualNumber ?? null) &&
    textFields.every((f) => (a[f] ?? '') === (b[f] ?? ''))
  )
}
export function completeFields(value: Assessment): Assessment {
  return {
    actualNumber: null,
    nextStep: '',
    growth: '',
    newNextStep: '',
    sentenceExample: '',
    teacherNotes: '',
    updatedAt: null,
    rubricVersion: 1,
    ...value,
  }
}
export type Completion = 'Not recorded' | 'In progress' | 'Completed'

export const dimensions: Dimension[] = ['independence', 'number', 'complexity']
export const levels: Level[] = [5, 4, 3, 2, 1]
export const titles: Record<Dimension, string> = {
  independence: 'Independence',
  number: 'Number',
  complexity: 'Complexity',
}
export const labels: Record<Dimension, Record<Level, string>> = {
  independence: {
    5: 'make it up on the spot',
    4: 'make it up independently',
    3: 'make it up with help',
    2: 'memorise',
    1: 'copy',
  },
  number: { 5: '51-100+', 4: '21-50', 3: '11-20', 2: '4-10', 1: '1-3' },
  complexity: {
    5: 'complex conversation',
    4: 'simple conversation',
    3: 'complex sentence',
    2: 'sentence',
    1: 'word',
  },
}
export const colors: Record<Level, string> = {
  5: '#C9DAF8',
  4: '#FFF2CC',
  3: '#D9EAD3',
  2: '#F4CCCC',
  1: '#FCE5CD',
}
export const widths: Record<Level, string> = {
  5: '70%',
  4: '77.5%',
  3: '85%',
  2: '92.5%',
  1: '100%',
}
export function labelLines(dimension: Dimension, level: Level): string[] {
  const label = labels[dimension][level]
  if (dimension === 'independence' && level >= 3) return ['make it up', label.slice(11)]
  if (dimension === 'complexity' && level >= 3) return label.split(' ')
  return [label]
}
export const emptyAssessment = (): Assessment => ({
  independence: null,
  number: null,
  complexity: null,
})
export function completion(assessment: Assessment): Completion {
  const count = dimensions.filter((dimension) => assessment[dimension] !== null).length
  return count === 3 ? 'Completed' : count === 0 ? 'Not recorded' : 'In progress'
}
export function lessonComplete(inClass: Assessment, afterClass: Assessment) {
  return completion(inClass) === 'Completed' && completion(afterClass) === 'Completed'
}
export const assessmentKey = (studentId: string, lessonId: string, phase: Phase) =>
  `${studentId}:${lessonId}:${phase}`
export function validAssessment(value: unknown): value is Assessment {
  if (typeof value !== 'object' || value === null) return false
  const record = value as Record<string, unknown>
  return dimensions.every(
    (dimension) => record[dimension] === null || levels.includes(record[dimension] as Level),
  )
}
