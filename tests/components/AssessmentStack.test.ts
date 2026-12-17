import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import AssessmentStack from '../../src/components/AssessmentStack.vue'

let wrapper: VueWrapper
afterEach(() => {
  wrapper?.unmount()
  document.body.innerHTML = ''
})
describe('AssessmentStack', () => {
  it('distinguishes an empty stack from a selected stack without false checked states', async () => {
    wrapper = mount(AssessmentStack, { props: { dimension: 'number', modelValue: null } })
    expect(wrapper.attributes('data-state')).toBe('empty')
    expect(wrapper.findAll('.tier-check')).toHaveLength(0)
    expect(wrapper.classes()).not.toContain('has-selection')
    await wrapper.setProps({ modelValue: 4 })
    expect(wrapper.attributes('data-state')).toBe('selected')
    expect(wrapper.findAll('.tier-check')).toHaveLength(1)
    expect(wrapper.get('.tier-check svg').attributes('width')).toBe('20')
    await wrapper.setProps({ modelValue: null })
    expect(wrapper.findAll('[aria-checked="true"]')).toHaveLength(0)
  })
  it('applies selection emphasis independently across sibling stacks', () => {
    wrapper = mount({
      components: { AssessmentStack },
      template:
        '<div><AssessmentStack dimension="independence" :model-value="2"/><AssessmentStack dimension="number" :model-value="null"/><AssessmentStack dimension="complexity" :model-value="null"/></div>',
    })
    expect(wrapper.findAll('.has-selection')).toHaveLength(1)
    expect(wrapper.findAll('[data-state="empty"]')).toHaveLength(2)
    expect(wrapper.findAll('.tier-check')).toHaveLength(1)
  })
  it('renders five radio levels in paper order with a bottom heading', () => {
    wrapper = mount(AssessmentStack, { props: { dimension: 'complexity', modelValue: 2 } })
    const radios = wrapper.findAll('[role="radio"]')
    expect(radios.map((radio) => radio.text())).toEqual([
      'complex conversation',
      'simple conversation',
      'complex sentence',
      'sentence',
      'word',
    ])
    expect(radios.filter((radio) => radio.attributes('aria-checked') === 'true')).toHaveLength(1)
    expect(wrapper.find('h3').text()).toBe('Complexity')
    expect(wrapper.find('[role="radiogroup"]').attributes('aria-labelledby')).toBe(
      'title-complexity',
    )
  })
  it('selects, replaces and retains a repeated selection, then clears explicitly', async () => {
    wrapper = mount(AssessmentStack, { props: { dimension: 'independence', modelValue: null } })
    await wrapper.find('[data-level="3"]').trigger('click')
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([3])
    await wrapper.setProps({ modelValue: 3 })
    await wrapper.find('[data-level="3"]').trigger('click')
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([3])
    await wrapper.find('[data-level="4"]').trigger('click')
    await wrapper.setProps({ modelValue: 4 })
    expect(wrapper.findAll('[aria-checked="true"]')).toHaveLength(1)
    await wrapper.get('[aria-label="Clear Independence"]').trigger('click')
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([null])
  })
  it('supports directional wrapping, Home/End and a single tab stop', async () => {
    wrapper = mount(AssessmentStack, {
      attachTo: document.body,
      props: { dimension: 'number', modelValue: null },
    })
    expect(wrapper.findAll('[role="radio"][tabindex="0"]')).toHaveLength(1)
    await wrapper.get('[data-level="5"]').trigger('keydown', { key: 'ArrowUp' })
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([1])
    expect(document.activeElement?.getAttribute('data-level')).toBe('1')
    await wrapper.get('[data-level="1"]').trigger('keydown', { key: 'Home' })
    expect(document.activeElement?.getAttribute('data-level')).toBe('5')
    await wrapper.get('[data-level="5"]').trigger('keydown', { key: 'End' })
    expect(document.activeElement?.getAttribute('data-level')).toBe('1')
    await wrapper.get('[data-level="1"]').trigger('keydown', { key: 'ArrowRight' })
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([5])
  })
  it('disables edits when stored data cannot be read', async () => {
    wrapper = mount(AssessmentStack, {
      props: { dimension: 'number', modelValue: 3, disabled: true },
    })
    expect(wrapper.findAll('button:disabled')).toHaveLength(6)
    await wrapper.get('[data-level="5"]').trigger('keydown', { key: 'ArrowDown' })
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
  })
})
