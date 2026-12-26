import './style.css'
import { loadParagraph, listParagraphs, listSubjects, getSubject } from './content'
import { renderMarkdown } from './markdown'
import {
  addAttempt,
  bestAttempt,
  clearProgress,
  downloadProgressExport,
  loadProgress,
  readinessLabel,
} from './progress'
import { gradeTest, shuffledOrderIndices } from './quiz'
import { navigate, onRouteChange, parseHash } from './router'
import type {
  Attempt,
  GapQuestion,
  MatchQuestion,
  MultiQuestion,
  OrderQuestion,
  Question,
  SingleQuestion,
  TestData,
} from './types'

const app = document.querySelector<HTMLDivElement>('#app')
if (!app) throw new Error('#app not found')

type QuizSession = {
  subjectId: string
  paragraphId: string
  test: TestData
  index: number
  answers: Record<string, unknown>
  orderShuffles: Record<string, number[]>
  matchShuffles: Record<string, number[]>
}

let quizSession: QuizSession | null = null
let buildInfoText = ''
let buildInfoLoaded = false

async function ensureBuildInfo(): Promise<void> {
  if (buildInfoLoaded) return
  buildInfoLoaded = true
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}build-info.json`)
    if (!res.ok) return
    const data = (await res.json()) as { pushedAt?: string }
    if (!data.pushedAt) return
    const d = new Date(data.pushedAt)
    if (Number.isNaN(d.getTime())) return
    buildInfoText = `Обновлено: ${d.toLocaleString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })}`
  } catch {
    /* нет файла до сборки */
  }
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props?: Record<string, string | boolean | undefined> | null,
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v === undefined || v === false) continue
      if (k === 'className') node.className = String(v)
      else if (v === true) node.setAttribute(k, '')
      else node.setAttribute(k, String(v))
    }
  }
  for (const child of children) {
    node.append(typeof child === 'string' ? document.createTextNode(child) : child)
  }
  return node
}

function badgeClass(label: string): string {
  if (label === 'готов') return 'badge badge-ready'
  if (label === 'повторить') return 'badge badge-retry'
  if (label === 'слабо') return 'badge badge-weak'
  return 'badge badge-none'
}

function shell(content: Node, title = 'SchoolTests', showBuildStamp = false) {
  document.title = title
  app!.replaceChildren()
  const top = el('header', { className: 'topbar' },
    el('a', { className: 'brand', href: '#/' }, 'School', el('span', null, 'Tests')),
    el('div', { className: 'top-actions' },
      (() => {
        const exportBtn = el('button', { className: 'btn btn-ghost', type: 'button' }, 'Экспорт прогресса')
        exportBtn.addEventListener('click', () => downloadProgressExport())
        return exportBtn
      })(),
      (() => {
        const resetBtn = el('button', { className: 'btn btn-ghost', type: 'button' }, 'Сброс')
        resetBtn.addEventListener('click', () => {
          if (confirm('Сбросить весь прогресс на этом устройстве?')) {
            clearProgress()
            render()
          }
        })
        return resetBtn
      })(),
    ),
  )
  app!.append(top, content)
  if (showBuildStamp && buildInfoText) {
    app!.append(el('div', { className: 'build-stamp' }, buildInfoText))
  }
}

async function renderHome() {
  const subjects = await listSubjects()
  const wrap = el('div')
  wrap.append(
    el('section', { className: 'hero' },
      el('h1', null, 'Тренировка по школьным параграфам'),
      el('p', null, 'Выбери предмет, открой параграф и пройди подробный тест. Готовность считается по лучшему результату на этом устройстве.'),
    ),
  )

  const grid = el('div', { className: 'grid grid-subjects' })
  for (const s of subjects) {
    const paragraphs = await listParagraphs(s.id)
    const ready = paragraphs.filter((p) => {
      const best = bestAttempt(s.id, p.id)
      return best && best.percent >= (80)
    }).length
    const card = el('a', { className: 'card', href: `#/${s.id}` },
      el('h2', null, s.title),
      el('div', { className: 'meta' },
        [s.grade ? `${s.grade} класс` : null, `${paragraphs.length} парагр.`, `готово ${ready}/${paragraphs.length}`]
          .filter(Boolean)
          .join(' · '),
      ),
      s.description ? el('p', { className: 'muted' }, s.description) : '',
    )
    grid.append(card)
  }
  wrap.append(grid)
  shell(wrap, 'SchoolTests', true)
}

