<script setup lang="ts">
import { version } from '../../package.json'
import { computed, ref, watch, nextTick } from 'vue'
import { Search, Ellipsis, Plus, Archive, X } from '@lucide/vue'
import { initials } from '../fixtures/demo'
import { useTracker } from '../stores/tracker'
const tracker = useTracker()
const query = ref('')
const filtered = computed(() =>
  tracker.roster.filter((student) =>
    student.name.toLowerCase().includes(query.value.trim().toLowerCase()),
  ),
)
watch(
  () => tracker.classroom.id,
  () => {
    query.value = ''
  },
)
watch(
  () => tracker.roster.length,
  async () => {
    query.value = ''
    await nextTick()
    document.querySelector('.student-item.active')?.scrollIntoView({ block: 'nearest' })
  },
)
const emit = defineEmits<{ select: []; manage: [action: string, id?: string] }>()
function selectStudent(id: string) {
  tracker.selectStudent(id)
  emit('select')
}
</script>
<template>
  <aside id="student-sidebar" class="student-sidebar" aria-label="Student list">
    <div class="sidebar-heading">
      <h2>
        Students <span>{{ tracker.roster.length }}</span>
      </h2>
      <div class="tools">
        <button
          class="icon-button"
          aria-label="Archived students"
          title="Archived students"
          @click="emit('manage', 'archivedStudent')"
        >
          <Archive :size="17" /></button
        ><button
          class="icon-button"
          aria-label="Add student"
          title="Add student"
          :disabled="tracker.editBlocked"
          @click="emit('manage', 'addStudent')"
        >
          <Plus :size="19" />
        </button>
      </div>
    </div>
    <div class="search-field">
      <Search :size="16" aria-hidden="true" /><label class="sr-only" for="student-search"
        >Search students</label
      ><input
        id="student-search"
        v-model="query"
        placeholder="Search students"
        type="search"
      /><button v-if="query" class="search-clear" aria-label="Clear search" @click="query = ''">
        <X :size="15" />
      </button>
    </div>
    <div class="roster-context">{{ tracker.classroom.name }} CLASS ROSTER</div>
    <div class="student-list">
      <div v-for="(student, index) in filtered" :key="student.id" class="roster-row">
        <button
          :data-student-id="student.id"
          class="student-item"
          :class="{ active: tracker.selection.studentId === student.id }"
          :aria-current="tracker.selection.studentId === student.id ? 'true' : undefined"
          @click="selectStudent(student.id)"
        >
          <span class="avatar" :class="`avatar-${index % 4}`">{{
            initials(student.name)
          }}</span><span class="student-item-info"
            ><strong
              >{{ student.name
              }}<span v-if="tracker.hasDuplicateName(student.name)">
                · {{ student.id }}</span
              ></strong
            ><small
              >{{ tracker.completedLessons(student.id) }} of
              {{ tracker.classLessons.length }} lessons complete</small
            ></span
          ></button
        ><button
          class="icon-button row-actions"
          :aria-label="'More actions for ' + student.name"
          @click="emit('manage', 'menuStudent', student.id)"
        >
          <Ellipsis :size="16" />
        </button>
      </div>
      <div v-if="!filtered.length && tracker.roster.length" class="empty-search">
        <Search :size="24" /><strong>No students found</strong>
        <p>Try another name in Class {{ tracker.classroom.name }}.</p>
        <button class="text-button" @click="query = ''">Clear search</button>
      </div>
    </div>
    <div class="sidebar-footer">
      <span class="small-mark" aria-hidden="true">s.</span>
      <div>
        <strong>Stacker v{{ version }}</strong
        ><span>Fictional students · Local demo</span>
      </div>
    </div>
  </aside>
</template>
