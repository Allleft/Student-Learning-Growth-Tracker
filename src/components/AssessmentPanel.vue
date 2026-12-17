<script setup lang="ts">
import { computed } from 'vue'
import { BookOpen, CalendarDays, Info, RotateCcw, Check, School, Sun } from '@lucide/vue'
import { completion, dimensions } from '../domain/assessment'
import { formatDate } from '../fixtures/demo'
import { useTracker } from '../stores/tracker'
import AssessmentStack from './AssessmentStack.vue'
import CompletionBadge from './CompletionBadge.vue'
const tracker = useTracker()
defineEmits<{ clear: [] }>()
const count = computed(
  () => dimensions.filter((dimension) => tracker.current[dimension] !== null).length,
)
</script>
<template>
  <section
    class="assessment-panel"
    aria-labelledby="assessment-heading"
    :data-lesson-id="tracker.lesson.id"
    :data-phase="tracker.selection.phase"
  >
    <div class="assessment-heading">
      <div class="lesson-title">
        <span class="lesson-icon"><BookOpen :size="20" /></span>
        <div>
          <p class="eyebrow">LESSON {{ tracker.lesson.number }}</p>
          <h2 id="assessment-heading">{{ tracker.lesson.topic }}</h2>
        </div>
      </div>
      <span class="lesson-date"
        ><CalendarDays :size="15" />{{ formatDate(tracker.lesson.date) }}</span
      >
      <span class="mobile-assessment-context"
        >{{ tracker.student.name }} ·
        {{ tracker.selection.phase === 'inClass' ? 'In Class' : 'After Class' }}</span
      >
    </div>
    <div class="phase-bar">
      <div class="phase-switch" role="group" aria-label="Assessment phase">
        <button
          :aria-pressed="tracker.selection.phase === 'inClass'"
          @click="tracker.selectPhase('inClass')"
        >
          <School :size="16" />In Class</button
        ><button
          :aria-pressed="tracker.selection.phase === 'afterClass'"
          @click="tracker.selectPhase('afterClass')"
        >
          <Sun :size="17" />After Class
        </button>
      </div>
      <CompletionBadge :status="completion(tracker.current)" />
    </div>
    <div class="stack-instructions">
      <p>Select one level in each stack.</p>
      <span>Based on the student’s self-reflection</span>
    </div>
    <div class="stack-grid">
      <AssessmentStack
        v-for="dimension in dimensions"
        :key="`${tracker.student.id}:${tracker.lesson.id}:${tracker.selection.phase}:${dimension}`"
        :dimension="dimension"
        :model-value="tracker.current[dimension]"
        :disabled="tracker.editBlocked"
        @update:model-value="tracker.setLevel(dimension, $event)"
      />
    </div>
    <div class="assessment-footer">
      <span class="recorded-count"
        ><Check v-if="count === 3" :size="16" /><span v-else class="count-dot"></span>{{ count }} of
        3 levels recorded<span class="autosave-hint"> · Changes save automatically</span></span
      ><button
        class="text-button clear-phase"
        :disabled="count === 0 || tracker.editBlocked"
        @click="$emit('clear')"
      >
        <RotateCcw :size="14" />Clear phase
      </button>
    </div>
  </section>
  <p class="reflection-note">
    <Info :size="15" /><span
      >Every step tells a story. These are student reflections, not formal grades.</span
    >
  </p>
</template>
