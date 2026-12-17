import { it, expect, beforeEach, afterEach } from 'vitest'
import { createPinia, setActivePinia, disposePinia } from 'pinia'
import { mount } from '@vue/test-utils'
import ClassOverview from '../../src/components/ClassOverview.vue'
import { useWorkspace } from '../../src/stores/workspace'
import { useTracker } from '../../src/stores/tracker'
let pinia: ReturnType<typeof createPinia>
beforeEach(() => {
  sessionStorage.clear()
  localStorage.clear()
  pinia = createPinia()
  setActivePinia(pinia)
})
afterEach(() => disposePinia(pinia))
it('shows the original labels, hides note text and supports read-only navigation', async () => {
  const wrapper = mount(ClassOverview)
  const row = wrapper.get('[data-row="student-1"]')
  expect(row.findAll('.level-chip').map((l) => l.text())).toEqual(['memorise', '11-20', 'sentence'])
  expect(row.text()).not.toContain('picture prompt')
  expect(row.get('[title="Start here"]').attributes('disabled')).toBeDefined()
  await wrapper.get('[data-row="student-2"] .person').trigger('click')
  expect(useTracker().student?.id).toBe('student-2')
  expect(useWorkspace().lessons).toBe(false)
  wrapper.unmount()
})
it('filters the list without reducing the totals or changing selection', async () => {
  const wrapper = mount(ClassOverview)
  await wrapper.get('input[type="search"]').setValue('JaCK')
  expect(wrapper.findAll('tbody tr')).toHaveLength(1)
  expect(wrapper.get('.metrics strong').text()).toBe('30')
  expect(useTracker().student?.id).toBe('student-1')
  wrapper.unmount()
})
it('shows the phase control and recomputes the overview', async () => {
  const wrapper = mount(ClassOverview)
  const before = wrapper.get('.metrics').text()
  await wrapper.findAll('.phase-switch button')[1]!.trigger('click')
  expect(useTracker().view).toBe('afterClass')
  expect(wrapper.get('.metrics').text()).not.toBe(before)
  wrapper.unmount()
})
