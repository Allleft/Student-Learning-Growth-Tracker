<script setup lang="ts">
import { ref, watch, onBeforeUnmount } from 'vue'
import { BookOpenText, NotebookPen } from '@lucide/vue'
import { useTracker } from '../stores/tracker'
import { limitFor, numberLevel, type TextField } from '../domain/assessment'
const t = useTracker()
const key = t.currentKey
const prompts: Record<TextField, [string, string]> = {
  nextStep: ['My next step is...', 'What would you like to try next?'],
  growth: ['My growth', 'What has improved since the lesson?'],
  newNextStep: ['My new next step is...', 'What would you like to work on next?'],
  sentenceExample: ['Sentence example', 'Ringo o tabete mo ii desu ka?'],
  teacherNotes: ['Teacher notes', 'Add an observation about this lesson.'],
}
const groups: { name: string; fields: TextField[] }[] = [
  {
    name: 'Student Reflection',
    fields: t.selection.phase === 'inClass' ? ['nextStep'] : ['growth', 'newNextStep'],
  },
  { name: 'Assessment Details', fields: ['sentenceExample', 'teacherNotes'] },
]
function input(event: Event, field: TextField, composition = false) {
  t.setText(key, field, (event.target as HTMLTextAreaElement).value, composition)
}
const draft = ref(''),
  error = ref('')
function cancel() {
  error.value = ''
  t.countDraft = false
  draft.value = String(t.current.actualNumber ?? '')
}
watch([() => t.current.actualNumber, () => t.draftRevision], cancel, { immediate: true })
watch(
  draft,
  (value) => {
    t.countDraft = value !== String(t.current.actualNumber ?? '')
  },
  { flush: 'sync' },
)
function apply() {
  const raw = draft.value.trim()
  const count = raw === '' ? null : Number(raw)
  const level = numberLevel(count)
  if (count !== null && (!/^\d+$/.test(raw) || !level)) {
    error.value = 'Enter a positive whole number within the safe integer range.'
    return
  }
  error.value = ''
  if (key === t.currentKey) t.setActual(count)
  if (!t.confirmation) cancel()
}
onBeforeUnmount(() => {
  t.flush()
  t.finishComposition(key)
  t.countDraft = false
})
</script>
<template>
  <div class="details-grid">
    <section v-for="(group, index) in groups" :key="group.name">
      <h3><component :is="index ? NotebookPen : BookOpenText" :size="18" />{{ group.name }}</h3>
      <div v-if="index" class="count-field">
        <label for="actual">Actual number</label>
        <div>
          <input
            id="actual"
            v-model="draft"
            inputmode="numeric"
            placeholder="Exact count"
            :disabled="t.editBlocked"
            @keydown.enter.prevent="apply()"
            @keydown.esc.prevent="cancel"
            @input="error = ''"
          />
          <button
            class="secondary-button"
            :disabled="t.editBlocked || draft === String(t.current.actualNumber ?? '')"
            @click="apply()"
          >
            Apply count
          </button>
        </div>
        <small :class="{ invalid: error }">{{
          error ||
          (t.countDraft
            ? 'Count not applied. Press Enter to apply or Escape to cancel.'
            : 'Optional. Enter the exact count if known.')
        }}</small>
      </div>
      <div v-for="field in group.fields" :key="field" class="writing">
        <label :for="field">{{ prompts[field][0] }}</label>
        <textarea
          :id="field"
          :rows="index ? 3 : 5"
          :value="t.current[field] ?? ''"
          :placeholder="prompts[field][1]"
          :disabled="t.editBlocked"
          @input="input($event, field, ($event as InputEvent).isComposing)"
          @compositionstart="input($event, field, true)"
          @compositionend="input($event, field)"
          @blur="t.flush"
        />
        <small :class="{ invalid: (t.current[field]?.length ?? 0) > limitFor(field) }"
          >{{ t.current[field]?.length ?? 0 }} / {{ limitFor(field) }}</small
        >
      </div>
    </section>
  </div>
</template>
