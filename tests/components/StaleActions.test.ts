import { it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, disposePinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import { useTracker } from '../../src/stores/tracker'
import ManagerDialog from '../../src/components/ManagerDialog.vue'
import DetailsPanel from '../../src/components/DetailsPanel.vue'
import { load, save } from '../../src/repositories/localStorage'
let wrapper: VueWrapper
let pinia: ReturnType<typeof createPinia>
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
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value: vi.fn(),
  })
  await useTracker().startEditing()
})
afterEach(() => {
  wrapper?.unmount()
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal')
  disposePinia(pinia)
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})
it('keeps typed student text available after rejection and preserves the new stored name', async () => {
  wrapper = mount(ManagerDialog, { props: { action: 'editStudent', id: 'student-1' } })
  const field = wrapper.get('input')
  await field.setValue('My draft')
  const data = load(localStorage)
  data.students[0]!.name = 'Other editor'
  save(localStorage, data)
  await wrapper.get('form').trigger('submit')
  expect(wrapper.get('[role=alert]').text()).toContain('reopen')
  expect((field.element as HTMLInputElement).value).toBe('My draft')
  expect(load(localStorage).students[0]!.name).toBe('Other editor')
})
it('keeps an expired lesson draft visible and disables submit on lock loss', async () => {
  wrapper = mount(ManagerDialog, { props: { action: 'editLesson', id: '5a-lesson-3' } })
  const topic = wrapper.get('input:not([type])')
  await topic.setValue('Draft topic')
  window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }))
  await nextTick()
  expect(wrapper.get('.primary-button').attributes('disabled')).toBeDefined()
  expect((topic.element as HTMLInputElement).value).toBe('Draft topic')
  expect(wrapper.get('[role=alert]').text()).toContain('reopen')
})
it.each(['clear', 'entire', 'reset'] as const)(
  'clears unapplied count draft on %s even when saved count stays null',
  async (type) => {
    const t = useTracker()
    wrapper = mount(DetailsPanel)
    const input = wrapper.get('#actual')
    await input.setValue('99')
    await input.trigger('keydown', { key: 'Escape' })
    expect((input.element as HTMLInputElement).value).toBe('')
    await input.setValue('88')
    t.confirmAction(t.beginAction({ type }))
    await nextTick()
    expect((input.element as HTMLInputElement).value).toBe('')
    expect(t.current.actualNumber).toBeNull()
  },
)
it('keeps an unapplied count on cancelled reset but removes it when Number is cleared', async () => {
  const t = useTracker()
  wrapper = mount(DetailsPanel)
  const input = wrapper.get('#actual')
  await input.setValue('81')
  expect(t.countDraft).toBe(true)
  const id = t.beginAction({ type: 'reset' })
  t.closeAction(id!)
  await nextTick()
  expect((input.element as HTMLInputElement).value).toBe('81')
  t.setLevel('number', null)
  await nextTick()
  expect((input.element as HTMLInputElement).value).toBe('')
  expect(t.countDraft).toBe(false)
})
