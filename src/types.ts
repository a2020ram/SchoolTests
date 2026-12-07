export type QuestionType = 'single' | 'multi' | 'order' | 'gap'

export interface SubjectMeta {
  id: string
  title: string
  grade?: string
  order?: number
  description?: string
}

export interface ParagraphMeta {
  id: string
  subjectId: string
  title: string
  order?: number
}

export interface SourceInfo {
  file: string
  pages?: string
  section?: string
  note?: string
}

export interface SingleQuestion {
  id: string
  type: 'single'
  prompt: string
  choices: string[]
  answer: number
  explanation: string
  quote?: string
}

export interface MultiQuestion {
  id: string
  type: 'multi'
  prompt: string
  choices: string[]
  answer: number[]
  explanation: string
  quote?: string
}

export interface OrderQuestion {
  id: string
  type: 'order'
  prompt: string
  items: string[]
  answer: number[]
  explanation: string
  quote?: string
}

export interface GapQuestion {
  id: string
  type: 'gap'
  prompt: string
  answer: string
  explanation: string
  quote?: string
}

export type Question = SingleQuestion | MultiQuestion | OrderQuestion | GapQuestion

export interface TestData {
  title: string
  passThreshold?: number
  questions: Question[]
}

export interface ParagraphBundle {
  meta: ParagraphMeta
  paragraphMarkdown: string
  test: TestData
  source?: SourceInfo
}

export interface AttemptDetail {
  questionId: string
  correct: boolean
  given: unknown
}

export interface Attempt {
  subjectId: string
  paragraphId: string
  score: number
  total: number
  percent: number
  passed: boolean
  at: string
  detail: AttemptDetail[]
}

export interface ProgressState {
  version: 1
  attempts: Attempt[]
}

export type Route =
  | { name: 'home' }
  | { name: 'subject'; subjectId: string }
  | { name: 'paragraph'; subjectId: string; paragraphId: string }
  | { name: 'quiz'; subjectId: string; paragraphId: string }
  | { name: 'result'; subjectId: string; paragraphId: string; attemptIndex: number }
