import {
  assessmentKey,
  completeFields,
  dimensions,
  type Assessment,
  type Level,
} from '../domain/assessment'
import type { Snapshot } from '../repositories/localStorage'
import { prompts, example } from './yearLanguage'

export const fixtureVersion = '2026.v1'
export const seed = 20261218
const moreNames = [
  'Ruby Patel',
  'Miles Cooper',
  'Isabel Reyes',
  'Leon Kim',
  'Amara Bennett',
  'Harrison Bell',
  'Lucy Zhang',
  'Samira Ali',
  'Kai Fisher',
  'Maya Sharma',
  'Elliot Ward',
  'Georgia Owen',
  'Adam Ibrahim',
  'Jasmine Wong',
  'Sienna Reed',
  'Liam Tran',
  'Nora Chen',
  'Felix Chan',
  'Aiden Ross',
  'Nina Park',
  'Harvey Singh',
  'Zara Ahmad',
  'Ben Murphy',
  'Aisha Rahman',
  'Oliver Lee',
  'Laila James',
  'Vincent Lu',
  'Maeve Campbell',
  'Alina Cruz',
  'Joseph Nguyen',
  'Talia Wilson',
  'Connor Thomas',
  'Riley Morris',
  'Daisy Young',
  'Hana Sato',
  'Aaron Aziz',
  'Alice Li',
  'Sebastian Hart',
  'Lola Garcia',
  'Patrick Taylor',
  'Annika Rao',
  'Jordan Walsh',
  'Clara Hill',
  'Max Diaz',
  'Grace Johnson',
]
// Each pair describes the three classroom starting levels and individual ceilings.
const shapes = {
  steady: ['221', '454'],
  advanced: ['443', '555'],
  quantity: ['231', '353'],
  slow: ['111', '232'],
  late: ['121', '444'],
  variable: ['232', '454'],
  detail: ['313', '425'],
  support: ['122', '244'],
  independent: ['422', '544'],
  practice: ['112', '333'],
  plateau: ['223', '344'],
  recovery: ['323', '445'],
}
const kinds = Object.keys(shapes) as (keyof typeof shapes)[]
function random(state: number) {
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}
const clamp = (n: number, min = 1, max = 5) => Math.max(min, Math.min(max, n))
const rounded = (n: number) => clamp(Math.round(n)) as Level
export function profile(index: number) {
  const roll = random(seed + Math.imul(index + 1, 2654435761))
  const kind = kinds[index % kinds.length]!
  const [start, end] = shapes[kind]
  const adjust = () => (index < 8 ? 0 : Math.floor(roll() * 3) - 1)
  const axes = dimensions.map((_, i) => {
    const from = clamp(Number(start![i]) + adjust())
    const to = clamp(Number(end![i]) + adjust(), from, 5)
    return { from, to, speed: 0.72 + roll() * 0.59, bias: roll() * 0.24 - 0.12 }
  })
  return {
    kind,
    axes,
    turn: index === 4 ? 16 : 14 + Math.floor(roll() * 6),
    noise: 0.18 + roll() * (kind === 'slow' ? 0.15 : 0.44),
    practice: kind === 'practice' ? 0.31 : roll() * 0.26 - 0.13,
    absence: index % 13 === 0 ? 0 : 0.022 + roll() * 0.083,
    incomplete: 0.018 + roll() * 0.049,
    topics: prompts.map(() => roll() - 0.5),
  }
}
type Profile = ReturnType<typeof profile>
function trajectory(p: Profile, i: number, d: number) {
  const axis = p.axes[d]!
  const x = i / 31
  let fraction = x ** axis.speed,
    shift = 0
  switch (p.kind) {
    case 'advanced':
      fraction = Math.sqrt(x)
      break
    case 'late':
      fraction = i < p.turn ? 0.09 * x : 0.08 + 0.92 * ((i - p.turn) / (31 - p.turn)) ** 0.68
      break
    case 'plateau':
      fraction = x < 0.22 ? 2 * x : x < 0.74 ? 0.44 : 0.44 + 2.1 * (x - 0.74)
      break
    case 'recovery':
      shift = -1.45 * Math.max(0, 1 - Math.abs(i - p.turn) / 6)
      break
    case 'variable':
      shift = 0.82 * Math.sin(i * 0.88 + d * 0.55 + p.turn) + 0.34 * Math.cos(i * 0.4)
      break
    case 'support':
      if (!d) fraction = x * x
      break
    case 'quantity':
      if (d === 1) fraction = Math.sqrt(x)
      break
    case 'detail':
      if (d === 2) fraction = Math.sqrt(x)
      break
    case 'independent':
      if (!d) fraction = 1 - (1 - x) ** 2
      break
    case 'slow':
      fraction = x ** 1.38
      break
    case 'practice':
      fraction = 0.5 * x + 0.5 * x * x
      break
  }
  return axis.from + (axis.to - axis.from) * fraction + shift
}
function follow(before: Level, p: Profile, difficulty: number, roll: number): Level {
  const help = p.practice - difficulty * 0.12
  const difference =
    roll < 0.025
      ? -2
      : roll < 0.175 - help * 0.27
        ? -1
        : roll < 0.54 - help
          ? 0
          : roll < 0.938 - help * 0.16
            ? 1
            : 2
  return rounded(before + difference)
}
const counts = [
  [1, 3],
  [4, 10],
  [11, 20],
  [21, 50],
  [51, 83],
] as const
function language(
  r: Assessment,
  prior: Assessment | undefined,
  i: number,
  after: boolean,
  roll: () => number,
  force: boolean,
) {
  const card = prompts[i]!
  const [, task, focus] = card
  function pick(words: string[]) {
    return words[Math.floor(roll() * words.length)]!
  }
  const situation = pick([
    'with a partner',
    'in class',
    'in a short game',
    'at home',
    'with my group',
    'during pair work',
    'during speaking practice',
    'with a classmate',
  ])
  const prompt = pick([
    'a model',
    'the picture cards',
    'my word list',
    'a sentence starter',
    'the board',
    'my notes',
  ])
  const aim =
    r.independence === 1
      ? pick([
          'copy an example',
          'read the model aloud',
          'match the words to pictures',
          'copy a key word',
        ])
      : r.independence === 2
        ? pick(['remember the words', 'practise the first line', 'say the words from memory'])
        : !r.complexity || r.complexity < 3
          ? pick(['make a short sentence', 'add one detail', 'choose another word'])
          : pick([
              'add a reason',
              'ask a follow-up question',
              'try a different ending',
              'give a longer answer',
            ])
  function plan() {
    const start = pick(['I want to ', 'Next time I will ', 'I will try to ', 'My plan is to '])
    const what = pick([task, aim + ' when we talk about ' + focus])
    const help = r.independence === 1 ? ' I can use ' + prompt + '.' : ''
    return (
      situation[0]!.toUpperCase() +
      situation.slice(1) +
      ', ' +
      (start.startsWith('I') ? start : start.toLowerCase()) +
      what +
      '.' +
      help
    )
  }
  const textOnly = dimensions.every((d) => r[d] === null)
  if (!after && (force || textOnly || roll() < 0.47)) r.nextStep = plan()
  if (after) {
    const changes = dimensions.flatMap((d) =>
      prior?.[d] != null && r[d] != null ? [r[d] - prior[d]] : [],
    )
    const support = r.independence === 1 ? ' using ' + prompt : ''
    if (textOnly || force || roll() < 0.56) {
      const start = changes.some((n) => n < 0)
        ? pick(['I needed another try with ', 'I took more time with ', 'I asked for help with '])
        : changes.some((n) => n > 0)
          ? pick([
              'I felt more sure talking about ',
              'I got a little better at talking about ',
              'I tried a new way to talk about ',
            ])
          : pick(['I reviewed ', 'I went over ', 'I practised ', 'I spent time on '])
      r.growth = start + focus + ' ' + situation + support + '.'
    }
    if (force || roll() < 0.32) r.newNextStep = plan()
  }
  if (force || roll() < 0.335) {
    const observed = pick([
      'During rehearsal',
      'In the pair task',
      'In a short response',
      'During the warm-up',
      'In the final turn',
      'In a second attempt',
      'During review',
    ])
    const mode = [
      'worked on',
      'copied a model about',
      'recalled a phrase about',
      'used a prompt to talk about',
      'spoke independently about',
      'improvised a response about',
    ][r.independence ?? 0]
    const next =
      !r.complexity || r.complexity === 1
        ? pick(['Model a short phrase next.', 'Try a picture cue next.', 'Revisit word order.'])
        : r.complexity < 4
          ? pick([
              'Invite a second example.',
              'Practise linking two ideas.',
              'Ask for one more detail.',
              'Check the final particle.',
            ])
          : pick([
              'Try switching roles.',
              'Invite a follow-up question.',
              'Vary the opening question.',
            ])
    r.teacherNotes = observed + ', ' + mode + ' ' + focus + '. ' + next
  }
  if (r.complexity && (force || roll() < 0.3)) r.sentenceExample = example(card, r.complexity)
}

