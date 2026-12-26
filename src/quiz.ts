import type { AttemptDetail, Question, TestData } from './types'

function normalizeGap(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ')
}

export function checkAnswer(question: Question, given: unknown): boolean {
  switch (question.type) {
    case 'single':
      return given === question.answer
    case 'multi': {
      if (!Array.isArray(given)) return false
      const a = [...question.answer].sort((x, y) => x - y)
      const b = [...given].map(Number).sort((x, y) => x - y)
      return a.length === b.length && a.every((v, i) => v === b[i])
    }
    case 'order': {
      if (!Array.isArray(given)) return false
      return (
        given.length === question.answer.length &&
        given.every((v, i) => Number(v) === question.answer[i])
      )
    }
    case 'gap': {
      if (typeof given !== 'string') return false
      const variants = [question.answer, ...(question.accept ?? [])]
      const g = normalizeGap(given)
      return variants.some((v) => normalizeGap(v) === g)
    }
    case 'match': {
      if (!Array.isArray(given) || given.length !== question.answer.length) return false
      return question.answer.every((rightIdx, leftIdx) => {
        const v = given[leftIdx]
        return typeof v === 'number' && !Number.isNaN(v) && v === rightIdx
      })
    }
  }
}

export function gradeTest(
  test: TestData,
  answers: Record<string, unknown>,
): { score: number; total: number; percent: number; detail: AttemptDetail[] } {
  const detail: AttemptDetail[] = test.questions.map((q) => {
    const given = answers[q.id]
    return {
      questionId: q.id,
      correct: checkAnswer(q, given),
      given: given ?? null,
    }
  })
  const score = detail.filter((d) => d.correct).length
  const total = test.questions.length
  const percent = total ? Math.round((score / total) * 100) : 0
  return { score, total, percent, detail }
}

/** Перемешанные индексы для order-вопроса (детерминированно по id). */
export function shuffledOrderIndices(questionId: string, length: number): number[] {
  const indices = Array.from({ length }, (_, i) => i)
  let seed = 0
  for (let i = 0; i < questionId.length; i++) seed = (seed * 31 + questionId.charCodeAt(i)) >>> 0
  for (let i = indices.length - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0
    const j = seed % (i + 1)
    ;[indices[i], indices[j]] = [indices[j], indices[i]]
  }
  // если случайно совпало с правильным — сдвинем
  if (indices.every((v, i) => v === i) && length > 1) {
    ;[indices[0], indices[1]] = [indices[1], indices[0]]
  }
  return indices
}
