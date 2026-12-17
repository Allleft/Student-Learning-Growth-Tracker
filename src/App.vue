<script setup lang="ts">
import { defineAsyncComponent, computed, ref, nextTick, onMounted, watch } from 'vue'
import { AlertCircle } from '@lucide/vue'
import AppHeader from './components/AppHeader.vue'
import StudentSidebar from './components/StudentSidebar.vue'
import StudentProfileHeader from './components/StudentProfileHeader.vue'
import LessonNavigation from './components/LessonNavigation.vue'
import AssessmentPanel from './components/AssessmentPanel.vue'
import ConfirmDialog from './components/ConfirmDialog.vue'
import { useTracker } from './stores/tracker'
import ManagerDialog from './components/ManagerDialog.vue'
import { dimensions, labels, titles, type Assessment } from './domain/assessment'

function draftText(record: Assessment) {
  const lines = dimensions.map((d) => {
    const level = record[d]
    return titles[d] + ' — ' + (level ? labels[d][level] : 'Not recorded')
  })
  if (record.actualNumber) lines.push('Actual number — ' + record.actualNumber)
  if (record.nextStep) lines.push('My next step is… ' + record.nextStep)
  if (record.growth) lines.push('My growth — ' + record.growth)
  if (record.newNextStep) lines.push('My new next step is… ' + record.newNextStep)
  if (record.sentenceExample) lines.push('Sentence example — ' + record.sentenceExample)
  if (record.teacherNotes) lines.push('Teacher notes — ' + record.teacherNotes)
  return lines.join('\n')
}
import { useWorkspace } from './stores/workspace'
import ClassOverview from './components/ClassOverview.vue'
import QuickEntry from './components/QuickEntry.vue'
const tracker = useTracker()
import { useReports } from './stores/reports'
import { sample, annual } from './repositories/dataset'
const Reports = defineAsyncComponent(() => import('./components/analytics/Reports.vue'))
const w = useWorkspace()
const r = useReports()
const showRoster = computed(() => !w.lessons && r.mode !== 'analytics' && sidebarOpen.value)
watch(
  () => [w.lessons, !!w.batch],
  () => {
    document.getElementById('workspace')?.scrollTo(0, 0)
  },
)
const manager = ref<{ action: string; id?: string }>()
function openManager(action: string, id?: string) {
  tracker.flush()
  manager.value = { action, id }
}

