<script setup lang="ts">
import { computed } from 'vue'
import { BookOpen, CalendarDays, Info, RotateCcw, Check, Columns2, School, Sun } from '@lucide/vue'
import { completion, dimensions } from '../domain/assessment'
import { formatDate } from '../fixtures/demo'
import { useTracker } from '../stores/tracker'
import AssessmentStack from './AssessmentStack.vue'
import CompletionBadge from './CompletionBadge.vue'
const tracker = useTracker()
import ComparePanel from './ComparePanel.vue'
import DetailsPanel from './DetailsPanel.vue'
defineEmits<{ clear: []; entire: [] }>()
const count = computed(
  () => dimensions.filter((dimension) => tracker.current[dimension] !== null).length,
)
</script>
<template>
  <section
    v-if="tracker.lesson && tracker.student"
    class="assessment-panel"
    aria-labelledby="assessment-heading"
    :data-lesson-id="tracker.lesson.id"
    :data-phase="tracker.view"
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
        {{
          tracker.view === 'inClass'
            ? 'In Class'
            : tracker.view === 'compare'
              ? 'Compare'
              : 'After Class'
        }}</span
      >
    </div>
    <div class="phase-bar">
      <div class="phase-switch" role="group" aria-label="Assessment phase">
        <button :aria-pressed="tracker.view === 'inClass'" @click="tracker.selectPhase('inClass')">
          <School :size="16" />In Class</button
        ><button
          :aria-pressed="tracker.view === 'afterClass'"
          @click="tracker.selectPhase('afterClass')"
        >
          <Sun :size="17" />After Class
        </button>
        <button :aria-pressed="tracker.view === 'compare'" @click="tracker.selectCompare">
          <Columns2 :size="16" />Compare
        </button>
      </div>
      <small
        v-if="tracker.catalog.attendance[tracker.student.id + ':' + tracker.lesson.id]"
        class="absence-note"
        >Absent in class</small
      ><CompletionBadge v-if="tracker.view !== 'compare'" :status="completion(tracker.current)" />
    </div>
    <ComparePanel v-if="tracker.view === 'compare'" />
    <template v-else
      ><div class="stack-instructions">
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
          ><Check v-if="count === 3" :size="16" /><span v-else class="count-dot"></span
          >{{ count }} of 3 levels recorded<span class="autosave-hint">
            · Changes save automatically</span
          ></span
        ><button
          class="text-button clear-phase"
          :disabled="count === 0 || tracker.editBlocked"
          @click="$emit('clear')"
        >
          <RotateCcw :size="14" />Clear stack selections
        </button>
        <button class="text-button" :disabled="tracker.editBlocked" @click="$emit('entire')">
          Clear entire assessment
        </button>
      </div>
      <DetailsPanel :key="tracker.currentKey" />
    </template>
  </section>
  <p class="reflection-note">
    <Info :size="15" /><span
      >Every step tells a story. These are student reflections, not formal grades.</span
    >
  </p>
</template>
