<script setup lang="ts">
import { ref, nextTick, onMounted } from 'vue'
import { AlertCircle } from '@lucide/vue'
import AppHeader from './components/AppHeader.vue'
import StudentSidebar from './components/StudentSidebar.vue'
import StudentProfileHeader from './components/StudentProfileHeader.vue'
import LessonNavigation from './components/LessonNavigation.vue'
import AssessmentPanel from './components/AssessmentPanel.vue'
import ConfirmDialog from './components/ConfirmDialog.vue'
import { useTracker } from './stores/tracker'
import ManagerDialog from './components/ManagerDialog.vue'
const tracker = useTracker()
const manager = ref<{ action: string; id?: string }>()
function openManager(action: string, id?: string) {
  tracker.flush()
  manager.value = { action, id }
}

onMounted(() => {
  void tracker.startEditing()
})
const sidebarOpen = ref(window.innerWidth >= 1100)
const confirmation = ref<'reset' | 'clear' | 'entire' | null>(null)
let dialogTrigger: HTMLElement | null = null
function ask(action: 'reset' | 'clear' | 'entire') {
  tracker.flush()
  dialogTrigger = document.activeElement as HTMLElement
  confirmation.value = action
}
async function closeDialog() {
  confirmation.value = null
  await nextTick()
  if (dialogTrigger instanceof HTMLButtonElement && dialogTrigger.disabled)
    document.getElementById('workspace')?.focus()
  else dialogTrigger?.focus()
}
function confirm() {
  if (confirmation.value === 'reset') tracker.reset()
  else tracker.clearPhase(confirmation.value === 'entire')
  void closeDialog()
}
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
    @reset="ask('reset')"
  />
  <div class="app-body" :class="{ 'sidebar-closed': !sidebarOpen }">
    <button
      v-if="sidebarOpen"
      class="sidebar-scrim"
      aria-label="Close student list"
      @click="sidebarOpen = false"
    ></button>
    <StudentSidebar v-if="sidebarOpen" @manage="openManager" @select="onStudentSelected" />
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
          @entire="ask('entire')"
          @clear="ask('clear')"
        />
        <footer class="workspace-footer">
          <span>STACKER <span class="middot">/</span> STUDENT LEARNING GROWTH</span
          ><span>Small steps. Meaningful growth.</span>
        </footer>
      </div>
    </main>
  </div>
  <ManagerDialog v-if="manager" v-bind="manager" @close="manager = undefined" />
  <ConfirmDialog
    v-if="confirmation"
    :title="
      confirmation === 'reset'
        ? 'Reset demo data?'
        : confirmation === 'entire'
          ? 'Clear entire assessment?'
          : 'Clear stack selections?'
    "
    :message="
      confirmation === 'reset'
        ? 'This removes all edits on this device and restores the fictional demo students and assessments.'
        : (confirmation === 'entire'
            ? 'Remove all three levels, the exact count, reflections, example and teacher notes'
            : 'Remove all three levels and the exact count, keeping reflections, example and teacher notes') +
          ' for ' +
          tracker.student?.name +
          ', Lesson ' +
          tracker.lesson?.number +
          ', ' +
          (tracker.selection.phase === 'inClass' ? 'In Class' : 'After Class') +
          '? The other phase will be kept.'
    "
    :confirm-label="
      confirmation === 'reset'
        ? 'Reset demo'
        : confirmation === 'entire'
          ? 'Clear entire assessment'
          : 'Clear stack selections'
    "
    @cancel="closeDialog"
    @confirm="confirm"
  />
</template>
