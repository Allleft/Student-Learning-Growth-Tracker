<script setup lang="ts">
import { Check, AlertCircle, PanelLeft, RotateCcw, ChevronDown } from '@lucide/vue'

import { useTracker } from '../stores/tracker'
import { useWorkspace } from '../stores/workspace'
import { Users, BookOpen } from '@lucide/vue'
const w = useWorkspace()
const tracker = useTracker()
defineProps<{ sidebarOpen: boolean }>()
defineEmits<{ toggleSidebar: []; reset: [] }>()
</script>
<template>
  <header class="app-header">
    <div class="brand">
      <span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i></span
      ><span>stacker<span class="brand-dot">.</span></span>
    </div>
    <nav aria-label="Workspace" class="mode-nav">
      <button :disabled="!!w.batch" :aria-pressed="!w.lessons" @click="w.switchMode(false)">
        <Users :size="16" />Students
      </button>
      <button :disabled="!!w.batch" :aria-pressed="w.lessons" @click="w.switchMode(true)">
        <BookOpen :size="16" />Lessons
      </button>
    </nav>
    <div class="header-actions">
      <span class="demo-badge"><span></span>Demo mode</span>
      <span class="save-status" role="status"
        ><AlertCircle
          v-if="tracker.saveError || tracker.dirty || tracker.countDraft"
          :size="15"
        /><Check v-else :size="15" />{{
          tracker.saving && !tracker.saveError
            ? 'Saving...'
            : tracker.dirty || tracker.countDraft || tracker.saveError || tracker.navigationError
              ? 'Not saved'
              : !tracker.hasEditLock
                ? 'Read-only tab'
                : 'Saved on this device'
        }}</span
      >
      <button
        class="icon-button reset-button"
        aria-label="Reset demo data"
        title="Reset demo data"
        :disabled="!tracker.hasEditLock"
        @click="$emit('reset')"
      >
        <RotateCcw :size="18" />
      </button>
    </div>
  </header>
  <div class="workspace-bar">
    <div class="class-switcher">
      <button
        v-if="!w.lessons"
        class="icon-button"
        :aria-expanded="sidebarOpen"
        aria-controls="student-sidebar"
        aria-label="Toggle student list"
        @click="$emit('toggleSidebar')"
      >
        <PanelLeft :size="19" />
      </button>
      <label for="classroom">Class</label>
      <div class="select-wrap">
        <select
          id="classroom"
          :disabled="!!w.batch"
          :value="tracker.classroom.id"
          @change="tracker.selectClass(($event.target as HTMLSelectElement).value)"
        >
          <option
            v-for="classroom in tracker.catalog.classrooms"
            :key="classroom.id"
            :value="classroom.id"
          >
            Year {{ classroom.yearLevel }} · {{ classroom.name }}
          </option></select
        ><ChevronDown :size="14" aria-hidden="true" />
      </div>
    </div>
    <span class="workspace-label"
      >{{ w.lessons ? 'Lessons' : 'Student workspace' }} <span>/</span>
      <strong>{{
        w.batch ? 'Quick Entry' : w.lessons ? 'Class overview' : 'Assessments'
      }}</strong></span
    >
    <select
      class="term-picker"
      :disabled="!!w.batch"
      aria-label="Term"
      :value="tracker.selection.term"
      @change="tracker.selectTerm(Number(($event.target as HTMLSelectElement).value))"
    >
      <option v-for="n in 4" :key="n" :value="n">
        Term {{ n }}, {{ tracker.classroom.academicYear }}
      </option>
    </select>
  </div>
</template>