async function renderSubject(subjectId: string) {
  const subject = await getSubject(subjectId)
  if (!subject) {
    shell(el('div', { className: 'error' }, 'Предмет не найден.'), 'Не найдено')
    return
  }
  const paragraphs = await listParagraphs(subjectId)
  const wrap = el('div')
  wrap.append(
    el('div', { className: 'breadcrumbs' },
      el('a', { href: '#/' }, 'Предметы'),
      el('span', null, '/'),
      el('span', null, subject.title),
    ),
    el('section', { className: 'hero' },
      el('h1', null, subject.title),
      el('p', null, subject.description || 'Параграфы и тесты по материалу учебника.'),
    ),
  )

  const table = el('table', { className: 'summary' })
  table.append(
    el('thead', null,
      el('tr', null,
        el('th', null, 'Параграф'),
        el('th', null, 'Лучший результат'),
        el('th', null, 'Статус'),
      ),
    ),
  )
  const tbody = el('tbody')
  for (const p of paragraphs) {
    const best = bestAttempt(subjectId, p.id)
    const threshold = 80
    const label = readinessLabel(best, threshold)
    const tr = el('tr')
    tr.append(
      el('td', null, el('a', { href: `#/${subjectId}/${p.id}` }, p.title)),
      el('td', null, best ? `${best.percent}% (${best.score}/${best.total})` : '—'),
      el('td', null, el('span', { className: badgeClass(label) }, label)),
    )
    tbody.append(tr)
  }
  table.append(tbody)

  const panel = el('div', { className: 'panel' }, table)
  wrap.append(panel)
  shell(wrap, subject.title)
}

async function renderParagraph(subjectId: string, paragraphId: string) {
  const subject = await getSubject(subjectId)
  const bundle = await loadParagraph(subjectId, paragraphId)
  const best = bestAttempt(subjectId, paragraphId)
  const threshold = bundle.test.passThreshold ?? 80
  const label = readinessLabel(best, threshold)

  const wrap = el('div')
  wrap.append(
    el('div', { className: 'breadcrumbs' },
      el('a', { href: '#/' }, 'Предметы'),
      el('span', null, '/'),
      el('a', { href: `#/${subjectId}` }, subject?.title || subjectId),
      el('span', null, '/'),
      el('span', null, bundle.meta.title),
    ),
    el('section', { className: 'hero row' },
      el('div', null,
        el('h1', null, bundle.meta.title),
        el('p', null, `${bundle.test.questions.length} вопросов · порог готовности ${threshold}%`),
      ),
      el('span', { className: badgeClass(label) },
        best ? `${label}: ${best.percent}%` : label,
      ),
    ),
  )

  const actions = el('div', { className: 'row' },
    el('a', { className: 'btn btn-primary', href: `#/${subjectId}/${paragraphId}/quiz` }, 'Пройти тест'),
  )
  if (bundle.source) {
    actions.append(
      el('div', { className: 'meta' },
        `Источник: ${bundle.source.section || ''}${bundle.source.pages ? `, стр. ${bundle.source.pages}` : ''}`,
      ),
    )
  }

  const details = el('details', { className: 'details-toggle panel' })
  details.open = true
  const summary = el('summary', null, 'Текст параграфа')
  const body = el('div', { className: 'paragraph-body' })
  body.innerHTML = renderMarkdown(bundle.paragraphMarkdown)
  details.append(summary, body)

  wrap.append(actions, el('div', { style: 'height:14px' }), details)
  shell(wrap, bundle.meta.title)
}

function ensureQuizSession(
  subjectId: string,
  paragraphId: string,
  test: TestData,
): QuizSession {
  if (
    quizSession &&
    quizSession.subjectId === subjectId &&
    quizSession.paragraphId === paragraphId
  ) {
    return quizSession
  }
  const orderShuffles: Record<string, number[]> = {}
  const matchShuffles: Record<string, number[]> = {}
  for (const q of test.questions) {
    if (q.type === 'order') {
      orderShuffles[q.id] = shuffledOrderIndices(q.id, q.items.length)
    }
    if (q.type === 'match') {
      matchShuffles[q.id] = shuffledOrderIndices(`${q.id}:match`, q.pairs.length)
    }
  }
  quizSession = {
    subjectId,
    paragraphId,
    test,
    index: 0,
    answers: {},
    orderShuffles,
    matchShuffles,
  }
  return quizSession
}

