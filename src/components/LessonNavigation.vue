<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from 'vue'
import { ChevronLeft, ChevronRight, Plus, Archive, Ellipsis } from '@lucide/vue'
import { completion } from '../domain/assessment'
import { formatDate } from '../fixtures/demo'
import { useTracker } from '../stores/tracker'
import CompletionBadge from './CompletionBadge.vue'
defineEmits<{ manage: [action: string, id?: string] }>()
const tracker = useTracker()
const scroller = ref<HTMLElement>()
async function showCurrentLesson() {
  await nextTick()
  const container = scroller.value
  const active = container?.querySelector<HTMLElement>('[aria-current="true"]')
  if (!container || !active) return
  const offset = active.getBoundingClientRect().left - container.getBoundingClientRect().left
  container.scrollTo({
    left: container.scrollLeft + offset - (container.clientWidth - active.clientWidth) / 2,
    behavior: 'instant',
  })
}
onMounted(showCurrentLesson)
watch(() => tracker.selection.lessonId, showCurrentLesson)
function scroll(direction: number) {
  scroller.value?.scrollBy({
    left: 280 * direction,
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
  })
}
</script>
<template>
  <section class="lesson-section" aria-labelledby="lessons-heading">
    <div class="section-heading">
      <h2 id="lessons-heading">
        Lessons <span>{{ tracker.classLessons.length }}</span>
      </h2>
      <div class="lesson-scroll-buttons">
        <button
          class="text-button add-lesson"
          :disabled="tracker.editBlocked"
          @click="$emit('manage', 'addLesson')"
        >
          <Plus :size="16" />Add lesson
        </button>
        <button
          class="icon-button"
          aria-label="Archived lessons"
          title="Archived lessons"
          @click="$emit('manage', 'archivedLesson')"
        >
          <Archive :size="16" />
        </button>
        <button
          v-if="tracker.lesson"
          class="icon-button"
          aria-label="More lesson actions"
          title="More lesson actions"
          @click="$emit('manage', 'menuLesson', tracker.lesson.id)"
        >
          <Ellipsis :size="17" />
        </button>
        <button class="icon-button" aria-label="Scroll lessons left" @click="scroll(-1)">
          <ChevronLeft :size="17" /></button
        ><button class="icon-button" aria-label="Scroll lessons right" @click="scroll(1)">
          <ChevronRight :size="17" />
        </button>
      </div>
    </div>
    <nav v-if="tracker.classLessons.length" ref="scroller" class="lesson-list" aria-label="Lessons">
      <button
        v-for="lesson in tracker.classLessons"
        :key="lesson.id"
        :data-lesson-id="lesson.id"
        class="lesson-card"
        :class="{ active: lesson.id === tracker.selection.lessonId }"
        :aria-current="lesson.id === tracker.selection.lessonId ? 'true' : undefined"
        @click="tracker.selectLesson(lesson.id)"
      >
        <span class="lesson-number"
          >LESSON {{ String(lesson.number).padStart(2, '0')
          }}<span
            v-if="lesson.id === tracker.selection.lessonId"
            class="active-dot"
            aria-hidden="true"
          ></span
        ></span>
        <strong>{{ lesson.topic }}</strong><time :datetime="lesson.date">{{
          formatDate(lesson.date)
        }}</time>
        <span class="lesson-phases"
          ><span
            ><CompletionBadge
              compact
              :status="
                completion(tracker.assessment(tracker.selection.studentId, lesson.id, 'inClass'))
              "
            />{{
              tracker.catalog.attendance[tracker.selection.studentId + ':' + lesson.id]
                ? 'Absent'
                : 'In'
            }}</span
          ><span
            ><CompletionBadge
              compact
              :status="
                completion(tracker.assessment(tracker.selection.studentId, lesson.id, 'afterClass'))
              "
            />After</span
          ></span
        >
      </button>
    </nav>
    <div v-else class="empty-panel">
      <h2>No lessons yet.</h2>
      <p>Choose another term or add the first lesson for this term.</p>
      <button
        class="primary-button"
        :disabled="tracker.editBlocked"
        @click="$emit('manage', 'addLesson')"
      >
        Add lesson
      </button>
    </div>
  </section>
</template>
