import type { Attempt, ProgressState } from './types'

const KEY = 'schooltests:v1'

function empty(): ProgressState {
  return { version: 1, attempts: [] }
}

export function loadProgress(): ProgressState {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return empty()
    const data = JSON.parse(raw) as ProgressState
    if (data.version !== 1 || !Array.isArray(data.attempts)) return empty()
    return data
  } catch {
    return empty()
  }
}

export function saveProgress(state: ProgressState): void {
  localStorage.setItem(KEY, JSON.stringify(state))
}

export function addAttempt(attempt: Attempt): number {
  const state = loadProgress()
  state.attempts.push(attempt)
  saveProgress(state)
  return state.attempts.length - 1
}

export function getAttemptsForParagraph(
  subjectId: string,
  paragraphId: string,
): Attempt[] {
  return loadProgress().attempts.filter(
    (a) => a.subjectId === subjectId && a.paragraphId === paragraphId,
  )
}

export function bestAttempt(
  subjectId: string,
  paragraphId: string,
): Attempt | null {
  const list = getAttemptsForParagraph(subjectId, paragraphId)
  if (!list.length) return null
  return list.reduce((best, cur) => (cur.percent > best.percent ? cur : best))
}

export function readinessLabel(attempt: Attempt | null, threshold = 80): string {
  if (!attempt) return 'не пройден'
  if (attempt.percent >= threshold) return 'готов'
  if (attempt.percent >= threshold * 0.6) return 'повторить'
  return 'слабо'
}

export function exportProgressJson(): string {
  return JSON.stringify(loadProgress(), null, 2)
}

export function clearProgress(): void {
  saveProgress(empty())
}

export function downloadProgressExport(): void {
  const blob = new Blob([exportProgressJson()], {
    type: 'application/json;charset=utf-8',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `schooltests-progress-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  URL.revokeObjectURL(url)
}
