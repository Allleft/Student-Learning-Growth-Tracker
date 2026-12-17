import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, disposePinia, setActivePinia, type Pinia } from 'pinia'
import {
  freshSnapshot,
  load,
  save,
  saveNavigation,
  STORAGE_KEY,
  validSnapshot,
} from '../../src/repositories/localStorage'
import { useTracker } from '../../src/stores/tracker'

let pinia: Pinia
async function editableTracker() {
  const store = useTracker()
  await store.startEditing()
  return store
}
afterEach(() => {
  disposePinia(pinia)
  vi.unstubAllGlobals()
})
beforeEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
  sessionStorage.clear()
  vi.stubGlobal('navigator', {
    locks: {
      request: (...args: [string, LockOptions, LockGrantedCallback<unknown>]) =>
        Promise.resolve(args[2]({} as Lock)),
    },
  })
  pinia = createPinia()
  setActivePinia(pinia)
})
describe('versioned storage', () => {
  it('round-trips a partial record and the current navigation selection', async () => {
    const data = freshSnapshot()
    data.records['student-1:5a-lesson-3:inClass'] = {
      independence: 3,
      number: null,
      complexity: null,
    }
    data.selection.phase = 'afterClass'
    save(localStorage, data)
    saveNavigation(sessionStorage, data.selection)
    expect(load(localStorage, sessionStorage)).toMatchObject(data)
  })
  it('rejects unsupported versions without overwriting data', async () => {
    localStorage.setItem(STORAGE_KEY, '{"version":2}')
    expect(() => load(localStorage)).toThrow()
    expect(localStorage.getItem(STORAGE_KEY)).toBe('{"version":2}')
  })
  it('rejects corrupt JSON and cross-class records', async () => {
    localStorage.setItem(STORAGE_KEY, 'invalid')
    expect(() => load(localStorage)).toThrow()
    const data = freshSnapshot()
    data.records['student-1:5b-lesson-1:inClass'] = { independence: 1, number: 1, complexity: 1 }
    expect(validSnapshot(data)).toBe(false)
  })
  it('rejects mismatched navigation selections', async () => {
    const data = freshSnapshot()
    data.selection.studentId = 'student-31'
    expect(validSnapshot(data)).toBe(false)
  })
  it('propagates unavailable storage and quota errors', async () => {
    const storage = {
      getItem: () => {
        throw new Error('Unavailable')
      },
      setItem: () => {
        throw new Error('Quota exceeded')
      },
    }
    expect(() => load(storage)).toThrow('Unavailable')
    expect(() => save(storage, freshSnapshot())).toThrow('Quota exceeded')
  })
})
describe('tracker isolation and recovery', () => {
  it('keeps phases, lessons, and students independent', async () => {
    const store = await editableTracker()
    store.setLevel('independence', 5)
    store.selectPhase('afterClass')
    expect(store.current.independence).toBe(3)
    store.selectPhase('inClass')
    store.selectStudent('student-2')
    expect(store.current.independence).not.toBe(5)
    store.selectStudent('student-1')
    store.selectLesson('5a-lesson-4')
    expect(store.current.independence).toBeNull()
    store.selectLesson('5a-lesson-3')
    expect(store.current.independence).toBe(5)
  })
  it('replaces a record without creating duplicates; clears to null', async () => {
    const store = await editableTracker()
    const count = Object.keys(load(localStorage).records).length
    store.setLevel('number', 5)
    store.setLevel('number', 4)
    store.setLevel('number', null)
    expect(store.current.number).toBeNull()
    expect(Object.keys(load(localStorage).records)).toHaveLength(count)
  })
  it('isolates classes and rejects invalid selections', async () => {
    const store = await editableTracker()
    store.selectClass('5b')
    expect(store.student?.id).toBe('student-31')
    store.selectStudent('student-1')
    store.selectLesson('5a-lesson-3')
    expect(store.student?.id).toBe('student-31')
    expect(store.lesson?.id).toBe('5b-lesson-1')
  })
  it('keeps edits in memory after failed save and retries the whole snapshot', async () => {
    const store = await editableTracker()
    const failing = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Quota')
    })
    store.setLevel('number', 5)
    expect(store.saveError).toContain('could not be saved')
    expect(store.current.number).toBe(5)
    failing.mockRestore()
    store.retry()
    expect(store.saveError).toBe('')
    expect(load(localStorage).records['student-1:5a-lesson-3:inClass']?.number).toBe(5)
  })
  it('blocks edits and preserves corrupt data until an explicit reset', async () => {
    localStorage.setItem(STORAGE_KEY, 'broken')
    const store = await editableTracker()
    expect(store.readBlocked).toBe(true)
    store.setLevel('number', 5)
    store.selectStudent('student-2')
    expect(localStorage.getItem(STORAGE_KEY)).toBe('broken')
    store.confirmAction(store.beginAction({ type: 'reset' }))
    expect(store.readBlocked).toBe(false)
    expect(load(localStorage)).toEqual(freshSnapshot())
  })
  it('resets changes and navigation to the representative demo', async () => {
    const store = await editableTracker()
    store.confirmAction(store.beginAction({ type: 'clear' }))
    store.selectClass('5b')
    store.confirmAction(store.beginAction({ type: 'reset' }))
    expect(store.selection).toEqual(freshSnapshot().selection)
    expect(store.current).toMatchObject({ independence: 2, number: 3, complexity: 2 })
  })
})
