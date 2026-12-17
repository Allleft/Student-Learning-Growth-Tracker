<script setup lang="ts">
import { computed } from 'vue'
import { PencilLine } from '@lucide/vue'
import { useTracker } from '../stores/tracker'
import {
  completion,
  difference,
  dimensions,
  labels,
  titles,
  type Phase,
  type Dimension,
  type TextField,
} from '../domain/assessment'
import AssessmentStack from './AssessmentStack.vue'
import CompletionBadge from './CompletionBadge.vue'
const t = useTracker()
const phases: Phase[] = ['inClass', 'afterClass']
const phaseName = { inClass: 'In Class', afterClass: 'After Class' }
const fields: Record<TextField, string> = {
  nextStep: 'My next step is...',
  growth: 'My growth',
  newNextStep: 'My new next step is...',
  sentenceExample: 'Sentence example',
  teacherNotes: 'Teacher notes',
}
function record(p: Phase) {
  return t.assessment(t.selection.studentId, t.selection.lessonId, p)
}
function label(p: Phase, d: Dimension) {
  const n = record(p)[d]
  return n === null ? 'Not recorded' : labels[d][n]
}
const rows = computed(() =>
  dimensions.map((d) => ({ d, delta: difference(record('inClass')[d], record('afterClass')[d]) })),
)
function change(delta: number | null) {
  if (delta === null) return '—'
  if (delta === 0) return 'No change'
  return (
    (delta > 0 ? '↑ ' : '↓ ') + Math.abs(delta) + (Math.abs(delta) === 1 ? ' level' : ' levels')
  )
}
</script>
<template>
  <div class="comparison">
    <h3>Learning Growth</h3>
    <table>
      <thead>
        <tr>
          <th>Dimension</th>
          <th>In Class</th>
          <th>After Class</th>
          <th>Change</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="{ d, delta } in rows" :key="d">
          <th scope="row">{{ titles[d] }}</th>
          <td v-for="p in phases" :key="p">
            {{ label(p, d)
            }}<small v-if="d === 'number' && record(p).actualNumber"
              >Actual number · {{ record(p).actualNumber }}</small
            >
          </td>
          <td :class="delta && delta > 0 ? 'up' : delta && delta < 0 ? 'down' : ''">
            {{ change(delta) }}
          </td>
        </tr>
      </tbody>
    </table>
    <p class="compare-note">Changes describe the student’s self-assessment for this lesson.</p>
    <div class="compare-columns">
      <section v-for="p in phases" :key="p" :data-side="p">
        <header>
          <h3>{{ phaseName[p] }}</h3>
          <CompletionBadge :status="completion(record(p))" /><button
            class="text-button"
            @click="t.selectPhase(p)"
          >
            <PencilLine :size="14" />Edit {{ phaseName[p] }}
          </button>
        </header>
        <p
          v-if="phases.some((side) => completion(record(side)) === 'Not recorded')"
          class="compare-note empty-side"
        >
          <span v-if="completion(record(p)) === 'Not recorded'"
            >No levels recorded for {{ phaseName[p] }} yet.</span
          >
        </p>
        <div class="readonly-stacks">
          <AssessmentStack
            v-for="d in dimensions"
            :key="d"
            :dimension="d"
            :prefix="p"
            :model-value="record(p)[d]"
            readonly
          />
        </div>
        <dl>
          <template v-for="(name, field) in fields" :key="field"
            ><template v-if="record(p)[field]"
              ><dt>{{ name }}</dt>
              <dd>{{ record(p)[field] }}</dd></template
            ></template
          >
        </dl>
      </section>
    </div>
  </div>
</template>
