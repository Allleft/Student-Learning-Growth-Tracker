<script setup lang="ts">
import { ref } from 'vue'
import {
  labels,
  labelLines,
  levels,
  titles,
  type Dimension,
  type Level,
} from '../domain/assessment'
import StackLevelButton from './StackLevelButton.vue'

const props = defineProps<{
  dimension: Dimension
  modelValue: Level | null
  disabled?: boolean
  readonly?: boolean
  prefix?: string
}>()
const emit = defineEmits<{ 'update:modelValue': [level: Level | null] }>()
const group = ref<HTMLElement>()
function onKeydown(event: KeyboardEvent) {
  if (
    props.disabled ||
    !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)
  )
    return
  event.preventDefault()
  const target = event.target as HTMLElement
  const index = levels.indexOf(Number(target.dataset.level) as Level)
  if (index < 0) return
  const nextIndex =
    event.key === 'Home'
      ? 0
      : event.key === 'End'
        ? 4
        : (index + (['ArrowUp', 'ArrowLeft'].includes(event.key) ? -1 : 1) + 5) % 5
  const next = levels[nextIndex]!
  emit('update:modelValue', next)
  group.value?.querySelector<HTMLButtonElement>(`[data-level="${next}"]`)?.focus()
}
</script>

<template>
  <section
    class="assessment-stack"
    :data-readonly="readonly || undefined"
    :class="{ 'has-selection': modelValue !== null }"
    :data-testid="`stack-${dimension}`"
    :data-state="modelValue === null ? 'empty' : 'selected'"
  >
    <div
      ref="group"
      class="stack-tiers"
      :role="readonly ? 'group' : 'radiogroup'"
      :aria-labelledby="`title-${prefix ?? ''}${dimension}`"
      v-on="readonly ? {} : { keydown: onKeydown }"
    >
      <StackLevelButton
        v-for="level in levels"
        :key="level"
        :level="level"
        :label="labels[dimension][level]"
        :lines="labelLines(dimension, level)"
        :selected="modelValue === level"
        :tabbable="level === (modelValue ?? 5)"
        :disabled="disabled || readonly"
        @select="emit('update:modelValue', level)"
      />
    </div>
    <h3 :id="`title-${prefix ?? ''}${dimension}`" class="stack-title">{{ titles[dimension] }}</h3>
    <div v-if="!readonly" class="stack-caption">
      <span>{{ modelValue === null ? 'No level selected' : `Level ${modelValue} selected` }}</span>
      <button
        class="text-button"
        :aria-label="`Clear ${titles[dimension]}`"
        :disabled="modelValue === null || disabled"
        @click="emit('update:modelValue', null)"
      >
        Clear
      </button>
    </div>
  </section>
</template>
