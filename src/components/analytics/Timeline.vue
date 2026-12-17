<script setup lang="ts">
import { useReports } from '../../stores/reports'
import { delta, phaseNames, phases, type Observation } from '../../domain/analytics'
import { completion, dimensions, labels, textFields, titles } from '../../domain/assessment'
import { formatDate } from '../../fixtures/demo'
defineProps<{ rows: Observation[] }>()
const r = useReports()
const fieldNames = {
  nextStep: 'My next step',
  growth: 'My growth',
  newNextStep: 'My new next step',
  teacherNotes: 'Teacher Notes',
  sentenceExample: 'Sentence Example',
}
function toggle(id: string) {
  if (r.expanded.includes(id)) r.expanded = r.expanded.filter((v) => v !== id)
  else r.expanded.push(id)
}
function change(n: number | null) {
  return n === null ? '—' : n === 0 ? 'Same' : n > 0 ? 'Higher +' + n : 'Lower ' + n
}
</script>
<template>
  <section class="insight timeline">
    <div class="line">
      <h2>Learning Timeline</h2>
      <select v-model="r.newest" aria-label="Timeline order">
        <option :value="true">Newest first</option>
        <option :value="false">Oldest first</option>
      </select>
    </div>
    <article
      v-for="row in r.newest ? [...rows].reverse() : rows"
      :key="row.lesson.id"
      :data-history="row.lesson.id"
    >
      <button
        class="timeline-row"
        :aria-expanded="r.expanded.includes(row.lesson.id)"
        @click="toggle(row.lesson.id)"
      >
        <span
          ><strong>Lesson {{ row.lesson.number }} · {{ row.lesson.topic }}</strong
          ><small
            >{{ formatDate(row.lesson.date) }} ·
            {{ row.absent ? 'Absent in class' : 'No absence marked' }}</small
          ></span
        >
        <span
          >In Class · {{ completion(row.inClass)
          }}<small>After Class · {{ completion(row.afterClass) }}</small></span
        >
        <span
          ><small v-for="d in dimensions" :key="d"
            >{{ titles[d] }} · {{ change(delta(row, d)) }}</small
          ></span
        >
        <b>{{ r.expanded.includes(row.lesson.id) ? '−' : '+' }}</b>
      </button>
      <div v-if="r.expanded.includes(row.lesson.id)" class="history-detail">
        <p v-if="row.absent" class="absence-note">
          Absent in class.
          {{
            dimensions.some((d) => row.inClass[d]) || textFields.some((f) => row.inClass[f])
              ? 'Existing assessment retained.'
              : ''
          }}
        </p>
        <section v-for="p in phases" :key="p">
          <h3>{{ phaseNames[p] }}</h3>
          <p v-for="d in dimensions" :key="d">
            {{ titles[d] }} ·
            {{ row[p][d] ? 'L' + row[p][d] + ' · ' + labels[d][row[p][d]!] : 'Not recorded' }}
          </p>
          <p>Actual Number · {{ row[p].actualNumber ?? 'Not recorded' }}</p>
          <template v-for="f in textFields" :key="f"
            ><div v-if="row[p][f]" class="history-text">
              <strong>{{ fieldNames[f] }}</strong>
              <p>{{ row[p][f] }}</p>
            </div></template
          >
          <button class="text-button" @click="r.open(row, p)">
            Open assessment · {{ phaseNames[p] }}
          </button>
        </section>
        <button class="secondary-button" @click="r.open(row, 'compare')">Open Compare</button>
      </div>
    </article>
  </section>
</template>
