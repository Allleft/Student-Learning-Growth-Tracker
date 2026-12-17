import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { useTracker } from './tracker'
import {
  filtered,
  filters,
  overview,
  summary,
  attendanceKey,
  type Filter,
  type Row,
} from '../domain/overview'
import { dimensions, titles, type Phase } from '../domain/assessment'

interface Batch {
  classroomId: string
  lessonId: string
  term: number
  phase: Phase
  ids: string[]
  skipped: string[]
  current: string | null
  scope: string
}
import { scoped } from '../repositories/dataset'
const key = scoped('stacker.workspace.v1')
function restore() {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? 'null') as {
      lessons: boolean
      query: string
      filter: Filter
      batch: Batch
      scroll: number
    } | null
  } catch {
    return null
  }
}
export const useWorkspace = defineStore('workspace', () => {
  const t = useTracker()
  const saved = restore()
  const lessons = ref(saved?.lessons === true)
  const query = ref(typeof saved?.query === 'string' ? saved.query : '')
  const filter = ref<Filter>(
    saved && filters.includes(saved.filter) ? saved.filter : 'All students',
  )
  const scroll = ref(Number(saved?.scroll) || 0)
  const batch = ref<Batch>()
  const error = ref('')
  const position = ref(0)
  const rows = computed(() =>
    t.lesson ? overview(t.roster, t.catalog, t.lesson.id, t.selection.phase) : [],
  )
  const visible = computed(() => filtered(rows.value, filter.value, query.value))
  const totals = computed(() => summary(rows.value))
  const byId = computed(() => new Map(rows.value.map((row) => [row.student.id, row])))
  const queue = computed(() => batch.value?.ids.flatMap((id) => byId.value.get(id) ?? []) ?? [])
  const index = computed(() => queue.value.findIndex((r) => r.student.id === batch.value?.current))
  const current = computed(() => queue.value[index.value])
  const pending = (row: Row) =>
    t.hasPending(row.key) ||
    t.attendanceDraft?.key === attendanceKey(row.student.id, t.selection.lessonId)
  const paused = ref(false)
  function matches(b: Batch) {
    return (
      b.classroomId === t.selection.classroomId &&
      b.term === t.selection.term &&
      b.lessonId === t.lesson?.id &&
      b.phase === t.view
    )
  }
  const b = saved?.batch
  if (
    lessons.value &&
    b &&
    matches(b) &&
    Array.isArray(b.ids) &&
    b.ids.length &&
    b.ids.every((id) => typeof id === 'string') &&
    new Set(b.ids).size === b.ids.length &&
    Array.isArray(b.skipped) &&
    typeof b.scope === 'string' &&
    (b.current === null || (b.ids.includes(b.current) && b.current === t.student?.id))
  ) {
    batch.value = b
  }
  function remember() {
    try {
      sessionStorage.setItem(
        key,
        JSON.stringify({
          lessons: lessons.value,
          query: query.value,
          filter: filter.value,
          batch: batch.value,
          scroll: scroll.value,
        }),
      )
    } catch {
      t.navigationError = 'This tab could not remember the workspace. Check browser storage.'
    }
  }
  watch([lessons, query, filter, batch, scroll], remember, { deep: true, flush: 'sync' })
  function resetFilters() {
    filter.value = 'All students'
    query.value = ''
    scroll.value = 0
  }
  watch(
    () => [t.selection.classroomId, t.selection.lessonId, t.selection.term].join(':'),
    resetFilters,
  )
  function exit() {
    t.flush()
    if (batch.value && t.confirmation) t.closeAction(t.confirmation.id, true)
    batch.value = undefined
    position.value = 0
    paused.value = false
    error.value = ''
  }
  watch(
    () => t.resetRevision,
    () => {
      exit()
      resetFilters()
      lessons.value = false
    },
  )
  watch(
    () => t.generation,
    (generation, old) => {
      if (batch.value?.current && old !== 0 && generation !== old) paused.value = true
    },
    { flush: 'sync' },
  )
  watch(
    () => [t.lesson, t.student, t.view, t.roster],
    () => {
      const b = batch.value
      if (!b) return
      if (!matches(b) || (b.current !== null && b.current !== t.student?.id)) {
        exit()
        t.notice =
          'Quick Entry stopped because the lesson or student changed. Review the class before restarting.'
      } else if (b.ids.length !== queue.value.length) {
        b.ids = queue.value.map((r) => r.student.id)
        t.notice = 'An unavailable student was removed from this session.'
      }
    },
  )
  function switchMode(value: boolean, id?: string) {
    if (batch.value) return
    t.flush()
    if (value && t.view === 'compare') t.selectPhase(t.selection.phase)
    if (id) t.selectStudent(id)
    lessons.value = value
  }
  function start(list: Row[], scope: string, first?: string) {
    const ids = list.map((r) => r.student.id)
    const current = first ?? ids[0]
    if (
      !current ||
      !t.lesson ||
      !ids.includes(current) ||
      !byId.value.has(current) ||
      t.editBlocked
    )
      return
    lastMove = -Infinity
    t.selectStudent(current)
    const { classroomId, lessonId, term, phase } = t.selection
    batch.value = {
      classroomId,
      lessonId,
      term: term ?? 1,
      phase,
      ids,
      scope,
      current,
      skipped: [],
    }
    position.value = 0
    error.value = ''
    paused.value = false
  }
  let lastMove = -Infinity
  let lastAction: string | undefined
  function ready(original: string, session: number) {
    if (
      !batch.value?.current ||
      !matches(batch.value) ||
      paused.value ||
      batch.value.current !== t.student?.id ||
      !t.verifyEntry(original, session)
    ) {
      error.value = t.countDraft
        ? 'Apply the actual number or press Escape in the count field.'
        : 'Review this student and resolve any unsaved input before continuing.'
      return false
    }
    return true
  }
  function move(
    action: 'save' | 'skip' | 'previous' | 'incomplete' | 'marked',
    original: string,
    session: number,
  ) {
    const b = batch.value
    const row = current.value
    if (!b || !row || !ready(original, session)) return
    if (action === 'save' && row.academic !== 'Completed') {
      const missing = dimensions.filter((d) => row.record[d] === null)
      position.value = dimensions.indexOf(missing[0]!)
      error.value = 'Choose ' + missing.map((d) => titles[d]).join(', ') + ' or use Skip.'
      return
    }
    if (action === 'previous' && index.value <= 0) return
    const now = performance.now()
    if (action === lastAction && now - lastMove < 300) return
    lastAction = action
    lastMove = now
    if (action === 'skip' && !b.skipped.includes(row.student.id)) b.skipped.push(row.student.id)
    const next =
      action === 'incomplete'
        ? queue.value.slice(index.value + 1).find((r) => r.incomplete)
        : queue.value[index.value + (action === 'previous' ? -1 : 1)]
    b.current = next?.student.id ?? null
    if (next) t.selectStudent(next.student.id)
    position.value = 0
    error.value = ''
  }
  function edited() {
    lastMove = -Infinity
    error.value = ''
  }
  return {
    lessons,
    query,
    filter,
    scroll,
    batch,
    rows,
    visible,
    totals,
    queue,
    index,
    current,
    pending,
    paused,
    position,
    error,
    move,
    start,
    exit,
    resetFilters,
    switchMode,
    edited,
    ready,
  }
})
