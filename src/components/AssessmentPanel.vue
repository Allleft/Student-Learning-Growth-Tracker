<script setup lang="ts">
import { computed, ref } from 'vue'
import { BookOpen, CalendarDays, Info, RotateCcw, Check, Columns2, School, Sun } from '@lucide/vue'
import {
  completion,
  dimensions,
  numberLevel,
  labels,
  type Dimension,
  type Level,
} from '../domain/assessment'
import { formatDate } from '../fixtures/demo'
import { useTracker } from '../stores/tracker'
import AssessmentStack from './AssessmentStack.vue'
import CompletionBadge from './CompletionBadge.vue'
const tracker = useTracker()
import ComparePanel from './ComparePanel.vue'
import DetailsPanel from './DetailsPanel.vue'
import ConfirmDialog from './ConfirmDialog.vue'
defineEmits<{ clear: []; entire: [] }>()
const conflict = ref<{ key: string; level: Level | null; count: number }>()
function setLevel(d: Dimension, level: Level | null) {
  const n = tracker.current.actualNumber
  if (d === 'number' && n != null && numberLevel(n) !== level) {
    conflict.value = { key: tracker.currentKey, level, count: n }
    return
  }
  tracker.setLevel(d, level)
}
function changeLevel() {
  const item = conflict.value
  if (item?.key === tracker.currentKey) tracker.setLevel('number', item.level, true)
  conflict.value = undefined
}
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
      <CompletionBadge v-if="tracker.view !== 'compare'" :status="completion(tracker.current)" />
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
          @update:model-value="setLevel(dimension, $event)"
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
      <ConfirmDialog
        v-if="conflict"
        title="Update Number?"
        :message="
          conflict.level === null
            ? 'Clearing Number also removes the recorded count of ' + conflict.count + '.'
            : 'The recorded count of ' +
              conflict.count +
              ' does not match ' +
              labels.number[conflict.level] +
              '.'
        "
        :confirm-label="
          conflict.level === null ? 'Clear both' : 'Change level and clear actual number'
        "
        @cancel="conflict = undefined"
        @confirm="changeLevel"
      />
    </template>
  </section>
  <p class="reflection-note">
    <Info :size="15" /><span
      >Every step tells a story. These are student reflections, not formal grades.</span
    >
  </p>
</template>
