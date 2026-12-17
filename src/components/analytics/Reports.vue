<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import { initials } from '../../fixtures/demo'
import { useReports } from '../../stores/reports'
import { useTracker } from '../../stores/tracker'
import { courses, validRange } from '../../domain/analytics'
import ProgressView from './ProgressView.vue'
import ClassView from './ClassView.vue'
import '../../styles/analytics.css'
const t = useTracker(),
  r = useReports()
const lessons = computed(() => (t.saved ? courses(t.saved, t.classroom.id, r.scope) : []))
const group = computed(() => r.page === 'analytics')
const years = computed(() => Array.from(new Set(t.catalog.classrooms.map((c) => c.academicYear))))
function yearChange(event: Event) {
  const id = t.catalog.classrooms.find(
    (c) => c.academicYear === Number((event.target as HTMLSelectElement).value),
  )?.id
  if (id) t.selectClass(id)
}
onMounted(r.mounted)
watch(() => r.page, r.mounted, { flush: 'post' })
</script>
<template>
  <section class="reports">
    <div class="line report-title">
      <span v-if="!group && t.student" class="avatar profile-avatar">{{
        initials(t.student.name)
      }}</span>
      <div>
        <p class="eyebrow">{{ group ? 'LESSON INSIGHTS' : 'INDIVIDUAL PROGRESS' }}</p>
        <h1>{{ group ? 'Class Analytics' : (t.student?.name ?? 'No active student') }}</h1>
        <p>
          Year {{ t.classroom.yearLevel }} · Class {{ t.classroom.name }} ·
          {{ t.classroom.academicYear }}
          <span v-if="!group && t.student && t.hasDuplicateName(t.student.name)"
            >· {{ t.student.id }}</span
          >
        </p>
      </div>
      <select
        v-if="group"
        aria-label="Academic year"
        :value="t.classroom.academicYear"
        @change="yearChange"
      >
        <option v-for="year in years" :key="year">{{ year }}</option>
      </select>
      <div v-else class="range">
        <select v-model="r.scope.mode" aria-label="Time range">
          <option value="term">Current Term · {{ t.selection.term }}</option>
          <option value="all">All Terms</option>
          <option value="custom">Custom Range</option>
        </select>
      </div>
    </div>
    <div v-if="!group && r.scope.mode === 'custom'" class="line date-fields">
      <label>From <input v-model="r.scope.start" type="date" /></label
      ><label>To <input v-model="r.scope.end" type="date" /></label>
    </div>
    <p v-if="t.dirty || t.countDraft" role="status" class="pending-note">
      Showing saved records only. Unsaved changes are excluded until saved.
    </p>
    <div v-if="!t.saved" class="empty-panel">Saved records could not be verified.</div>
    <div v-else-if="!validRange(r.scope)" class="empty-panel">
      Choose a valid start and end date in chronological order.
    </div>
    <div v-else-if="!lessons.length" class="empty-panel">No lessons in this range.</div>
    <ClassView v-else-if="group" :lessons="lessons" :data="t.saved" />
    <ProgressView v-else-if="t.student" :student="t.student" :lessons="lessons" :data="t.saved" />
  </section>
</template>
