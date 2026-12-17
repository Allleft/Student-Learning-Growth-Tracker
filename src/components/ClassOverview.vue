<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import {
  Archive,
  Plus,
  Ellipsis,
  ChevronRight,
  Search,
  UserMinus,
  UserCheck,
  Play,
  School,
  Sun,
  StickyNote,
  SquarePen,
} from '@lucide/vue'
import { useWorkspace } from '../stores/workspace'
import { useTracker } from '../stores/tracker'
import { dimensions, labels, colors, titles, textFields } from '../domain/assessment'
import { filters } from '../domain/overview'
import { formatDate, initials } from '../fixtures/demo'
const w = useWorkspace()
const t = useTracker()
defineEmits<{ manage: [action: string, id?: string] }>()
const incomplete = computed(() => w.rows.filter((r) => r.incomplete))
const metrics = ['Completed', 'In progress', 'Not recorded', 'Absent'] as const
const table = ref<HTMLElement>()
const scoped = computed(() => w.filter !== 'All students' || !!w.query.trim())
onMounted(() => {
  if (table.value) table.value.scrollTop = w.scroll
})
watch(
  () => [w.query, w.filter, t.view, t.selection.lessonId],
  () => {
    if (table.value) table.value.scrollTop = 0
  },
)
</script>
<template>
  <div class="overview">
    <aside class="lesson-picker">
      <div class="line">
        <h2>Lessons</h2>
        <button
          class="icon-button"
          aria-label="Add lesson"
          title="Add lesson"
          :disabled="t.editBlocked"
          @click="$emit('manage', 'addLesson')"
        >
          <Plus :size="17" /></button
        ><button
          class="icon-button"
          aria-label="Archived lessons"
          title="Archived lessons"
          @click="$emit('manage', 'archivedLesson')"
        >
          <Archive :size="16" />
        </button>
      </div>
      <nav aria-label="Choose lesson">
        <button
          v-for="lesson in t.classLessons"
          :key="lesson.id"
          :aria-current="lesson.id === t.lesson?.id"
          @click="t.selectLesson(lesson.id)"
        >
          <span
            ><small>LESSON {{ String(lesson.number).padStart(2, '0') }}</small
            ><b>{{ lesson.topic }}</b
            ><time>{{ formatDate(lesson.date) }}</time></span
          ><ChevronRight :size="16" />
        </button>
      </nav>
    </aside>
    <section v-if="t.lesson" class="roster">
      <div class="line title-row">
        <div>
          <p class="eyebrow">CLASS OVERVIEW</p>
          <h1>Lesson {{ t.lesson.number }} — {{ t.lesson.topic }}</h1>
          <p>
            Year {{ t.classroom.yearLevel }} · Class {{ t.classroom.name }} · Term
            {{ t.lesson.term }} · {{ formatDate(t.lesson.date) }}
          </p>
        </div>
        <button
          class="icon-button"
          aria-label="More lesson actions"
          @click="$emit('manage', 'menuLesson', t.lesson.id)"
        >
          <Ellipsis :size="18" />
        </button>
        <div class="line launch">
          <button
            class="secondary-button"
            :disabled="!incomplete.length || t.editBlocked"
            @click="w.start(incomplete, 'Incomplete')"
          >
            Continue incomplete</button
          ><button
            class="primary-button line"
            :disabled="!w.rows.length || t.editBlocked"
            @click="w.start(w.rows, 'All students')"
          >
            <Play :size="15" />Quick Entry
          </button>
        </div>
      </div>
      <div class="roster-card">
        <div class="line phase-row">
          <div class="phase-switch">
            <button :aria-pressed="t.view === 'inClass'" @click="t.selectPhase('inClass')">
              <School :size="16" />In Class</button
            ><button :aria-pressed="t.view === 'afterClass'" @click="t.selectPhase('afterClass')">
              <Sun :size="16" />After Class
            </button>
          </div>
          <span v-if="w.rows.some(w.pending)" class="absence-note"
            >Unsaved changes · provisional totals</span
          >
          <div class="rate">
            <strong>{{ w.totals.rate }}</strong> · {{ w.totals.counts.Completed }} of
            {{ w.totals.eligible }} eligible
          </div>
        </div>
        <div class="metrics">
          <button @click="w.filter = 'All students'">
            <strong>{{ w.totals.total }}</strong>Total students
          </button>
          <button
            v-for="metric in metrics"
            :key="metric"
            :aria-pressed="w.filter === metric"
            @click="w.filter = metric"
          >
            <strong>{{
              metric === 'Absent' ? w.totals.absences : w.totals.counts[metric]
            }}</strong>{{
              metric === 'Absent' && t.view === 'afterClass' ? 'Absent in class' : metric
            }}
          </button>
        </div>
        <div class="segments">
          <i v-for="m in metrics" :key="m" :style="{ flexGrow: w.totals.counts[m] }"></i>
        </div>
        <div class="line search-tools">
          <label
            ><Search :size="16" /><input
              v-model="w.query"
              type="search"
              aria-label="Search students"
              placeholder="Search students"
          /></label>
          <select v-model="w.filter" aria-label="Filter students">
            <option v-for="f in filters" :key="f">{{ f }}</option>
          </select>
          <button v-if="scoped" class="text-button" @click="w.resetFilters">Clear filters</button>
          <small>Showing {{ w.visible.length }} of {{ w.rows.length }} students</small>
          <button
            v-if="scoped"
            class="secondary-button"
            :disabled="!w.visible.length || t.editBlocked"
            @click="w.start(w.visible, w.filter + (w.query ? ' · ' + w.query : ''))"
          >
            Quick Entry ({{ w.visible.length }})
          </button>
        </div>
        <div
          ref="table"
          class="roster-scroll"
          @scroll="w.scroll = ($event.target as HTMLElement).scrollTop"
        >
          <table v-if="w.visible.length">
            <thead>
              <tr>
                <th>Student</th>
                <th v-for="d in dimensions" :key="d">{{ titles[d] }}</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="(r, i) in w.visible"
                :key="r.student.id"
                :data-row="r.student.id"
                :class="{ selected: t.student?.id === r.student.id }"
              >
                <td>
                  <button
                    class="line person"
                    :title="'Open assessment for ' + r.student.name"
                    @click="w.switchMode(false, r.student.id)"
                  >
                    <span class="avatar" :class="'avatar-' + (i % 4)">{{
                      initials(r.student.name)
                    }}</span><span
                      >{{ r.student.name
                      }}<small v-if="t.hasDuplicateName(r.student.name)">{{
                        r.student.id
                      }}</small></span
                    ><StickyNote
                      v-if="textFields.some((f) => r.record[f])"
                      :size="13"
                      aria-label="Has notes"
                    />
                  </button>
                </td>
                <td v-for="d in dimensions" :key="d">
                  <span
                    v-if="r.record[d]"
                    class="level-chip"
                    :style="{ background: colors[r.record[d]!] }"
                    >{{ labels[d][r.record[d]!] }}</span><span v-else>—</span
                  ><small v-if="d === 'number' && r.record.actualNumber"
                    >Actual: {{ r.record.actualNumber }}</small
                  >
                </td>
                <td>
                  <span class="row-status" :data-status="r.status">{{ r.status }}</span><small
                    v-if="r.absent"
                    >{{ t.view === 'afterClass' ? 'Absent in class' : r.academic }}</small
                  ><small v-if="w.pending(r)">Not saved</small>
                </td>
                <td>
                  <div class="line">
                    <button
                      class="icon-button"
                      :aria-label="'Start here · ' + r.student.name"
                      title="Start here"
                      :disabled="t.editBlocked"
                      @click="w.start(w.rows, 'All students', r.student.id)"
                    >
                      <SquarePen :size="16" />
                    </button>
                    <button
                      v-if="t.view === 'inClass'"
                      class="icon-button"
                      :title="r.absent ? 'Remove absence' : 'Mark absent'"
                      :aria-label="
                        (r.absent ? 'Remove absence' : 'Mark absent') + ' · ' + r.student.name
                      "
                      :disabled="t.editBlocked"
                      @click="t.beginAction({ type: 'attendance', studentId: r.student.id })"
                    >
                      <component :is="r.absent ? UserCheck : UserMinus" :size="16" />
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
          <div v-else class="empty-panel">
            <h2>{{ w.rows.length ? 'No matching students' : 'No students yet.' }}</h2>
            <button
              v-if="!w.rows.length"
              class="secondary-button"
              :disabled="t.editBlocked"
              @click="$emit('manage', 'addStudent')"
            >
              Add student
            </button>
          </div>
        </div>
      </div>
    </section>
    <section v-else class="empty-panel">
      <h2>No lessons yet.</h2>
      <p>Choose another term or add a lesson.</p>
    </section>
  </div>
</template>