onMounted(() => {
  void tracker.startEditing()
})
const sidebarOpen = ref(window.innerWidth >= 1100)
let dialogTrigger: HTMLElement | null = null
watch(
  () => tracker.confirmation,
  async (action) => {
    if (action) {
      dialogTrigger = document.activeElement as HTMLElement
      return
    }
    await nextTick()
    if (dialogTrigger instanceof HTMLButtonElement && dialogTrigger.disabled)
      document.getElementById('workspace')?.focus()
    else dialogTrigger?.focus()
  },
)
function onStudentSelected() {
  if (window.innerWidth < 1100) {
    sidebarOpen.value = false
    void nextTick(() => document.querySelector<HTMLElement>('#workspace')?.focus())
  }
}
</script>
<template>
  <a class="skip-link" href="#workspace">Skip to assessment</a>
  <AppHeader
    :sidebar-open="sidebarOpen"
    @toggle-sidebar="sidebarOpen = !sidebarOpen"
    @reset="tracker.beginAction({ type: 'reset' })"
  />
  <div
    class="app-body"
    :class="{ 'sidebar-closed': !showRoster, 'lesson-mode': w.lessons, 'report-mode': !!r.page }"
  >
    <button
      v-if="showRoster"
      class="sidebar-scrim"
      aria-label="Close student list"
      @click="sidebarOpen = false"
    ></button>
    <StudentSidebar v-if="showRoster" @manage="openManager" @select="onStudentSelected" />
    <main id="workspace" tabindex="-1">
      <div class="workspace-content">
        <div
          v-if="tracker.lockMessage"
          class="editing-notice"
          role="status"
          data-testid="editing-protection"
        >
          <p>{{ tracker.lockMessage }}</p>
          <button class="secondary-button" @click="tracker.startEditing()">Enable editing</button>
        </div>
        <div v-if="tracker.navigationError" class="save-error" role="alert">
          <p>{{ tracker.navigationError }}</p>
          <button class="secondary-button" @click="tracker.persistSelection()">
            Retry navigation
          </button>
        </div>
        <div v-if="tracker.saveError" class="save-error" role="alert">
          <AlertCircle :size="20" />
          <p>{{ tracker.saveError }}</p>
          <button
            class="secondary-button"
            :disabled="!tracker.hasEditLock"
            @click="tracker.retry()"
          >
            {{ tracker.readBlocked ? 'Retry loading' : 'Retry save' }}
          </button>
        </div>
        <div v-if="tracker.notice" role="alert" class="save-error">
          <p>{{ tracker.notice }}</p>
          <button class="secondary-button" @click="tracker.notice = ''">Dismiss</button>
        </div>
        <details
          v-for="draft in tracker.unavailable"
          :key="draft.key"
          class="editing-notice"
          style="display: block"
        >
          <summary>Unsaved draft · {{ draft.label }}</summary>
          <pre
            style="font: inherit; white-space: pre-wrap; overflow-wrap: anywhere; user-select: text"
            >{{ draftText(draft.value) }}</pre>
          <button
            class="secondary-button"
            :disabled="!tracker.hasEditLock"
            @click="tracker.beginAction({ type: 'discard', target: draft.key })"
          >
            Discard unavailable draft
          </button>
        </details>
        <div v-if="tracker.attendanceDraft" class="save-error">
          <span
            >Unsaved attendance · {{ tracker.attendanceDraft.owner.name }} ·
            {{ tracker.attendanceDraft.course.topic }}</span
          ><button
            class="secondary-button"
            @click="tracker.beginAction({ type: 'cancelAttendance' })"
          >
            Discard change
          </button>
        </div>
        <div v-if="sample" class="sample-strip">
          <span
            >{{ annual ? 'Full-year sample · 2026' : 'Sample data' }} · Fictional records only</span
          >
          <button
            v-if="!annual"
            :disabled="!!w.batch || !tracker.hasEditLock || tracker.readBlocked"
            @click="r.changeDataset('annual')"
          >
            Load full-year sample data
          </button>
          <button :disabled="!!w.batch" @click="r.changeDataset()">Return to my records</button>
        </div>
        <button v-if="r.previous && !w.batch" class="text-button report-back" @click="r.back">
          ← Back to {{ r.previous === 'analytics' ? 'Analytics' : 'Progress' }}
        </button>
        <Reports v-if="r.page" />
        <QuickEntry v-else-if="w.batch" />
        <ClassOverview v-else-if="w.lessons" @manage="openManager" />
        <template v-else>
          <StudentProfileHeader />
          <div v-if="!tracker.student" class="empty-panel">
            <h2>No students yet.</h2>
            <button
              class="primary-button"
              :disabled="tracker.editBlocked"
              @click="openManager('addStudent')"
            >
              Add student</button
            ><button class="text-button" @click="openManager('archivedStudent')">
              Archived students
            </button>
          </div>
          <LessonNavigation @manage="openManager" />
          <AssessmentPanel
            v-if="tracker.student && tracker.lesson"
            @entire="tracker.beginAction({ type: 'entire' })"
            @clear="tracker.beginAction({ type: 'clear' })"
          />
        </template>
        <footer class="workspace-footer">
          <span>STACKER <span class="middot">/</span> STUDENT LEARNING GROWTH</span
          ><span>Small steps. Meaningful growth.</span>
        </footer>
      </div>
    </main>
  </div>
  <ManagerDialog v-if="manager" v-bind="manager" @close="manager = undefined" />
  <ConfirmDialog
    v-if="tracker.confirmation"
    :key="tracker.confirmation.id"
    v-bind="tracker.confirmation"
    @cancel="tracker.closeAction"
    @confirm="tracker.confirmAction"
  />
</template>
