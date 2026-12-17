import { assessmentKey, type Assessment } from '../domain/assessment'

export interface Classroom {
  id: string
  name: string
  yearLevel: number
}
export interface Student {
  id: string
  classroomId: string
  name: string
}
export interface Lesson {
  id: string
  classroomId: string
  number: number
  topic: string
  date: string
  term: number
}

export const classrooms: Classroom[] = [
  { id: '5a', name: '5A', yearLevel: 5 },
  { id: '5b', name: '5B', yearLevel: 5 },
]
const names = [
  'Emily Chen',
  'Jack Wilson',
  'Olivia Brown',
  'Lucas Martin',
  'Sophie Anderson',
  'Ethan Davis',
  'Chloe Taylor',
  'Daniel Lee',
  'Mia Thompson',
  'Noah Smith',
  'Ava Walker',
  'Leo Harris',
  'Isla Clark',
  'Oscar Lewis',
  'Grace Hall',
  'Henry Young',
  'Lily Allen',
  'Max Wright',
  'Ruby King',
  'Archie Scott',
  'Zoe Green',
  'Finn Baker',
  'Ella Adams',
  'Charlie Hill',
  'Freya Nelson',
  'Theo Carter',
  'Evie Mitchell',
  'Hugo Roberts',
  'Alice Turner',
  'Oliver Evans',
  'Amelia White',
  'James Wood',
  'Matilda Hughes',
  'William Kelly',
  'Ivy Price',
  'Thomas Bell',
  'Willow Cooper',
  'Benjamin Ward',
  'Harper Cox',
  'Alexander Brooks',
]
export const students: Student[] = names.map((name, index) => ({
  id: `student-${index + 1}`,
  classroomId: index < 30 ? '5a' : '5b',
  name,
}))
const topics = ['Greetings', 'My Family', 'Animals', 'Food & Drinks', 'My Hobbies', 'Daily Routine']
export const lessons: Lesson[] = classrooms.flatMap((classroom) =>
  topics.map((topic, index) => ({
    id: `${classroom.id}-lesson-${index + 1}`,
    classroomId: classroom.id,
    number: index + 1,
    topic,
    term: 1,
    date: new Date(Date.UTC(2026, 1, 3 + index * 7)).toISOString().slice(0, 10),
  })),
)
export function demoRecords(): Record<string, Assessment> {
  const records: Record<string, Assessment> = {}
  for (const [index, student] of students.entries()) {
    for (const lesson of lessons.filter((entry) => entry.classroomId === student.classroomId)) {
      if (lesson.number > 3) continue
      const state = (index + lesson.number) % 4
      if (state === 0 && index !== 0) continue
      records[assessmentKey(student.id, lesson.id, 'inClass')] = {
        independence: 2,
        number: state === 1 && index !== 0 ? null : 3,
        complexity: state === 1 && index !== 0 ? null : 2,
      }
      if (state >= 2 || index === 0)
        records[assessmentKey(student.id, lesson.id, 'afterClass')] = {
          independence: 3,
          number: 4,
          complexity: 2,
        }
    }
  }
  return records
}
export function initials(name: string) {
  return name
    .split(' ')
    .map((word) => word[0])
    .join('')
    .slice(0, 2)
}
export function formatDate(date: string) {
  return new Intl.DateTimeFormat('en-AU', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`))
}