function collectCurrentAnswer(question: Question, root: HTMLElement): unknown {
  switch (question.type) {
    case 'single': {
      const checked = root.querySelector<HTMLInputElement>('input[type="radio"]:checked')
      return checked ? Number(checked.value) : null
    }
    case 'multi': {
      const boxes = [...root.querySelectorAll<HTMLInputElement>('input[type="checkbox"]:checked')]
      return boxes.map((b) => Number(b.value))
    }
    case 'gap': {
      const input = root.querySelector<HTMLInputElement>('input.gap-input')
      return input?.value ?? ''
    }
    case 'order': {
      const list = root.querySelector<HTMLElement>('[data-order]')
      if (!list) return null
      return [...list.querySelectorAll<HTMLElement>('[data-idx]')].map((n) =>
        Number(n.dataset.idx),
      )
    }
    case 'match': {
      const selects = [...root.querySelectorAll<HTMLSelectElement>('select.match-select')]
      if (!selects.length) return null
      return selects
        .sort((a, b) => Number(a.dataset.left) - Number(b.dataset.left))
        .map((s) => (s.value === '' ? NaN : Number(s.value)))
    }
  }
}

function renderQuestionControls(question: Question, session: QuizSession): HTMLElement {
  const box = el('div')
  const saved = session.answers[question.id]

  if (question.type === 'single') {
    const q = question as SingleQuestion
    const choices = el('div', { className: 'choices' })
    q.choices.forEach((text, i) => {
      const id = `${q.id}-${i}`
      const label = el('label', { className: 'choice', for: id })
      const input = el('input', {
        type: 'radio',
        name: q.id,
        id,
        value: String(i),
      }) as HTMLInputElement
      if (saved === i) input.checked = true
      label.append(input, document.createTextNode(text))
      choices.append(label)
    })
    box.append(choices)
  }

  if (question.type === 'multi') {
    const q = question as MultiQuestion
    const selected = Array.isArray(saved) ? (saved as number[]) : []
    const choices = el('div', { className: 'choices' })
    q.choices.forEach((text, i) => {
      const id = `${q.id}-${i}`
      const label = el('label', { className: 'choice', for: id })
      const input = el('input', {
        type: 'checkbox',
        id,
        value: String(i),
      }) as HTMLInputElement
      if (selected.includes(i)) input.checked = true
      label.append(input, document.createTextNode(text))
      choices.append(label)
    })
    box.append(el('p', { className: 'meta' }, 'Можно выбрать несколько вариантов.'), choices)
  }

  if (question.type === 'gap') {
    const q = question as GapQuestion
    const input = el('input', {
      className: 'gap-input',
      type: 'text',
      placeholder: 'Впиши пропущенное слово или словосочетание',
      value: typeof saved === 'string' ? saved : '',
    }) as HTMLInputElement
    const prompt = el('p', { className: 'question-prompt' })
    prompt.innerHTML = renderMarkdown(q.prompt.replace(/___/g, '______'))
    box.append(prompt, input)
    return box
  }

  if (question.type === 'order') {
    const q = question as OrderQuestion
    const order =
      (Array.isArray(saved) ? (saved as number[]) : null) ||
      session.orderShuffles[q.id] ||
      q.items.map((_, i) => i)
    const list = el('ul', { className: 'order-list', 'data-order': '1' })
    const redraw = (indices: number[]) => {
      list.replaceChildren()
      indices.forEach((idx, pos) => {
        const item = el('li', { className: 'order-item', 'data-idx': String(idx) },
          el('span', null, q.items[idx]),
        )
        const up = el('button', { type: 'button', title: 'Выше' }, '↑')
        const down = el('button', { type: 'button', title: 'Ниже' }, '↓')
        up.addEventListener('click', () => {
          if (pos === 0) return
          const next = [...indices]
          ;[next[pos - 1], next[pos]] = [next[pos], next[pos - 1]]
          redraw(next)
        })
        down.addEventListener('click', () => {
          if (pos === indices.length - 1) return
          const next = [...indices]
          ;[next[pos + 1], next[pos]] = [next[pos], next[pos + 1]]
          redraw(next)
        })
        item.prepend(up)
        item.append(down)
        list.append(item)
      })
    }
    redraw(order)
    box.append(el('p', { className: 'meta' }, 'Расставь в правильном порядке стрелками.'), list)
  }

  if (question.type === 'match') {
    const q = question as MatchQuestion
    const shuffle =
      session.matchShuffles[q.id] ?? q.pairs.map((_, i) => i)
    const savedArr = Array.isArray(saved) ? (saved as number[]) : []
    const grid = el('div', { className: 'match-grid' })
    q.pairs.forEach((pair, leftIdx) => {
      const row = el('div', { className: 'match-row' })
      row.append(el('span', { className: 'match-left' }, pair.left))
      const select = el('select', {
        className: 'match-select',
        'data-left': String(leftIdx),
      }) as HTMLSelectElement
      select.append(el('option', { value: '' }, '— выбери —'))
      shuffle.forEach((rightCanonIdx) => {
        const opt = el('option', { value: String(rightCanonIdx) }, q.pairs[rightCanonIdx].right)
        if (savedArr[leftIdx] === rightCanonIdx) opt.selected = true
        select.append(opt)
      })
      row.append(select)
      grid.append(row)
    })
    box.append(
      el('p', { className: 'meta' }, 'Сопоставь: слева тип, справа пример из §.'),
      grid,
    )
  }

  return box
}

