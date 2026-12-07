import type {
  ParagraphBundle,
  ParagraphMeta,
  SourceInfo,
  SubjectMeta,
  TestData,
} from './types'

interface CatalogFile {
  subjects: Array<{
    id: string
    title: string
    grade?: string
    order?: number
    description?: string
    paragraphs: Array<{
      id: string
      title: string
      order?: number
    }>
  }>
}

const base = import.meta.env.BASE_URL

async function fetchText(path: string): Promise<string> {
  const res = await fetch(`${base}${path}`)
  if (!res.ok) throw new Error(`Не удалось загрузить ${path}`)
  return res.text()
}

async function fetchJson<T>(path: string): Promise<T> {
  const res = await fetch(`${base}${path}`)
  if (!res.ok) throw new Error(`Не удалось загрузить ${path}`)
  return res.json() as Promise<T>
}

let catalogCache: CatalogFile | null = null

export async function loadCatalog(): Promise<CatalogFile> {
  if (catalogCache) return catalogCache
  catalogCache = await fetchJson<CatalogFile>('content/catalog.json')
  return catalogCache
}

export async function listSubjects(): Promise<SubjectMeta[]> {
  const catalog = await loadCatalog()
  return catalog.subjects
    .map((s) => ({
      id: s.id,
      title: s.title,
      grade: s.grade,
      order: s.order,
      description: s.description,
    }))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
}

export async function listParagraphs(subjectId: string): Promise<ParagraphMeta[]> {
  const catalog = await loadCatalog()
  const subject = catalog.subjects.find((s) => s.id === subjectId)
  if (!subject) return []
  return subject.paragraphs
    .map((p) => ({
      id: p.id,
      subjectId,
      title: p.title,
      order: p.order,
    }))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
}

export async function getSubject(subjectId: string): Promise<SubjectMeta | null> {
  const subjects = await listSubjects()
  return subjects.find((s) => s.id === subjectId) ?? null
}

export async function loadParagraph(
  subjectId: string,
  paragraphId: string,
): Promise<ParagraphBundle> {
  const paragraphs = await listParagraphs(subjectId)
  const meta = paragraphs.find((p) => p.id === paragraphId)
  if (!meta) throw new Error(`Параграф не найден: ${subjectId}/${paragraphId}`)

  const root = `content/${subjectId}/${paragraphId}`
  const [paragraphMarkdown, test, source] = await Promise.all([
    fetchText(`${root}/paragraph.md`),
    fetchJson<TestData>(`${root}/test.json`),
    fetchJson<SourceInfo>(`${root}/source.json`).catch(() => undefined),
  ])

  return { meta, paragraphMarkdown, test, source }
}
