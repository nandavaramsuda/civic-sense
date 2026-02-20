import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Send, MessageCircle } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { postsApi } from '../services/api'
import { useAuth } from '../context/AuthContext'
import Header from '../components/Header'
import PollWidget from '../components/PollWidget'
import type { Post, Comment, Poll } from '../types'
import { POST_TYPE_META } from '../types'
import clsx from 'clsx'

export default function PostDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()

  const [post, setPost]           = useState<Post | null>(null)
  const [comments, setComments]   = useState<Comment[]>([])
  const [loading, setLoading]     = useState(true)
  const [commentText, setCommentText] = useState('')
  const [submitting, setSubmitting]   = useState(false)
  const [liking, setLiking]       = useState(false)

  useEffect(() => {
    if (!id) return
    Promise.all([postsApi.getById(id), postsApi.getComments(id)])
      .then(([p, c]) => { setPost(p); setComments(c) })
      .finally(() => setLoading(false))
  }, [id])

  const handleLike = async () => {
    if (!post || !isAuthenticated || liking) return
    setLiking(true)
    try {
      const res = await postsApi.like(post.id)
      setPost(p => p ? { ...p, is_liked: res.liked, like_count: res.like_count } : p)
    } catch { /* ignore */ } finally { setLiking(false) }
  }

  const handleComment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!post || !commentText.trim() || submitting) return
    setSubmitting(true)
    try {
      const c = await postsApi.addComment(post.id, commentText.trim())
      setComments(prev => [...prev, c])
      setPost(p => p ? { ...p, comment_count: p.comment_count + 1 } : p)
      setCommentText('')
    } catch { /* ignore */ } finally { setSubmitting(false) }
  }

  if (loading) {
    return (
      <div className="min-h-dvh bg-surface-raised">
        <Header />
        <div className="max-w-2xl mx-auto px-4 py-4 space-y-3 animate-pulse">
          <div className="card h-64" />
          <div className="card h-32" />
        </div>
      </div>
    )
  }

  if (!post) {
    return (
      <div className="min-h-dvh bg-surface-raised">
        <Header />
        <div className="max-w-2xl mx-auto px-4 py-12 text-center">
          <p className="text-label-tertiary">Post not found</p>
          <button onClick={() => navigate('/')} className="btn-primary mt-4">Go Home</button>
        </div>
      </div>
    )
  }

  const meta = POST_TYPE_META[post.post_type]

  return (
    <div className="min-h-dvh bg-surface-raised">
      <Header />
      <main className="max-w-2xl mx-auto px-4 py-4 space-y-4 pb-8">

        {/* Back */}
        <button onClick={() => navigate(-1)} className="btn-ghost gap-1.5">
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>

        {/* Post */}
        <article className="card overflow-hidden">
          <div className="h-1 w-full" style={{ backgroundColor: meta.color }} />
          <div className="p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div
                className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold flex-shrink-0"
                style={{ backgroundColor: meta.color }}
              >
                {post.is_anonymous ? '?' : (post.author?.display_name?.[0]?.toUpperCase() ?? '?')}
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-label-primary">
                  {post.is_anonymous ? 'Anonymous' : (post.author?.display_name ?? 'Unknown')}
                </p>
                <p className="text-xs text-label-tertiary">
                  {formatDistanceToNow(new Date(post.created_at), { addSuffix: true })}
                  {post.location && <> · {post.location.name}</>}
                </p>
              </div>
              <span className={clsx(meta.badgeClass, 'ml-auto flex-shrink-0')}>
                {meta.icon} {meta.label}
              </span>
            </div>

            <h1 className="text-xl font-bold text-label-primary leading-snug">{post.title}</h1>
            <p className="text-label-secondary leading-relaxed whitespace-pre-wrap">{post.content}</p>

            {post.tags?.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {post.tags.map(t => (
                  <span key={t} className="text-xs text-primary bg-primary/10 px-2 py-1 rounded-full">#{t}</span>
                ))}
              </div>
            )}

            {post.poll && (
              <PollWidget
                poll={post.poll}
                postId={post.id}
                onVoted={(updatedPoll: Poll) => setPost(p => p ? { ...p, poll: updatedPoll } : p)}
              />
            )}

            {post.ai_summary && (
              <div className="p-3 bg-political-light border border-political-border rounded-xl">
                <p className="text-xs font-semibold text-political mb-1">✨ AI Summary</p>
                <p className="text-xs text-label-secondary leading-relaxed">{post.ai_summary}</p>
              </div>
            )}

            <div className="divider" />

            <div className="flex items-center gap-4">
              <button
                onClick={handleLike}
                className={clsx(
                  'flex items-center gap-1.5 text-sm font-medium transition-all',
                  post.is_liked ? 'text-danger' : 'text-label-tertiary hover:text-danger'
                )}
              >
                <span>{post.is_liked ? '❤️' : '🤍'}</span>
                {post.like_count} Likes
              </button>
              <span className="flex items-center gap-1.5 text-sm text-label-tertiary">
                <MessageCircle className="w-4 h-4" /> {post.comment_count} Comments
              </span>
            </div>
          </div>
        </article>

        {/* Comments */}
        <div className="space-y-3">
          <h2 className="font-semibold text-label-primary px-1">
            Comments ({comments.length})
          </h2>

          {isAuthenticated ? (
            <form onSubmit={handleComment} className="card p-3 flex gap-3">
              <textarea
                className="flex-1 bg-surface-raised rounded-xl px-3 py-2.5 text-sm text-label-primary placeholder:text-label-quaternary focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
                rows={2}
                placeholder="Add a comment..."
                value={commentText}
                onChange={e => setCommentText(e.target.value)}
              />
              <button
                type="submit"
                disabled={submitting || !commentText.trim()}
                className="btn-primary self-end"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          ) : (
            <div className="card p-4 text-center text-sm text-label-tertiary">
              <a href="#" onClick={() => {}} className="text-primary font-medium">Sign in</a> to comment
            </div>
          )}

          {comments.length === 0 ? (
            <div className="card p-8 text-center">
              <p className="text-sm text-label-tertiary">No comments yet. Be the first!</p>
            </div>
          ) : (
            <div className="space-y-2">
              {comments.map(comment => (
                <div key={comment.id} className="card p-4 space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-surface-sunken flex items-center justify-center text-xs font-bold text-label-secondary">
                      {comment.author?.display_name?.[0]?.toUpperCase() ?? '?'}
                    </div>
                    <div>
                      <span className="text-sm font-semibold text-label-primary">
                        {comment.author?.display_name ?? 'Unknown'}
                      </span>
                      <span className="text-xs text-label-tertiary ml-2">
                        {formatDistanceToNow(new Date(comment.created_at), { addSuffix: true })}
                      </span>
                    </div>
                  </div>
                  <p className="text-sm text-label-secondary leading-relaxed ml-9">{comment.content}</p>

                  {/* Nested replies */}
                  {comment.replies?.length > 0 && (
                    <div className="ml-9 space-y-2 border-l-2 border-separator pl-3 mt-2">
                      {comment.replies.map(reply => (
                        <div key={reply.id} className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-label-primary">{reply.author?.display_name}</span>
                            <span className="text-xs text-label-quaternary">{formatDistanceToNow(new Date(reply.created_at), { addSuffix: true })}</span>
                          </div>
                          <p className="text-xs text-label-secondary">{reply.content}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