async function renderQuiz(subjectId: string, paragraphId: string) {
  const bundle = await loadParagraph(subjectId, paragraphId)
  const session = ensureQuizSession(subjectId, paragraphId, bundle.test)
  const total = session.test.questions.length
  const question = session.test.questions[session.index]
  const pct = Math.round((session.index / total) * 100)

  const wrap = el('div')
  wrap.append(
    el('div', { className: 'breadcrumbs' },
      el('a', { href: `#/${subjectId}/${paragraphId}` }, 'К параграфу'),
      el('span', null, '/'),
      el('span', null, 'Тест'),
    ),
    el('div', { className: 'meta' }, `Вопрос ${session.index + 1} из ${total}`),
    el('div', { className: 'quiz-progress' }, el('span', { style: `width:${pct}%` })),
  )

  const panel = el('div', { className: 'panel' })
  if (question.type !== 'gap') {
    panel.append(el('p', { className: 'question-prompt' }, question.prompt))
  }
  const controls = renderQuestionControls(question, session)
  panel.append(controls)

  const nav = el('div', { className: 'quiz-nav' })
  const back = el('button', {
    className: 'btn',
    type: 'button',
    disabled: session.index === 0 ? true : undefined,
  }, 'Назад')
  back.addEventListener('click', () => {
    session.answers[question.id] = collectCurrentAnswer(question, panel)
    session.index = Math.max(0, session.index - 1)
    void render()
  })

  const isLast = session.index === total - 1
  const next = el('button', { className: 'btn btn-primary', type: 'button' },
    isLast ? 'Завершить' : 'Далее',
  )
  next.addEventListener('click', () => {
    session.answers[question.id] = collectCurrentAnswer(question, panel)
    if (!isLast) {
      session.index += 1
      void render()
      return
    }
    const graded = gradeTest(session.test, session.answers)
    const threshold = session.test.passThreshold ?? 80
    const attempt: Attempt = {
      subjectId,
      paragraphId,
      score: graded.score,
      total: graded.total,
      percent: graded.percent,
      passed: graded.percent >= threshold,
      at: new Date().toISOString(),
      detail: graded.detail,
    }
    const attemptIndex = addAttempt(attempt)
    quizSession = null
    navigate({ name: 'result', subjectId, paragraphId, attemptIndex })
  })

  nav.append(back, next)
  panel.append(nav)
  wrap.append(panel)
  shell(wrap, `Тест: ${bundle.meta.title}`)
}

function formatGiven(question: Question, given: unknown): string {
  if (given == null) return 'нет ответа'
  switch (question.type) {
    case 'single':
      return question.choices[Number(given)] ?? String(given)
    case 'multi':
      if (!Array.isArray(given) || !given.length) return 'нет ответа'
      return given.map((i) => question.choices[Number(i)]).join('; ')
    case 'order':
      if (!Array.isArray(given)) return String(given)
      return given.map((i) => question.items[Number(i)]).join(' → ')
    case 'gap':
      return String(given)
    case 'match': {
      const q = question as MatchQuestion
      if (!Array.isArray(given)) return 'нет ответа'
      return q.pairs
        .map((p, i) => {
          const ri = given[i]
          if (typeof ri !== 'number' || Number.isNaN(ri)) return `${p.left} → ?`
          return `${p.left} → ${q.pairs[ri]?.right ?? '?'}`
        })
        .join('; ')
    }
  }
  return String(given)
}

