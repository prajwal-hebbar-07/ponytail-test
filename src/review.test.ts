import { describe, expect, it } from 'vitest'
import {
  STORAGE_KEY,
  createComment,
  deserializeReview,
  filterComments,
  loadReview,
  parseSections,
  saveReview,
  serializeReview,
  toggleCommentResolution,
  type ReviewComment,
  type ReviewDocument,
} from './review'

const comments: ReviewComment[] = [
  {
    id: 'q1',
    sectionId: 'scope',
    sectionTitle: 'Scope',
    body: 'Is this required?',
    category: 'question',
    resolved: false,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'i1',
    sectionId: 'delivery',
    sectionTitle: 'Delivery',
    body: 'The rollback step is missing.',
    category: 'issue',
    resolved: true,
    createdAt: '2026-01-02T00:00:00.000Z',
  },
]

describe('Markdown sections', () => {
  it('creates reviewable sections from headings and ignores headings inside code fences', () => {
    const sections = parseSections('# Scope\nText\n\n```md\n# Not a section\n```\n\n## Delivery\nShip it')

    expect(sections).toHaveLength(2)
    expect(sections.map(({ id, title, level }) => ({ id, title, level }))).toEqual([
      { id: 'scope', title: 'Scope', level: 1 },
      { id: 'delivery', title: 'Delivery', level: 2 },
    ])
    expect(sections[0].markdown).toContain('# Not a section')
  })

  it('treats a heading-free plan as one section', () => {
    expect(parseSections('Just a short plan.')).toEqual([
      { id: 'plan', title: 'Plan', level: 1, markdown: 'Just a short plan.' },
    ])
  })
})

describe('comments', () => {
  it('creates trimmed, open comments and can resolve and reopen them', () => {
    const comment = createComment(
      { sectionId: 'scope', sectionTitle: 'Scope', body: '  Clarify this.  ', category: 'suggestion' },
      'new-comment',
      '2026-02-01T00:00:00.000Z',
    )

    expect(comment).toMatchObject({ id: 'new-comment', body: 'Clarify this.', resolved: false })
    const resolved = toggleCommentResolution([comment], comment.id)
    expect(resolved[0].resolved).toBe(true)
    expect(toggleCommentResolution(resolved, comment.id)[0].resolved).toBe(false)
  })

  it('rejects blank comment text', () => {
    expect(() =>
      createComment({ sectionId: 'scope', sectionTitle: 'Scope', body: '   ', category: 'issue' }),
    ).toThrow('Enter a comment')
  })
})

describe('filtering', () => {
  it('filters by category and resolution together', () => {
    expect(filterComments(comments, 'all', 'open').map((comment) => comment.id)).toEqual(['q1'])
    expect(filterComments(comments, 'issue', 'resolved').map((comment) => comment.id)).toEqual(['i1'])
    expect(filterComments(comments, 'question', 'resolved')).toEqual([])
  })
})

describe('persistence and JSON transfer', () => {
  const review: ReviewDocument = { version: 1, plan: '# Plan', comments }

  it('persists and restores a complete review', () => {
    const values = new Map<string, string>()
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => void values.set(key, value),
    }

    saveReview(review, storage)

    expect(values.has(STORAGE_KEY)).toBe(true)
    expect(loadReview(storage)).toEqual(review)
  })

  it('exports and imports without losing data', () => {
    const exported = serializeReview(review)
    expect(deserializeReview(exported)).toEqual(review)
  })

  it('reports malformed JSON and invalid exports', () => {
    expect(() => deserializeReview('{oops')).toThrow('not valid JSON')
    expect(() => deserializeReview('{"version":1,"plan":"# Plan","comments":[{"body":"missing fields"}]}')).toThrow(
      'not a valid Plan Review export',
    )
  })
})
