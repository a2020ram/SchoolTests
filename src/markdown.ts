/** Минимальный рендер markdown → безопасный HTML (заголовки, списки, абзацы, bold/italic). */
export function renderMarkdown(md: string): string {
  const lines = md.replace(/\r\n/g, '\n').split('\n')
  const html: string[] = []
  let inUl = false
  let inOl = false
  let para: string[] = []

  const flushPara = () => {
    if (!para.length) return
    html.push(`<p>${inline(para.join(' '))}</p>`)
    para = []
  }

  const closeLists = () => {
    if (inUl) {
      html.push('</ul>')
      inUl = false
    }
    if (inOl) {
      html.push('</ol>')
      inOl = false
    }
  }

  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed) {
      flushPara()
      closeLists()
      continue
    }

    const h = /^(#{1,3})\s+(.+)$/.exec(trimmed)
    if (h) {
      flushPara()
      closeLists()
      const level = h[1].length
      html.push(`<h${level}>${inline(h[2])}</h${level}>`)
      continue
    }

    const ul = /^[-*]\s+(.+)$/.exec(trimmed)
    if (ul) {
      flushPara()
      if (inOl) {
        html.push('</ol>')
        inOl = false
      }
      if (!inUl) {
        html.push('<ul>')
        inUl = true
      }
      html.push(`<li>${inline(ul[1])}</li>`)
      continue
    }

    const ol = /^(\d+)\.\s+(.+)$/.exec(trimmed)
    if (ol) {
      flushPara()
      if (inUl) {
        html.push('</ul>')
        inUl = false
      }
      if (!inOl) {
        html.push('<ol>')
        inOl = true
      }
      html.push(`<li>${inline(ol[2])}</li>`)
      continue
    }

    closeLists()
    para.push(trimmed)
  }

  flushPara()
  closeLists()
  return html.join('\n')
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function inline(s: string): string {
  let out = escapeHtml(s)
  out = out.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
  out = out.replace(/\*(.+?)\*/g, '<em>$1</em>')
  out = out.replace(/`(.+?)`/g, '<code>$1</code>')
  return out
}
