import type { Route } from './types'

export function parseHash(): Route {
  const raw = location.hash.replace(/^#\/?/, '').trim()
  if (!raw) return { name: 'home' }

  const parts = raw.split('/').filter(Boolean)

  if (parts[0] === 'result' && parts.length >= 4) {
    const attemptIndex = Number(parts[3])
    if (!Number.isFinite(attemptIndex)) return { name: 'home' }
    return {
      name: 'result',
      subjectId: parts[1],
      paragraphId: parts[2],
      attemptIndex,
    }
  }

  if (parts.length === 1) {
    return { name: 'subject', subjectId: parts[0] }
  }

  if (parts.length === 2) {
    return { name: 'paragraph', subjectId: parts[0], paragraphId: parts[1] }
  }

  if (parts.length === 3 && parts[2] === 'quiz') {
    return { name: 'quiz', subjectId: parts[0], paragraphId: parts[1] }
  }

  return { name: 'home' }
}

export function navigate(route: Route): void {
  location.hash = toHash(route)
}

export function toHash(route: Route): string {
  switch (route.name) {
    case 'home':
      return '#/'
    case 'subject':
      return `#/${route.subjectId}`
    case 'paragraph':
      return `#/${route.subjectId}/${route.paragraphId}`
    case 'quiz':
      return `#/${route.subjectId}/${route.paragraphId}/quiz`
    case 'result':
      return `#/result/${route.subjectId}/${route.paragraphId}/${route.attemptIndex}`
  }
}

export function onRouteChange(handler: () => void): () => void {
  const fn = () => handler()
  window.addEventListener('hashchange', fn)
  return () => window.removeEventListener('hashchange', fn)
}
