export const categories = ['question', 'suggestion', 'issue'] as const

export type CommentCategory = (typeof categories)[number]
export type CategoryFilter = CommentCategory | 'all'
export type ResolutionFilter = 'all' | 'open' | 'resolved'

export interface ReviewComment {
  id: string
  sectionId: string
  sectionTitle: string
  body: string
  category: CommentCategory
  resolved: boolean
  createdAt: string
}

export interface ReviewDocument {
  version: 1
  plan: string
  comments: ReviewComment[]
}

export interface MarkdownSection {
  id: string
  title: string
  level: number
  markdown: string
}

export const STORAGE_KEY = 'plan-review:v1'

export function parseSections(markdown: string): MarkdownSection[] {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n')
  const sections: MarkdownSection[] = []
  const seenIds = new Map<string, number>()
  let currentLines: string[] = []
  let currentTitle = 'Introduction'
  let currentLevel = 1
  let inFence: '`' | '~' | null = null

  const uniqueId = (title: string) => {
    const base = slugify(title) || 'section'
    const occurrence = (seenIds.get(base) ?? 0) + 1
    seenIds.set(base, occurrence)
    return occurrence === 1 ? base : `${base}-${occurrence}`
  }

  const pushSection = () => {
    const content = currentLines.join('\n').trim()
    if (!content) return
    sections.push({
      id: uniqueId(currentTitle),
      title: currentTitle,
      level: currentLevel,
      markdown: content,
    })
  }

  for (const line of lines) {
    const fence = line.match(/^\s{0,3}(`{3,}|~{3,})/)
    if (fence) {
      const marker = fence[1][0] as '`' | '~'
      inFence = inFence === marker ? null : marker
      currentLines.push(line)
      continue
    }

    const heading = !inFence ? line.match(/^(#{1,6})[ \t]+(.+?)\s*#*\s*$/) : null
    if (!heading) {
      currentLines.push(line)
      continue
    }

    pushSection()
    currentLevel = heading[1].length
    currentTitle = heading[2].trim()
    currentLines = [line]
  }

  pushSection()

  if (sections.length === 1 && sections[0].title === 'Introduction') {
    sections[0] = { ...sections[0], id: 'plan', title: 'Plan' }
  }

  return sections
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[`*_~\[\]{}()<>]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

export function createComment(
  input: Pick<ReviewComment, 'sectionId' | 'sectionTitle' | 'body' | 'category'>,
  id: string = crypto.randomUUID(),
  createdAt = new Date().toISOString(),
): ReviewComment {
  const body = input.body.trim()
  if (!body) throw new Error('Enter a comment before adding it.')

  return { ...input, body, id, createdAt, resolved: false }
}

export function toggleCommentResolution(
  comments: ReviewComment[],
  commentId: string,
): ReviewComment[] {
  return comments.map((comment) =>
    comment.id === commentId ? { ...comment, resolved: !comment.resolved } : comment,
  )
}

export function filterComments(
  comments: ReviewComment[],
  category: CategoryFilter,
  resolution: ResolutionFilter,
): ReviewComment[] {
  return comments.filter(
    (comment) =>
      (category === 'all' || comment.category === category) &&
      (resolution === 'all' || (resolution === 'resolved') === comment.resolved),
  )
}

export function serializeReview(review: ReviewDocument): string {
  return JSON.stringify(review, null, 2)
}

export function deserializeReview(json: string): ReviewDocument {
  let value: unknown
  try {
    value = JSON.parse(json)
  } catch {
    throw new Error('This file is not valid JSON.')
  }

  if (!isReviewDocument(value)) {
    throw new Error('This file is not a valid Plan Review export.')
  }

  return value
}

export function saveReview(
  review: ReviewDocument,
  storage: Pick<Storage, 'setItem'> = localStorage,
): void {
  storage.setItem(STORAGE_KEY, serializeReview(review))
}

export function loadReview(
  storage: Pick<Storage, 'getItem'> = localStorage,
): ReviewDocument | null {
  const saved = storage.getItem(STORAGE_KEY)
  return saved === null ? null : deserializeReview(saved)
}

function isReviewDocument(value: unknown): value is ReviewDocument {
  if (!isRecord(value) || value.version !== 1 || typeof value.plan !== 'string') return false
  if (!Array.isArray(value.comments)) return false

  return value.comments.every(
    (comment) =>
      isRecord(comment) &&
      typeof comment.id === 'string' &&
      comment.id.length > 0 &&
      typeof comment.sectionId === 'string' &&
      typeof comment.sectionTitle === 'string' &&
      typeof comment.body === 'string' &&
      comment.body.trim().length > 0 &&
      categories.some((category) => category === comment.category) &&
      typeof comment.resolved === 'boolean' &&
      typeof comment.createdAt === 'string' &&
      !Number.isNaN(Date.parse(comment.createdAt)),
  )
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}
