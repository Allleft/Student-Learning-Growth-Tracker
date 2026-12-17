import { computed, onScopeDispose, ref } from 'vue'
import { defineStore } from 'pinia'
import {
  assessmentKey,
  emptyAssessment,
  lessonComplete,
  type Assessment,
  type Dimension,
  type Level,
  type Phase,
} from '../domain/assessment'
import { classrooms, lessons, students } from '../fixtures/demo'
import {
  EDIT_LOCK,
  STORAGE_KEY,
  freshSnapshot,
  load,
  save,
  saveNavigation,
} from '../repositories/localStorage'

export const useTracker = defineStore('tracker', () => {
  const snapshot = ref(freshSnapshot())
  const saveError = ref('')
  const navigationError = ref('')
  const readBlocked = ref(false)
  const hasEditLock = ref(false)
  const lockMessage = ref('Checking whether another tab is editing…')
  const dirty = ref(false)
  const conflicts = ref<string[]>([])
  const pending = new Map<string, { baseline: Assessment | undefined; value: Assessment }>()
  const pendingMessage =
    'Changes are kept in this tab, but could not be saved. Retry before closing or refreshing.'
  const editBlocked = computed(
    () => readBlocked.value || !hasEditLock.value || conflicts.value.length > 0,
  )
  let releaseLock: (() => void) | undefined
  let lockAttempt: { epoch: number; ready: Promise<void>; done: Promise<void> } | undefined
  let epoch = 0
  let pageActive = true
  let disposed = false
  try {
    snapshot.value = load(window.localStorage)
    try {
      snapshot.value.selection = load(window.localStorage, window.sessionStorage).selection
    } catch {
      navigationError.value =
        'Tab navigation could not be restored. Assessment records are unchanged.'
    }
  } catch {
    readBlocked.value = true
    saveError.value =
      'Stored data could not be opened. Your original data has been kept. Retry loading or reset the demo.'
  }
  const selection = computed(() => snapshot.value.selection)
  const classroom = computed(() =>
    classrooms.find((item) => item.id === selection.value.classroomId)!,
  )
  const roster = computed(() => students.filter((item) => item.classroomId === classroom.value.id))
  function hasDuplicateName(name: string) {
    return roster.value.filter((item) => item.name === name).length > 1
  }
  const classLessons = computed(() =>
    lessons.filter((item) => item.classroomId === classroom.value.id),
  )
  const student = computed(() =>
    roster.value.find((item) => item.id === selection.value.studentId)!,
  )
  const lesson = computed(() =>
    classLessons.value.find((item) => item.id === selection.value.lessonId)!,
  )
  function assessment(studentId: string, lessonId: string, phase: Phase) {
    return snapshot.value.records[assessmentKey(studentId, lessonId, phase)] ?? emptyAssessment()
  }
  const current = computed(() =>
    assessment(student.value.id, lesson.value.id, selection.value.phase),
  )
  function persist() {
    if (!hasEditLock.value || !refreshRecords() || conflicts.value.length > 0) return
    if (!dirty.value) return
    try {
      save(window.localStorage, snapshot.value)
      pending.clear()
      dirty.value = false
      saveError.value = ''
    } catch {
      saveError.value = pendingMessage
    }
  }
  function persistSelection() {
    try {
      saveNavigation(window.sessionStorage, selection.value)
      navigationError.value = ''
    } catch {
      navigationError.value =
        'This tab’s navigation could not be saved. Assessment edits are kept separately.'
    }
  }
  function sameRecord(a: Assessment | undefined, b: Assessment | undefined) {
    return (
      a === b ||
      (!!a &&
        !!b &&
        a.independence === b.independence &&
        a.number === b.number &&
        a.complexity === b.complexity)
    )
  }
  function refreshRecords(): boolean {
    try {
      const latest = load(window.localStorage).records
      const changed: string[] = []
      for (const [key, edit] of pending) {
        if (!sameRecord(latest[key], edit.baseline) && !sameRecord(latest[key], edit.value))
          changed.push(key)
        // Overlay only pending keys; unrelated records always come from validated current storage.
        latest[key] = { ...edit.value }
      }
      snapshot.value.records = latest
      conflicts.value = changed
      readBlocked.value = false
      saveError.value = changed.length
        ? `Another tab changed ${changed.length} assessment(s) with unsaved edits here. Saving is blocked to protect both versions. Your selections remain in this tab; the other tab's saved records are unchanged. Retry checks for conflicts again. Reset demo discards all records, including these edits.`
        : dirty.value
          ? pendingMessage
          : ''
      return true
    } catch {
      readBlocked.value = true
      saveError.value =
        'Stored data could not be opened. Your original data and any unsaved edits have been kept. Retry loading or reset the demo.'
      return false
    }
  }
  async function startEditing(): Promise<void> {
    if (hasEditLock.value || disposed || !pageActive) return
    if (lockAttempt) {
      if (lockAttempt.epoch === epoch) return lockAttempt.ready
      // Wait for an invalidated request/held callback to finish releasing the real browser lock.
      await lockAttempt.done
      return startEditing()
    }
    if (!navigator.locks) {
      lockMessage.value =
        'Read-only: this browser cannot safely coordinate editing. Open this demo in a browser with Web Locks support.'
      return
    }
    let ready!: () => void
    const attempt = {
      epoch,
      ready: new Promise<void>((resolve) => {
        ready = resolve
      }),
      done: Promise.resolve(),
    }
    lockAttempt = attempt
    attempt.done = navigator.locks
      .request(EDIT_LOCK, { ifAvailable: true }, async (lock) => {
        if (!lock || disposed || !pageActive || attempt.epoch !== epoch) {
          if (!disposed && pageActive && attempt.epoch === epoch)
            lockMessage.value =
              'Read-only: another tab is editing. Close that tab, then enable editing here. You can still browse records.'
          ready()
          return
        }
        const held = new Promise<void>((release) => {
          releaseLock = release
        })
        refreshRecords()
        hasEditLock.value = true
        lockMessage.value = ''
        persistSelection()
        ready()
        await held
        if (attempt.epoch === epoch) hasEditLock.value = false
      })
      .catch(() => {
        if (!disposed && pageActive && attempt.epoch === epoch)
          lockMessage.value =
            'Read-only: editing protection could not start. Try enabling editing again.'
        ready()
      })
      .finally(() => {
        if (lockAttempt === attempt) lockAttempt = undefined
      })
    return attempt.ready
  }
  function onStorage(event: StorageEvent) {
    if ((event.key === STORAGE_KEY || event.key === null) && !hasEditLock.value) refreshRecords()
  }
  function beforeUnload(event: BeforeUnloadEvent) {
    if (dirty.value) {
      event.preventDefault()
      event.returnValue = ''
    }
  }
  function releaseEditing() {
    pageActive = false
    epoch++
    releaseLock?.()
    releaseLock = undefined
    hasEditLock.value = false
  }
  function onPageShow(event: PageTransitionEvent) {
    if (event.persisted) {
      pageActive = true
      void startEditing()
    }
  }
  window.addEventListener('storage', onStorage)
  window.addEventListener('beforeunload', beforeUnload)
  window.addEventListener('pagehide', releaseEditing)
  window.addEventListener('pageshow', onPageShow)
  onScopeDispose(() => {
    disposed = true
    releaseEditing()
    window.removeEventListener('storage', onStorage)
    window.removeEventListener('beforeunload', beforeUnload)
    window.removeEventListener('pagehide', releaseEditing)
    window.removeEventListener('pageshow', onPageShow)
  })
  function retry() {
    if (!hasEditLock.value) return
    persist()
    persistSelection()
  }
  function changeRecord(key: string, value: Assessment) {
    const baseline = pending.get(key)?.baseline ?? snapshot.value.records[key]
    if (!pending.has(key))
      pending.set(key, { baseline: baseline ? { ...baseline } : undefined, value })
    else pending.get(key)!.value = value
    snapshot.value.records[key] = value
    dirty.value = true
    persist()
  }
  function setLevel(dimension: Dimension, level: Level | null) {
    if (editBlocked.value) return
    const key = assessmentKey(student.value.id, lesson.value.id, selection.value.phase)
    changeRecord(key, { ...current.value, [dimension]: level })
  }
  function clearPhase() {
    if (editBlocked.value) return
    changeRecord(
      assessmentKey(student.value.id, lesson.value.id, selection.value.phase),
      emptyAssessment(),
    )
  }
  function selectStudent(id: string) {
    if (!roster.value.some((item) => item.id === id)) return
    selection.value.studentId = id
    persistSelection()
  }
  function selectLesson(id: string) {
    if (!classLessons.value.some((item) => item.id === id)) return
    selection.value.lessonId = id
    persistSelection()
  }
  function selectPhase(phase: Phase) {
    selection.value.phase = phase
    persistSelection()
  }
  function selectClass(id: string) {
    const firstStudent = students.find((item) => item.classroomId === id)
    const firstLesson = lessons.find((item) => item.classroomId === id)
    if (!firstStudent || !firstLesson) return
    snapshot.value.selection = {
      classroomId: id,
      studentId: firstStudent.id,
      lessonId: firstLesson.id,
      phase: selection.value.phase,
    }
    persistSelection()
  }
  function completedLessons(studentId: string) {
    return classLessons.value.filter((item) =>
      lessonComplete(
        assessment(studentId, item.id, 'inClass'),
        assessment(studentId, item.id, 'afterClass'),
      ),
    ).length
  }
  function reset() {
    if (!hasEditLock.value) return
    try {
      const fresh = freshSnapshot()
      // Reset is explicitly confirmed in the UI. Discard pending edits only after a successful write.
      save(window.localStorage, fresh)
      snapshot.value = fresh
      pending.clear()
      conflicts.value = []
      dirty.value = false
      saveError.value = ''
      readBlocked.value = false
      persistSelection()
    } catch {
      saveError.value =
        'Demo could not be reset. Existing records and unsaved edits have been kept. Retry saving pending edits or try Reset demo again.'
    }
  }
  return {
    selection,
    classroom,
    roster,
    hasDuplicateName,
    classLessons,
    student,
    lesson,
    current,
    saveError,
    navigationError,
    hasEditLock,
    editBlocked,
    lockMessage,
    dirty,
    conflicts,
    startEditing,
    persistSelection,
    readBlocked,
    assessment,
    setLevel,
    clearPhase,
    selectStudent,
    selectLesson,
    selectPhase,
    selectClass,
    completedLessons,
    reset,
    retry,
  }
})
