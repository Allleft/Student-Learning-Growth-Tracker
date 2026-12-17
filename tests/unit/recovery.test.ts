import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, disposePinia, setActivePinia, type Pinia } from 'pinia'
import { freshSnapshot, load, save, STORAGE_KEY } from '../../src/repositories/localStorage'
import { useTracker } from '../../src/stores/tracker'

const emily = 'student-1:5a-lesson-3:inClass'
const jack = 'student-2:5a-lesson-3:inClass'
let pinia: Pinia
let held = false
let failWrites = false
const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0))
beforeEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
  sessionStorage.clear()
  held = false
  failWrites = false
  const state = freshSnapshot()
  state.records[emily]!.number = 2
  save(localStorage, state)
  const original = Storage.prototype.setItem
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
    if (key === STORAGE_KEY && failWrites) throw new Error('Simulated write failure')
    original.call(this, key, value)
  })
  vi.stubGlobal('navigator', {
    locks: {
      request: async (
        _name: string,
        _options: LockOptions,
        callback: LockGrantedCallback<unknown>,
      ) => {
        await tick()
        if (held) return callback(null)
        held = true
        try {
          return await callback({} as Lock)
        } finally {
          held = false
        }
      },
    },
  })
  pinia = createPinia()
  setActivePinia(pinia)
})
afterEach(async () => {
  disposePinia(pinia)
  await tick()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})
async function hide() {
  window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }))
  await tick()
}
async function show() {
  window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))
  await vi.waitFor(() => expect(useTracker().hasEditLock).toBe(true))
}
function externalWrite(change: (state: ReturnType<typeof freshSnapshot>) => void) {
  const failure = failWrites
  failWrites = false
  try {
    const state = load(localStorage)
    change(state)
    save(localStorage, state)
  } finally {
    failWrites = failure
  }
}
async function pendingEditor() {
  const store = useTracker()
  await store.startEditing()
  failWrites = true
  store.setLevel('number', 5)
  return store
}

