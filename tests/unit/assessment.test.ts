import { describe, expect, it } from 'vitest'
import {
  colors,
  completion,
  emptyAssessment,
  labels,
  lessonComplete,
  levels,
  validAssessment,
} from '../../src/domain/assessment'

describe('paper rubric', () => {
  it('keeps all paper labels and their top-to-bottom order', () => {
    expect(levels).toEqual([5, 4, 3, 2, 1])
    expect(levels.map((level) => labels.independence[level])).toEqual([
      'make it up on the spot',
      'make it up independently',
      'make it up with help',
      'memorise',
      'copy',
    ])
    expect(levels.map((level) => labels.number[level])).toEqual([
      '51-100+',
      '21-50',
      '11-20',
      '4-10',
      '1-3',
    ])
    expect(levels.map((level) => labels.complexity[level])).toEqual([
      'complex conversation',
      'simple conversation',
      'complex sentence',
      'sentence',
      'word',
    ])
    expect(levels.map((level) => colors[level])).toEqual([
      '#C9DAF8',
      '#FFF2CC',
      '#D9EAD3',
      '#F4CCCC',
      '#FCE5CD',
    ])
  })
  it('distinguishes empty, partial, and complete without treating null as level 1', () => {
    expect(completion(emptyAssessment())).toBe('Not recorded')
    expect(completion({ independence: 1, number: null, complexity: null })).toBe('In progress')
    expect(completion({ independence: 1, number: 1, complexity: 1 })).toBe('Completed')
  })
  it('requires both phases to complete a lesson', () => {
    const full = { independence: 2, number: 3, complexity: 2 } as const
    expect(lessonComplete(full, emptyAssessment())).toBe(false)
    expect(lessonComplete(full, full)).toBe(true)
  })
  it.each([
    undefined,
    {},
    { independence: 0, number: 2, complexity: 2 },
    { independence: '2', number: 2, complexity: 2 },
    { independence: 6, number: 2, complexity: 2 },
  ])('rejects malformed assessment %j', (input) => {
    expect(validAssessment(input)).toBe(false)
  })
})
