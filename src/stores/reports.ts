import { defineStore } from 'pinia'
import { reactive, ref, watch, nextTick, computed } from 'vue'
import { useTracker } from './tracker'
import { useWorkspace } from './workspace'
import type { Dimension, Level, Phase } from '../domain/assessment'
import type { Direction, Observation, Range } from '../domain/analytics'
import { sample } from '../repositories/dataset'

type Screen = 'students' | 'lessons' | 'analytics' | 'progress'
export const useReports = defineStore('reports', () => {
  const t = useTracker(),
    w = useWorkspace()
  const page = ref<'progress' | 'analytics'>()
  const mode = computed<Screen>(() => page.value ?? (w.lessons ? 'lessons' : 'students'))
  const scope = reactive<Range>({ mode: 'term', term: 1, start: '', end: '' })
  const phase = ref<Phase>(t.selection.phase)
  const dimension = ref<Dimension>('independence')
  const comparison = ref(false),
    table = ref(false),
    newest = ref(true)
  const expanded = ref<string[]>([])
  const pair = ref<{ d: Dimension; direction: Direction }>()
  const tier = ref<{ d: Dimension; value: Level }>()
  const history = ref<
    Array<{
      page: 'progress' | 'analytics'
      selection: typeof t.selection
      scroll: number
      phase: Phase
      dimension: Dimension
      scope: Range
      pair?: typeof pair.value
      tier?: typeof tier.value
      expanded: string[]
    }>
  >([])
  const previous = computed(() => history.value.at(-1)?.page)
  function canNavigate() {
    if (w.batch || t.confirmation) return false
    if (t.countDraft) {
      t.notice = 'Apply the actual number or cancel it with Escape before changing views.'
      return false
    }
    t.flush()
    return true
  }
  function resetRange() {
    const year = t.classroom.academicYear
    Object.assign(scope, {
      mode: 'term',
      start: year + '-01-01',
      end: year + '-12-31',
      term: t.selection.term ?? 1,
    })
  }
  function select(screen: Screen) {
    if (!canNavigate()) return
    history.value = []
    pair.value = undefined
    tier.value = undefined
    expanded.value = []
    resetRange()
    if (!page.value) phase.value = t.selection.phase
    w.switchMode(screen === 'lessons')
    page.value = screen === 'analytics' || screen === 'progress' ? screen : undefined
    document.getElementById('workspace')?.scrollTo(0, 0)
  }
  function open(row: Observation, target: Phase | 'compare' | 'progress') {
    if (!page.value || !canNavigate()) return
    history.value.push({
      page: page.value,
      selection: { ...t.selection },
      scroll: document.getElementById('workspace')?.scrollTop ?? 0,
      phase: phase.value,
      dimension: dimension.value,
      scope: { ...scope },
      pair: pair.value,
      tier: tier.value,
      expanded: expanded.value,
    })
    if (t.selection.term !== row.lesson.term) t.selectTerm(row.lesson.term)
    t.selectLesson(row.lesson.id)
    t.selectStudent(row.student.id)
    if (target === 'compare') t.selectCompare()
    else t.selectPhase(target === 'progress' ? phase.value : target)
    pair.value = undefined
    tier.value = undefined
    expanded.value = []
    page.value = target === 'progress' ? 'progress' : undefined
    resetRange()
    document.getElementById('workspace')?.scrollTo(0, 0)
  }
  const restoreScroll = ref<number>()
  function back() {
    if (!canNavigate()) return
    const state = history.value.pop()
    if (!state) return
    const s = state.selection
    if (s.classroomId !== t.classroom.id) t.selectClass(s.classroomId)
    if (s.term !== t.selection.term) t.selectTerm(s.term ?? 1)
    t.selectStudent(s.studentId)
    t.selectLesson(s.lessonId)
    t.selectPhase(s.phase)
    page.value = state.page
    phase.value = state.phase
    dimension.value = state.dimension
    Object.assign(scope, state.scope)
    pair.value = state.pair
    tier.value = state.tier
    expanded.value = state.expanded
    restoreScroll.value = state.scroll
  }
  function mounted() {
    const offset = restoreScroll.value
    restoreScroll.value = undefined
    if (offset !== undefined)
      void nextTick(() => document.getElementById('workspace')?.scrollTo(0, offset))
  }
  function changeDataset(target?: 'annual') {
    if (!canNavigate()) return
    if (t.dirty || ((!sample || target === 'annual') && (!t.hasEditLock || t.readBlocked))) {
      t.notice = 'Save pending changes and obtain editing access before switching datasets.'
      return
    }
    const url = new URL(location.href)
    url.searchParams.delete('year')
    if (target === 'annual') url.searchParams.set('year', '2026')
    else if (sample) url.searchParams.delete('dataset')
    else url.searchParams.set('dataset', 'sample')
    location.assign(url.href)
  }
  watch(
    () => t.classroom.id,
    () => {
      resetRange()
      tier.value = undefined
      pair.value = undefined
      expanded.value = []
    },
    { flush: 'sync' },
  )
  watch(
    () => t.selection.studentId,
    () => {
      if (page.value === 'progress') {
        pair.value = undefined
        expanded.value = []
      }
    },
    { flush: 'sync' },
  )
  watch(
    () => t.selection.term,
    () => {
      scope.term = t.selection.term ?? 1
      scope.mode = 'term'
      tier.value = undefined
      pair.value = undefined
    },
    { flush: 'sync' },
  )
  watch(
    () => t.resetRevision,
    () => {
      page.value = undefined
      history.value = []
    },
  )
  return {
    page,
    mode,
    scope,
    phase,
    dimension,
    comparison,
    table,
    newest,
    expanded,
    pair,
    tier,
    previous,
    select,
    open,
    back,
    mounted,
    changeDataset,
  }
})
