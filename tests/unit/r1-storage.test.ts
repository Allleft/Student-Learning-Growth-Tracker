import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, disposePinia, setActivePinia, type Pinia } from 'pinia'
import { students } from '../../src/fixtures/demo'
import {
  freshSnapshot,
  load,
  save,
  saveNavigation,
  STORAGE_KEY,
  LEGACY_KEY,
  NAVIGATION_KEY,
  V3_KEY,
  BACKUP_KEY,
} from '../../src/repositories/localStorage'
import { useTracker } from '../../src/stores/tracker'

let pinia: Pinia
beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  vi.restoreAllMocks()
  pinia = createPinia()
  setActivePinia(pinia)
  vi.stubGlobal('navigator', {
    locks: {
      request: (...args: [string, LockOptions, LockGrantedCallback<unknown>]) =>
        Promise.resolve(args[2]({} as Lock)),
    },
  })
})
afterEach(() => {
  disposePinia(pinia)
  vi.unstubAllGlobals()
})
async function editable() {
  const store = useTracker()
  await store.startEditing()
  return store
}

describe('M1-R1 storage integrity', () => {
  it('migrates valid v1 records without mixing navigation into schema v4', async () => {
    const legacy = freshSnapshot()
    legacy.selection.phase = 'afterClass'
    legacy.records['student-1:5a-lesson-3:afterClass']!.number = 5
    localStorage.setItem(
      LEGACY_KEY,
      JSON.stringify({ version: 1, records: legacy.records, selection: legacy.selection }),
    )
    const store = await editable()
    expect(store.selection.phase).toBe('afterClass')
    store.setLevel('complexity', 4)
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)!)
    expect(saved.version).toBe(4)
    expect(saved.selection).toBeUndefined()
    expect(
      load(localStorage, sessionStorage).records['student-1:5a-lesson-3:afterClass'],
    ).toMatchObject({
      independence: 3,
      number: 5,
      complexity: 4,
    })
  })
  it.each([
    { records: { 'student-1:5a-lesson-3:inClass': { independence: 6, number: 2, complexity: 2 } } },
    { records: { ':5a-lesson-3:inClass': { independence: 1, number: 2, complexity: 2 } } },
    { records: { 'student-1::inClass': { independence: 1, number: 2, complexity: 2 } } },
    { records: { 'student-1:5a-lesson-3:other': { independence: 1, number: 2, complexity: 2 } } },
    { records: [] },
  ])('protects malformed schema v2 data: %j', async (value) => {
    const raw = JSON.stringify({ version: 2, ...value })
    localStorage.setItem(LEGACY_KEY, raw)
    const store = await editable()
    store.setLevel('number', 4)
    expect(store.readBlocked).toBe(true)
    expect(localStorage.getItem(LEGACY_KEY)).toBe(raw)
  })
  it('rejects duplicate assessment identifiers instead of keeping the last one silently', () => {
    const entry = '"student-1:5a-lesson-3:inClass":{"independence":1,"number":2,"complexity":3}'
    localStorage.setItem(STORAGE_KEY, `{"version":2,"records":{${entry},${entry}}}`)
    expect(() => load(localStorage)).toThrow('Duplicate')
  })
  it('keeps unsaved edits through student, lesson and phase switching, then retries them all', async () => {
    const store = await editable()
    const original = Storage.prototype.setItem
    const fail = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (
      this: Storage,
      key,
      value,
    ) {
      if (key === STORAGE_KEY) throw new Error('Quota')
      original.call(this, key, value)
    })
    store.setLevel('number', 5)
    store.selectStudent('student-2')
    store.selectLesson('5a-lesson-2')
    store.selectPhase('afterClass')
    store.setLevel('complexity', 5)
    store.selectStudent('student-1')
    store.selectLesson('5a-lesson-3')
    store.selectPhase('inClass')
    expect(store.current.number).toBe(5)
    expect(store.dirty).toBe(true)
    const unload = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(unload)
    expect(unload.defaultPrevented).toBe(true)
    fail.mockRestore()
    store.retry()
    expect(store.dirty).toBe(false)
    expect(store.saveError).toBe('')
    const records = load(localStorage).records
    expect(records['student-1:5a-lesson-3:inClass']!.number).toBe(5)
    expect(records['student-2:5a-lesson-2:afterClass']!.complexity).toBe(5)
  })
  it('access-denied reads preserve the stored data and recover without resetting', async () => {
    save(localStorage, freshSnapshot())
    const original = Storage.prototype.getItem
    const fail = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(function (
      this: Storage,
      key,
    ) {
      if (key === STORAGE_KEY) throw new Error('Access denied')
      return original.call(this, key)
    })
    const store = await editable()
    expect(store.readBlocked).toBe(true)
    fail.mockRestore()
    store.retry()
    expect(store.readBlocked).toBe(false)
    expect(store.current.number).toBe(3)
  })
  it('repeated initialization does not overwrite existing edits or unrelated storage', async () => {
    localStorage.setItem('unrelated-app', 'keep')
    const store = await editable()
    store.setLevel('number', 5)
    const before = localStorage.getItem(STORAGE_KEY)
    await store.startEditing()
    expect(localStorage.getItem(STORAGE_KEY)).toBe(before)
    store.confirmAction(store.beginAction({ type: 'reset' }))
    expect(localStorage.getItem('unrelated-app')).toBe('keep')
  })
  it('retires both active legacy keys only after confirmed reset and retains migration evidence', async () => {
    const store = await editable()
    const old = { ...freshSnapshot(), version: 3 }
    old.records['student-1:5a-lesson-3:inClass']!.teacherNotes = 'Earlier version'
    const raw = JSON.stringify(old)
    for (const key of [V3_KEY, LEGACY_KEY, BACKUP_KEY]) localStorage.setItem(key, raw)
    const stale = store.beginAction({ type: 'reset' })
    localStorage.setItem(V3_KEY, raw + ' ')
    store.confirmAction(stale)
    expect(localStorage.getItem(V3_KEY)).toBe(raw + ' ')
    store.confirmAction(store.beginAction({ type: 'reset' }))
    expect(localStorage.getItem(V3_KEY)).toBeNull()
    expect(localStorage.getItem(LEGACY_KEY)).toBeNull()
    expect(localStorage.getItem(BACKUP_KEY)).toBe(raw)
    localStorage.removeItem(STORAGE_KEY)
    expect(load(localStorage).records['student-1:5a-lesson-3:inClass']!.teacherNotes).not.toBe(
      'Earlier version',
    )
  })
  it('separates independent tab navigation from shared assessment data', () => {
    const state = freshSnapshot()
    save(localStorage, state)
    saveNavigation(sessionStorage, { ...state.selection, studentId: 'student-2' })
    expect(load(localStorage, sessionStorage).selection.studentId).toBe('student-2')
    expect(load(localStorage).selection.studentId).toBe('student-1')
    expect(localStorage.getItem(NAVIGATION_KEY)).toBeNull()
  })
  it('same-name students remain distinct by their stable IDs', async () => {
    const originalName = students[1]!.name
    students[1]!.name = students[0]!.name
    try {
      const store = await editable()
      expect(store.hasDuplicateName(students[0]!.name)).toBe(true)
      store.setLevel('number', 5)
      store.selectStudent('student-2')
      store.setLevel('number', 1)
      expect(store.assessment('student-1', '5a-lesson-3', 'inClass').number).toBe(5)
      expect(store.assessment('student-2', '5a-lesson-3', 'inClass').number).toBe(1)
    } finally {
      students[1]!.name = originalName
    }
  })
  it('fails closed when Web Locks is unavailable', async () => {
    vi.stubGlobal('navigator', {})
    const store = await editable()
    store.setLevel('number', 5)
    store.confirmAction(store.beginAction({ type: 'reset' }))
    expect(store.hasEditLock).toBe(false)
    expect(store.lockMessage).toContain('Read-only')
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })
  it('rejects writes from a tab that did not acquire the editing lock', async () => {
    vi.stubGlobal('navigator', {
      locks: {
        request: (...args: [string, LockOptions, LockGrantedCallback<unknown>]) =>
          Promise.resolve(args[2](null)),
      },
    })
    const store = await editable()
    store.setLevel('number', 5)
    store.confirmAction(store.beginAction({ type: 'clear' }))
    store.confirmAction(store.beginAction({ type: 'reset' }))
    expect(store.lockMessage).toContain('another tab')
    expect(store.current.number).toBe(3)
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })
})
