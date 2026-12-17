<script setup lang="ts">
import { initials } from '../fixtures/demo'
import { useTracker } from '../stores/tracker'
const tracker = useTracker()
</script>
<template>
  <section v-if="tracker.student" class="student-profile" aria-label="Selected student">
    <span class="avatar profile-avatar">{{ initials(tracker.student.name) }}</span>
    <div>
      <p class="eyebrow">STUDENT LEARNING RECORD</p>
      <h1>{{ tracker.student.name }}</h1>
      <p>
        Year {{ tracker.classroom.yearLevel }} <span class="middot">·</span> Class
        {{ tracker.classroom.name }}
        <span v-if="tracker.hasDuplicateName(tracker.student.name)">
          · ID {{ tracker.student.id }}</span
        >
      </p>
    </div>
    <div class="student-progress">
      <span
        ><strong>{{ tracker.completedLessons(tracker.student.id) }}</strong> of
        {{ tracker.classLessons.length }} lessons complete</span
      ><progress
        :value="tracker.completedLessons(tracker.student.id)"
        :max="tracker.classLessons.length || 1"
        aria-label="Completed lessons"
      ></progress>
    </div>
  </section>
</template>
