<script setup lang="ts">
import { computed, ref, onMounted, onBeforeUnmount, watch, nextTick } from 'vue'
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  SkipForward,
  UserMinus,
  Keyboard,
  Check,
} from '@lucide/vue'
import { useWorkspace } from '../stores/workspace'
import { useTracker } from '../stores/tracker'
import { dimensions, titles, type Level } from '../domain/assessment'
import { summary } from '../domain/overview'
import { initials } from '../fixtures/demo'
import AssessmentStack from './AssessmentStack.vue'
import DetailsPanel from './DetailsPanel.vue'
const t = useTracker()
const w = useWorkspace()
const details = ref<HTMLDetailsElement>()
const panel = ref<HTMLElement>()
const totals = computed(() => summary(w.queue))
const missing = computed(() => w.queue.filter((r) => r.incomplete))
const blocked = computed(() => w.paused || t.editBlocked || !!t.attendanceDraft || !w.current)
const failed = computed(() => t.hasPending(t.currentKey) && !!t.saveError)
const actions = computed(() => {
  const key = t.currentKey,
    session = t.generation
  return (action: Parameters<typeof w.move>[0]) => w.move(action, key, session)
})
function resume() {
  w.paused = false
  w.error = ''
  composing = false
  panel.value?.focus()
}
function leave() {
  if (t.countDraft || composing) {
    w.error = composing
      ? 'Finish composing text first.'
      : 'Apply the actual number or cancel it with Escape first.'
    if (details.value) details.value.open = true
    return
  }
  w.exit()
}
function numberDecision(id: number, level: Level) {
  return { id, level, batch: w.batch, key: t.currentKey, generation: t.generation }
}
let decision: ReturnType<typeof numberDecision> | undefined
watch(
  () => t.levelResult,
  (result) => {
    if (!decision || result?.id !== decision.id || result.outcome === 'save-failed') return
    const request = decision
    decision = undefined
    if (
      result.outcome === 'confirmed' &&
      request.batch === w.batch &&
      request.key === t.currentKey &&
      request.generation === t.generation &&
      !blocked.value &&
      t.current.number === request.level &&
      t.current.actualNumber == null
    ) {
      w.error = ''
      w.position = dimensions.indexOf('complexity')
    }
  },
  { flush: 'sync' },
)
function choose(index: number, value: Level | null) {
  if (blocked.value || t.confirmation || composing || failed.value) return
  w.edited()
  const id = t.setLevel(dimensions[index]!, value)
  w.position = id !== undefined || value === null ? index : index + 1
  if (id !== undefined && value !== null) decision = numberDecision(id, value)
}
function act(event: MouseEvent, operation: Parameters<typeof w.move>[0] | 'attendance') {
  const owner = (event.currentTarget as HTMLButtonElement).parentElement?.dataset.owner
  if (owner !== t.currentKey + ':' + t.generation) return
  if (operation === 'attendance') mark()
  else actions.value(operation)
}
function mark() {
  if (w.ready(t.currentKey, t.generation) && w.current)
    t.beginAction({ type: 'attendance', studentId: w.current.student.id })
}
watch(
  () => t.attendanceSaved,
  () => {
    if (w.current?.status === 'Absent') actions.value('marked')
  },
)
watch(
  () => w.batch?.current,
  async () => {
    await nextTick()
    if (details.value) details.value.open = false
    panel.value?.focus({ preventScroll: true })
    document.getElementById('workspace')?.scrollTo(0, 0)
  },
)
watch(
  () => w.error,
  () => {
    if (w.error && t.countDraft && details.value) details.value.open = true
  },
)
let composing = false
function begin() {
  composing = true
}
function end() {
  composing = false
}
function onKey(e: KeyboardEvent) {
  const target = e.target
  if (
    e.ctrlKey ||
    e.altKey ||
    e.metaKey ||
    e.shiftKey ||
    e.defaultPrevented ||
    e.isComposing ||
    composing ||
    e.keyCode === 229 ||
    t.confirmation ||
    document.querySelector('dialog[open]') ||
    blocked.value ||
    failed.value ||
    (target instanceof HTMLElement &&
      (target.isContentEditable || target.closest('input,textarea,select')))
  )
    return
  const key = /^Numpad[1-5]$/.test(e.code) ? e.code.slice(-1) : e.key.toLowerCase()
  if (!['1', '2', '3', '4', '5', 'enter', 'backspace', 's', 'escape'].includes(key)) return
  if (e.repeat) {
    e.preventDefault()
    return
  }
  if (
    key === 'enter' &&
    target instanceof HTMLElement &&
    target.closest('button:not([role=radio]),summary,a')
  )
    return
  e.preventDefault()
  if (key === 'escape') leave()
  else if (key === 'enter') actions.value('save')
  else if (key === 's') actions.value('skip')
  else if (key === 'backspace') w.position = Math.max(0, w.position - 1)
  else if (w.position < 3) choose(w.position, Number(key) as Level)
}
onMounted(() => {
  panel.value?.focus({ preventScroll: true })
  window.addEventListener('keydown', onKey)
  window.addEventListener('compositionstart', begin)
  window.addEventListener('compositionend', end)
})
onBeforeUnmount(() => {
  if (decision) t.closeAction(decision.id, true)
  decision = undefined
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('compositionstart', begin)
  window.removeEventListener('compositionend', end)
})
</script>
<template>
  <section v-if="w.batch && t.lesson" ref="panel" class="quick" tabindex="-1">
    <div class="line quick-top">
      <button class="text-button" @click="leave">
        <ArrowLeft :size="15" />Back to class overview
      </button>
      <span
        >Lesson {{ t.lesson.number }} — {{ t.lesson.topic }} · Class {{ t.classroom.name }} · Term
        {{ t.lesson.term }} · <b>{{ t.view === 'inClass' ? 'In Class' : 'After Class' }}</b></span
      >
    </div>
    <div v-if="w.current" class="roster-card">
      <div class="line identity">
        <span class="avatar">{{ initials(w.current.student.name) }}</span>
        <div aria-live="polite">
          <p class="eyebrow">QUICK ENTRY</p>
          <h1>{{ w.current.student.name }}</h1>
          <small v-if="t.hasDuplicateName(w.current.student.name)">{{
            w.current.student.id
          }}</small>
        </div>
        <div>
          <span class="row-status" :data-status="w.current.status">{{
            w.current.status
          }}</span><small v-if="w.current.absent && t.view === 'afterClass'">Absent in class</small>
          <small class="entry-state">{{
            w.pending(w.current) || t.countDraft
              ? 'Not saved'
              : t.editBlocked
                ? 'Read only'
                : 'Saved'
          }}</small>
        </div>
        <div class="queue-count">
          <b>Student {{ w.index + 1 }} of {{ w.queue.length }}</b
          ><small>{{ w.batch.scope }}</small>
        </div>
      </div>
      <div class="segments">
        <i :style="{ width: (100 * (w.index + 1)) / w.queue.length + '%' }"></i>
      </div>
      <div v-if="w.paused" class="save-error">
        <span>Editing session changed. Review this student before continuing.</span
        ><button class="secondary-button" :disabled="t.editBlocked" @click="resume">
          Resume entry
        </button>
      </div>
      <div v-if="w.error" class="entry-warning" role="alert">{{ w.error }}</div>
      <div :key="w.current.key" class="stack-grid">
        <AssessmentStack
          v-for="(dimension, i) in dimensions"
          :key="dimension"
          :dimension="dimension"
          :disabled="blocked"
          :model-value="w.current.record[dimension]"
          :class="{ 'entry-focus': w.position === i }"
          @update:model-value="choose(i, $event)"
        />
      </div>
      <details ref="details" class="extra">
        <summary>Additional details</summary>
        <fieldset :disabled="blocked"><DetailsPanel :key="w.current.key" /></fieldset>
      </details>
      <div
        :key="w.current.key + t.generation"
        class="line quick-actions"
        :data-owner="t.currentKey + ':' + t.generation"
      >
        <button
          class="secondary-button"
          :disabled="!w.index || blocked"
          @click="act($event, 'previous')"
        >
          <ChevronLeft :size="16" />Previous
        </button>
        <button
          v-if="t.view === 'inClass'"
          class="text-button"
          :disabled="blocked"
          @click="act($event, 'attendance')"
        >
          <UserMinus :size="15" />{{ w.current.absent ? 'Remove absence' : 'Mark absent' }}
        </button>
        <button class="text-button" :disabled="blocked" @click="act($event, 'incomplete')">
          Next incomplete
        </button>
        <button class="secondary-button" :disabled="blocked" @click="act($event, 'skip')">
          <SkipForward :size="15" />Skip
        </button>
        <button class="primary-button" :disabled="blocked" @click="act($event, 'save')">
          Save &amp; Next<ArrowRight :size="16" />
        </button>
      </div>
    </div>
    <div v-else class="roster-card end-card">
      <p class="eyebrow">QUICK ENTRY · {{ w.batch.scope }}</p>
      <h1>Quick Entry summary</h1>
      <div class="metrics">
        <span
          ><strong>{{ totals.total }}</strong
          >Students in session</span
        ><span v-for="(count, name) in totals.counts" :key="name"
          ><strong>{{ count }}</strong
          >{{ name }}</span
        >
      </div>
      <p>
        Skipped during session · {{ w.batch.skipped.length }} &nbsp; | &nbsp; Pending save /
        conflicts · {{ w.queue.filter(w.pending).length }}
      </p>
      <p>
        Whole class · {{ w.totals.counts.Completed }} of {{ w.totals.eligible }} eligible completed
        ({{ w.totals.rate }})
      </p>
      <div class="line">
        <button
          class="primary-button"
          :disabled="!missing.length || t.editBlocked"
          @click="w.start(missing, 'Review incomplete')"
        >
          Review incomplete</button
        ><button class="secondary-button" @click="leave">Return to class overview</button>
      </div>
      <h2 v-if="missing.length">Still to record</h2>
      <p v-for="row in missing" :key="row.key">
        {{ row.student.name }} ·
        {{
          dimensions
            .filter((d) => row.record[d] === null)
            .map((d) => titles[d])
            .join(', ')
        }}
      </p>
    </div>
    <div v-if="w.current" class="line shortcuts">
      <Keyboard :size="18" /><span>1–5 Select level</span><span>Backspace Previous stack</span
      ><span>S Skip</span><span>Esc Exit</span
      ><span><Check v-if="w.position === 3" :size="14" />Enter Save &amp; next</span>
    </div>
  </section>
</template>
