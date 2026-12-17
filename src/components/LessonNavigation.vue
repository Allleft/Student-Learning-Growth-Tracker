<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from 'vue'
import { ChevronLeft, ChevronRight } from '@lucide/vue'
import { completion } from '../domain/assessment'
import { formatDate } from '../fixtures/demo'
import { useTracker } from '../stores/tracker'
import CompletionBadge from './CompletionBadge.vue'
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
watch(() => tracker.lesson.id, showCurrentLesson)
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
        <button class="icon-button" aria-label="Scroll lessons left" @click="scroll(-1)">
          <ChevronLeft :size="17" /></button
        ><button class="icon-button" aria-label="Scroll lessons right" @click="scroll(1)">
          <ChevronRight :size="17" />
        </button>
      </div>
    </div>
    <nav ref="scroller" class="lesson-list" aria-label="Lessons">
      <button
        v-for="lesson in tracker.classLessons"
        :key="lesson.id"
        :data-lesson-id="lesson.id"
        class="lesson-card"
        :class="{ active: lesson.id === tracker.lesson.id }"
        :aria-current="lesson.id === tracker.lesson.id ? 'true' : undefined"
        @click="tracker.selectLesson(lesson.id)"
      >
        <span class="lesson-number"
          >LESSON {{ String(lesson.number).padStart(2, '0')
          }}<span
            v-if="lesson.id === tracker.lesson.id"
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
              :status="completion(tracker.assessment(tracker.student.id, lesson.id, 'inClass'))"
            />In</span
          ><span
            ><CompletionBadge
              compact
              :status="completion(tracker.assessment(tracker.student.id, lesson.id, 'afterClass'))"
            />After</span
          ></span
        >
      </button>
    </nav>
  </section>
</template>
