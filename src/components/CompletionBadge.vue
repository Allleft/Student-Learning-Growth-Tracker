<script setup lang="ts">
import { Check, Minus, CircleDashed } from '@lucide/vue'
import type { Completion } from '../domain/assessment'
defineProps<{ status: Completion; compact?: boolean }>()
</script>
<template>
  <span
    class="completion-badge"
    :class="[status.toLowerCase().replaceAll(' ', '-'), { compact }]"
    :aria-label="status"
  >
    <Check v-if="status === 'Completed'" :size="13" aria-hidden="true" />
    <CircleDashed v-else-if="status === 'In progress'" :size="13" aria-hidden="true" />
    <Minus v-else :size="13" aria-hidden="true" />
    <span v-if="!compact">{{ status }}</span>
  </span>
</template>
