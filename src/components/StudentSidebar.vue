<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Search, ChevronRight, Users, X } from '@lucide/vue'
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
const emit = defineEmits<{ select: [] }>()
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
      <Users :size="17" />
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
      <button
        v-for="(student, index) in filtered"
        :key="student.id"
        :data-student-id="student.id"
        class="student-item"
        :class="{ active: tracker.student.id === student.id }"
        :aria-current="tracker.student.id === student.id ? 'true' : undefined"
        @click="selectStudent(student.id)"
      >
        <span class="avatar" :class="`avatar-${index % 4}`">{{ initials(student.name) }}</span><span
          class="student-item-info"
          ><strong
            >{{ student.name
            }}<span v-if="tracker.hasDuplicateName(student.name)"> · {{ student.id }}</span></strong
          ><small
            >{{ tracker.completedLessons(student.id) }} of {{ tracker.classLessons.length }} lessons
            complete</small
          ></span
        ><ChevronRight v-if="tracker.student.id === student.id" :size="16" aria-hidden="true" />
      </button>
      <div v-if="!filtered.length" class="empty-search">
        <Search :size="24" /><strong>No students found</strong>
        <p>Try another name in Class {{ tracker.classroom.name }}.</p>
        <button class="text-button" @click="query = ''">Clear search</button>
      </div>
    </div>
    <div class="sidebar-footer">
      <span class="small-mark" aria-hidden="true">s.</span>
      <div>
        <strong>A little progress, every lesson.</strong
        ><span>Fictional students · Local demo</span>
      </div>
    </div>
  </aside>
</template>
