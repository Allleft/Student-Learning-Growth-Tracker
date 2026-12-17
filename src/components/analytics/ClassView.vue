<script setup lang="ts">
import { computed, watch } from 'vue'
import { annual } from '../../repositories/dataset'
import {
  courses,
  classAnalysis,
  classRows,
  distribution,
  phaseNames,
  phases,
} from '../../domain/analytics'
import {
  dimensions,
  titles,
  labels,
  colors,
  widths,
  levels,
  completion,
} from '../../domain/assessment'
import { useTracker } from '../../stores/tracker'
import { useReports } from '../../stores/reports'
import type { Course } from '../../domain/catalog'
import type { Snapshot } from '../../repositories/localStorage'
import { formatDate } from '../../fixtures/demo'
import ChangePanel from './ChangePanel.vue'
const props = defineProps<{ data: Snapshot; lessons: Course[] }>()
const t = useTracker(),
  r = useReports()
const lesson = computed(() => props.lessons.find((l) => l.id === t.lesson?.id) ?? props.lessons[0])
const stats = computed(() => lesson.value && classAnalysis(props.data, lesson.value, r.phase))
const metrics = computed(() => {
  const m = stats.value!.metrics
  return {
    'Active students': m.total,
    Completed: m.counts.Completed,
    'In progress': m.counts['In progress'],
    'Not recorded': m.counts['Not recorded'],
    'Absent in class': m.absences,
    'Completion rate': m.rate,
  }
})
const selected = computed(() =>
  stats.value?.distributions
    .find((g) => g.dimension === r.tier?.d)
    ?.tiers.find((v) => v.value === r.tier?.value),
)
const trend = computed(() =>
  (annual ? courses(props.data, t.classroom.id, { ...r.scope, mode: 'all' }) : props.lessons).map(
    (l) => ({
      lesson: l,
      dist: distribution(classRows(props.data, l), r.phase, r.dimension),
    }),
  ),
)
watch(
  () => r.tier,
  (value) => {
    if (value) document.querySelector('.level-list')?.scrollIntoView({ block: 'nearest' })
  },
  { flush: 'post' },
)
function setPhase(p: (typeof phases)[number]) {
  r.phase = p
  r.tier = undefined
}
function select(id: string) {
  t.selectLesson(id)
  r.tier = undefined
  r.pair = undefined
}
</script>
<template>
  <template v-if="lesson && stats">
    <div class="line class-controls">
      <select
        aria-label="Lesson"
        :value="lesson.id"
        @change="select(($event.target as HTMLSelectElement).value)"
      >
        <option v-for="l in lessons" :key="l.id" :value="l.id">
          Lesson {{ l.number }} · {{ l.topic }} · {{ formatDate(l.date) }}
        </option>
      </select>
      <div class="phase-switch">
        <button v-for="p in phases" :key="p" :aria-pressed="r.phase === p" @click="setPhase(p)">
          {{ phaseNames[p] }}
        </button>
      </div>
    </div>
    <div class="insight stats class-metrics">
      <div v-for="(v, k) in metrics" :key="k">
        <strong>{{ v }}</strong>{{ k }}
      </div>
    </div>
    <p class="explain">
      {{ stats.metrics.counts.Completed }} of {{ stats.metrics.eligible }} eligible · Based on the
      current active roster.
      {{
        r.phase === 'afterClass'
          ? 'Classroom absence does not exclude makeup work.'
          : 'Classroom absences are excluded.'
      }}
    </p>
    <section class="insight distribution">
      <h2>Stack distribution</h2>
      <p>
        Each percentage uses that dimension’s recorded levels. Select a level for the student list.
        Tier width shows level only.
      </p>
      <div class="distribution-grid">
        <div
          v-for="dist in stats.distributions"
          :key="dist.dimension"
          :data-distribution="dist.dimension"
        >
          <button
            v-for="tier in dist.tiers"
            :key="tier.value"
            :data-tier="tier.value"
            :style="{ background: colors[tier.value], width: widths[tier.value] }"
            :aria-pressed="r.tier?.d === dist.dimension && r.tier.value === tier.value"
            :disabled="!tier.count"
            @click="r.tier = { d: dist.dimension, value: tier.value }"
          >
            <span>L{{ tier.value }} · {{ labels[dist.dimension][tier.value] }}</span
            ><strong
              >{{ tier.count }} {{ tier.count === 1 ? 'student' : 'students' }} ·
              {{ tier.ratio === null ? '—' : (100 * tier.ratio).toFixed(2) + '%' }}</strong
            >
          </button>
          <h3 class="stack-title">{{ titles[dist.dimension] }}</h3>
          <small
            >{{ dist.valid ? dist.valid + ' valid records' : 'No recorded levels' }} ·
            {{ dist.missing.length }} missing<span v-if="r.phase === 'inClass'">
              · {{ dist.excluded.length }} excluded absent</span
            ></small
          >
        </div>
      </div>
      <div v-if="selected && r.tier" class="matches level-list">
        <div class="line">
          <h3>
            {{ titles[r.tier.d] }} · Level {{ r.tier.value }} —
            {{ labels[r.tier.d][r.tier.value] }} ({{ selected.count }})
          </h3>
          <button @click="r.tier = undefined">Close list</button>
        </div>
        <div
          v-for="row in selected.rows"
          :key="row.student.id"
          :data-member="row.student.id"
          class="match"
        >
          <strong
            >{{ row.student.name }}
            <small v-if="t.hasDuplicateName(row.student.name)">{{ row.student.id }}</small></strong
          >
          <span
            >Level {{ row[r.phase][r.tier.d] }} · {{ completion(row[r.phase]) }} ·
            {{ row.absent ? 'Absent in class' : 'No absence marked' }}</span
          >
          <button class="text-button" @click="r.open(row, r.phase)">Open assessment</button
          ><button class="text-button" @click="r.open(row, 'progress')">View progress</button>
        </div>
      </div>
    </section>
    <ChangePanel :group="true" :changes="stats.changes" />
    <section class="insight class-trend">
      <div class="line">
        <h2>Class trend over time{{ annual ? ' · All Terms' : '' }}</h2>
        <select v-model="r.dimension" aria-label="Trend dimension">
          <option v-for="d in dimensions" :key="d" :value="d">{{ titles[d] }}</option>
        </select>
      </div>
      <p>
        {{ phaseNames[r.phase] }} · Each bar represents valid records for that lesson. The
        contributing students may vary.
      </p>
      <div class="line scale">
        <span v-for="v in levels" :key="v" :style="{ background: colors[v] }"
          >L{{ v }} · {{ labels[r.dimension][v] }}</span
        >
      </div>
      <div v-for="{ lesson: l, dist } in trend" :key="l.id" class="bar-row">
        <span
          >Lesson {{ l.number }} · {{ l.topic }}<small>{{ formatDate(l.date) }}</small></span
        >
        <div class="dist-bar">
          <template v-for="tier in dist.tiers" :key="tier.value"
            ><span
              v-if="tier.count"
              :style="{ background: colors[tier.value], width: 100 * tier.ratio! + '%' }"
              :title="'Level ' + tier.value + ' · ' + tier.count"
              >{{ tier.count }}</span
            ></template
          >
        </div>
        <small
          >{{ dist.valid }} valid · {{ dist.missing.length }} missing · {{ dist.absent }} absent in
          class<br />{{ dist.tiers.map((t) => 'L' + t.value + ' ' + t.count).join(' · ') }}</small
        >
      </div>
    </section>
  </template>
</template>
