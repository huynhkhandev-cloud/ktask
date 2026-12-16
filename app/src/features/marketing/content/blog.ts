export interface BlogPost {
  readonly slug: string
  readonly title: string
  readonly description: string
  /** ISO date, YYYY-MM-DD. */
  readonly date: string
  readonly updated?: string
  readonly body: string
  readonly minutes: number
}

const FILES = import.meta.glob<string>('./posts/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
})

const WORDS_PER_MINUTE = 200

/** Reads the small `key: value` header that opens every post. */
function parsePost(file: string, source: string): BlogPost {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(source)
  if (!match) throw new Error(`Post ${file} has no front matter.`)
  const fields = Object.fromEntries(
    match[1]
      .split(/\r?\n/)
      .map((line) => /^([a-z]+):\s*(.*)$/.exec(line))
      .filter((m): m is RegExpExecArray => m !== null)
      .map((m) => [m[1], m[2].trim()]),
  )
  for (const key of ['title', 'description', 'date']) {
    if (!fields[key]) throw new Error(`Post ${file} is missing "${key}".`)
  }
  const body = match[2].trim()
  return {
    slug: file.replace(/^.*\//, '').replace(/\.md$/, ''),
    title: fields.title,
    description: fields.description,
    date: fields.date,
    updated: fields.updated || undefined,
    body,
    minutes: Math.max(1, Math.round(body.split(/\s+/).length / WORDS_PER_MINUTE)),
  }
}

export const POSTS: readonly BlogPost[] = Object.entries(FILES)
  .map(([file, source]) => parsePost(file, source))
  .sort((a, b) => b.date.localeCompare(a.date))

export function findPost(slug: string): BlogPost | undefined {
  return POSTS.find((post) => post.slug === slug)
}

export function formatPostDate(iso: string): string {
  const [year, month, day] = iso.split('-')
  return `${day}/${month}/${year}`
}
