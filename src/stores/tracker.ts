import { shallowReactive, toRaw, computed, onScopeDispose, ref, shallowRef } from 'vue'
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
import { activeLessons, recover, type Selection } from '../domain/catalog'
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
  V3_KEY,
  initialize,
  LEGACY_KEY,
  BACKUP_KEY,
  STORAGE_KEY,
  type Snapshot,
  load,
  save,
  saveNavigation,
} from '../repositories/localStorage'

import {
  actionCopy,
  activeTarget,
  catalogChange,
  sameEntry,
  staleForm,
  type Management,
  type Request,
} from '../domain/actions'
import { attendanceKey, type Absence } from '../domain/overview'
import { business, navigation, initialData, scoped, sample, annual } from '../repositories/dataset'
export const useTracker = defineStore('tracker', () => {
  const snapshot = ref(initialData())
  const saveError = ref('')
  const navigationError = ref('')
  const readBlocked = ref(false)
  const hasEditLock = ref(false)
  const lockMessage = ref('Checking whether another tab is editing…')

  const conflicts = ref<string[]>([])
  type Draft = { value: Assessment; label: string }
  const pending = shallowReactive(
    new Map<
      string,
      Draft & {
        baseline: Assessment | undefined
        persisted: Assessment | undefined
        levelId?: number
      }
    >(),
  )
  const attendanceDraft = shallowRef<ReturnType<typeof attendanceContext>>()
  const attendanceSaved = ref('')
  const dirty = computed(() => pending.size > 0 || !!attendanceDraft.value)
  const resetRevision = ref(0)
  const hasPending = (key: string) => pending.has(key)
  const unavailable = ref<(Draft & { key: string })[]>([])
  const orphanMessage =
    'Some drafts belong to archived or missing records. Copy them below, restore the original record or discard the draft.'
  const generation = ref(0)
  const draftRevision = ref(0)
  const countDraft = ref(false)
  const notice = ref('')
  const confirmation =
    shallowRef<Readonly<{ id: number; title: string; message: string; confirmLabel: string }>>()
  const levelResult = shallowRef<{
    id: number
    outcome: 'confirmed' | 'cancelled' | 'expired' | 'rejected' | 'save-failed'
  }>()
  let nextId = 0
  let execute: (() => boolean) | undefined
  let pendingType: Request['type'] | undefined
  const staleAction =
    'This action expired. Review the current record and start again. No changes were applied.'
  function consumeAction() {
    confirmation.value = undefined
    execute = undefined
    if (pendingType === 'level' || pendingType === 'count') draftRevision.value++
    pendingType = undefined
  }
  function closeAction(id: number, expired = false) {
    if (confirmation.value?.id !== id) return
    if (pendingType === 'level')
      levelResult.value = { id, outcome: expired ? 'expired' : 'cancelled' }
    consumeAction()
    if (expired) notice.value = staleAction
  }
  function expireAction() {
    if (confirmation.value) closeAction(confirmation.value.id, true)
  }
  function resetBaseline() {
    return JSON.stringify([
      ...[STORAGE_KEY, V3_KEY, LEGACY_KEY, BACKUP_KEY].map((k) => business.getItem(k)),
      [...pending],
      attendanceDraft.value,
    ])
  }
  function attendanceContext(id: string) {
    const owner = roster.value.find((s) => s.id === id)
    const course = lesson.value
    if (!owner || !course || view.value !== 'inClass') return
    const key = attendanceKey(id, course.id)
    const before = snapshot.value.attendance[key]
    const copy = (r?: Assessment) => r && { ...r }
    const desired: Absence | undefined = before
      ? undefined
      : {
          studentId: id,
          lessonId: course.id,
          status: 'absent',
          updatedAt: new Date().toISOString(),
        }
    return {
      key,
      owner: { ...owner },
      course: { ...course },
      before: before && { ...before },
      desired,
      inClass: copy(snapshot.value.records[key + ':inClass']),
      afterClass: copy(snapshot.value.records[key + ':afterClass']),
    }
  }
  function commitAttendance(
    draft: NonNullable<ReturnType<typeof attendanceContext>>,
    retrying = false,
  ) {
    if (
      !hasEditLock.value ||
      !pageActive ||
      disposed ||
      editBlocked.value ||
      pending.size > unavailable.value.length
    )
      return false
    const { key, owner, course, before, desired } = draft
    const data = load(business)
    const stored = data.attendance[key]
    if (
      !sameEntry(
        owner,
        data.students.find((s) => s.id === owner.id),
      ) ||
      !sameEntry(
        course,
        data.lessons.find((l) => l.id === course.id),
      ) ||
      !sameRecord(draft.inClass, data.records[key + ':inClass']) ||
      !sameRecord(draft.afterClass, data.records[key + ':afterClass']) ||
      (stored?.updatedAt !== before?.updatedAt &&
        !(retrying && stored?.updatedAt === desired?.updatedAt))
    )
      return false
    data.selection = recover(data, selection.value)
    if (desired) data.attendance[key] = desired
    else delete data.attendance[key]
    try {
      save(business, data)
    } catch {
      attendanceDraft.value = draft
      saveError.value = 'Attendance was not saved. Retry before moving on.'
      return true
    }
    attendanceDraft.value = undefined
    snapshot.value = data
    saveError.value = pending.size ? orphanMessage : ''
    if (!retrying && desired) attendanceSaved.value = key + ':' + desired.updatedAt
    return true
  }
  function beginAction(request: Request) {
    flush()
    expireAction()
    notice.value = ''
    const action = Object.freeze({ ...request })
    const { studentId, lessonId, phase, classroomId, term } = selection.value
    const key = currentKey.value
    const session = generation.value
    const record = snapshot.value.records[key]
    const baseline = record && { ...record }
    const pupil = student.value && { ...student.value }
    const course = lesson.value && { ...lesson.value }
    const description =
      action.type === 'discard'
        ? (unavailable.value.find((draft) => draft.key === action.target)?.label ??
          'this assessment')
        : pupil?.name +
          ', Lesson ' +
          course?.number +
          ', ' +
          (phase === 'inClass' ? 'In Class' : 'After Class')
    const attendance =
      action.type === 'attendance' ? attendanceContext(action.studentId) : undefined
    if (
      action.type === 'attendance' &&
      (!attendance ||
        attendanceDraft.value ||
        countDraft.value ||
        composing ||
        pending.size > unavailable.value.length)
    ) {
      notice.value = 'Resolve unsaved input before changing attendance.'
      return
    }
    let resetState = ''
    if (!hasEditLock.value) return
    if (action.type === 'reset') {
      try {
        resetState = resetBaseline()
      } catch {
        notice.value = 'Cannot verify stored data. Retry loading before resetting.'
        return
      }
    } else if (
      action.type !== 'discard' &&
      action.type !== 'cancelAttendance' &&
      (editBlocked.value || !course || !pupil || view.value === 'compare')
    )
      return
    pendingType = action.type
    const id = ++nextId
    confirmation.value = Object.freeze({
      id,
      ...(attendance
        ? {
            title: attendance.before ? 'Remove absence?' : 'Mark absent?',
            message:
              attendance.owner.name +
              ' · Lesson ' +
              attendance.course.number +
              ' — ' +
              attendance.course.topic +
              '. ' +
              (attendance.before
                ? 'Remove the in-class absence and show the original assessment status?'
                : attendance.inClass || attendance.afterClass
                  ? 'This student already has assessment records. Marking them absent will keep their existing work.'
                  : 'Mark this student absent in class? After Class will remain available.'),
            confirmLabel: attendance.before ? 'Remove absence' : 'Mark absent',
          }
        : actionCopy(action, description, current.value, sample, annual)),
    })
    // The modal receives only a one-use ID. Its original target and baseline stay in this closure.
    execute = () => {
      if (!hasEditLock.value || session !== generation.value || !pageActive || disposed)
        return false
      if (action.type === 'reset') {
        if (resetBaseline() !== resetState) return false
        reset()
        return true
      }
      if (action.type === 'cancelAttendance') {
        attendanceDraft.value = undefined
        refreshRecords()
        return true
      }
      if (attendance)
        return (
          selection.value.lessonId === lessonId &&
          currentKey.value === key &&
          view.value === 'inClass' &&
          !attendanceDraft.value &&
          commitAttendance(attendance)
        )
      const data = load(business)
      if (action.type === 'discard') {
        if (
          activeTarget(data, action.target) ||
          !unavailable.value.some((x) => x.key === action.target)
        )
          return false
        pending.delete(action.target)

        refreshRecords()
        return true
      }
      if (
        editBlocked.value ||
        view.value === 'compare' ||
        key !== currentKey.value ||
        studentId !== selection.value.studentId ||
        lessonId !== selection.value.lessonId ||
        phase !== selection.value.phase ||
        classroomId !== selection.value.classroomId ||
        term !== selection.value.term
      )
        return false
      if (
        !activeTarget(data, key) ||
        !sameEntry(
          pupil,
          data.students.find((s) => s.id === studentId),
        ) ||
        !sameEntry(
          course,
          data.lessons.find((l) => l.id === lessonId),
        )
      )
        return false
      const edit = pending.get(key)
      if (
        !sameRecord(baseline, snapshot.value.records[key]) ||
        !sameRecord(data.records[key], edit ? edit.baseline : baseline)
      )
        return false
      if (action.type === 'level') {
        changeRecord(key, { ...current.value, number: action.level, actualNumber: null }, false, id)
        if (pending.get(key)?.levelId === id) levelResult.value = { id, outcome: 'save-failed' }
      } else if (action.type === 'count')
        changeRecord(key, {
          ...current.value,
          actualNumber: action.count,
          number: numberLevel(action.count),
        })
      else {
        draftRevision.value++
        changeRecord(key, {
          ...(action.type === 'entire' ? {} : current.value),
          ...emptyAssessment(),
          actualNumber: null,
        })
      }
      return true
    }
    return id
  }
  function confirmAction(id: number | undefined) {
    if (id === undefined || confirmation.value?.id !== id || !execute) return
    const run = execute
    const level = pendingType === 'level'
    consumeAction()
    try {
      if (run()) return
    } catch {
      /* Revalidate through the normal read-error path. */
    }
    if (level) levelResult.value = { id, outcome: 'rejected' }
    notice.value = staleAction
    refreshRecords()
  }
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
    snapshot.value = load(business)
    try {
      snapshot.value.selection = load(business, navigation).selection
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
  // Capture the last validated values before overlaying drafts, including same-key conflicts.
  const saved = computed<Snapshot | undefined>(() => {
    if (readBlocked.value) return
    const data = toRaw(snapshot.value)
    if (!pending.size) return data
    const records = { ...data.records }
    for (const [key, edit] of pending) {
      if (!activeTarget(data, key)) continue
      if (edit.persisted) records[key] = edit.persisted
      else delete records[key]
    }
    return { ...data, records }
  })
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
    if (!hasEditLock.value || !refreshRecords() || conflicts.value.length > 0) return
    // Detached drafts stay in memory and never enter the persisted snapshot.
    const writable = [...pending].filter(([key]) => activeTarget(snapshot.value, key))
    if (!writable.length) return
    if (
      writable.some(([, e]) =>
        textFields.some((field) => (e.value[field]?.length ?? 0) > limitFor(field)),
      )
    ) {
      saveError.value =
        'A text field exceeds its limit. Shorten it before saving. Your edits remain in this tab.'
      return
    }

    try {
      save(business, toRaw(snapshot.value))
      // Only a verified write, including a later retry, completes a level decision.
      for (const [key, edit] of writable) {
        pending.delete(key)
        if (edit.levelId !== undefined)
          levelResult.value = { id: edit.levelId, outcome: 'confirmed' }
      }

      saveError.value = attendanceDraft.value ? pendingMessage : dirty.value ? orphanMessage : ''
    } catch {
      saveError.value = pendingMessage
    }
  }
  function persistSelection() {
    try {
      saveNavigation(navigation, selection.value)
      navigationError.value = ''
    } catch {
      navigationError.value =
        'This tab’s navigation could not be saved. Assessment edits are kept separately.'
    }
  }
  function refreshRecords(): boolean {
    try {
      const data = hasEditLock.value ? initialize(business) : load(business)
      const latest = data.records
      const changed: string[] = []
      const detached: typeof unavailable.value = []
      for (const [key, edit] of pending) {
        if (!activeTarget(data, key)) {
          detached.push({ key, label: edit.label, value: { ...edit.value } })
          continue
        }
        if (!sameRecord(latest[key], edit.baseline) && !sameRecord(latest[key], edit.value))
          changed.push(key)
        edit.persisted = latest[key]
        // Overlay only pending keys; unrelated records always come from validated current storage.
        latest[key] = { ...edit.value }
      }
      data.selection = recover(data, selection.value)
      snapshot.value = data
      unavailable.value = detached
      conflicts.value = changed
      readBlocked.value = false
      saveError.value = changed.length
        ? `Another tab changed ${changed.length} assessment(s) with unsaved edits here. Saving is blocked to protect both versions. Your selections remain in this tab; the other tab's saved records are unchanged. Retry checks for conflicts again. Reset demo discards all records, including these edits.`
        : detached.length
          ? orphanMessage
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
        'Read-only: this browser cannot safely coordinate editing. Use a current version of Edge or Chrome with Web Locks support.'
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
        generation.value++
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
      (event.key === scoped(STORAGE_KEY) ||
        event.key === scoped(V3_KEY) ||
        event.key === scoped(LEGACY_KEY) ||
        event.key === null) &&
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
    expireAction()
    generation.value++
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
    if (attendanceDraft.value) {
      try {
        if (!commitAttendance(attendanceDraft.value, true))
          saveError.value =
            'Attendance or related records changed. Discard this pending action and review the latest record.'
      } catch {
        saveError.value = 'Could not verify attendance. Retry loading.'
      }
    }
    persistSelection()
  }
  function verifyEntry(key: string, session: number) {
    if (
      composing ||
      countDraft.value ||
      confirmation.value ||
      editBlocked.value ||
      session !== generation.value ||
      !pageActive ||
      key !== currentKey.value
    )
      return false
    flush()
    if (pending.has(key) || attendanceDraft.value || editBlocked.value || key !== currentKey.value)
      return false
    const currentRecord = snapshot.value.records[key]
    const pupil = student.value
    const course = lesson.value
    const absent =
      snapshot.value.attendance[attendanceKey(selection.value.studentId, selection.value.lessonId)]
    try {
      const data = load(business)
      if (
        activeTarget(data, key) &&
        sameEntry(
          pupil,
          data.students.find((s) => s.id === pupil?.id),
        ) &&
        sameEntry(
          course,
          data.lessons.find((l) => l.id === course?.id),
        ) &&
        sameRecord(currentRecord, data.records[key]) &&
        absent?.updatedAt ===
          data.attendance[attendanceKey(selection.value.studentId, selection.value.lessonId)]
            ?.updatedAt
      )
        return true
    } catch {
      /* Normal recovery presents a read error. */
    }
    refreshRecords()
    notice.value = staleAction
    return false
  }
  function changeRecord(key: string, value: Assessment, delayed = false, levelId?: number) {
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
    if (previous) {
      if (
        levelId !== undefined ||
        previous.value.number !== value.number ||
        previous.value.actualNumber !== value.actualNumber
      )
        previous.levelId = levelId
      previous.value = value
    } else
      pending.set(key, {
        levelId,
        baseline: original ? { ...original } : undefined,
        persisted: original ? { ...original } : undefined,
        value,
        label:
          student.value.name +
          ', Lesson ' +
          lesson.value.number +
          ' · ' +
          lesson.value.topic +
          ', ' +
          (selection.value.phase === 'inClass' ? 'In Class' : 'After Class'),
      })
    snapshot.value.records[key] = value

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
  function setLevel(dimension: Dimension, level: Level | null) {
    if (
      dimension === 'number' &&
      current.value.actualNumber != null &&
      numberLevel(current.value.actualNumber) !== level
    ) {
      return beginAction({ type: 'level', level })
    }
    if (dimension === 'number' && level === null) draftRevision.value++
    changeRecord(currentKey.value, { ...current.value, [dimension]: level })
  }
  function setActual(value: number | null) {
    const level = numberLevel(value)
    if (value !== null && !level) return
    if (value !== null && current.value.number !== null && level !== current.value.number) {
      beginAction({ type: 'count', count: value })
      return
    }
    changeRecord(currentKey.value, {
      ...current.value,
      number: level ?? current.value.number,
      actualNumber: value,
    })
  }
  function navigate(patch: Partial<Selection>) {
    expireAction()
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
  function manage(action: Management, session: number) {
    if (session !== generation.value || !pageActive || !hasEditLock.value) return staleForm
    flush()
    if (editBlocked.value || pending.size > unavailable.value.length)
      return 'Save pending changes before managing records.'
    try {
      const data = load(business)
      const item = catalogChange(data, action)
      if (!item) {
        refreshRecords()
        return staleForm
      }
      const creating = action.type === 'create'
      const pupil = 'firstName' in item
      const list = pupil ? data.students : data.lessons
      const found = list.find((x) => x.id === item.id)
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
      save(business, data)
      expireAction()
      snapshot.value = data
      if (unavailable.value.length) refreshRecords()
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
      const fresh = initialData()
      // Reset is explicitly confirmed in the UI. Discard pending edits only after a successful write.
      save(business, fresh)
      cancelTimer()
      composing = false
      generation.value++
      draftRevision.value++
      unavailable.value = []
      snapshot.value = fresh
      pending.clear()
      resetRevision.value++
      attendanceDraft.value = undefined
      conflicts.value = []

      saveError.value = ''
      readBlocked.value = false
      persistSelection()
      try {
        business.removeItem(LEGACY_KEY)
        business.removeItem(V3_KEY)
      } catch {
        saveError.value = 'Demo reset succeeded, but older active data could not be removed.'
      }
    } catch {
      saveError.value =
        'Demo could not be reset. Existing records and unsaved edits have been kept. Retry saving pending edits or try Reset demo again.'
    }
  }
  return {
    catalog,
    saved,
    verifyEntry,
    attendanceDraft,
    attendanceSaved,
    resetRevision,
    hasPending,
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
    generation,
    draftRevision,
    countDraft,
    notice,
    unavailable,
    confirmation,
    levelResult,
    beginAction,
    confirmAction,
    closeAction,
    selectStudent,
    selectLesson,
    selectPhase,
    selectClass,
    completedLessons,
    retry,
  }
})