export function fullYear(data: Snapshot) {
  const original = data.records
  data.records = {}
  data.attendance = {}
  data.classrooms.push({ ...data.classrooms[0]!, id: '5c', name: '5C' })
  for (const name of moreNames) {
    const [firstName, lastName] = name.split(' ')
    const index = data.students.length
    data.students.push({
      id: 'student-' + (index + 1),
      classroomId: index < 58 ? '5b' : '5c',
      name,
      firstName: firstName!,
      lastName: lastName!,
      archivedAt: null,
    })
  }
  data.lessons = data.classrooms.flatMap((c, j) =>
    prompts.map(([topic], i) => {
      const term = 1 + Math.floor(i / 8)
      const start = ['02-03', '04-28', '07-28', '10-13'][term - 1]
      const date = new Date(
        Date.parse('2026-' + start + 'T00:00:00Z') + ((i % 8) * 7 + j) * 86400000,
      )
        .toISOString()
        .slice(0, 10)
      return {
        id: c.id + '-lesson-' + (i + 1),
        classroomId: c.id,
        topic,
        number: i + 1,
        term,
        date,
        archivedAt: null,
      }
    }),
  )
  for (const [j, s] of data.students.entries()) {
    if (j === 57 || j === 84) continue
    const p = profile(j)
    for (const l of data.lessons.filter((l) => l.classroomId === s.classroomId)) {
      const i = l.number - 1,
        difficulty = prompts[i]![12]
      if (j === 28 && i >= 27) continue
      const roll = random(seed + Math.imul(101 + j * 32 + i, 2246822519))
      const featured = j < 8
      const anchor = featured && (i === 0 || i === 31 || i === 2 || i === 11)
      const queue = s.classroomId === '5a' && i === 31
      const absent = queue
        ? j === 11 || j === 22
        : !anchor && ((j === 8 && i === 3) || roll() < p.absence)
      if (absent)
        data.attendance[s.id + ':' + l.id] = {
          status: 'absent',
          studentId: s.id,
          lessonId: l.id,
          updatedAt: l.date + 'T09:00:00Z',
        }
      const levels = dimensions.map((_, d) => {
        const axis = p.axes[d]!
        if (featured && i === 0) return rounded(axis.from)
        if (featured && i === 31) return rounded(axis.to)
        return rounded(
          Math.min(
            axis.to,
            trajectory(p, i, d) +
              p.topics[i]! * 0.78 -
              difficulty +
              axis.bias +
              (roll() * 2 - 1) * p.noise,
          ),
        )
      })
      const priorKey = assessmentKey(s.id, l.id, 'inClass')
      for (const phase of ['inClass', 'afterClass'] as const) {
        const key = assessmentKey(s.id, l.id, phase)
        if (j === 0 && i === 2) {
          data.records[key] = original[key]!
          continue
        }
        const after = phase === 'afterClass'
        if (absent && !after) continue
        const status = roll()
        const textOnly = j === 9 && i === 5 && !after
        const makeup = j === 8 && i === 3 && after
        const special = queue && !after
        if (
          !anchor &&
          !textOnly &&
          !makeup &&
          (special ? j >= 24 : status < (after ? (absent ? 0.32 : 0.09) : 0.012))
        )
          continue
        const partial = !anchor && !makeup && (special ? j >= 17 : status < (after ? 0.148 : 0.055))
        const row = completeFields({
          independence: null,
          number: null,
          complexity: null,
          updatedAt: l.date + (after ? 'T16:30:00Z' : 'T10:15:00Z'),
        })
        const missing = partial ? Math.floor(roll() * 3) : -1
        for (const [d, dimension] of dimensions.entries()) {
          if (textOnly || missing === d) continue
          row[dimension] = after ? follow(levels[d]!, p, difficulty, roll()) : levels[d]!
        }
        if (row.number && !(queue && !after) && roll() < 0.53) {
          const [min, max] = counts[row.number - 1]!
          row.actualNumber = min + Math.floor(roll() * (max - min + 1))
        }
        language(
          row,
          data.records[priorKey],
          i,
          after,
          roll,
          featured && [1, 6, 11, 19, 27, 31].includes(i),
        )
        data.records[key] = row
      }
    }
  }
  return data
}
