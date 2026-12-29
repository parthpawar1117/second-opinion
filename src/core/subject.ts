const COMMON = new Set(
  ('about above according across after again also among annual average based been before being below between both could data each estimate estimated ' +
    'estimates every figure figures find finds found from have india indian indians into just less like many more most much number numbers only other over ' +
    'people percent report reported reports roughly said same says show shows since some source sources study such than that their them then there these they ' +
    'this those total under used using very well were what when where which while with within would year years crore lakh million billion trillion')
    .split(' '),
)

/** The words that say what a text is about, cut short so "displaced" meets "displacement". */
export function subjectWords(text: string): Set<string> {
  const words = text.replace(/https?:\/\/\S+/g, ' ').toLowerCase().match(/\p{L}{4,}/gu) ?? []
  return new Set(words.filter((w) => !COMMON.has(w)).map((w) => w.slice(0, 5)))
}

const shared = (a: Set<string>, b: Set<string>) => [...a].filter((w) => b.has(w)).length

/** Guards against the same digits about something else, such as 40% of women and 40% of cancers. */
export function sameSubject(about: Set<string>, sentence: string, around: string): boolean {
  if (about.size === 0) return true
  return shared(about, subjectWords(sentence)) >= Math.min(2, about.size) || shared(about, subjectWords(around)) >= Math.min(3, Math.max(1, about.size - 1))
}
