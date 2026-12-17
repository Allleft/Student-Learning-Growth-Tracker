import { computed, onScopeDispose, ref } from 'vue'
import { defineStore } from 'pinia'
import {
  assessmentKey,
  emptyAssessment,
  lessonComplete,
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
  const editBlocked = computed(() => readBlocked.value || !hasEditLock.value)
  let releaseLock: (() => void) | undefined
  let requesting = false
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
    if (editBlocked.value) return
    try {
      save(window.localStorage, snapshot.value)
      dirty.value = false
      saveError.value = ''
    } catch {
      dirty.value = true
      saveError.value =
        'Changes are kept in this tab, but could not be saved. Retry before closing or refreshing.'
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
  function refreshRecords() {
    try {
      snapshot.value.records = load(window.localStorage).records
      readBlocked.value = false
      saveError.value = ''
    } catch {
      readBlocked.value = true
      saveError.value =
        'Stored data could not be opened. Your original data has been kept. Retry loading or reset the demo.'
    }
  }
  async function startEditing(): Promise<void> {
    if (hasEditLock.value || requesting || disposed) return
    if (!navigator.locks) {
      lockMessage.value =
        'Read-only: this browser cannot safely coordinate editing. Open this demo in a browser with Web Locks support.'
      return
    }
    requesting = true
    await new Promise<void>((ready) => {
      void navigator.locks
        .request(EDIT_LOCK, { ifAvailable: true }, async (lock) => {
          requesting = false
          if (!lock || disposed) {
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
          hasEditLock.value = false
        })
        .catch(() => {
          requesting = false
          lockMessage.value =
            'Read-only: editing protection could not start. Try enabling editing again.'
          ready()
        })
    })
  }
  function onStorage(event: StorageEvent) {
    if (event.key === STORAGE_KEY && !hasEditLock.value) refreshRecords()
  }
  function beforeUnload(event: BeforeUnloadEvent) {
    if (dirty.value) {
      event.preventDefault()
      event.returnValue = ''
    }
  }
  function releaseEditing() {
    releaseLock?.()
    releaseLock = undefined
    hasEditLock.value = false
  }
  function onPageShow(event: PageTransitionEvent) {
    if (event.persisted) void startEditing()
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
    if (!readBlocked.value) {
      persist()
      persistSelection()
      return
    }
    try {
      snapshot.value.records = load(window.localStorage).records
      readBlocked.value = false
      saveError.value = ''
    } catch {
      saveError.value = 'Stored data still cannot be opened. It has not been overwritten.'
    }
  }
  function setLevel(dimension: Dimension, level: Level | null) {
    if (editBlocked.value) return
    const key = assessmentKey(student.value.id, lesson.value.id, selection.value.phase)
    snapshot.value.records[key] = { ...current.value, [dimension]: level }
    persist()
  }
  function clearPhase() {
    if (editBlocked.value) return
    snapshot.value.records[
      assessmentKey(student.value.id, lesson.value.id, selection.value.phase)
    ] = emptyAssessment()
    persist()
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
    snapshot.value = freshSnapshot()
    readBlocked.value = false
    persist()
    persistSelection()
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
