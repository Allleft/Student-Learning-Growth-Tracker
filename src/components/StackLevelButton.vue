<script setup lang="ts">
import { Check } from '@lucide/vue'
import { colors, widths, type Level } from '../domain/assessment'
defineProps<{
  level: Level
  label: string
  lines: string[]
  selected: boolean
  tabbable: boolean
  disabled?: boolean
}>()
defineEmits<{ select: [] }>()
</script>

<template>
  <button
    class="stack-level"
    :class="{ selected }"
    :style="{ '--tier-color': colors[level], width: widths[level] }"
    type="button"
    role="radio"
    :aria-checked="selected"
    :aria-label="label"
    :tabindex="tabbable ? 0 : -1"
    :disabled="disabled"
    :data-level="level"
    @click="$emit('select')"
  >
    <span class="tier-label"
      ><span v-for="(line, index) in lines" :key="index"
        >{{ line }}{{ index < lines.length - 1 ? ' ' : '' }}</span
      ></span
    >
    <span v-if="selected" class="tier-check" aria-hidden="true"
      ><Check :size="20" :stroke-width="3"
    /></span>
  </button>
</template>