function formatCorrect(question: Question, given?: unknown): string {
  switch (question.type) {
    case 'single':
      return question.choices[question.answer]
    case 'multi':
      return question.answer.map((i) => question.choices[i]).join('; ')
    case 'order':
      return question.answer.map((i) => question.items[i]).join(' → ')
    case 'gap': {
      const q = question as GapQuestion
      if (q.accept?.length) {
        const all = [q.answer, ...q.accept]
        const unique = [...new Set(all.map((a) => a.trim()))]
        if (unique.length > 1) return unique.join(' или ')
      }
      return q.answer
    }
    case 'match': {
      const q = question as MatchQuestion
      if (Array.isArray(given)) {
        const wrong = q.pairs
          .map((p, i) => {
            const pick = given[i]
            if (typeof pick === 'number' && pick === q.answer[i]) return null
            return `${p.left} → ${p.right}`
          })
          .filter(Boolean)
        if (wrong.length) return wrong.join('; ')
      }
      return q.pairs.map((p) => `${p.left} → ${p.right}`).join('; ')
    }
  }
  return '—'
}

async function renderResult(subjectId: string, paragraphId: string, attemptIndex: number) {
  const progress = loadProgress()
  const attempt = progress.attempts[attemptIndex]
  if (!attempt || attempt.subjectId !== subjectId || attempt.paragraphId !== paragraphId) {
    shell(el('div', { className: 'error' }, 'Результат не найден на этом устройстве.'), 'Результат')
    return
  }
  const bundle = await loadParagraph(subjectId, paragraphId)
  const threshold = bundle.test.passThreshold ?? 80
  const label = readinessLabel(attempt, threshold)

  const wrap = el('div')
  wrap.append(
    el('div', { className: 'breadcrumbs' },
      el('a', { href: `#/${subjectId}/${paragraphId}` }, 'К параграфу'),
      el('span', null, '/'),
      el('span', null, 'Результат'),
    ),
    el('section', { className: 'panel' },
      el('p', { className: 'meta' }, new Date(attempt.at).toLocaleString('ru-RU')),
      el('p', { className: 'result-score' }, `${attempt.percent}%`),
      el('p', null, `${attempt.score} из ${attempt.total} верно · `,
        el('span', { className: badgeClass(label) }, label),
      ),
      el('div', { className: 'row', style: 'margin-top:14px' },
        el('a', { className: 'btn btn-primary', href: `#/${subjectId}/${paragraphId}/quiz` }, 'Пройти ещё раз'),
        el('a', { className: 'btn', href: `#/${subjectId}` }, 'К предмету'),
      ),
    ),
  )

  const list = el('div', { className: 'result-list' })
  for (const d of attempt.detail) {
    const q = bundle.test.questions.find((x) => x.id === d.questionId)
    if (!q) continue
    const item = el('div', { className: `result-item ${d.correct ? 'ok' : 'bad'}` })
    item.append(
      el('div', { className: 'meta' }, d.correct ? 'Верно' : 'Ошибка'),
      el('p', null, q.prompt.replace(/___/g, '______')),
      el('p', { className: 'meta' }, `Твой ответ: ${formatGiven(q, d.given)}`),
    )
    if (!d.correct) {
      item.append(el('p', { className: 'meta' }, `Правильно: ${formatCorrect(q, d.given)}`))
    }
    item.append(el('p', null, q.explanation))
    if (q.quote && q.type !== 'match') {
      item.append(el('blockquote', { className: 'quote' }, q.quote))
    }
    list.append(item)
  }
  wrap.append(el('h2', null, 'Разбор'), list)
  shell(wrap, `Результат: ${attempt.percent}%`)
}

async function render() {
  await ensureBuildInfo()
  try {
    const route = parseHash()
    switch (route.name) {
      case 'home':
        await renderHome()
        break
      case 'subject':
        await renderSubject(route.subjectId)
        break
      case 'paragraph':
        await renderParagraph(route.subjectId, route.paragraphId)
        break
      case 'quiz':
        await renderQuiz(route.subjectId, route.paragraphId)
        break
      case 'result':
        await renderResult(route.subjectId, route.paragraphId, route.attemptIndex)
        break
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    shell(el('div', { className: 'error' }, message), 'Ошибка')
  }
}

onRouteChange(() => {
  void render()
})
void render()
