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
import { activeLessons, recover, type Selection, type Pupil, type Course } from '../domain/catalog'
import {
  sameRecord,
  numberLevel,
  textFields,
  limitFor,
  type TextField,
  type AssessmentView,
} from '../domain/assessment'
import {
  EDIT_LOCK,
  initialize,
  LEGACY_KEY,
  BACKUP_KEY,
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
  const catalog = computed(() => snapshot.value)
  const classroom = computed(() => {
    const item =
      catalog.value.classrooms.find((c) => c.id === selection.value.classroomId) ??
      catalog.value.classrooms[0]
    if (!item) throw Error('Missing classroom')
    return item
  })
  const roster = computed(() =>
    catalog.value.students.filter((s) => !s.archivedAt && s.classroomId === classroom.value.id),
  )
  function hasDuplicateName(name: string) {
    return roster.value.filter((s) => s.name === name).length > 1
  }
  const classLessons = computed(() =>
    activeLessons(catalog.value, classroom.value.id, selection.value.term ?? 1),
  )
  const student = computed(() => roster.value.find((s) => s.id === selection.value.studentId))
  const lesson = computed(() => classLessons.value.find((l) => l.id === selection.value.lessonId))
  const view = computed<AssessmentView>(() =>
    selection.value.compare ? 'compare' : selection.value.phase,
  )
  const currentKey = computed(() =>
    assessmentKey(selection.value.studentId, selection.value.lessonId, selection.value.phase),
  )
  function assessment(studentId: string, lessonId: string, phase: Phase) {
    return snapshot.value.records[assessmentKey(studentId, lessonId, phase)] ?? emptyAssessment()
  }
  const current = computed(() =>
    assessment(selection.value.studentId, selection.value.lessonId, selection.value.phase),
  )
  const saving = ref(false)
  let timer: ReturnType<typeof setTimeout> | undefined
  let composing = false
  function cancelTimer() {
    clearTimeout(timer)
    timer = undefined
    saving.value = false
  }
  function flush() {
    if (timer && !composing) persist()
  }
  function finishComposition(key: string) {
    if (key !== currentKey.value || !composing) return
    composing = false
    saving.value = false
    if (dirty.value) saveError.value = pendingMessage
  }
  function persist() {
    if (composing) return
    cancelTimer()
    if (
      [...pending.values()].some((e) =>
        textFields.some((field) => (e.value[field]?.length ?? 0) > limitFor(field)),
      )
    ) {
      saveError.value =
        'A text field exceeds its limit. Shorten it before saving. Your edits remain in this tab.'
      return
    }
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
  function refreshRecords(): boolean {
    try {
      const data = hasEditLock.value ? initialize(window.localStorage) : load(window.localStorage)
      const latest = data.records
      const changed: string[] = []
      for (const [key, edit] of pending) {
        if (!sameRecord(latest[key], edit.baseline) && !sameRecord(latest[key], edit.value))
          changed.push(key)
        // Overlay only pending keys; unrelated records always come from validated current storage.
        latest[key] = { ...edit.value }
      }
      data.selection = recover(data, selection.value)
      snapshot.value = data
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
        'Stored data could not be opened or upgraded. Your original data and unsaved edits have been kept. Check available space and retry loading.'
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
        hasEditLock.value = true
        refreshRecords()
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
    if (
      (event.key === STORAGE_KEY || event.key === LEGACY_KEY || event.key === null) &&
      !hasEditLock.value
    )
      refreshRecords()
  }
  function beforeUnload(event: BeforeUnloadEvent) {
    flush()
    if (dirty.value) {
      event.preventDefault()
      event.returnValue = ''
    }
  }
  function releaseEditing() {
    flush()
    finishComposition(currentKey.value)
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
  function changeRecord(key: string, value: Assessment, delayed = false) {
    if (
      editBlocked.value ||
      view.value === 'compare' ||
      !student.value ||
      !lesson.value ||
      key !== currentKey.value
    )
      return
    const previous = pending.get(key)
    const original = snapshot.value.records[key]
    value = { ...value, updatedAt: new Date().toISOString() }
    if (previous) previous.value = value
    else pending.set(key, { baseline: original ? { ...original } : undefined, value })
    snapshot.value.records[key] = value
    dirty.value = true
    cancelTimer()
    if (!delayed) {
      persist()
      return
    }
    saving.value = !saveError.value
    // Every edit already belongs to its original key. The timer only flushes that ledger.
    if (!composing) timer = setTimeout(persist, 400)
  }
  function setText(key: string, field: TextField, value: string, ime = false) {
    if (key !== currentKey.value || editBlocked.value || view.value === 'compare') return
    composing = ime
    changeRecord(key, { ...current.value, [field]: value }, true)
  }
  function setLevel(dimension: Dimension, level: Level | null, confirmed = false) {
    if (
      dimension === 'number' &&
      current.value.actualNumber != null &&
      numberLevel(current.value.actualNumber) !== level
    ) {
      if (!confirmed) return
      changeRecord(currentKey.value, { ...current.value, number: level, actualNumber: null })
      return
    }
    changeRecord(currentKey.value, { ...current.value, [dimension]: level })
  }
  function setActual(value: number | null, confirmed = false) {
    const level = numberLevel(value)
    if (
      value !== null &&
      (!level || (!confirmed && current.value.number !== null && level !== current.value.number))
    )
      return
    changeRecord(currentKey.value, {
      ...current.value,
      number: level ?? current.value.number,
      actualNumber: value,
    })
  }
  function clearPhase(entire = false) {
    changeRecord(currentKey.value, {
      ...(entire ? {} : current.value),
      ...emptyAssessment(),
      actualNumber: null,
    })
  }
  function navigate(patch: Partial<Selection>) {
    flush()
    finishComposition(currentKey.value)
    snapshot.value.selection = recover(snapshot.value, { ...selection.value, ...patch })
    persistSelection()
  }
  function selectStudent(id: string) {
    if (roster.value.some((s) => s.id === id)) navigate({ studentId: id })
  }
  function selectLesson(id: string) {
    if (classLessons.value.some((l) => l.id === id)) navigate({ lessonId: id })
  }
  function selectPhase(phase: Phase) {
    navigate({ phase, compare: false })
  }
  function selectClass(id: string) {
    if (catalog.value.classrooms.some((c) => c.id === id))
      navigate({ classroomId: id, studentId: '', lessonId: '' })
  }
  function selectTerm(term: number) {
    navigate({ term, lessonId: '' })
  }
  function selectCompare() {
    navigate({ compare: true })
  }
  function manage(item: Pupil | Course, creating = false) {
    flush()
    if (editBlocked.value || dirty.value) return 'Save pending changes before managing records.'
    try {
      const data = load(window.localStorage)
      const pupil = 'firstName' in item
      const list = pupil ? data.students : data.lessons
      const found = list.find((x) => x.id === item.id)
      if (creating ? !!found : !found || found.classroomId !== item.classroomId)
        return 'This record has changed. Reopen the form.'
      if (
        !pupil &&
        data.lessons.some(
          (l) =>
            l.id !== item.id &&
            l.classroomId === item.classroomId &&
            l.term === item.term &&
            l.number === item.number,
        )
      )
        return 'That lesson number is already used in this class and term, including archived lessons.'
      if (found) Object.assign(found, item)
      else if (pupil) data.students.push(item)
      else data.lessons.push(item)
      const choice = { ...selection.value }
      if (!item.archivedAt) {
        choice.classroomId = item.classroomId
        if (pupil) choice.studentId = item.id
        else {
          choice.lessonId = item.id
          choice.term = item.term
        }
        if (creating) {
          choice.phase = 'inClass'
          choice.compare = false
        }
      } else if (pupil && choice.studentId === item.id) {
        const index = roster.value.findIndex((s) => s.id === item.id)
        choice.studentId = roster.value[index + 1]?.id ?? roster.value[index - 1]?.id ?? ''
      }
      data.selection = recover(data, choice)
      save(window.localStorage, data)
      snapshot.value = data
      persistSelection()
      return ''
    } catch {
      return 'Could not save these changes. Check the fields and available storage, then try again.'
    }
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
      cancelTimer()
      composing = false
      snapshot.value = fresh
      pending.clear()
      conflicts.value = []
      dirty.value = false
      saveError.value = ''
      readBlocked.value = false
      persistSelection()
      try {
        window.localStorage.removeItem(LEGACY_KEY)
        window.localStorage.removeItem(BACKUP_KEY)
      } catch {
        saveError.value = 'Demo reset succeeded, but older backups could not be removed.'
      }
    } catch {
      saveError.value =
        'Demo could not be reset. Existing records and unsaved edits have been kept. Retry saving pending edits or try Reset demo again.'
    }
  }
  return {
    catalog,
    view,
    currentKey,
    finishComposition,
    selectCompare,
    selectTerm,
    setText,
    setActual,
    flush,
    manage,
    saving,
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
