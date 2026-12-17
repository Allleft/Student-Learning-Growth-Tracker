<script setup lang="ts">
import { computed, defineAsyncComponent } from 'vue'
import { annual } from '../../repositories/dataset'
import { level, phaseNames, phases, progress } from '../../domain/analytics'
import { dimensions, labels, titles, colors } from '../../domain/assessment'
import type { Course, Pupil } from '../../domain/catalog'
import type { Snapshot } from '../../repositories/localStorage'
import { formatDate } from '../../fixtures/demo'
import { useReports } from '../../stores/reports'
import Timeline from './Timeline.vue'
import ChangePanel from './ChangePanel.vue'
const TrendChart = defineAsyncComponent(() => import('./TrendChart.vue'))
const props = defineProps<{ data: Snapshot; student: Pupil; lessons: Course[] }>()
const r = useReports()
const stats = computed(() => progress(props.data, props.student, props.lessons))
const metrics = computed(() => {
  const m = stats.value.metrics
  return {
    Lessons: m.lessons,
    'In Class completed': m.inClass,
    'After Class completed': m.afterClass,
    'Fully completed': m.full,
    Absent: m.absent,
  }
})
</script>
<template>
  <div class="insight stats">
    <div v-for="(count, label) in metrics" :key="label">
      <strong>{{ count }}</strong>{{ label }}
    </div>
  </div>
  <p v-if="stats.metrics.retainedComplete" class="explain">
    Fully completed includes {{ stats.metrics.retainedComplete }} retained two-phase assessment(s)
    from absent lessons. In Class completed excludes absences.
  </p>
  <div class="line latest-head">
    <h2>Latest recorded levels</h2>
    <div class="phase-switch">
      <button
        v-for="phase in phases"
        :key="phase"
        :aria-pressed="r.phase === phase"
        @click="r.phase = phase"
      >
        {{ phaseNames[phase] }}
      </button>
    </div>
  </div>
  <div class="latest">
    <button
      v-for="{ dimension: d, row } in stats.latest(r.phase)"
      :key="d"
      :data-latest="d"
      :disabled="!row"
      @click="row && r.open(row, r.phase)"
    >
      <strong>{{ titles[d] }}</strong>
      <template v-if="row"
        ><b :style="{ background: colors[row[r.phase][d]!] }"
          >Level {{ row[r.phase][d] }} · {{ labels[d][row[r.phase][d]!] }}</b
        >
        <small
          >Lesson {{ row.lesson.number }} · {{ row.lesson.topic }} ·
          {{ formatDate(row.lesson.date) }}</small
        ></template
      >
      <p v-else>Not recorded</p>
    </button>
  </div>
  <section class="insight learn">
    <div class="line">
      <h2>
        Learning Trends{{
          annual && r.scope.mode === 'all' ? ' · All Terms (' + stats.rows.length + ' lessons)' : ''
        }}
      </h2>
      <div class="switch">
        <button :aria-pressed="!r.table" @click="r.table = false">Chart</button
        ><button :aria-pressed="r.table" @click="r.table = true">Table</button>
      </div>
    </div>
    <div class="line trend-tools">
      <div class="switch">
        <button :aria-pressed="!r.comparison" @click="r.comparison = false">All dimensions</button
        ><button :aria-pressed="r.comparison" @click="r.comparison = true">Phase comparison</button>
      </div>
      <select v-if="r.comparison" v-model="r.dimension" aria-label="Compare dimension">
        <option v-for="d in dimensions" :key="d" :value="d">{{ titles[d] }}</option></select
      ><strong v-else>{{ phaseNames[r.phase] }}</strong>
    </div>
    <template v-if="!r.table"
      ><TrendChart :rows="stats.rows" />
      <p>
        Levels 1–5 · T = term, L = lesson. Gaps indicate missing levels or classroom absence. Select
        a point to open the assessment.
      </p></template
    >
    <div v-else class="table-wrap">
      <table class="trend-table">
        <caption>
          Recorded levels by lesson
        </caption>
        <thead>
          <tr>
            <th>Lesson · topic · date</th>
            <th>Attendance</th>
            <th>Phase</th>
            <th v-for="d in dimensions" :key="d">{{ titles[d] }}</th>
          </tr>
        </thead>
        <tbody>
          <template v-for="row in stats.rows" :key="row.lesson.id"
            ><tr
              v-for="p in r.comparison ? phases : [r.phase]"
              :key="p"
              :data-observation="row.lesson.id + ':' + p"
            >
              <th>
                <button class="text-button" @click="r.open(row, p)">
                  Lesson {{ row.lesson.number }} · {{ row.lesson.topic }} ·
                  {{ formatDate(row.lesson.date) }}
                </button>
              </th>
              <td>{{ row.absent ? 'Absent in class' : 'No absence marked' }}</td>
              <td>{{ phaseNames[p] }}</td>
              <td v-for="d in dimensions" :key="d">
                {{
                  level(row, p, d)
                    ? 'L' + row[p][d] + ' · ' + labels[d][row[p][d]!]
                    : row.absent && p === 'inClass'
                      ? 'Excluded'
                      : 'Not recorded'
                }}<small v-if="d === 'number' && level(row, p, d) && row[p].actualNumber"
                  >Actual Number {{ row[p].actualNumber }}</small
                >
              </td>
            </tr></template
          >
        </tbody>
      </table>
    </div>
  </section>
  <ChangePanel :changes="stats.changes" :group="false" />
  <Timeline :rows="stats.rows" />
</template>
