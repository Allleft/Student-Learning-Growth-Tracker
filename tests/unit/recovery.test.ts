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
    store.confirmAction(store.beginAction({ type: 'clear' }))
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
    store.confirmAction(store.beginAction({ type: 'clear' }))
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
    store.confirmAction(store.beginAction({ type: 'reset' }))
    expect(store.current.number).toBe(5)
    expect(store.dirty).toBe(true)
    expect(store.saveError).toContain('could not be reset')
    await hide()
    await show()
    expect(store.current.number).toBe(5)
    failWrites = false
    store.confirmAction(store.beginAction({ type: 'reset' }))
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
describe('M2-R1 action identity', () => {
  const archived = '2026-12-17T03:00:00Z'
  async function editor() {
    const t = useTracker()
    await t.startEditing()
    return t
  }
  it.each(['entire', 'clear'] as const)(
    'rejects an old %s after recovery selects another target',
    async (type) => {
      const t = await editor()
      const token = t.beginAction({ type })
      await hide()
      externalWrite((data) => {
        data.records[jack] = {
          independence: 1,
          number: 4,
          complexity: 2,
          teacherNotes: 'Jack only',
        }
        if (type === 'entire') data.students[0]!.archivedAt = archived
        else data.lessons[2]!.archivedAt = archived
      })
      const before = load(localStorage)
      await show()
      expect(t.currentKey).not.toBe(emily)
      t.confirmAction(token)
      expect(load(localStorage)).toEqual(before)
      expect(t.notice).toContain('expired')
    },
  )
  it.each(['clear', 'entire', 'reset'] as const)(
    'rejects %s on external mutation even without a pagehide',
    async (type) => {
      const t = await editor()
      const id = t.beginAction({ type })
      externalWrite((data) => {
        data.records[emily]!.teacherNotes = 'Latest note'
      })
      t.confirmAction(id)
      expect(t.notice).toContain('expired')
      expect(load(localStorage).records[emily]!.teacherNotes).toBe('Latest note')
      expect(load(localStorage).records[emily]!.number).toBe(2)
    },
  )
  it('rejects a stale Reset after another editor creates a student and lesson', async () => {
    const t = await editor()
    const token = t.beginAction({ type: 'reset' })
    await hide()
    externalWrite((data) => {
      data.students.push({ ...data.students[0]!, id: 'new-student' })
      data.lessons.push({ ...data.lessons[0]!, id: 'new-lesson', number: 77 })
    })
    await show()
    t.confirmAction(token)
    expect(load(localStorage).students.at(-1)?.id).toBe('new-student')
    expect(load(localStorage).lessons.at(-1)?.id).toBe('new-lesson')
  })
  it('does not consume a newer dialog when an expired callback fires', async () => {
    const t = await editor()
    const old = t.beginAction({ type: 'entire' })
    t.selectPhase('afterClass')
    const next = t.beginAction({ type: 'clear' })
    t.confirmAction(old)
    expect(t.confirmation?.id).toBe(next)
    expect(t.current.number).toBe(4)
  })
  it.each(['student', 'lesson'] as const)(
    'protects %s edit, archive and restore against newer catalog fields',
    async (kind) => {
      const t = await editor()
      const base = kind === 'student' ? { ...t.student! } : { ...t.lesson! }
      externalWrite((data) => {
        if (kind === 'student')
          Object.assign(data.students[0]!, { firstName: 'Latest', name: 'Latest Chen' })
        else
          Object.assign(data.lessons[2]!, {
            number: 42,
            date: '2026-05-08',
            term: 3,
            topic: 'Latest',
          })
      })
      const updated = load(localStorage)
      expect(t.manage({ type: 'edit', baseline: base, item: base }, t.generation)).toContain(
        'reopen',
      )
      expect(t.manage({ type: 'archive', baseline: base }, t.generation)).toContain('reopen')
      expect(load(localStorage)).toEqual(updated)
      externalWrite((data) => {
        ;(kind === 'student' ? data.students[0]! : data.lessons[2]!).archivedAt = archived
      })
      const latest = load(localStorage)
      expect(t.manage({ type: 'edit', baseline: base, item: base }, t.generation)).toContain(
        'reopen',
      )
      expect(
        t.manage({ type: 'restore', baseline: { ...base, archivedAt: archived } }, t.generation),
      ).toContain('reopen')
      expect(load(localStorage)).toEqual(latest)
    },
  )
  it.each(['student', 'lesson'] as const)(
    'rejects stale %s form across reset even if fixture fields happen to match',
    async (kind) => {
      const t = await editor()
      const session = t.generation
      const base = kind === 'student' ? { ...t.student! } : { ...t.lesson! }
      await hide()
      externalWrite((data) => Object.assign(data, freshSnapshot()))
      await show()
      expect(t.manage({ type: 'edit', baseline: base, item: base }, session)).toContain('reopen')
      expect(load(localStorage)).toEqual(freshSnapshot())
    },
  )
  it('edit cannot mutate archive status, archive/restore keep current fields and preserve other rows', async () => {
    const t = await editor()
    const base = { ...t.student! }
    externalWrite((data) => {
      data.students[1]!.name = 'Another name'
    })
    expect(
      t.manage(
        { type: 'edit', baseline: base, item: { ...base, archivedAt: archived } },
        t.generation,
      ),
    ).toContain('reopen')
    const item = { ...base, name: 'Correct name' }
    expect(t.manage({ type: 'edit', baseline: base, item }, t.generation)).toBe('')
    expect(t.manage({ type: 'archive', baseline: item }, t.generation)).toBe('')
    const row = load(localStorage).students[0]!
    expect(row.archivedAt).toBeTruthy()
    expect(t.manage({ type: 'edit', baseline: row, item }, t.generation)).toContain('reopen')
    expect(t.manage({ type: 'restore', baseline: row }, t.generation)).toBe('')
    expect(load(localStorage).students[0]).toEqual(item)
    expect(load(localStorage).students[1]!.name).toBe('Another name')
  })
  it('allows an unrelated record change without a false clear conflict', async () => {
    const t = await editor()
    t.setActual(8)
    const original = load(localStorage).records[emily]!
    const id = t.beginAction({ type: 'clear' })
    externalWrite((data) => {
      data.records[jack] = {
        independence: null,
        number: 5,
        complexity: null,
        teacherNotes: 'keep Jack',
      }
    })
    t.confirmAction(id)
    const rows = load(localStorage).records
    expect(rows[emily]).toMatchObject({
      independence: null,
      number: null,
      complexity: null,
      actualNumber: null,
      nextStep: original.nextStep,
      sentenceExample: original.sentenceExample,
      teacherNotes: original.teacherNotes,
    })
    expect(rows[jack]!.teacherNotes).toBe('keep Jack')
  })
  it('entire clear affects exactly one phase and key', async () => {
    const t = await editor()
    const expected = load(localStorage).records
    delete expected[emily]
    t.confirmAction(t.beginAction({ type: 'entire' }))
    const rows = load(localStorage).records
    expect(rows[emily]).toMatchObject({
      number: null,
      independence: null,
      complexity: null,
      actualNumber: null,
      nextStep: '',
      sentenceExample: '',
      teacherNotes: '',
    })
    delete rows[emily]
    expect(rows).toEqual(expected)
  })
  it.each(['count', 'level', 'both'] as const)(
    'stale %s conflict cannot overwrite a newer record',
    async (kind) => {
      const t = await editor()
      if (kind === 'count') t.setActual(100)
      else {
        t.setActual(8)
        t.setLevel('number', kind === 'both' ? null : 3)
      }
      const id = t.confirmation?.id
      expect(id).toBeDefined()
      externalWrite((data) => {
        data.records[emily]!.nextStep = 'New reflection'
      })
      const latest = load(localStorage)
      t.confirmAction(id)
      expect(load(localStorage)).toEqual(latest)
      expect(t.notice).toContain('expired')
    },
  )
  it.each(['student', 'lesson'] as const)(
    'isolates pending edits when the %s is archived and allows restoration',
    async (kind) => {
      const t = await pendingEditor()
      await hide()
      externalWrite((data) => {
        ;(kind === 'student' ? data.students[0]! : data.lessons[2]!).archivedAt = archived
      })
      failWrites = false
      await show()
      expect(t.unavailable[0]?.value.number).toBe(5)
      t.setLevel('complexity', 5)
      expect(load(localStorage).records[t.currentKey]!.complexity).toBe(5)
      expect(load(localStorage).records[emily]!.number).toBe(2)
      expect(t.dirty).toBe(true)
      const baseline = kind === 'student' ? t.catalog.students[0]! : t.catalog.lessons[2]!
      expect(t.manage({ type: 'restore', baseline }, t.generation)).toBe('')
      t.retry()
      expect(load(localStorage).records[emily]!.number).toBe(5)
      expect(t.dirty).toBe(false)
    },
  )
  it('quarantines a deleted dynamic pair after Reset and permits targeted draft discard', async () => {
    const t = await editor()
    expect(
      t.manage({ type: 'create', item: { ...t.student!, id: 'new-student' } }, t.generation),
    ).toBe('')
    expect(
      t.manage(
        { type: 'create', item: { ...t.lesson!, id: 'new-lesson', number: 40 } },
        t.generation,
      ),
    ).toBe('')
    const target = t.currentKey
    failWrites = true
    t.setText(target, 'teacherNotes', 'Copy this draft')
    t.flush()
    await hide()
    failWrites = false
    save(localStorage, freshSnapshot())
    await show()
    t.retry()
    expect(load(localStorage).records[target]).toBeUndefined()
    expect(t.unavailable[0]?.value.teacherNotes).toBe('Copy this draft')
    t.setLevel('complexity', 5)
    expect(load(localStorage).records[t.currentKey]!.complexity).toBe(5)
    expect(t.dirty).toBe(true)
    t.confirmAction(t.beginAction({ type: 'discard', target }))
    expect(t.dirty).toBe(false)
    expect(t.unavailable).toHaveLength(0)
    expect(load(localStorage).records[target]).toBeUndefined()
  })
})
