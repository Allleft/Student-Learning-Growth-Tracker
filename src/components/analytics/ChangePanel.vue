<script setup lang="ts">
import { computed, watch } from 'vue'
import { directions, delta, type paired } from '../../domain/analytics'
import { labels, titles } from '../../domain/assessment'
import { formatDate } from '../../fixtures/demo'
import { useReports } from '../../stores/reports'
const props = defineProps<{ changes: ReturnType<typeof paired>; group: boolean }>()
const r = useReports()
watch(
  () => r.pair,
  (value) => {
    if (value)
      document.querySelector('.change-panel .matches')?.scrollIntoView({ block: 'nearest' })
  },
  { flush: 'post' },
)
const matched = computed(() =>
  r.pair
    ? props.changes.find((c) => c.dimension === r.pair?.d)?.groups[r.pair.direction]
    : undefined,
)
</script>
<template>
  <section class="insight change-panel">
    <h2>In Class vs After Class</h2>
    <p>
      Changes reflect recorded self-assessments. Tasks can differ in difficulty. Only recorded pairs
      without a classroom absence are compared.
    </p>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Dimension</th>
            <th v-for="dir in directions" :key="dir">{{ dir }}</th>
            <th>Comparable {{ group ? 'students' : 'lessons' }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="c in changes" :key="c.dimension" :data-change="c.dimension">
            <th>{{ titles[c.dimension] }}</th>
            <td v-for="dir in directions" :key="dir">
              <button
                class="pair"
                :class="dir"
                :disabled="!c.groups[dir].length"
                :aria-label="titles[c.dimension] + ' ' + dir + ' ' + c.groups[dir].length"
                @click="r.pair = { d: c.dimension, direction: dir }"
              >
                {{ c.groups[dir].length }}
                <small v-if="c.comparable"
                  >{{ ((100 * c.groups[dir].length) / c.comparable).toFixed(1) }}%</small
                >
              </button>
            </td>
            <td>{{ c.comparable || 'N/A' }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-if="r.pair && matched" class="matches">
      <div class="line">
        <h3>{{ titles[r.pair.d] }} · {{ r.pair.direction }} ({{ matched.length }})</h3>
        <button @click="r.pair = undefined">Close list</button>
      </div>
      <div v-for="row in matched" :key="row.student.id + row.lesson.id" class="match">
        <b v-if="group">{{ row.student.name }} · {{ row.student.id }}</b>
        <b v-else
          >Lesson {{ row.lesson.number }} · {{ row.lesson.topic }} ·
          {{ formatDate(row.lesson.date) }}</b
        >
        <span
          >In Class · L{{ row.inClass[r.pair.d] }} {{ labels[r.pair.d][row.inClass[r.pair.d]!] }} →
          After Class · L{{ row.afterClass[r.pair.d] }}
          {{ labels[r.pair.d][row.afterClass[r.pair.d]!] }} ({{
            delta(row, r.pair.d)! > 0 ? '+' : ''
          }}{{ delta(row, r.pair.d) }})</span
        >
        <button class="text-button" @click="r.open(row, 'compare')">Open Compare</button>
      </div>
    </div>
  </section>
</template>
