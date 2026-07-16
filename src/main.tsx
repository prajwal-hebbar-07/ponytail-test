import { StrictMode, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import {
  categories,
  createComment,
  deserializeReview,
  filterComments,
  loadReview,
  parseSections,
  saveReview,
  serializeReview,
  toggleCommentResolution,
  type CategoryFilter,
  type CommentCategory,
  type MarkdownSection,
  type ResolutionFilter,
  type ReviewComment,
  type ReviewDocument,
} from './review'
import './styles.css'

const emptyReview: ReviewDocument = { version: 1, plan: '', comments: [] }

function getInitialReview(): { review: ReviewDocument; error: string } {
  try {
    return { review: loadReview() ?? emptyReview, error: '' }
  } catch {
    return {
      review: emptyReview,
      error: 'Your saved review could not be read, so a new review was opened.',
    }
  }
}

function App() {
  const [initial] = useState(getInitialReview)
  const [review, setReview] = useState(initial.review)
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all')
  const [resolutionFilter, setResolutionFilter] = useState<ResolutionFilter>('all')
  const [message, setMessage] = useState(initial.error)
  const importInput = useRef<HTMLInputElement>(null)
  const sections = useMemo(() => parseSections(review.plan), [review.plan])
  const visibleComments = useMemo(
    () => filterComments(review.comments, categoryFilter, resolutionFilter),
    [review.comments, categoryFilter, resolutionFilter],
  )
  const knownSectionIds = new Set(sections.map((section) => section.id))
  const unlinkedComments = visibleComments.filter(
    (comment) => !knownSectionIds.has(comment.sectionId),
  )

  useEffect(() => {
    try {
      saveReview(review)
    } catch {
      setMessage('Changes could not be saved in this browser.')
    }
  }, [review])

  const updatePlan = (plan: string) => {
    setReview((current) => ({ ...current, plan }))
    setMessage('')
  }

  const addComment = (
    section: MarkdownSection,
    body: string,
    category: CommentCategory,
  ) => {
    const comment = createComment({
      sectionId: section.id,
      sectionTitle: section.title,
      body,
      category,
    })
    setReview((current) => ({ ...current, comments: [...current.comments, comment] }))
  }

  const toggleComment = (commentId: string) => {
    setReview((current) => ({
      ...current,
      comments: toggleCommentResolution(current.comments, commentId),
    }))
  }

  const exportReview = () => {
    const blob = new Blob([serializeReview(review)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'plan-review.json'
    link.click()
    URL.revokeObjectURL(url)
    setMessage('Review exported.')
  }

  const importReview = async (file: File | undefined) => {
    if (!file) return
    try {
      const imported = deserializeReview(await file.text())
      setReview(imported)
      setMessage(`Imported ${imported.comments.length} comment${imported.comments.length === 1 ? '' : 's'}.`)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'The review could not be imported.')
    } finally {
      if (importInput.current) importInput.current.value = ''
    }
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <p className="eyebrow">Markdown review workspace</p>
          <h1>Plan Review</h1>
          <p className="subtitle">Turn an implementation plan into a focused, section-by-section review.</p>
        </div>
        <div className="file-actions">
          <input
            ref={importInput}
            className="visually-hidden"
            id="import-review"
            type="file"
            accept="application/json,.json"
            onChange={(event) => void importReview(event.target.files?.[0])}
          />
          <label className="button button-secondary" htmlFor="import-review">Import JSON</label>
          <button className="button button-primary" type="button" onClick={exportReview}>Export JSON</button>
        </div>
      </header>

      {message && (
        <div className="status-message" role="status">
          <span>{message}</span>
          <button type="button" aria-label="Dismiss message" onClick={() => setMessage('')}>×</button>
        </div>
      )}

      <main>
        <section className="workspace" aria-label="Plan editor and preview">
          <div className="panel editor-panel">
            <div className="panel-heading">
              <div>
                <p className="step-label">01 · Write</p>
                <h2>Implementation plan</h2>
              </div>
              <span className="meta">{review.plan.length.toLocaleString()} characters</span>
            </div>
            <textarea
              aria-label="Markdown implementation plan"
              value={review.plan}
              onChange={(event) => updatePlan(event.target.value)}
              placeholder={'# Project plan\n\nPaste or write your Markdown plan here…'}
              spellCheck="true"
            />
          </div>

          <div className="panel preview-panel">
            <div className="panel-heading preview-heading">
              <div>
                <p className="step-label">02 · Review</p>
                <h2>Rendered sections</h2>
              </div>
              <span className="meta">{sections.length} section{sections.length === 1 ? '' : 's'}</span>
            </div>

            <div className="filter-bar" aria-label="Comment filters">
              <label>
                Category
                <select
                  value={categoryFilter}
                  onChange={(event) => setCategoryFilter(event.target.value as CategoryFilter)}
                >
                  <option value="all">All categories</option>
                  {categories.map((category) => <option key={category} value={category}>{category}</option>)}
                </select>
              </label>
              <label>
                Status
                <select
                  value={resolutionFilter}
                  onChange={(event) => setResolutionFilter(event.target.value as ResolutionFilter)}
                >
                  <option value="all">All statuses</option>
                  <option value="open">Open</option>
                  <option value="resolved">Resolved</option>
                </select>
              </label>
              <span className="filter-result">
                {visibleComments.length} of {review.comments.length} comments
              </span>
            </div>

            <div className="section-list">
              {sections.length === 0 ? (
                <EmptyState />
              ) : (
                sections.map((section) => (
                  <ReviewSection
                    key={section.id}
                    section={section}
                    comments={visibleComments.filter((comment) => comment.sectionId === section.id)}
                    totalComments={review.comments.filter((comment) => comment.sectionId === section.id).length}
                    onAddComment={addComment}
                    onToggleComment={toggleComment}
                  />
                ))
              )}

              {unlinkedComments.length > 0 && (
                <div className="unlinked-comments">
                  <h3>Unlinked comments</h3>
                  <p>These comments belong to sections that are no longer in the plan.</p>
                  {unlinkedComments.map((comment) => (
                    <CommentCard key={comment.id} comment={comment} onToggle={toggleComment} />
                  ))}
                </div>
              )}

              {review.comments.length > 0 && visibleComments.length === 0 && sections.length > 0 && (
                <div className="filtered-empty">No comments match the selected filters.</div>
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  )
}

function ReviewSection({
  section,
  comments,
  totalComments,
  onAddComment,
  onToggleComment,
}: {
  section: MarkdownSection
  comments: ReviewComment[]
  totalComments: number
  onAddComment: (section: MarkdownSection, body: string, category: CommentCategory) => void
  onToggleComment: (commentId: string) => void
}) {
  const [isWriting, setIsWriting] = useState(false)
  const [body, setBody] = useState('')
  const [category, setCategory] = useState<CommentCategory>('question')
  const [error, setError] = useState('')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    try {
      onAddComment(section, body, category)
      setBody('')
      setCategory('question')
      setError('')
      setIsWriting(false)
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'The comment could not be added.')
    }
  }

  return (
    <article className="review-section" id={`section-${section.id}`}>
      <div className="section-topline">
        <span className="section-anchor">H{section.level}</span>
        <span>{totalComments} comment{totalComments === 1 ? '' : 's'}</span>
      </div>
      <div className="markdown-body">
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{section.markdown}</ReactMarkdown>
      </div>

      {comments.length > 0 && (
        <div className="comment-list" aria-label={`Comments for ${section.title}`}>
          {comments.map((comment) => (
            <CommentCard key={comment.id} comment={comment} onToggle={onToggleComment} />
          ))}
        </div>
      )}

      {isWriting ? (
        <form className="comment-form" onSubmit={submit}>
          <label>
            Comment on “{section.title}”
            <textarea
              autoFocus
              value={body}
              onChange={(event) => {
                setBody(event.target.value)
                if (error) setError('')
              }}
              placeholder="What should the author consider?"
            />
          </label>
          <div className="comment-form-footer">
            <label>
              Category
              <select
                value={category}
                onChange={(event) => setCategory(event.target.value as CommentCategory)}
              >
                {categories.map((option) => <option key={option} value={option}>{option}</option>)}
              </select>
            </label>
            <div className="form-actions">
              <button className="button button-quiet" type="button" onClick={() => { setIsWriting(false); setError('') }}>Cancel</button>
              <button className="button button-primary" type="submit">Add comment</button>
            </div>
          </div>
          {error && <p className="validation-error" role="alert">{error}</p>}
        </form>
      ) : (
        <button className="add-comment" type="button" onClick={() => setIsWriting(true)}>
          <span>+</span> Add review comment
        </button>
      )}
    </article>
  )
}

function CommentCard({ comment, onToggle }: { comment: ReviewComment; onToggle: (id: string) => void }) {
  return (
    <div className={`comment-card ${comment.resolved ? 'is-resolved' : ''}`}>
      <div className="comment-meta">
        <span className={`category category-${comment.category}`}>{comment.category}</span>
        {comment.resolved && <span className="resolved-label">Resolved</span>}
      </div>
      <p>{comment.body}</p>
      <button type="button" onClick={() => onToggle(comment.id)}>
        {comment.resolved ? 'Reopen' : 'Mark resolved'}
      </button>
    </div>
  )
}

function EmptyState() {
  return (
    <div className="empty-state">
      <div className="empty-icon">#</div>
      <h3>Your review starts with a plan</h3>
      <p>Paste Markdown in the editor. Headings become sections you can comment on individually.</p>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
