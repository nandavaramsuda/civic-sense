import { useState } from 'react'
import { Heart, MessageCircle, Share2, MapPin, Sparkles, Eye, TrendingUp } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { useNavigate } from 'react-router-dom'
import { postsApi } from '../services/api'
import { useAuth } from '../context/AuthContext'
import PollWidget from './PollWidget'
import type { Post, Poll } from '../types'
import { POST_TYPE_META } from '../types'
import clsx from 'clsx'

interface Props {
  post: Post
  onUpdate?: (updated: Post) => void
}

export default function PostCard({ post: initialPost, onUpdate }: Props) {
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  const [post, setPost]           = useState(initialPost)
  const [liking, setLiking]       = useState(false)
  const [summary, setSummary]     = useState(post.ai_summary)
  const [loadingSummary, setLoadingSummary] = useState(false)
  const [showSummary, setShowSummary]       = useState(!!post.ai_summary)

  const meta = POST_TYPE_META[post.post_type]
  const isTrending = (post.like_count + post.comment_count) >= 20
  const isHighEngagement = (post.like_count + post.comment_count) >= 20

  const handleLike = async (e: React.MouseEvent) => {
    e.stopPropagation()
    if (!isAuthenticated || liking) return
    setLiking(true)
    try {
      const res = await postsApi.like(post.id)
      const updated = { ...post, is_liked: res.liked, like_count: res.like_count }
      setPost(updated)
      onUpdate?.(updated)
    } catch { /* ignore */ } finally {
      setLiking(false)
    }
  }

  const handleSummary = async (e: React.MouseEvent) => {
    e.stopPropagation()
    if (summary) { setShowSummary(!showSummary); return }
    setLoadingSummary(true)
    try {
      const res = await postsApi.getSummary(post.id)
      setSummary(res.summary)
      setShowSummary(true)
    } catch { /* ignore */ } finally {
      setLoadingSummary(false)
    }
  }

  const handleShare = (e: React.MouseEvent) => {
    e.stopPropagation()
    navigator.clipboard?.writeText(`${window.location.origin}/post/${post.id}`)
  }

  return (
    <article
      className="card-hover cursor-pointer overflow-hidden animate-fade-in"
      onClick={() => navigate(`/post/${post.id}`)}
    >
      {/* Type accent bar */}
      <div className="h-1 w-full" style={{ backgroundColor: meta.color }} />

      <div className="p-4 space-y-3">
        {/* Header row */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            {/* Avatar */}
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-white text-xs font-bold"
              style={{ backgroundColor: meta.color }}
            >
              {post.is_anonymous ? '?' : (post.author?.display_name?.[0]?.toUpperCase() ?? '?')}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-label-primary leading-none">
                {post.is_anonymous ? 'Anonymous' : (post.author?.display_name ?? 'Unknown')}
                {post.author?.is_verified && !post.is_anonymous && (
                  <span className="ml-1 text-primary text-xs">✓</span>
                )}
              </p>
              <p className="text-xs text-label-tertiary mt-0.5">
                {formatDistanceToNow(new Date(post.created_at), { addSuffix: true })}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            {isTrending && (
              <span className="flex items-center gap-0.5 text-xs text-warning font-medium">
                <TrendingUp className="w-3 h-3" />
                Hot
              </span>
            )}
            <span className={meta.badgeClass}>
              {meta.icon} {meta.label}
            </span>
          </div>
        </div>

        {/* Title */}
        <h3 className="font-semibold text-label-primary leading-snug line-clamp-2">
          {post.title}
        </h3>

        {/* Content */}
        <p className="text-sm text-label-secondary leading-relaxed line-clamp-3">
          {post.content}
        </p>

        {/* Location + tags */}
        {(post.address || post.location || post.tags?.length > 0) && (
          <div className="flex flex-wrap items-center gap-1.5">
            {(post.address || post.location?.name) && (
              <span className="flex items-center gap-1 text-xs text-label-tertiary">
                <MapPin className="w-3 h-3" />
                {post.address ?? post.location?.name}
              </span>
            )}
            {post.tags?.slice(0, 3).map(tag => (
              <span key={tag} className="text-xs text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                #{tag}
              </span>
            ))}
          </div>
        )}

        {/* Poll */}
        {post.poll && (
          <PollWidget
            poll={post.poll}
            postId={post.id}
            onVoted={(updatedPoll: Poll) => setPost(p => ({ ...p, poll: updatedPoll }))}
          />
        )}

        {/* AI Summary */}
        {showSummary && summary && (
          <div
            className="p-3 bg-political-light border border-political-border rounded-xl space-y-1"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-political" />
              <span className="text-xs font-semibold text-political">AI Summary</span>
            </div>
            <p className="text-xs text-label-secondary leading-relaxed">{summary}</p>
          </div>
        )}

        {/* Divider */}
        <div className="divider" />

        {/* Action bar */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1">
            {/* Like */}
            <button
              onClick={handleLike}
              className={clsx(
                'flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm transition-all duration-150',
                post.is_liked
                  ? 'text-danger bg-danger/10 font-medium'
                  : 'text-label-tertiary hover:text-danger hover:bg-danger/10'
              )}
            >
              <Heart className={clsx('w-4 h-4', post.is_liked && 'fill-current', liking && 'animate-pulse')} />
              <span>{post.like_count}</span>
            </button>

            {/* Comments */}
            <button
              onClick={(e) => { e.stopPropagation(); navigate(`/post/${post.id}`) }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm text-label-tertiary hover:text-primary hover:bg-primary/10 transition-all"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{post.comment_count}</span>
            </button>

            {/* Views */}
            <div className="flex items-center gap-1 px-2 py-1.5 text-xs text-label-quaternary">
              <Eye className="w-3.5 h-3.5" />
              <span>{post.view_count}</span>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {/* AI Summary button */}
            {isHighEngagement && (
              <button
                onClick={handleSummary}
                className={clsx(
                  'flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium transition-all',
                  showSummary
                    ? 'text-political bg-political-light'
                    : 'text-label-tertiary hover:text-political hover:bg-political-light'
                )}
                title="AI Summary"
              >
                {loadingSummary
                  ? <span className="w-3 h-3 border-2 border-political border-t-transparent rounded-full animate-spin" />
                  : <Sparkles className="w-3.5 h-3.5" />
                }
                <span>Summary</span>
              </button>
            )}

            {/* Share */}
            <button
              onClick={handleShare}
              className="btn-icon"
              title="Copy link"
            >
              <Share2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </article>
  )
}
