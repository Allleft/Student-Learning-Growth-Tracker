<script setup lang="ts">
import { ref, computed, onMounted, watch, nextTick } from 'vue'
import { X, Archive, Pencil, Undo2 } from '@lucide/vue'
import { useTracker } from '../stores/tracker'
import { validDate, type Pupil, type Course } from '../domain/catalog'
const props = defineProps<{ action: string; id?: string }>()
const emit = defineEmits<{ close: [] }>()
const t = useTracker()
const dialog = ref<HTMLDialogElement>()
const pupil = props.action.endsWith('Student')
const kind = pupil ? 'student' : 'lesson'
const mode = ref(props.action.replace(/Student|Lesson/, ''))
const original = t.catalog.students.find((s) => s.id === props.id)
const course = t.catalog.lessons.find((l) => l.id === props.id)
const first = ref(original?.firstName ?? ''),
  last = ref(original?.lastName ?? '')
const display = ref(
  original && original.name !== first.value + ' ' + last.value ? original.name : '',
)
const classId = ref(t.classroom.id)
const term = ref(course?.term ?? t.selection.term ?? 1)
const topic = ref(course?.topic ?? '')
const today = new Date()
const date = ref(
  course?.date ??
    [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, '0'),
      String(today.getDate()).padStart(2, '0'),
    ].join('-'),
)
function nextNumber() {
  return (
    Math.max(
      0,
      ...t.catalog.lessons
        .filter((l) => l.classroomId === classId.value && l.term === term.value)
        .map((l) => l.number),
    ) + 1
  )
}
const number = ref(course?.number ?? nextNumber())
const error = ref(''),
  duplicate = ref(false)
const name = computed(
  () => display.value.trim() || [first.value.trim(), last.value.trim()].join(' ').trim(),
)
const archived = computed(() =>
  (pupil ? t.catalog.students : t.catalog.lessons).filter(
    (x) => x.archivedAt && x.classroomId === classId.value,
  ),
)
const caption = computed(
  () =>
    (({ menu: 'Manage', add: 'Add', edit: 'Edit', archive: 'Archive', archived: 'Archived' })[
      mode.value
    ] ?? '') +
    ' ' +
    kind +
    (mode.value === 'archived' ? 's' : ''),
)
watch([classId, term], () => {
  if (!course) number.value = nextNumber()
})
watch([first, last, display, classId], () => {
  duplicate.value = false
  error.value = ''
})
onMounted(() => dialog.value?.showModal())
async function change(action: string) {
  mode.value = action
  await nextTick()
  dialog.value?.querySelector<HTMLElement>('input,.secondary-button')?.focus()
}
function commit(item: Pupil | Course) {
  error.value = t.manage(item, mode.value === 'add')
  if (!error.value) emit('close')
}
function submit() {
  const id = props.id ?? crypto.randomUUID()
  const classroomId = classId.value
  if (pupil) {
    if (!first.value.trim() || !last.value.trim()) {
      error.value = 'Enter both names.'
      return
    }
    if (
      !duplicate.value &&
      t.catalog.students.some(
        (s) =>
          s.classroomId === classroomId &&
          s.id !== id &&
          s.name.toLowerCase() === name.value.toLowerCase(),
      )
    ) {
      duplicate.value = true
      error.value = 'Another student has this display name. Keep both as separate students?'
      return
    }
    commit({
      id,
      classroomId,
      firstName: first.value.trim(),
      lastName: last.value.trim(),
      name: name.value,
      archivedAt: null,
    })
  } else {
    if (
      !validDate(date.value) ||
      !topic.value.trim() ||
      !Number.isSafeInteger(number.value) ||
      number.value < 1
    ) {
      error.value = 'Enter a valid number, topic and date.'
      return
    }
    commit({
      id,
      classroomId,
      number: number.value,
      topic: topic.value.trim(),
      term: term.value,
      date: date.value,
      archivedAt: null,
    })
  }
}
function archive() {
  const item = original ?? course
  if (item) commit({ ...item, archivedAt: new Date().toISOString() })
}
</script>
<template>
  <dialog
    ref="dialog"
    class="confirm-dialog manager"
    aria-labelledby="manager-heading"
    @cancel.prevent="emit('close')"
  >
    <div class="dialog-header">
      <h2 id="manager-heading">{{ caption }}</h2>
      <button class="icon-button" aria-label="Close dialog" @click="emit('close')">
        <X :size="18" />
      </button>
    </div>
    <p v-if="props.id">{{ original?.name ?? course?.topic }} · Class {{ t.classroom.name }}</p>
    <p v-if="error" role="alert" class="invalid">{{ error }}</p>
    <div v-if="mode === 'menu'" class="manager-menu">
      <button class="secondary-button" :disabled="t.editBlocked" @click="change('edit')">
        <Pencil :size="16" />Edit {{ kind }}
      </button>
      <button class="secondary-button" :disabled="t.editBlocked" @click="change('archive')">
        <Archive :size="16" />Archive {{ kind }}
      </button>
    </div>
    <template v-else-if="mode === 'archive'">
      <p>
        {{
          pupil
            ? 'Archiving hides this student from the active roster. Their existing learning records will be kept.'
            : 'Archiving hides this lesson from the current term. All student records and the lesson number will be kept.'
        }}
      </p>
      <div class="dialog-actions">
        <button class="secondary-button" @click="emit('close')">Cancel</button
        ><button class="primary-button" :disabled="t.editBlocked" @click="archive">
          Archive {{ kind }}
        </button>
      </div>
    </template>
    <template v-else-if="mode === 'archived'">
      <p v-if="!archived.length">No archived {{ kind }}s in this class.</p>
      <div v-for="item in archived" :key="item.id" class="archive-line">
        <span>{{
          'name' in item
            ? item.name + ' · ' + item.id
            : 'Term ' + item.term + ' · Lesson ' + item.number + ' · ' + item.topic
        }}</span><button
          class="secondary-button"
          :disabled="t.editBlocked"
          @click="commit({ ...item, archivedAt: null })"
        >
          <Undo2 :size="15" />Restore
        </button>
      </div>
    </template>
    <form v-else @submit.prevent="submit">
      <label v-if="mode === 'add'"
        >Class<select v-model="classId" aria-label="Class">
          <option v-for="c in t.catalog.classrooms" :key="c.id" :value="c.id">{{ c.name }}</option>
        </select></label
      >
      <template v-if="pupil">
        <label>First name<input v-model="first" required /></label
        ><label>Last name<input v-model="last" required /></label>
        <label
          >Display name<input v-model="display" :placeholder="name || 'First name and last name'"
        /></label>
      </template>
      <template v-else>
        <div class="form-pair">
          <label
            >Term<select v-model="term" aria-label="Term">
              <option v-for="n in 4" :key="n" :value="n">Term {{ n }}</option>
            </select></label
          >
          <label
            >Lesson number<input v-model.number="number" required min="1" step="1" type="number"
          /></label>
        </div>
        <label>Topic<input v-model="topic" required /></label>
        <label>Date<input v-model="date" required type="date" /></label>
      </template>
      <div class="dialog-actions">
        <button type="button" class="secondary-button" @click="emit('close')">Cancel</button
        ><button class="primary-button" :disabled="t.editBlocked">
          {{ duplicate ? 'Keep both' : mode === 'add' ? caption : 'Save changes' }}
        </button>
      </div>
    </form>
  </dialog>
</template>
