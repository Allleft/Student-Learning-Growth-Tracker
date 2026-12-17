import { afterEach, beforeEach, it, expect, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia, disposePinia } from 'pinia'
import { nextTick } from 'vue'
import QuickEntry from '../../src/components/QuickEntry.vue'
import { useTracker } from '../../src/stores/tracker'
import { useWorkspace } from '../../src/stores/workspace'
import { load, save, STORAGE_KEY } from '../../src/repositories/localStorage'

let pinia: ReturnType<typeof createPinia>
let wrapper: VueWrapper
function press(key: string) {
  window.dispatchEvent(new KeyboardEvent('keydown', { key }))
}
beforeEach(async () => {
  localStorage.clear()
  sessionStorage.clear()
  pinia = createPinia()
  setActivePinia(pinia)
  vi.stubGlobal('navigator', {
    locks: {
      request: (_name: string, _opts: LockOptions, fn: LockGrantedCallback<unknown>) =>
        Promise.resolve(fn({} as Lock)),
    },
  })
  const t = useTracker()
  await t.startEditing()
  t.setActual(12)
  const w = useWorkspace()
  w.switchMode(true)
  w.start(w.rows, 'Full roster')
  wrapper = mount(QuickEntry)
  press('2')
  press('2')
  expect(t.confirmation).toBeDefined()
  expect(w.position).toBe(1)
})
afterEach(() => {
  wrapper.unmount()
  disposePinia(pinia)
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})
it.each(['student', 'lesson', 'phase', 'session'])(
  'expires a pending decision on a change of %s',
  async (kind) => {
    const t = useTracker(),
      w = useWorkspace()
    const id = t.confirmation!.id
    const stored = localStorage.getItem(STORAGE_KEY)
    if (kind === 'student') t.selectStudent('student-2')
    if (kind === 'lesson') t.selectLesson('5a-lesson-4')
    if (kind === 'phase') t.selectPhase('afterClass')
    if (kind === 'session') {
      w.exit()
      w.start(w.rows, 'Another batch')
    }
    await nextTick()
    const position = w.position
    t.confirmAction(id)
    expect(t.levelResult).toEqual({ id, outcome: 'expired' })
    expect(localStorage.getItem(STORAGE_KEY)).toEqual(stored)
    expect(w.position).toBe(position)
    if (kind === 'session') expect(w.position).toBe(0)
  },
)
it('reports rejection for a changed stored record and ignores a replay', () => {
  const t = useTracker()
  const id = t.confirmation!.id
  const data = load(localStorage)
  data.records[t.currentKey]!.teacherNotes = 'Other editor'
  save(localStorage, data)
  t.confirmAction(id)
  t.confirmAction(id)
  expect(t.levelResult).toEqual({ id, outcome: 'rejected' })
  expect(useWorkspace().position).toBe(1)
  expect(load(localStorage).records).toEqual(data.records)
})
it('separates cancellation from successful confirmation and consumes each ID once', () => {
  const t = useTracker(),
    w = useWorkspace()
  const id = t.confirmation!.id
  t.closeAction(id)
  expect(t.levelResult).toEqual({ id, outcome: 'cancelled' })
  press('2')
  const second = t.confirmation!.id
  t.confirmAction(id)
  expect(w.position).toBe(1)
  t.confirmAction(second)
  expect(t.levelResult).toEqual({ id: second, outcome: 'confirmed' })
  expect(w.position).toBe(2)
  press('5')
  t.confirmAction(second)
  expect(w.position).toBe(3)
  expect(t.current).toMatchObject({ number: 2, actualNumber: null, complexity: 5 })
})
it.each(['same', 'new'])(
  'a verified retry only affects the original batch in the %s session',
  (kind) => {
    const t = useTracker(),
      w = useWorkspace()
    const id = t.confirmation!.id
    const fail = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw Error('Quota')
    })
    t.confirmAction(id)
    expect(t.levelResult).toEqual({ id, outcome: 'save-failed' })
    expect(w.position).toBe(1)
    fail.mockRestore()
    if (kind === 'new') {
      w.exit()
      w.start(w.rows, 'New batch')
    }
    t.retry()
    expect(t.levelResult).toEqual({ id, outcome: 'confirmed' })
    expect(w.position).toBe(kind === 'same' ? 2 : 0)
    t.retry()
    expect(w.position).toBe(kind === 'same' ? 2 : 0)
  },
)
