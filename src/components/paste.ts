const LINES = 'p,div,li,h1,h2,h3,h4,h5,h6,tr,br,blockquote'

/** Copying an answer normally loses its links. This keeps them as [label](address). */
export function textWithLinks(html: string): string | null {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const links = doc.querySelectorAll<HTMLAnchorElement>('a[href^="http"]')
  if (links.length === 0) return null
  doc.querySelectorAll('script,style,button').forEach((e) => e.remove())
  links.forEach((a) => {
    const label = (a.textContent ?? '').replace(/[[\]\s]+/g, ' ').trim()
    a.replaceWith(` [${label || 'link'}](${a.getAttribute('href')}) `)
  })
  doc.querySelectorAll(LINES).forEach((e) => e.append('\n'))
  doc.querySelectorAll('br').forEach((e) => e.replaceWith('\n'))
  return (doc.body.textContent ?? '').replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim()
}