describe('M1-R1.1 pending recovery', () => {
  it('01 preserves failed Number=5 through lock release/reacquisition and retry', async () => {
    const store = useTracker()
    await store.startEditing()
    failWrites = true
    store.setLevel('number', 5)
    expect(store.current.number).toBe(5)
    expect(store.dirty).toBe(true)
    expect(store.saveError).not.toBe('')
    await hide()
    await show()
    console.info(
      'Recovery observation',
      JSON.stringify({
        number: store.current.number,
        dirty: store.dirty,
        saveError: store.saveError,
      }),
    )
    expect(store.current.number).toBe(5)
    expect(store.dirty).toBe(true)
    expect(store.saveError).not.toBe('')
    failWrites = false
    store.retry()
    expect(store.dirty).toBe(false)
    expect(store.saveError).toBe('')
    expect(load(localStorage).records[emily]!.number).toBe(5)
  })
  it('02 merges another editor’s different record without overwriting it on retry', async () => {
    const store = await pendingEditor()
    await hide()
    externalWrite((state) => {
      state.records[jack] = { independence: 4, number: 1, complexity: 5 }
    })
    await show()
    expect(store.current.number).toBe(5)
    expect(store.assessment('student-2', '5a-lesson-3', 'inClass').complexity).toBe(5)
    failWrites = false
    store.retry()
    expect(load(localStorage).records[emily]!.number).toBe(5)
    expect(load(localStorage).records[jack]).toMatchObject({
      independence: 4,
      number: 1,
      complexity: 5,
    })
  })
  it('03 blocks same-record conflict and repeated retries without rebasing the pending baseline', async () => {
    const store = await pendingEditor()
    await hide()
    externalWrite((state) => {
      state.records[emily]!.number = 4
    })
    await show()
    failWrites = false
    for (let i = 0; i < 3; i++) {
      store.retry()
      expect(store.conflicts).toEqual([emily])
      expect(store.editBlocked).toBe(true)
      expect(store.saveError).toContain('Saving is blocked')
      expect(store.current.number).toBe(5)
      expect(store.dirty).toBe(true)
      expect(load(localStorage).records[emily]!.number).toBe(4)
    }
    store.setLevel('number', 1)
    store.clearPhase()
    expect(store.current.number).toBe(5)
  })
  it('04 preserves pending edits and errors on assessment and clear-all storage events', async () => {
    const store = await pendingEditor()
    await hide()
    externalWrite((state) => {
      state.records[jack] = { independence: 2, number: 4, complexity: 2 }
    })
    for (const key of [STORAGE_KEY, null]) {
      window.dispatchEvent(new StorageEvent('storage', { key }))
      expect(store.current.number).toBe(5)
      expect(store.dirty).toBe(true)
      expect(store.saveError).not.toBe('')
    }
    expect(store.assessment('student-2', '5a-lesson-3', 'inClass').number).toBe(4)
  })
  it('05 retains pending data through repeated failures, lifecycle restores and retries', async () => {
    const store = await pendingEditor()
    for (let i = 0; i < 3; i++) {
      await hide()
      await show()
      store.retry()
      expect(store.current.number).toBe(5)
      expect(store.dirty).toBe(true)
      expect(store.saveError).not.toBe('')
      expect(load(localStorage).records[emily]!.number).toBe(2)
    }
    failWrites = false
    store.retry()
    expect(store.dirty).toBe(false)
    expect(load(localStorage).records[emily]!.number).toBe(5)
  })
  it('06 clean recovery reads the latest committed records', async () => {
    const store = useTracker()
    await store.startEditing()
    await hide()
    externalWrite((state) => {
      state.records[emily]!.number = 4
    })
    await show()
    expect(store.current.number).toBe(4)
    expect(store.dirty).toBe(false)
    expect(store.saveError).toBe('')
  })
  it('07 serializes rapid hide/show while a lock is held or its initial request is pending', async () => {
    const store = useTracker()
    const initial = store.startEditing()
    for (let i = 0; i < 5; i++) {
      window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }))
      window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))
    }
    await initial
    await vi.waitFor(() => expect(store.hasEditLock).toBe(true))
    expect(held).toBe(true)
    window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }))
    expect(store.hasEditLock).toBe(false)
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))
    await vi.waitFor(() => expect(store.hasEditLock).toBe(true))
    expect(held).toBe(true)
    await hide()
    expect(held).toBe(false)
    await store.startEditing()
    expect(store.hasEditLock).toBe(false)
  })
  it('08 retains multiple pending students, lessons, phases and a cleared dimension', async () => {
    const store = await pendingEditor()
    store.selectStudent('student-2')
    store.selectLesson('5a-lesson-6')
    store.selectPhase('afterClass')
    store.setLevel('complexity', 4)
    store.selectStudent('student-1')
    store.selectLesson('5a-lesson-3')
    store.clearPhase()
    await hide()
    await show()
    expect(store.assessment('student-1', '5a-lesson-3', 'inClass').number).toBe(5)
    expect(store.assessment('student-2', '5a-lesson-6', 'afterClass').complexity).toBe(4)
    expect(store.current).toMatchObject({ independence: null, number: null, complexity: null })
    failWrites = false
    store.retry()
    const saved = load(localStorage).records
    expect(saved[emily]!.number).toBe(5)
    expect(saved['student-2:5a-lesson-6:afterClass']!.complexity).toBe(4)
    expect(saved['student-1:5a-lesson-3:afterClass']).toMatchObject(store.current)
    expect(store.dirty).toBe(false)
  })
  it('09 failed reset preserves pending data; confirmed successful reset clears it', async () => {
    const store = await pendingEditor()
    store.reset()
    expect(store.current.number).toBe(5)
    expect(store.dirty).toBe(true)
    expect(store.saveError).toContain('could not be reset')
    await hide()
    await show()
    expect(store.current.number).toBe(5)
    failWrites = false
    store.reset()
    expect(store.current.number).toBe(3)
    expect(store.dirty).toBe(false)
    expect(store.conflicts).toEqual([])
    expect(store.saveError).toBe('')
    expect(load(localStorage)).toEqual(freshSnapshot())
  })
  it('keeps pending edits across blocked reads and revalidates before retrying', async () => {
    const store = await pendingEditor()
    const valid = localStorage.getItem(STORAGE_KEY)!
    await hide()
    failWrites = false
    localStorage.setItem(STORAGE_KEY, '{broken')
    await show()
    expect(store.readBlocked).toBe(true)
    expect(store.current.number).toBe(5)
    expect(store.dirty).toBe(true)
    store.retry()
    expect(localStorage.getItem(STORAGE_KEY)).toBe('{broken')
    expect(store.saveError).not.toBe('')
    localStorage.setItem(STORAGE_KEY, valid)
    store.retry()
    expect(store.readBlocked).toBe(false)
    expect(store.dirty).toBe(false)
    expect(load(localStorage).records[emily]!.number).toBe(5)
  })
  it('detects creation of a previously absent pending key as a conflict', async () => {
    const store = useTracker()
    await store.startEditing()
    store.selectLesson('5a-lesson-6')
    failWrites = true
    store.setLevel('number', 5)
    store.setLevel('complexity', 4)
    await hide()
    const key = 'student-1:5a-lesson-6:inClass'
    externalWrite((state) => {
      state.records[key] = { independence: 1, number: 2, complexity: 3 }
    })
    await show()
    expect(store.conflicts).toEqual([key])
    expect(store.current.number).toBe(5)
  })
  it('does not clear dirty on refresh even when another writer saved identical values', async () => {
    const store = await pendingEditor()
    await hide()
    externalWrite((state) => {
      state.records[emily]!.number = 5
    })
    await show()
    expect(store.conflicts).toEqual([])
    expect(store.dirty).toBe(true)
    expect(store.saveError).not.toBe('')
    failWrites = false
    store.retry()
    expect(store.dirty).toBe(false)
  })
  it('invalidates a queued lock callback when the page hides without returning', async () => {
    const store = useTracker()
    const request = store.startEditing()
    window.dispatchEvent(new PageTransitionEvent('pagehide'))
    await request
    await tick()
    expect(held).toBe(false)
    expect(store.hasEditLock).toBe(false)
    store.setLevel('number', 5)
    expect(store.current.number).toBe(2)
  })
})
